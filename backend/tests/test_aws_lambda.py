"""Unit tests for Phase 8 AWS Lambda handler, DynamoDB adapter, and SNS notifier."""

from __future__ import annotations

import base64
import json
import unittest
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import httpx

from backend.lambda_handler import make_lambda_handler
from backend.services.database_service import DynamoDBService
from backend.services.notification_service import SnsAlertNotifier
from backend.services.weather_service import OpenMeteoWeatherService
from backend.shared.schemas import (
    AlertRecord,
    FarmProfile,
    GeoLocation,
    RiskHistoryRecord,
)


class _MockDynamoTable:
    def __init__(self) -> None:
        self.items: list[dict[str, Any]] = []

    def put_item(self, **kwargs: Any) -> dict[str, Any]:
        item = dict(kwargs["Item"])
        # Upsert by profile_id + timestamp_sk when present
        self.items = [
            existing
            for existing in self.items
            if not (
                existing.get("profile_id") == item.get("profile_id")
                and existing.get("timestamp_sk") == item.get("timestamp_sk")
            )
        ]
        self.items.append(item)
        return {"ResponseMetadata": {"HTTPStatusCode": 200}}

    def get_item(self, **kwargs: Any) -> dict[str, Any]:
        key = kwargs["Key"]
        for item in self.items:
            if item.get("profile_id") == key.get("profile_id"):
                return {"Item": item}
        return {}

    def query(self, **kwargs: Any) -> dict[str, Any]:
        profile_id = kwargs.get("profile_id")
        prefix = kwargs.get("prefix", "")
        limit = int(kwargs.get("limit", 50))
        matched = [
            item
            for item in self.items
            if item.get("profile_id") == profile_id
            and str(item.get("timestamp_sk", "")).startswith(prefix)
        ]
        return {"Items": matched[:limit]}

    def scan(self, **kwargs: Any) -> dict[str, Any]:
        return {"Items": list(self.items)}


class _MockSnsClient:
    def __init__(self) -> None:
        self.published: list[dict[str, Any]] = []

    def publish(self, **kwargs: Any) -> dict[str, Any]:
        self.published.append(dict(kwargs))
        return {"MessageId": f"msg-{len(self.published)}"}

    def subscribe(self, **kwargs: Any) -> dict[str, Any]:
        return {"SubscriptionArn": "pending confirmation"}

    def unsubscribe(self, **kwargs: Any) -> dict[str, Any]:
        return {}


def _mock_weather_service() -> OpenMeteoWeatherService:
    def handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "latitude": 31.1048,
                "longitude": 77.1734,
                "utc_offset_seconds": 19800,
                "timezone": "Asia/Kolkata",
                "hourly": {
                    "time": ["2026-12-17T04:00", "2026-12-17T05:00"],
                    "temperature_2m": [0.4, 0.2],
                    "relative_humidity_2m": [89, 91],
                    "dew_point_2m": [-1.2, -1.1],
                    "wind_speed_10m": [2.2, 2.0],
                    "cloud_cover": [5, 5],
                    "precipitation": [0.0, 0.0],
                    "soil_temperature_0cm": [1.1, 1.0],
                },
            },
        )

    transport = httpx.MockTransport(handler)
    return OpenMeteoWeatherService(
        client_factory=lambda: httpx.Client(transport=transport)
    )


