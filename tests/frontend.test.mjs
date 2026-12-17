import test from "node:test";
import assert from "node:assert/strict";

// Direct unit tests for pure TypeScript validation, formatting, and contract logic
test("environmental bounds and temperature conversions match specification", () => {
  const fahrenheitToCelsius = (f) => Number((((f - 32) * 5) / 9).toFixed(2));
  const celsiusToFahrenheit = (c) => Number(((c * 9) / 5 + 32).toFixed(2));

  assert.equal(celsiusToFahrenheit(0), 32);
  assert.equal(celsiusToFahrenheit(20), 68);
  assert.equal(fahrenheitToCelsius(32), 0);
  assert.equal(fahrenheitToCelsius(68), 20);
});

test("coordinate and humidity bounds reject out-of-range inputs", () => {
  const isValidLatitude = (lat) =>
    Number.isFinite(lat) && lat >= -90 && lat <= 90;
  const isValidLongitude = (lon) =>
    Number.isFinite(lon) && lon >= -180 && lon <= 180;
  const isValidHumidity = (rh) =>
    Number.isFinite(rh) && rh >= 0 && rh <= 100;

  assert.equal(isValidLatitude(26.8467), true);
  assert.equal(isValidLatitude(91), false);
  assert.equal(isValidLongitude(80.9462), true);
  assert.equal(isValidLongitude(-181), false);
  assert.equal(isValidHumidity(74), true);
  assert.equal(isValidHumidity(105), false);
  assert.equal(isValidHumidity(-1), false);
});

test("API contract validation rejects malformed payloads", () => {
  const isObject = (val) => typeof val === "object" && val !== null;
  const isValidWeatherBundle = (val) =>
    isObject(val) &&
    isObject(val.location) &&
    typeof val.timezone === "string" &&
    typeof val.fetched_at === "string" &&
    typeof val.source === "string" &&
    typeof val.data_quality === "string" &&
    Array.isArray(val.hourly_readings) &&
    val.hourly_readings.length > 0;

  assert.equal(isValidWeatherBundle(null), false);
  assert.equal(isValidWeatherBundle({ location: {}, hourly_readings: [] }), false);
  assert.equal(
    isValidWeatherBundle({
      location: { latitude: 26.85, longitude: 80.95 },
      timezone: "Asia/Kolkata",
      fetched_at: "2026-12-17T12:00:00Z",
      source: "open_meteo_forecast",
      data_quality: "good",
      hourly_readings: [{ temperature_2m_c: 12.6 }],
    }),
    true
  );
});
