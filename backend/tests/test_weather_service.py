"""Unit tests for Phase 4 Open-Meteo weather service integration."""

from __future__ import annotations

import json
import unittest
from datetime import timedelta

import httpx

from backend.services.weather_service import (
    OpenMeteoWeatherService,
    WeatherServiceError,
)
from backend.shared.schemas import GeoLocation


def _make_sample_payload(*, include_soil: bool = True) -> dict[str, object]:
    hourly: dict[str, object] = {
        "time": ["2026-12-17T05:00", "2026-12-17T06:00"],
        "temperature_2m": [6.4, 5.9],
        "relative_humidity_2m": [89, 91],
        "dew_point_2m": [4.7, 4.5],
        "wind_speed_10m": [4.2, 3.8],
        "cloud_cover": [14, 10],
        "precipitation": [0.0, 0.0],
    }
    if include_soil:
        hourly["soil_temperature_0cm"] = [8.2, 7.9]
    return {
        "latitude": 26.8467,
        "longitude": 80.9462,
        "utc_offset_seconds": 19800,
        "timezone": "Asia/Kolkata",
        "hourly": hourly,
    }


class TestOpenMeteoWeatherService(unittest.TestCase):
    def test_fetches_valid_forecast_normalizes_timezone_and_caches(self) -> None:
        call_count = 0

        def handler(request: httpx.Request) -> httpx.Response:
            nonlocal call_count
            call_count += 1
            self.assertIn("temperature_2m", str(request.url))
            self.assertIn("soil_temperature_0cm", str(request.url))
            return httpx.Response(200, json=_make_sample_payload(include_soil=True))

        transport = httpx.MockTransport(handler)
        now = [100.0]

        service = OpenMeteoWeatherService(
            cache_ttl_seconds=600,
            client_factory=lambda: httpx.Client(transport=transport),
            clock=lambda: now[0],
        )
        loc = GeoLocation(latitude=26.8467, longitude=80.9462, region_label="Test Plot")

        first = service.fetch_hourly_forecast(loc)
        self.assertFalse(first.cached)
        self.assertEqual(first.data_quality, "good")
        self.assertEqual(first.missing_variables, [])
        self.assertEqual(first.timezone, "Asia/Kolkata")
        self.assertEqual(
            first.hourly_readings[0].timestamp.utcoffset(),
            timedelta(seconds=19800),
        )
        self.assertEqual(call_count, 1)

        # Second call within TTL hits cache
        now[0] = 250.0
        second = service.fetch_hourly_forecast(loc)
        self.assertTrue(second.cached)
        self.assertEqual(call_count, 1)

        # Expired TTL triggers fresh fetch
        now[0] = 800.0
        third = service.fetch_hourly_forecast(loc)
        self.assertFalse(third.cached)
        self.assertEqual(call_count, 2)

    def test_preserves_missing_optional_soil_temperature(self) -> None:
        transport = httpx.MockTransport(
            lambda _req: httpx.Response(200, json=_make_sample_payload(include_soil=False))
        )
        service = OpenMeteoWeatherService(
            client_factory=lambda: httpx.Client(transport=transport)
        )
        bundle = service.fetch_hourly_forecast(
            GeoLocation(latitude=31.10, longitude=77.17)
        )
        self.assertEqual(bundle.data_quality, "partial")
        self.assertEqual(bundle.missing_variables, ["soil_temperature_0cm"])
        self.assertIsNone(bundle.hourly_readings[0].soil_temperature_0cm_c)

    def test_raises_explicit_error_on_upstream_failure_without_mock_fallback(self) -> None:
        transport = httpx.MockTransport(
            lambda _req: httpx.Response(503, text="Service Unavailable")
        )
        service = OpenMeteoWeatherService(
            client_factory=lambda: httpx.Client(transport=transport)
        )
        with self.assertRaises(WeatherServiceError) as ctx:
            service.fetch_hourly_forecast(GeoLocation(latitude=26.85, longitude=80.95))
        self.assertEqual(ctx.exception.code, "WEATHER_UPSTREAM_STATUS")

    def test_raises_on_malformed_json_or_misaligned_series(self) -> None:
        bad_payload = {
            "hourly": {
                "time": ["2026-12-17T05:00", "2026-12-17T06:00"],
                "temperature_2m": [6.4],  # misaligned length
                "relative_humidity_2m": [89, 90],
            }
        }
        transport = httpx.MockTransport(
            lambda _req: httpx.Response(
                200,
                content=json.dumps(bad_payload).encode("utf-8"),
                headers={"content-type": "application/json"},
            )
        )
        service = OpenMeteoWeatherService(
            client_factory=lambda: httpx.Client(transport=transport)
        )
        with self.assertRaises(WeatherServiceError) as ctx:
            service.fetch_hourly_forecast(GeoLocation(latitude=26.85, longitude=80.95))
        self.assertEqual(ctx.exception.code, "WEATHER_CORE_SERIES_INVALID")


if __name__ == "__main__":
    unittest.main()
