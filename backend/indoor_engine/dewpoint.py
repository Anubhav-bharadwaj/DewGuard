"""Indoor dew-point calculation using the Magnus-Tetens approximation."""

from __future__ import annotations

import math

from backend.shared.schemas import IndoorEnvironmentalReading

# Standard Magnus-Tetens coefficients over liquid water (0°C to 60°C)
MAGNUS_A = 17.625
MAGNUS_B_C = 243.04


def calculate_dew_point_c(
    temperature_c: float,
    relative_humidity: float,
) -> float:
    """Estimate indoor dew point in °C from air temperature and relative humidity."""
    # Guard against 0% RH where ln(RH/100) is undefined
    clamped_rh = max(1.0, min(100.0, relative_humidity))
    gamma = (
        math.log(clamped_rh / 100.0)
        + (MAGNUS_A * temperature_c) / (MAGNUS_B_C + temperature_c)
    )
    dew_point = (MAGNUS_B_C * gamma) / (MAGNUS_A - gamma)
    return round(dew_point, 2)


def resolve_indoor_dew_point_c(reading: IndoorEnvironmentalReading) -> float:
    """Return supplied indoor dew point or calculate it from air temp & RH."""
    if reading.dew_point_c is not None:
        return round(reading.dew_point_c, 2)
    return calculate_dew_point_c(reading.temperature_c, reading.relative_humidity)