class TestDynamoDBAndSnsAdapters(unittest.TestCase):
    def test_dynamodb_converts_floats_to_decimal_and_back(self) -> None:
        profiles_tbl = _MockDynamoTable()
        history_tbl = _MockDynamoTable()
        db = DynamoDBService(
            profiles_table_name="DewGuardProfiles-dev",
            history_table_name="DewGuardRiskHistory-dev",
            profiles_table=profiles_tbl,
            history_table=history_tbl,
            alerts_table=history_tbl,
        )

        farm = FarmProfile(
            profile_id="farm_ddb",
            name="Dynamo Test Farm",
            location=GeoLocation(latitude=26.8467, longitude=80.9462),
            crop="wheat",
            growth_stage="vegetative",
            farm_size_acres=5.5,
        )
        db.save_profile(farm)
        self.assertIsInstance(profiles_tbl.items[0]["profile"]["farm_size_acres"], Decimal)

        loaded = db.get_profile("farm_ddb")
        self.assertIsNotNone(loaded)
        assert loaded is not None
        self.assertEqual(loaded.profile.profile_id, "farm_ddb")
        self.assertEqual(len(db.list_profiles()), 1)

        db.append_risk_history(
            RiskHistoryRecord(
                profile_id="farm_ddb",
                timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
                risk_type="crop_frost",
                score=78,
                level="critical",
                confidence="medium",
                source="open_meteo_forecast",
                module="crop",
            )
        )
        db.append_alert(
            AlertRecord(
                alert_id="alert_ddb",
                profile_id="farm_ddb",
                title="Critical Frost Alert",
                category="crop_frost",
                module="crop",
                severity="critical",
                location_name="Dynamo Test Farm",
                timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
                description="Freezing night forecast.",
                recommended_action="Check low spots.",
                source="open_meteo_forecast",
            )
        )

        self.assertEqual(len(db.get_risk_history("farm_ddb")), 1)
        self.assertEqual(len(db.get_alerts("farm_ddb")), 1)

    def test_sns_notifier_publishes_when_configured_and_skips_when_unset(self) -> None:
        sns_client = _MockSnsClient()
        alert = AlertRecord(
            alert_id="a1",
            profile_id="farm_1",
            title="Test Alert",
            category="crop_frost",
            module="crop",
            severity="critical",
            location_name="Test Orchard",
            timestamp=datetime(2026, 12, 17, 5, 0, tzinfo=timezone.utc),
            description="Near-freezing conditions.",
            recommended_action="Verify bud temperatures.",
            source="open_meteo_forecast",
        )

        noop = SnsAlertNotifier(topic_arn="", sns_client=sns_client)
        self.assertIsNone(noop.publish_alert(alert))
        self.assertEqual(len(sns_client.published), 0)

        active = SnsAlertNotifier(
            topic_arn="arn:aws:sns:ap-south-1:123456789012:DewGuardAlerts-dev",
            sns_client=sns_client,
        )
        msg_id = active.publish_alert(alert)
        self.assertEqual(msg_id, "msg-1")
        self.assertEqual(len(sns_client.published), 1)
        self.assertIn("[DewGuard CRITICAL]", sns_client.published[0]["Subject"])


class TestAwsLambdaHandler(unittest.TestCase):
    def test_http_v2_routes_and_eventbridge_scheduled_check(self) -> None:
        profiles_tbl = _MockDynamoTable()
        history_tbl = _MockDynamoTable()
        db = DynamoDBService(
            profiles_table_name="DewGuardProfiles-dev",
            history_table_name="DewGuardRiskHistory-dev",
            profiles_table=profiles_tbl,
            history_table=history_tbl,
            alerts_table=history_tbl,
        )
        sns_client = _MockSnsClient()
        notifier = SnsAlertNotifier(
            topic_arn="arn:aws:sns:ap-south-1:123456789012:DewGuardAlerts-dev",
            sns_client=sns_client,
        )
        handler = make_lambda_handler(
            weather_service=_mock_weather_service(),
            db_service=db,
            notifier=notifier,
        )

        # 1. GET /health
        health_resp = handler(
            {
                "version": "2.0",
                "rawPath": "/health",
                "requestContext": {"http": {"method": "GET"}},
            }
        )
        self.assertEqual(health_resp["statusCode"], 200)
        self.assertEqual(json.loads(health_resp["body"])["status"], "ok")

        # 2. POST /profiles (base64 encoded body)
        farm_body = json.dumps(
            {
                "profile_id": "farm_lambda",
                "name": "Lambda Orchard",
                "location": {"latitude": 31.1048, "longitude": 77.1734},
                "crop": "apple",
                "growth_stage": "bud_break",
                "farm_size_acres": 4.0,
            }
        )
        post_prof = handler(
            {
                "version": "2.0",
                "rawPath": "/profiles",
                "requestContext": {"http": {"method": "POST"}},
                "headers": {"content-type": "application/json"},
                "body": base64.b64encode(farm_body.encode("utf-8")).decode("ascii"),
                "isBase64Encoded": True,
            }
        )
        self.assertEqual(post_prof["statusCode"], 201)

        # 3. EventBridge scheduled forecast check
        sched_resp = handler(
            {
                "source": "aws.events",
                "detail-type": "Scheduled Event",
            }
        )
        self.assertEqual(sched_resp["statusCode"], 200)
        self.assertEqual(sched_resp["farms_checked"], 1)
        self.assertGreaterEqual(sched_resp["alerts_published"], 1)
        self.assertGreaterEqual(len(sns_client.published), 1)

        # 4. GET /risk-history/{profile_id}
        hist_resp = handler(
            {
                "version": "2.0",
                "rawPath": "/risk-history/farm_lambda",
                "requestContext": {"http": {"method": "GET"}},
            }
        )
        self.assertEqual(hist_resp["statusCode"], 200)
        self.assertEqual(json.loads(hist_resp["body"])["count"], 2)


if __name__ == "__main__":
    unittest.main()
