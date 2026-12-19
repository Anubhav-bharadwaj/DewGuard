"""Unit and API tests for Phase 10 duplicate-alert prevention, history, and subscriptions."""

from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from typing import Any

from backend.api import create_app
from backend.services.database_service import LocalDatabaseService
from backend.services.notification_service import SnsAlertNotifier
from backend.shared.schemas import AlertRecord, RiskHistoryRecord


class _MockSubSnsClient:
    def __init__(self) -> None:
        self.subscribed_endpoints: list[str] = []
        self.unsubscribed_arns: list[str] = []

    def publish(self, **kwargs: Any) -> dict[str, Any]:
        return {"MessageId": "msg-1"}

    def subscribe(self, **kwargs: Any) -> dict[str, Any]:
        self.subscribed_endpoints.append(str(kwargs["Endpoint"]))
        return {"SubscriptionArn": "pending confirmation"}

    def unsubscribe(self, **kwargs: Any) -> dict[str, Any]:
        self.unsubscribed_arns.append(str(kwargs["SubscriptionArn"]))
        return {}


class TestDuplicateAlertPreventionAndHistory(unittest.TestCase):
    def test_duplicate_alert_suppressed_within_cooldown_but_escalation_allowed(self) -> None:
        db = LocalDatabaseService()
        t0 = datetime(2026, 12, 17, 1, 0, tzinfo=timezone.utc)

        first = AlertRecord(
            alert_id="a-1",
            profile_id="farm_1",
            title="High Frost",
            category="crop_frost",
            module="crop",
            severity="high",
            location_name="Plot A",
            timestamp=t0,
            description="Frost approaching.",
            recommended_action="Check plot.",
            source="open_meteo_forecast",
        )
        dup_within_window = first.model_copy(
            update={
                "alert_id": "a-2",
                "timestamp": t0 + timedelta(hours=2),
            }
        )
        escalated = first.model_copy(
            update={
                "alert_id": "a-3",
                "severity": "critical",
                "timestamp": t0 + timedelta(hours=2),
            }
        )
        after_cooldown = first.model_copy(
            update={
                "alert_id": "a-4",
                "timestamp": t0 + timedelta(hours=7),
            }
        )

        self.assertIsNotNone(db.append_alert(first))
        self.assertIsNone(db.append_alert(dup_within_window))
        self.assertIsNotNone(db.append_alert(escalated))
        self.assertIsNotNone(db.append_alert(after_cooldown))
        self.assertEqual(len(db.get_alerts("farm_1")), 3)

    def test_aggregate_history_alerts_and_acknowledge_endpoints(self) -> None:
        db = LocalDatabaseService()
        sns_mock = _MockSubSnsClient()
        notifier = SnsAlertNotifier(
            topic_arn="arn:aws:sns:ap-south-1:123456789012:DewGuardAlerts-dev",
            sns_client=sns_mock,
        )
        app = create_app(db_service=db, notifier=notifier)
        client = app.test_client()

        db.append_risk_history(
            RiskHistoryRecord(
                profile_id="farm_1",
                timestamp=datetime(2026, 12, 17, 4, 0, tzinfo=timezone.utc),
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
                alert_id="alert_ack_1",
                profile_id="farm_1",
                title="Critical Frost",
                category="crop_frost",
                module="crop",
                severity="critical",
                location_name="Plot A",
                timestamp=datetime(2026, 12, 17, 4, 0, tzinfo=timezone.utc),
                description="Near-freezing conditions.",
                recommended_action="Verify bud temps.",
                source="open_meteo_forecast",
            )
        )

        all_hist = client.get("/risk-history")
        self.assertEqual(all_hist.status_code, 200)
        self.assertEqual(all_hist.get_json()["count"], 1)

        all_alerts = client.get("/alerts")
        self.assertEqual(all_alerts.status_code, 200)
        self.assertEqual(all_alerts.get_json()["count"], 1)

        ack_res = client.post(
            "/alerts/acknowledge",
            json={"alert_id": "alert_ack_1", "acknowledged": True},
        )
        self.assertEqual(ack_res.status_code, 200)
        self.assertTrue(ack_res.get_json()["acknowledged"])

        # Subscription lifecycle: subscribe -> confirm -> unsubscribe
        sub_res = client.post(
            "/subscriptions",
            json={
                "action": "subscribe",
                "email": "grower@example.com",
                "indoor_rh_threshold_pct": 72,
            },
        )
        self.assertEqual(sub_res.status_code, 200)
        self.assertEqual(sub_res.get_json()["status"], "pending_confirmation")
        self.assertEqual(sns_mock.subscribed_endpoints, ["grower@example.com"])

        conf_res = client.post("/subscriptions", json={"action": "confirm"})
        self.assertEqual(conf_res.status_code, 200)
        self.assertEqual(conf_res.get_json()["status"], "confirmed")

        unsub_res = client.post("/subscriptions", json={"action": "unsubscribe"})
        self.assertEqual(unsub_res.status_code, 200)
        self.assertEqual(unsub_res.get_json()["status"], "unsubscribed")

    def test_long_profile_and_room_ids_do_not_overflow_alert_id(self) -> None:
        db = LocalDatabaseService()
        app = create_app(db_service=db)
        client = app.test_client()

        res = client.post(
            "/indoor-risk",
            json={
                "profile_id": "Oakridge Residence (Demo)",
                "room_id": "room-north-bedroom",
                "room_type": "bedroom",
                "location_label": "Oakridge Residence (Demo) — North Bedroom",
                "history": [
                    {
                        "timestamp": "2026-12-17T06:00:00+05:30",
                        "temperature_c": 17.8,
                        "relative_humidity": 71.0,
                        "surface_temperature_c": None,
                        "elevated_humidity_hours": None,
                        "source": "sensor_reading",
                        "data_quality": "partial",
                    },
                    {
                        "timestamp": "2026-12-17T12:00:00+05:30",
                        "temperature_c": 17.2,
                        "relative_humidity": 74.0,
                        "surface_temperature_c": 11.8,
                        "elevated_humidity_hours": 9,
                        "source": "sensor_reading",
                        "data_quality": "good",
                    },
                ],
                "persist": True,
            },
        )
        self.assertEqual(res.status_code, 200)
        alerts = db.get_alerts("Oakridge Residence (Demo)")
        self.assertGreaterEqual(len(alerts), 1)
        for alert in alerts:
            self.assertLessEqual(len(alert.alert_id), 64)


if __name__ == "__main__":
    unittest.main()
