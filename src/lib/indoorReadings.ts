import { useSyncExternalStore } from "react";
import type { HourlyEnvironmentalPoint } from "@/types";

const STORAGE_KEY = "dewguard_indoor_readings_v1";
const READINGS_EVENT = "dewguard-indoor-readings-change";
const MAX_READINGS_PER_ROOM = 48;
const EMPTY_READINGS: LoggedIndoorReading[] = [];
const EMPTY_MAP: StoredReadingsMap = {};

export interface LoggedIndoorReading {
  timestampIso: string;
  timeLabel: string;
  temperatureC: number;
  relativeHumidity: number;
  dewPointC: number;
  surfaceTempC: number | null;
  source: "manual_entry" | "sensor_reading";
}

type StoredReadingsMap = Record<string, LoggedIndoorReading[]>;

let cachedRaw: string | null = null;
let cachedMap: StoredReadingsMap = {};

function readAllRoomReadings(): StoredReadingsMap {
  if (typeof window === "undefined") {
    return cachedMap;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedMap;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedMap = {};
      return cachedMap;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) {
      cachedMap = {};
      return cachedMap;
    }
    cachedMap = parsed as StoredReadingsMap;
    return cachedMap;
  } catch {
    return cachedMap;
  }
}

function writeAllRoomReadings(map: StoredReadingsMap): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const serialized = JSON.stringify(map);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedMap = map;
    window.dispatchEvent(new Event(READINGS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function subscribeReadings(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => listener();
  window.addEventListener("storage", handler);
  window.addEventListener(READINGS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(READINGS_EVENT, handler);
  };
}

export function useRoomReadings(roomId: string): LoggedIndoorReading[] {
  const map = useSyncExternalStore(
    subscribeReadings,
    readAllRoomReadings,
    () => EMPTY_MAP
  );
  return map[roomId] ?? EMPTY_READINGS;
}

export function formatLocalTimeLabel(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function loadRoomReadings(roomId: string): LoggedIndoorReading[] {
  const map = readAllRoomReadings();
  const rows = map[roomId];
  return Array.isArray(rows) ? rows : [];
}

export function appendRoomReading(
  roomId: string,
  reading: LoggedIndoorReading
): LoggedIndoorReading[] {
  const map = { ...readAllRoomReadings() };
  const existing = Array.isArray(map[roomId]) ? map[roomId] : [];
  const next = [...existing, reading].slice(-MAX_READINGS_PER_ROOM);
  map[roomId] = next;
  writeAllRoomReadings(map);
  return next;
}

export function clearRoomReadings(roomId: string): void {
  const map = { ...readAllRoomReadings() };
  if (roomId in map) {
    delete map[roomId];
    writeAllRoomReadings(map);
  }
}

export function toIndoorChartPoints(
  readings: LoggedIndoorReading[]
): HourlyEnvironmentalPoint[] {
  return readings.map((item) => ({
    time: item.timeLabel,
    temperatureC: Number(item.temperatureC.toFixed(1)),
    dewPointC: Number(item.dewPointC.toFixed(1)),
    humidity: Math.round(item.relativeHumidity),
  }));
}
