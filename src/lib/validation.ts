/**
 * Shared environmental range and unit validation helpers matching
 * `backend/shared/validation.py`.
 */

export const ENV_BOUNDS = {
  OUTDOOR_TEMP_MIN_C: -60,
  OUTDOOR_TEMP_MAX_C: 60,
  INDOOR_TEMP_MIN_C: -20,
  INDOOR_TEMP_MAX_C: 60,
  HUMIDITY_MIN_PCT: 0,
  HUMIDITY_MAX_PCT: 100,
  LAT_MIN: -90,
  LAT_MAX: 90,
  LON_MIN: -180,
  LON_MAX: 180,
  WIND_MAX_KMH: 250,
} as const;

export function isValidLatitude(lat: number): boolean {
  return Number.isFinite(lat) && lat >= ENV_BOUNDS.LAT_MIN && lat <= ENV_BOUNDS.LAT_MAX;
}

export function isValidLongitude(lon: number): boolean {
  return Number.isFinite(lon) && lon >= ENV_BOUNDS.LON_MIN && lon <= ENV_BOUNDS.LON_MAX;
}

export function isValidHumidity(rh: number): boolean {
  return (
    Number.isFinite(rh) &&
    rh >= ENV_BOUNDS.HUMIDITY_MIN_PCT &&
    rh <= ENV_BOUNDS.HUMIDITY_MAX_PCT
  );
}

export function isValidOutdoorTempC(tempC: number): boolean {
  return (
    Number.isFinite(tempC) &&
    tempC >= ENV_BOUNDS.OUTDOOR_TEMP_MIN_C &&
    tempC <= ENV_BOUNDS.OUTDOOR_TEMP_MAX_C
  );
}

export function isValidIndoorTempC(tempC: number): boolean {
  return (
    Number.isFinite(tempC) &&
    tempC >= ENV_BOUNDS.INDOOR_TEMP_MIN_C &&
    tempC <= ENV_BOUNDS.INDOOR_TEMP_MAX_C
  );
}

export function fahrenheitToCelsius(tempF: number): number {
  return Number((((tempF - 32) * 5) / 9).toFixed(2));
}

export function celsiusToFahrenheit(tempC: number): number {
  return Number(((tempC * 9) / 5 + 32).toFixed(2));
}
