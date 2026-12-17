"use client";

import React, {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  useCallback,
} from "react";
import type { TemperatureUnit, UserPreferences } from "@/types";

const STORAGE_KEY = "dewguard_preferences_v1";
const PREFS_EVENT = "dewguard-preferences-change";

const DEFAULT_PREFERENCES: UserPreferences = {
  profileName: "Ananya Verma",
  role: "Agronomy & Property Operations",
  organization: "Greenfield Co-op & Estates",
  email: "ananya.verma@demo-dewguard.local",
  preferredLocationId: "loc-north-valley",
  temperatureUnit: "C",
  notifyCritical: true,
  notifyHigh: true,
  notifyOvernightFrost: true,
  notifyIndoorHumidity: true,
  quietHoursEnabled: false,
  showDemoBanner: true,
  defaultModuleView: "overview",
};

let cachedRaw: string | null = null;
let cachedParsed: UserPreferences = DEFAULT_PREFERENCES;

function getPreferencesSnapshot(): UserPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_PREFERENCES;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    cachedParsed = { ...DEFAULT_PREFERENCES, ...parsed };
    return cachedParsed;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function getServerSnapshot(): UserPreferences {
  return DEFAULT_PREFERENCES;
}

function subscribePreferences(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(PREFS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PREFS_EVENT, handler);
  };
}

interface PreferencesContextValue {
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setTemperatureUnit: (unit: TemperatureUnit) => void;
  resetPreferences: () => void;
  acknowledgedAlertIds: string[];
  toggleAcknowledgeAlert: (id: string) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const preferences = useSyncExternalStore(
    subscribePreferences,
    getPreferencesSnapshot,
    getServerSnapshot
  );

  const [acknowledgedAlertIds, setAcknowledgedAlertIds] = useState<string[]>([
    "alert-05",
  ]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    const current = getPreferencesSnapshot();
    const next = { ...current, ...patch };
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRaw = serialized;
      cachedParsed = next;
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const setTemperatureUnit = useCallback(
    (unit: TemperatureUnit) => {
      updatePreferences({ temperatureUnit: unit });
    },
    [updatePreferences]
  );

  const resetPreferences = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRaw = null;
      cachedParsed = DEFAULT_PREFERENCES;
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore
    }
  }, []);

  const toggleAcknowledgeAlert = useCallback((id: string) => {
    setAcknowledgedAlertIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        updatePreferences,
        setTemperatureUnit,
        resetPreferences,
        acknowledgedAlertIds,
        toggleAcknowledgeAlert,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return ctx;
}
