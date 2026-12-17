"""AWS Lambda entrypoint handling API Gateway HTTP API v2 and EventBridge events."""

from __future__ import annotations

import base64
import logging
import os
from typing import Any

from flask import Flask

from backend.api.app import create_app
from backend.risk_engine import evaluate_crop_risk_series
from backend.services.database_service import (
    DatabaseBackend,
    DynamoDBService,
    LocalDatabaseService,
)
from backend.services.notification_service import SnsAlertNotifier
from backend.services.weather_service import (
    OpenMeteoWeatherService,
    WeatherServiceError,
)
from backend.shared.schemas import FarmProfile

logger = logging.getLogger("dewguard.lambda")
logger.setLevel(logging.INFO)


def build_runtime_dependencies() -> tuple[
    OpenMeteoWeatherService,
    DatabaseBackend,
    SnsAlertNotifier,
]:
    """Select DynamoDB in AWS Lambda or LocalDatabaseService when run locally."""
    weather = OpenMeteoWeatherService()
    profiles_table = os.environ.get("DEWGUARD_PROFILES_TABLE")
    history_table = os.environ.get("DEWGUARD_HISTORY_TABLE")

    db: DatabaseBackend
    if profiles_table and history_table:
        db = DynamoDBService(
            profiles_table_name=profiles_table,
            history_table_name=history_table,
        )
    else:
        db = LocalDatabaseService()

    notifier = SnsAlertNotifier()
    return weather, db, notifier


def _extract_http_method_and_path(event: dict[str, Any]) -> tuple[str, str, str]:
    request_ctx = event.get("requestContext") or {}
    http_meta = request_ctx.get("http") or {}
    method = str(http_meta.get("method") or event.get("httpMethod") or "GET").upper()
    raw_path = str(event.get("rawPath") or event.get("path") or "/")
    raw_query = str(event.get("rawQueryString") or "")
    if not raw_query and isinstance(event.get("queryStringParameters"), dict):
        qparams = event["queryStringParameters"]
        raw_query = "&".join(f"{k}={v}" for k, v in qparams.items() if v is not None)
    full_path = f"{raw_path}?{raw_query}" if raw_query else raw_path
    return method, full_path, raw_path


def _handle_http_v2_event(app: Flask, event: dict[str, Any]) -> dict[str, Any]:
    method, full_path, raw_path = _extract_http_method_and_path(event)
    headers = event.get("headers") or {}
    raw_body = event.get("body")
    body_bytes = b""
    if isinstance(raw_body, str):
        if event.get("isBase64Encoded"):
            body_bytes = base64.b64decode(raw_body)
        else:
            body_bytes = raw_body.encode("utf-8")

    logger.info("HTTP %s %s", method, raw_path)
    with app.test_client() as client:
        resp = client.open(
            full_path,
            method=method,
            headers=dict(headers),
            data=body_bytes if body_bytes else None,
        )
        resp_headers = {
            k: v for k, v in resp.headers.items() if k.lower() != "content-length"
        }
        return {
            "statusCode": resp.status_code,
            "headers": resp_headers,
            "body": resp.get_data(as_text=True),
            "isBase64Encoded": False,
        }


def _handle_scheduled_event(
    weather: OpenMeteoWeatherService,
    db: DatabaseBackend,
    notifier: SnsAlertNotifier,
) -> dict[str, Any]:
    """Run conservative scheduled farm checks triggered by EventBridge."""
    checked = 0
    alerts_published = 0
    errors: list[str] = []

    for envelope in db.list_profiles():
        if not isinstance(envelope.profile, FarmProfile):
            continue
        farm = envelope.profile
        try:
            forecast = weather.fetch_hourly_forecast(farm.location)
            result = evaluate_crop_risk_series(
                farm,
                forecast.hourly_readings[:24],
                spot_index=0,
            )
            triggered = db.record_crop_assessment(farm, result.assessment)
            for alert in triggered:
                msg_id = notifier.publish_alert(alert)
                if msg_id is not None:
                    alerts_published += 1
            checked += 1
        except WeatherServiceError as exc:
            logger.error("Scheduled weather error for %s: %s", farm.profile_id, exc.message)
            errors.append(f"{farm.profile_id}: {exc.code}")

    return {
        "statusCode": 200,
        "mode": "scheduled_check",
        "farms_checked": checked,
        "alerts_published": alerts_published,
        "errors": errors,
    }


def make_lambda_handler(
    *,
    weather_service: OpenMeteoWeatherService | None = None,
    db_service: DatabaseBackend | None = None,
    notifier: SnsAlertNotifier | None = None,
) -> Any:
    """Create a Lambda handler with optional injected dependencies for testing."""
    if weather_service and db_service and notifier:
        weather, db, alert_notifier = weather_service, db_service, notifier
    else:
        rt_weather, rt_db, rt_notifier = build_runtime_dependencies()
        weather = weather_service or rt_weather
        db = db_service or rt_db
        alert_notifier = notifier or rt_notifier

    app = create_app(
        weather_service=weather,
        db_service=db,
        notifier=alert_notifier,
    )

    def handler(event: dict[str, Any], _context: Any = None) -> dict[str, Any]:
        if event.get("source") == "aws.events":
            return _handle_scheduled_event(weather, db, alert_notifier)
        return _handle_http_v2_event(app, event)

    return handler


def lambda_handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    """Default AWS Lambda entrypoint referenced by SAM template."""
    global _DEFAULT_HANDLER
    if _DEFAULT_HANDLER is None:
        _DEFAULT_HANDLER = make_lambda_handler()
    result: dict[str, Any] = _DEFAULT_HANDLER(event, context)
    return result


_DEFAULT_HANDLER: Any = None
