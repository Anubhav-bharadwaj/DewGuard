"""Integration tests for Phase 7 unified Flask backend API."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import httpx

from backend.api import create_app
from backend.services.database_service import LocalDatabaseService
from backend.services.weather_service import OpenMeteoWeatherService


def _mock_open_meteo_transport(*, status_code: int = 200) -> httpx.MockTransport:
    def handler(_request: httpx.Request) -> httpx.Response:
        if status_code != 200:
            return httpx.Response(status_code, text="Upstream failure")
        return httpx.Response(
            200,
            json={
                "latitude": 31.1048,
                "longitude": 77.1734,
                "utc_offset_seconds": 19800,
                "timezone": "Asia/Kolkata",
                "hourly": {
                    "time": ["2026-12-17T04:00", "2026-12-17T05:00"],
                    "temperature_2m": [1.4, 0.9],
                    "relative_humidity_2m": [86, 89],
                    "dew_point_2m": [-0.6, -0.7],
                    "wind_speed_10m": [2.8, 2.4],
                    "cloud_cover": [8, 6],
                    "precipitation": [0.0, 0.0],
                    "soil_temperature_0cm": [2.1, 1.8],
                },
            },
        )

    return httpx.MockTransport(handler)


class TestUnifiedBackendAPI(unittest.TestCase):
    def setUp(self) -> None:
        transport = _mock_open_meteo_transport(status_code=200)
        self.weather = OpenMeteoWeatherService(
            client_factory=lambda: httpx.Client(transport=transport)
        )
        self.db = LocalDatabaseService()
        self.app = create_app(weather_service=self.weather, db_service=self.db)
        self.client = self.app.test_client()

    def test_health_endpoint(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["modules"]["crop_risk_engine"], "ready")
        self.assertEqual(data["modules"]["indoor_risk_engine"], "ready")

    def test_weather_endpoint_success_and_validation_errors(self) -> None:
        ok_res = self.client.get("/weather?lat=31.1048&lon=77.1734&label=Orchard")
        self.assertEqual(ok_res.status_code, 200)
        ok_data = ok_res.get_json()
        self.assertEqual(ok_data["source"], "open_meteo_forecast")
        self.assertEqual(len(ok_data["hourly_readings"]), 2)

        missing_res = self.client.get("/weather")
        self.assertEqual(missing_res.status_code, 400)
        self.assertEqual(missing_res.get_json()["error"]["code"], "MISSING_COORDINATES")

        bad_coord = self.client.get("/weather?lat=120&lon=80")
        self.assertEqual(bad_coord.status_code, 400)
        self.assertEqual(bad_coord.get_json()["error"]["code"], "INVALID_COORDINATES")

    def test_weather_endpoint_never_falls_back_to_mock_on_upstream_error(self) -> None:
        failing_transport = _mock_open_meteo_transport(status_code=503)
        failing_app = create_app(
            weather_service=OpenMeteoWeatherService(
                client_factory=lambda: httpx.Client(transport=failing_transport)
            ),
            db_service=LocalDatabaseService(),
        )
        res = failing_app.test_client().get("/weather?lat=26.85&lon=80.95")
        self.assertEqual(res.status_code, 502)
        self.assertEqual(res.get_json()["error"]["code"], "WEATHER_UPSTREAM_STATUS")

    def test_profiles_and_crop_risk_history_flow(self) -> None:
        farm_payload = {
            "profile_id": "farm_001",
            "name": "East Ridge Orchard",
            "location": {"latitude": 31.1048, "longitude": 77.1734},
            "crop": "apple",
            "growth_stage": "bud_break",
            "farm_size_acres": 6.0,
        }
        create_res = self.client.post("/profiles", json=farm_payload)
        self.assertEqual(create_res.status_code, 201)
        self.assertEqual(create_res.get_json()["profile_type"], "farm")

        get_res = self.client.get("/profiles/farm_001")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.get_json()["profile"]["crop"], "apple")

        not_found = self.client.get("/profiles/missing_id")
        self.assertEqual(not_found.status_code, 404)

        # Evaluate crop risk by stored profile_id (auto-fetches weather & persists history/alerts)
        risk_res = self.client.post("/crop-risk", json={"profile_id": "farm_001"})
        self.assertEqual(risk_res.status_code, 200)
        risk_data = risk_res.get_json()
        self.assertEqual(risk_data["assessment"]["profile_id"], "farm_001")
        self.assertIn(
            risk_data["assessment"]["frost_condition"]["level"],
            ("high", "critical"),
        )

        hist_res = self.client.get("/risk-history/farm_001")
        self.assertEqual(hist_res.status_code, 200)
        self.assertEqual(hist_res.get_json()["count"], 2)  # dew + frost records

        alerts_res = self.client.get("/alerts/farm_001")
        self.assertEqual(alerts_res.status_code, 200)
        self.assertGreaterEqual(alerts_res.get_json()["count"], 1)

    def test_indoor_risk_and_validation_error_format(self) -> None:
        bad_res = self.client.post(
            "/indoor-risk",
            json={
                "profile_id": "home_001",
                "room_id": "bed_1",
                "room_type": "bedroom",
                "history": [
                    {
                        "timestamp": "2026-12-17T04:00:00+05:30",
                        "temperature_c": 17.2,
                        "relative_humidity": 150.0,  # out of range
                        "source": "sensor_reading",
                        "data_quality": "good",
                    }
                ],
            },
        )
        self.assertEqual(bad_res.status_code, 422)
        self.assertEqual(bad_res.get_json()["error"]["code"], "VALIDATION_ERROR")

        ok_res = self.client.post(
            "/indoor-risk",
            json={
                "profile_id": "home_001",
                "room_id": "bed_1",
                "room_type": "bedroom",
                "location_label": "Oakridge North Bedroom",
                "history": [
                    {
                        "timestamp": "2026-12-17T01:00:00+05:30",
                        "temperature_c": 17.5,
                        "relative_humidity": 73,
                        "source": "sensor_reading",
                        "data_quality": "good",
                    },
                    {
                        "timestamp": "2026-12-17T02:00:00+05:30",
                        "temperature_c": 17.4,
                        "relative_humidity": 74,
                        "source": "sensor_reading",
                        "data_quality": "good",
                    },
                    {
                        "timestamp": "2026-12-17T03:00:00+05:30",
                        "temperature_c": 17.2,
                        "relative_humidity": 74,
                        "surface_temperature_c": 11.8,
                        "elevated_humidity_hours": 9,
                        "source": "sensor_reading",
                        "data_quality": "good",
                    },
                ],
            },
        )
        self.assertEqual(ok_res.status_code, 200)
        ok_data = ok_res.get_json()
        self.assertEqual(ok_data["assessment"]["condensation_risk"]["level"], "critical")

        hist_res = self.client.get("/risk-history/home_001")
        self.assertEqual(hist_res.status_code, 200)
        self.assertEqual(hist_res.get_json()["count"], 2)

    def test_disk_persistence_round_trip(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            store_file = Path(tmpdir) / "store.json"
            app1 = create_app(
                weather_service=self.weather,
                storage_path=store_file,
            )
            c1 = app1.test_client()
            res = c1.post(
                "/profiles",
                json={
                    "profile_id": "home_disk",
                    "property_name": "Disk Test Home",
                    "rooms": [
                        {
                            "room_id": "r1",
                            "room_name": "Study",
                            "room_type": "bedroom",
                            "temperature_c": 19.0,
                            "relative_humidity": 65.0,
                            "surface_temperature_c": None,
                        }
                    ],
                },
            )
            self.assertEqual(res.status_code, 201)

            # Re-open fresh app reading from same store_file
            app2 = create_app(
                weather_service=self.weather,
                storage_path=store_file,
            )
            res2 = app2.test_client().get("/profiles/home_disk")
            self.assertEqual(res2.status_code, 200)
            self.assertEqual(
                res2.get_json()["profile"]["property_name"],
                "Disk Test Home",
            )


if __name__ == "__main__":
    unittest.main()
