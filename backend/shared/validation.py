"""Shared environmental bounds and unit conversion helpers."""

from __future__ import annotations

from datetime import datetime, timezone

OUTDOOR_TEMP_MIN_C = -60.0
OUTDOOR_TEMP_MAX_C = 60.0
INDOOR_TEMP_MIN_C = -20.0
INDOOR_TEMP_MAX_C = 60.0
DEW_POINT_MIN_C = -80.0
DEW_POINT_MAX_C = 60.0
HUMIDITY_MIN_PCT = 0.0
HUMIDITY_MAX_PCT = 100.0
LAT_MIN = -90.0
LAT_MAX = 90.0
LON_MIN = -180.0
LON_MAX = 180.0
WIND_MAX_KMH = 250.0


def celsius_to_fahrenheit(temp_c: float) -> float:
    """Convert degrees Celsius to Fahrenheit rounded to 2 decimals."""
    return round((temp_c * 9.0 / 5.0) + 32.0, 2)


def fahrenheit_to_celsius(temp_f: float) -> float:
    """Convert degrees Fahrenheit to Celsius rounded to 2 decimals."""
    return round((temp_f - 32.0) * 5.0 / 9.0, 2)


def validate_outdoor_temp_c(value: float) -> float:
    """Ensure outdoor air temperature is within realistic meteorological bounds."""
    if not (OUTDOOR_TEMP_MIN_C <= value <= OUTDOOR_TEMP_MAX_C):
        raise ValueError(
            f"Outdoor temperature {value}°C outside valid range "
            f"[{OUTDOOR_TEMP_MIN_C}, {OUTDOOR_TEMP_MAX_C}]."
        )
    return value


def validate_indoor_temp_c(value: float) -> float:
    """Ensure indoor air temperature is within realistic building bounds."""
    if not (INDOOR_TEMP_MIN_C <= value <= INDOOR_TEMP_MAX_C):
        raise ValueError(
            f"Indoor temperature {value}°C outside valid range "
            f"[{INDOOR_TEMP_MIN_C}, {INDOOR_TEMP_MAX_C}]."
        )
    return value


def validate_humidity_pct(value: float) -> float:
    """Ensure relative humidity falls within 0-100%."""
    if not (HUMIDITY_MIN_PCT <= value <= HUMIDITY_MAX_PCT):
        raise ValueError(
            f"Relative humidity {value}% must be between "
            f"{HUMIDITY_MIN_PCT}% and {HUMIDITY_MAX_PCT}%."
        )
    return value


def validate_coordinates(latitude: float, longitude: float) -> tuple[float, float]:
    """Validate geographic coordinates in decimal degrees."""
    if not (LAT_MIN <= latitude <= LAT_MAX):
        raise ValueError(f"Latitude {latitude} must be between -90 and 90.")
    if not (LON_MIN <= longitude <= LON_MAX):
        raise ValueError(f"Longitude {longitude} must be between -180 and 180.")
    return latitude, longitude


def ensure_timezone_aware(dt: datetime) -> datetime:
    """Normalize naive datetimes to UTC so all timestamps preserve timezone context."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt
