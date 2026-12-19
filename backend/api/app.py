"""Flask application exposing unified DewGuard environmental risk endpoints."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, Response, request
from pydantic import BaseModel, Field, ValidationError

from backend.indoor_engine import evaluate_indoor_risk
from backend.risk_engine import evaluate_crop_risk_series
from backend.services.database_service import (
    DatabaseBackend,
    DatabaseServiceError,
    DynamoDBService,
    LocalDatabaseService,
)
from backend.services.notification_service import (
    NotificationServiceError,
    SnsAlertNotifier,
)
from backend.services.weather_service import (
    OpenMeteoWeatherService,
    WeatherServiceError,
)
from backend.shared.schemas import (
    FarmProfile,
    GeoLocation,
    IndoorEnvironmentalReading,
    IndoorPropertyProfile,
    OutdoorEnvironmentalReading,
    RoomType,
)


class CropRiskRequestPayload(BaseModel):
    """Accepts either inline profile+readings or a stored profile_id."""

    profile_id: str | None = None
    profile: FarmProfile | None = None
    readings: list[OutdoorEnvironmentalReading] | None = None
    spot_index: int = 0
    persist: bool = True


class IndoorRiskRequestPayload(BaseModel):
    """Validates indoor evaluation requests."""

    profile_id: str = Field(min_length=1, max_length=64)
    room_id: str = Field(min_length=1, max_length=64)
    room_type: RoomType
    location_label: str | None = None
    history: list[IndoorEnvironmentalReading] = Field(min_length=1)
    persist: bool = True


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _json_response(payload: Any, status_code: int = 200) -> Response:
    if isinstance(payload, BaseModel):
        body = payload.model_dump_json()
    else:
        body = json.dumps(payload, default=str)
    return Response(body, status=status_code, mimetype="application/json")


def _error_response(
    code: str,
    message: str,
    status_code: int,
    *,
    details: Any = None,
) -> Response:
    body: dict[str, Any] = {
        "error": {
            "code": code,
            "message": message,
        },
        "timestamp": _utc_now_iso(),
        "source": "dewguard_backend_api",
    }
    if details is not None:
        body["error"]["details"] = details
    return _json_response(body, status_code=status_code)


def create_app(
    *,
    weather_service: OpenMeteoWeatherService | None = None,
    db_service: DatabaseBackend | None = None,
    notifier: SnsAlertNotifier | None = None,
    storage_path: Path | None = None,
) -> Flask:
    """Create a configured DewGuard Flask application."""
    app = Flask("dewguard-backend")
    logger = logging.getLogger("dewguard.api")
    weather = weather_service or OpenMeteoWeatherService()
    db: DatabaseBackend = db_service or LocalDatabaseService(
        storage_path=storage_path
    )
    alert_notifier = notifier or SnsAlertNotifier()

    @app.errorhandler(Exception)
    def _handle_unexpected_error(exc: Exception) -> Response:
        logger.exception("Unhandled exception in DewGuard backend API: %s", exc)
        return _error_response(
            "INTERNAL_SERVER_ERROR",
            f"Unexpected backend error: {type(exc).__name__}",
            500,
        )

    @app.after_request
    def _add_cors_headers(response: Response) -> Response:
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type"
        return response

    @app.route("/health", methods=["GET"])
    def health() -> Response:
        return _json_response(
            {
                "status": "ok",
                "service": "dewguard-backend",
                "timestamp": _utc_now_iso(),
                "modules": {
                    "weather": "ready",
                    "crop_risk_engine": "ready",
                    "indoor_risk_engine": "ready",
                    "storage": "dynamodb" if isinstance(db, DynamoDBService) else "local_json",
                },
            }
        )

    @app.route("/weather", methods=["GET"])
    def get_weather() -> Response:
        raw_lat = request.args.get("lat")
        raw_lon = request.args.get("lon")
        region_label = request.args.get("label")
        raw_days = request.args.get("days", "2")
        bypass_cache = request.args.get("refresh") == "1"

        if raw_lat is None or raw_lon is None:
            return _error_response(
                "MISSING_COORDINATES",
                "Both 'lat' and 'lon' query parameters are required.",
                400,
            )

        try:
            lat = float(raw_lat)
            lon = float(raw_lon)
            days = int(raw_days)
        except ValueError:
            return _error_response(
                "INVALID_QUERY_PARAMETERS",
                "'lat', 'lon', and 'days' must be valid numbers.",
                400,
            )

        try:
            location = GeoLocation(
                latitude=lat,
                longitude=lon,
                region_label=region_label,
            )
            bundle = weather.fetch_hourly_forecast(
                location,
                forecast_days=days,
                bypass_cache=bypass_cache,
            )
            return _json_response(bundle)
        except ValidationError as exc:
            return _error_response(
                "INVALID_COORDINATES",
                "Geographic coordinates failed validation.",
                400,
                details=exc.errors(),
            )
        except WeatherServiceError as exc:
            return _error_response(
                exc.code,
                exc.message,
                exc.status_code,
            )

    @app.route("/crop-risk", methods=["POST", "OPTIONS"])
    def post_crop_risk() -> Response:
        if request.method == "OPTIONS":
            return Response(status=204)

        raw_json = request.get_json(silent=True)
        if not isinstance(raw_json, dict):
            return _error_response(
                "INVALID_JSON",
                "Request body must be valid JSON.",
                400,
            )

        try:
            payload = CropRiskRequestPayload.model_validate(raw_json)
        except ValidationError as exc:
            return _error_response(
                "VALIDATION_ERROR",
                "Crop risk request payload failed validation.",
                422,
                details=exc.errors(),
            )

        profile = payload.profile
        if profile is None and payload.profile_id:
            stored = db.get_profile(payload.profile_id)
            if stored is None:
                return _error_response(
                    "PROFILE_NOT_FOUND",
                    f"No farm profile found for '{payload.profile_id}'.",
                    404,
                )
            if not isinstance(stored.profile, FarmProfile):
                return _error_response(
                    "PROFILE_TYPE_MISMATCH",
                    f"Profile '{payload.profile_id}' is an indoor profile, not a farm profile.",
                    400,
                )
            profile = stored.profile

        if profile is None:
            return _error_response(
                "MISSING_FARM_PROFILE",
                "Provide either 'profile' or a stored 'profile_id'.",
                400,
            )

        readings = payload.readings
        if readings is None:
            try:
                forecast = weather.fetch_hourly_forecast(profile.location)
                readings = forecast.hourly_readings[:24]
            except WeatherServiceError as exc:
                return _error_response(
                    exc.code,
                    exc.message,
                    exc.status_code,
                )

        if not readings:
            return _error_response(
                "EMPTY_READINGS",
                "At least one outdoor environmental reading is required.",
                400,
            )

        result = evaluate_crop_risk_series(
            profile,
            readings,
            spot_index=payload.spot_index,
        )

        if payload.persist:
            try:
                triggered = db.record_crop_assessment(profile, result.assessment)
                for alert in triggered:
                    try:
                        alert_notifier.publish_alert(alert)
                    except NotificationServiceError as exc:
                        logger.warning("SNS alert publish skipped/failed: %s", exc)
            except DatabaseServiceError as exc:
                return _error_response(exc.code, exc.message, exc.status_code)

        return _json_response(result)

    @app.route("/indoor-risk", methods=["POST", "OPTIONS"])
    def post_indoor_risk() -> Response:
        if request.method == "OPTIONS":
            return Response(status=204)

        raw_json = request.get_json(silent=True)
        if not isinstance(raw_json, dict):
            return _error_response(
                "INVALID_JSON",
                "Request body must be valid JSON.",
                400,
            )

        try:
            payload = IndoorRiskRequestPayload.model_validate(raw_json)
        except ValidationError as exc:
            return _error_response(
                "VALIDATION_ERROR",
                "Indoor risk request payload failed validation.",
                422,
                details=exc.errors(),
            )

        result = evaluate_indoor_risk(
            payload.profile_id,
            payload.room_id,
            payload.room_type,
            payload.history,
        )

        if payload.persist:
            label = payload.location_label or f"{payload.profile_id} — {payload.room_id}"
            try:
                triggered = db.record_indoor_assessment(label, result.assessment)
                for alert in triggered:
                    try:
                        alert_notifier.publish_alert(alert)
                    except NotificationServiceError as exc:
                        logger.warning("SNS alert publish skipped/failed: %s", exc)
            except DatabaseServiceError as exc:
                return _error_response(exc.code, exc.message, exc.status_code)

        return _json_response(result)

    @app.route("/profiles", methods=["GET", "POST", "OPTIONS"])
    def profiles_collection() -> Response:
        if request.method == "OPTIONS":
            return Response(status=204)

        if request.method == "GET":
            items = db.list_profiles()
            return _json_response(
                {
                    "count": len(items),
                    "profiles": [item.model_dump(mode="json") for item in items],
                    "timestamp": _utc_now_iso(),
                    "source": "dewguard_backend_api",
                }
            )

        raw_json = request.get_json(silent=True)
        if not isinstance(raw_json, dict):
            return _error_response(
                "INVALID_JSON",
                "Profile payload must be valid JSON.",
                400,
            )

        candidate = raw_json.get("profile", raw_json)
        if not isinstance(candidate, dict):
            return _error_response(
                "INVALID_PROFILE_PAYLOAD",
                "Profile payload must be a JSON object.",
                400,
            )

        try:
            if "rooms" in candidate:
                indoor_profile = IndoorPropertyProfile.model_validate(candidate)
                envelope = db.save_profile(indoor_profile)
            else:
                farm_profile = FarmProfile.model_validate(candidate)
                envelope = db.save_profile(farm_profile)
        except ValidationError as exc:
            return _error_response(
                "VALIDATION_ERROR",
                "Profile failed schema validation.",
                422,
                details=exc.errors(),
            )
        except DatabaseServiceError as exc:
            return _error_response(exc.code, exc.message, exc.status_code)

        return _json_response(envelope, status_code=201)

    @app.route("/profiles/<string:profile_id>", methods=["GET"])
    def get_profile_by_id(profile_id: str) -> Response:
        envelope = db.get_profile(profile_id)
        if envelope is None:
            return _error_response(
                "PROFILE_NOT_FOUND",
                f"Profile '{profile_id}' was not found.",
                404,
            )
        return _json_response(envelope)

    @app.route("/risk-history", methods=["GET"])
    def get_all_risk_history() -> Response:
        raw_limit = request.args.get("limit", "100")
        try:
            limit = int(raw_limit)
        except ValueError:
            return _error_response(
                "INVALID_LIMIT",
                "'limit' query parameter must be an integer.",
                400,
            )

        records = db.list_all_risk_history(limit=limit)
        return _json_response(
            {
                "profile_id": "all",
                "count": len(records),
                "records": [rec.model_dump(mode="json") for rec in records],
                "timestamp": _utc_now_iso(),
                "source": "dewguard_backend_api",
            }
        )

    @app.route("/risk-history/<string:profile_id>", methods=["GET"])
    def get_risk_history(profile_id: str) -> Response:
        raw_limit = request.args.get("limit", "50")
        try:
            limit = int(raw_limit)
        except ValueError:
            return _error_response(
                "INVALID_LIMIT",
                "'limit' query parameter must be an integer.",
                400,
            )

        records = db.get_risk_history(profile_id, limit=limit)
        return _json_response(
            {
                "profile_id": profile_id,
                "count": len(records),
                "records": [rec.model_dump(mode="json") for rec in records],
                "timestamp": _utc_now_iso(),
                "source": "dewguard_backend_api",
            }
        )

    @app.route("/alerts", methods=["GET"])
    def get_all_alerts() -> Response:
        raw_limit = request.args.get("limit", "100")
        try:
            limit = int(raw_limit)
        except ValueError:
            return _error_response(
                "INVALID_LIMIT",
                "'limit' query parameter must be an integer.",
                400,
            )

        alerts = db.list_all_alerts(limit=limit)
        return _json_response(
            {
                "profile_id": "all",
                "count": len(alerts),
                "alerts": [alert.model_dump(mode="json") for alert in alerts],
                "timestamp": _utc_now_iso(),
                "source": "dewguard_backend_api",
            }
        )

    @app.route("/alerts/<string:profile_id>", methods=["GET"])
    def get_alerts(profile_id: str) -> Response:
        raw_limit = request.args.get("limit", "50")
        try:
            limit = int(raw_limit)
        except ValueError:
            return _error_response(
                "INVALID_LIMIT",
                "'limit' query parameter must be an integer.",
                400,
            )

        alerts = db.get_alerts(profile_id, limit=limit)
        return _json_response(
            {
                "profile_id": profile_id,
                "count": len(alerts),
                "alerts": [alert.model_dump(mode="json") for alert in alerts],
                "timestamp": _utc_now_iso(),
                "source": "dewguard_backend_api",
            }
        )

    @app.route("/alerts/acknowledge", methods=["POST", "OPTIONS"])
    def acknowledge_alert_route() -> Response:
        if request.method == "OPTIONS":
            return Response(status=204)

        raw_json = request.get_json(silent=True)
        if not isinstance(raw_json, dict) or not raw_json.get("alert_id"):
            return _error_response(
                "INVALID_ALERT_ID",
                "Request body must include 'alert_id'.",
                400,
            )

        alert_id = str(raw_json["alert_id"])
        acknowledged = bool(raw_json.get("acknowledged", True))
        updated = db.acknowledge_alert(alert_id, acknowledged=acknowledged)
        if updated is None:
            return _error_response(
                "ALERT_NOT_FOUND",
                f"Alert '{alert_id}' was not found.",
                404,
            )
        return _json_response(updated)

    @app.route("/subscriptions", methods=["GET", "POST", "OPTIONS"])
    def subscriptions_route() -> Response:
        if request.method == "OPTIONS":
            return Response(status=204)

        if request.method == "GET":
            return _json_response(db.get_subscription())

        raw_json = request.get_json(silent=True)
        if not isinstance(raw_json, dict):
            return _error_response(
                "INVALID_JSON",
                "Subscription request body must be valid JSON.",
                400,
            )

        sub_action = str(raw_json.get("action", "subscribe"))
        current = db.get_subscription()
        try:
            if sub_action == "subscribe":
                email = str(raw_json.get("email", ""))
                threshold = float(raw_json.get("indoor_rh_threshold_pct", 70.0))
                next_sub = alert_notifier.subscribe_email(
                    email,
                    indoor_rh_threshold_pct=threshold,
                )
            elif sub_action == "confirm":
                next_sub = current.model_copy(
                    update={
                        "status": "confirmed",
                        "updated_at": datetime.now(timezone.utc),
                    }
                )
            elif sub_action == "unsubscribe":
                next_sub = alert_notifier.unsubscribe_email(current)
            else:
                return _error_response(
                    "INVALID_SUBSCRIPTION_ACTION",
                    "Subscription action must be 'subscribe', 'confirm', or 'unsubscribe'.",
                    400,
                )
            saved = db.save_subscription(next_sub)
            return _json_response(saved)
        except NotificationServiceError as exc:
            return _error_response("SUBSCRIPTION_ERROR", str(exc), 400)

    return app
