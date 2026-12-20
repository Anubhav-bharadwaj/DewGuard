"use client";

import { useState } from "react";
import { MapPin, Navigation, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  searchLocationByName,
  type GeocodingPlace,
} from "@/lib/geocoding";

interface LocationLookupWidgetProps {
  onSelectCoordinates: (coords: {
    latitude: number;
    longitude: number;
    label: string;
    region: string;
  }) => void;
  placeholder?: string;
}

export function LocationLookupWidget({
  onSelectCoordinates,
  placeholder = "Search city or town (e.g. Pune, Bengaluru, Lucknow)",
}: LocationLookupWidgetProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeocodingPlace[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setErrorMessage("Enter at least 2 characters to search a city or town.");
      setResults([]);
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setSearching(true);
    try {
      const places = await searchLocationByName(trimmed);
      setResults(places);
      if (places.length === 0) {
        setStatusMessage("No matching places found. Try a nearby city or enter coordinates below.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not look up location."
      );
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErrorMessage("Browser geolocation is unavailable in this environment.");
      return;
    }
    setErrorMessage(null);
    setStatusMessage("Requesting current GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        setResults([]);
        setStatusMessage(`Detected ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`);
        onSelectCoordinates({
          latitude: lat,
          longitude: lon,
          label: `My Location (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
          region: `GPS (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
        });
      },
      () => {
        setStatusMessage(null);
        setErrorMessage(
          "Location permission declined. Search by city name or enter coordinates manually."
        );
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            className="h-3.5 w-3.5 text-[#53635A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder={placeholder}
            aria-label="Search city or town"
            className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white pl-8 pr-3 text-xs text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
          />
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={searching}
            onClick={() => void handleSearch()}
            className="h-9"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            {searching ? "Searching..." : "Find"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUseGps}
            className="h-9"
          >
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
            Use My Location
          </Button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="rounded-xl border border-[#CBD7CD] bg-white divide-y divide-[#EEF3EE] overflow-hidden">
          {results.map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => {
                onSelectCoordinates({
                  latitude: place.latitude,
                  longitude: place.longitude,
                  label: place.label,
                  region: place.admin1
                    ? `${place.name}, ${place.admin1}`
                    : place.label,
                });
                setResults([]);
                setQuery(place.label);
                setStatusMessage(
                  `Selected ${place.label} (${place.latitude.toFixed(
                    4
                  )}°, ${place.longitude.toFixed(4)}°)`
                );
              }}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:bg-[#EDF5EF] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 font-medium text-[#17251D]">
                <MapPin className="h-3.5 w-3.5 text-[#238B57] shrink-0" />
                {place.label}
              </span>
              <span className="font-mono text-[11px] text-[#53635A] shrink-0">
                {place.latitude.toFixed(2)}°, {place.longitude.toFixed(2)}°
              </span>
            </button>
          ))}
        </div>
      )}

      {errorMessage && (
        <p className="text-[11px] font-medium text-[#9B1C1C]">
          {errorMessage}
        </p>
      )}
      {statusMessage && !errorMessage && (
        <p className="text-[11px] font-medium text-[#123B2A]">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
