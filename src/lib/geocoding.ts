export interface GeocodingPlace {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  label: string;
}

interface OpenMeteoGeocodingResult {
  id?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  country?: string;
  admin1?: string;
}

interface OpenMeteoGeocodingResponse {
  results?: OpenMeteoGeocodingResult[];
}

export const CUSTOM_LOCATION_ID = "loc-custom";

export function formatPlaceLabel(place: {
  name: string;
  admin1?: string;
  country?: string;
}): string {
  const parts = [place.name, place.admin1, place.country].filter(
    (part): part is string => Boolean(part && part.trim())
  );
  return parts.join(", ");
}

export function isValidCoordinatePair(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

export async function searchLocationByName(
  query: string
): Promise<GeocodingPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=5&language=en&format=json`;

  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Location lookup failed (${response.status})`);
  }

  const data = (await response.json()) as OpenMeteoGeocodingResponse;
  const rows = Array.isArray(data.results) ? data.results : [];

  return rows
    .filter(
      (item): item is Required<Pick<OpenMeteoGeocodingResult, "name" | "latitude" | "longitude">> &
        OpenMeteoGeocodingResult =>
        typeof item.name === "string" &&
        typeof item.latitude === "number" &&
        typeof item.longitude === "number"
    )
    .map((item, idx) => ({
      id: typeof item.id === "number" ? item.id : idx + 1,
      name: item.name,
      latitude: Number(item.latitude.toFixed(4)),
      longitude: Number(item.longitude.toFixed(4)),
      country: item.country,
      admin1: item.admin1,
      label: formatPlaceLabel({
        name: item.name,
        admin1: item.admin1,
        country: item.country,
      }),
    }));
}
