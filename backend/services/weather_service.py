"""Open-Meteo hourly forecast integration with validation, missing-data preservation, and TTL caching."""

from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

import httpx
from pydantic import ValidationError

from backend.shared.schemas import (
    DataQualityLevel,
    GeoLocation,
    OutdoorEnvironmentalReading,
    WeatherForecastBundle,
)
from backend.shared.validation import validate_coordinates

OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

HOURLY_VARIABLES: tuple[str, ...] = (
    "temperature_2m",
    "relative_humidity_2m",
    "dew_point_2m",
    "wind_speed_10m",
    "cloud_cover",
    "precipitation",
    "soil_temperature_0cm",
)

OPTIONAL_VARIABLES: tuple[str, ...] = (
    "dew_point_2m",
    "wind_speed_10m",
    "cloud_cover",
    "precipitation",
    "soil_temperature_0cm",
)


class WeatherServiceError(Exception):
    """Raised when the upstream weather API fails or returns invalid data."""

    def __init__(
        self,
        message: str,
        code: str = "WEATHER_API_ERROR",
        status_code: int = 502,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class OpenMeteoWeatherService:
    """Fetches, validates, normalizes, and caches hourly forecasts from Open-Meteo."""

    def __init__(
        self,
        *,
        base_url: str = OPEN_METEO_FORECAST_URL,
        timeout_seconds: float = 10.0,
        cache_ttl_seconds: int = 600,
        client_factory: Callable[[], httpx.Client] | None = None,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self.base_url = base_url
        self.timeout_seconds = timeout_seconds
        self.cache_ttl_seconds = cache_ttl_seconds
        self._client_factory = client_factory
        self._clock = clock or time.monotonic
        self._cache: dict[tuple[float, float, int], tuple[float, WeatherForecastBundle]] = {}

    def _build_client(self) -> httpx.Client:
        if self._client_factory is not None:
            return self._client_factory()
        return httpx.Client(timeout=self.timeout_seconds)

    def fetch_hourly_forecast(
        self,
        location: GeoLocation,
        *,
        forecast_days: int = 2,
        bypass_cache: bool = False,
    ) -> WeatherForecastBundle:
        """Fetch and validate hourly Open-Meteo forecast for a geographic location.

        Never substitutes mock data when an API call or validation fails.
        """
        lat, lon = validate_coordinates(location.latitude, location.longitude)
        if not (1 <= forecast_days <= 7):
            raise WeatherServiceError(
                "forecast_days must be between 1 and 7.",
                code="INVALID_FORECAST_DAYS",
                status_code=400,
            )

        cache_key = (round(lat, 3), round(lon, 3), forecast_days)
        now_mono = self._clock()

        if not bypass_cache and cache_key in self._cache:
            cached_at, cached_bundle = self._cache[cache_key]
            if (now_mono - cached_at) < self.cache_ttl_seconds:
                return cached_bundle.model_copy(update={"cached": True})

        params: dict[str, str | int | float] = {
            "latitude": lat,
            "longitude": lon,
            "hourly": ",".join(HOURLY_VARIABLES),
            "forecast_days": forecast_days,
            "timezone": "auto",
        }

        try:
            with self._build_client() as client:
                response = client.get(self.base_url, params=params)
        except httpx.TimeoutException as exc:
            raise WeatherServiceError(
                "Timed out waiting for Open-Meteo weather response.",
                code="WEATHER_TIMEOUT",
                status_code=504,
            ) from exc
        except httpx.HTTPError as exc:
            raise WeatherServiceError(
                f"Network error contacting Open-Meteo: {exc}",
                code="WEATHER_NETWORK_ERROR",
                status_code=502,
            ) from exc

        if response.status_code != 200:
            raise WeatherServiceError(
                f"Open-Meteo returned HTTP {response.status_code}.",
                code="WEATHER_UPSTREAM_STATUS",
                status_code=502,
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise WeatherServiceError(
                "Open-Meteo returned invalid JSON.",
                code="WEATHER_INVALID_JSON",
                status_code=502,
            ) from exc

        bundle = self._parse_and_validate_payload(payload, location)
        self._cache[cache_key] = (now_mono, bundle)
        return bundle

    def _parse_and_validate_payload(
        self,
        payload: Any,
        location: GeoLocation,
    ) -> WeatherForecastBundle:
        if not isinstance(payload, dict):
            raise WeatherServiceError(
                "Unexpected Open-Meteo payload format.",
                code="WEATHER_SCHEMA_ERROR",
            )

        if payload.get("error"):
            reason = str(payload.get("reason") or "Unknown Open-Meteo API error")
            raise WeatherServiceError(
                f"Open-Meteo rejected request: {reason}",
                code="WEATHER_API_REJECTED",
            )

        hourly = payload.get("hourly")
        if not isinstance(hourly, dict):
            raise WeatherServiceError(
                "Missing 'hourly' block in Open-Meteo response.",
                code="WEATHER_MISSING_HOURLY",
            )

        times = hourly.get("time")
        if not isinstance(times, list) or len(times) == 0:
            raise WeatherServiceError(
                "Open-Meteo response contained no hourly timestamps.",
                code="WEATHER_MISSING_TIMESTAMPS",
            )

        temps = hourly.get("temperature_2m")
        humidities = hourly.get("relative_humidity_2m")
        if (
            not isinstance(temps, list)
            or not isinstance(humidities, list)
            or len(temps) != len(times)
            or len(humidities) != len(times)
        ):
            raise WeatherServiceError(
                "Core temperature_2m or relative_humidity_2m arrays missing or misaligned.",
                code="WEATHER_CORE_SERIES_INVALID",
            )

        tz_name = str(payload.get("timezone") or "UTC")
        raw_offset = payload.get("utc_offset_seconds", 0)
        offset_seconds = int(raw_offset) if isinstance(raw_offset, (int, float)) else 0
        tz_info = timezone(timedelta(seconds=offset_seconds))

        missing_variables: list[str] = []
        optional_series: dict[str, list[Any] | None] = {}
        for var_name in OPTIONAL_VARIABLES:
            series = hourly.get(var_name)
            if not isinstance(series, list) or len(series) != len(times):
                missing_variables.append(var_name)
                optional_series[var_name] = None
            else:
                if all(item is None for item in series):
                    missing_variables.append(var_name)
                optional_series[var_name] = series

        readings: list[OutdoorEnvironmentalReading] = []
        partial_gaps = False

        for idx, raw_time in enumerate(times):
            raw_temp = temps[idx]
            raw_rh = humidities[idx]
            if raw_temp is None or raw_rh is None:
                partial_gaps = True
                continue

            parsed_ts = _parse_open_meteo_timestamp(str(raw_time), tz_info)

            dew_val = _get_float_at(optional_series["dew_point_2m"], idx)
            wind_val = _get_float_at(optional_series["wind_speed_10m"], idx)
            cloud_val = _get_float_at(optional_series["cloud_cover"], idx)
            precip_val = _get_float_at(optional_series["precipitation"], idx)
            soil_val = _get_float_at(optional_series["soil_temperature_0cm"], idx)

            if any(
                v is None
                for v in (dew_val, wind_val, cloud_val, precip_val, soil_val)
            ):
                partial_gaps = True

            row_quality: DataQualityLevel = (
                "partial" if (missing_variables or partial_gaps) else "good"
            )

            try:
                reading = OutdoorEnvironmentalReading(
                    timestamp=parsed_ts,
                    temperature_2m_c=float(raw_temp),
                    relative_humidity_2m=float(raw_rh),
                    dew_point_2m_c=dew_val,
                    wind_speed_10m_kmh=wind_val,
                    cloud_cover_pct=cloud_val,
                    precipitation_mm=precip_val,
                    soil_temperature_0cm_c=soil_val,
                    source="open_meteo_forecast",
                    data_quality=row_quality,
                )
            except (TypeError, ValueError, ValidationError) as exc:
                raise WeatherServiceError(
                    f"Invalid environmental reading at index {idx}: {exc}",
                    code="WEATHER_READING_INVALID",
                ) from exc

            readings.append(reading)

        if not readings:
            raise WeatherServiceError(
                "All hourly temperature/humidity entries were null.",
                code="WEATHER_EMPTY_SERIES",
            )

        bundle_quality: DataQualityLevel = (
            "partial" if (missing_variables or partial_gaps) else "good"
        )

        return WeatherForecastBundle(
            location=location,
            timezone=tz_name,
            utc_offset_seconds=offset_seconds,
            fetched_at=datetime.now(timezone.utc),
            source="open_meteo_forecast",
            data_quality=bundle_quality,
            missing_variables=missing_variables,
            cached=False,
            hourly_readings=readings,
        )


def _get_float_at(series: list[Any] | None, index: int) -> float | None:
    if series is None:
        return None
    val = series[index]
    if val is None:
        return None
    return float(val)


def _parse_open_meteo_timestamp(raw_ts: str, tz_info: timezone) -> datetime:
    try:
        dt = datetime.fromisoformat(raw_ts)
    except ValueError as exc:
        raise WeatherServiceError(
            f"Unparseable Open-Meteo timestamp: {raw_ts}",
            code="WEATHER_TIMESTAMP_INVALID",
        ) from exc
    if dt.tzinfo is None:
        return dt.replace(tzinfo=tz_info)
    return dt


def fetch_hourly_forecast_stub(
    location: GeoLocation,
) -> list[OutdoorEnvironmentalReading]:
    """Convenience wrapper preserving Phase 3 signature for single-call usage."""
    service = OpenMeteoWeatherService()
    return service.fetch_hourly_forecast(location).hourly_readings
