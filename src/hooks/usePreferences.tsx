"use client";

import React, {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  useCallback,
} from "react";
import type { OperatorProfile, TemperatureUnit, UserPreferences } from "@/types";

const STORAGE_KEY = "dewguard_preferences_v1";
const PROFILES_STORAGE_KEY = "dewguard_operator_profiles_v1";
const PREFS_EVENT = "dewguard-preferences-change";

export const MOCK_OPERATOR_PROFILE: OperatorProfile = {
  id: "demo-ananya",
  profileName: "Ananya Verma",
  role: "Agronomy & Property Operations",
  organization: "Greenfield Co-op & Estates",
  email: "ananya.verma@demo-dewguard.local",
  isDemo: true,
};

const DEFAULT_PREFERENCES: UserPreferences = {
  profileName: MOCK_OPERATOR_PROFILE.profileName,
  role: MOCK_OPERATOR_PROFILE.role,
  organization: MOCK_OPERATOR_PROFILE.organization,
  email: MOCK_OPERATOR_PROFILE.email,
  preferredLocationId: "loc-north-valley",
  customLocation: null,
  temperatureUnit: "C",
  notifyCritical: true,
  notifyHigh: true,
  notifyOvernightFrost: true,
  notifyIndoorHumidity: true,
  quietHoursEnabled: false,
  showDemoBanner: true,
  defaultModuleView: "overview",
};

interface StoredProfilesState {
  activeProfileId: string;
  customProfiles: OperatorProfile[];
}

const DEFAULT_PROFILES_STATE: StoredProfilesState = {
  activeProfileId: MOCK_OPERATOR_PROFILE.id,
  customProfiles: [],
};

let cachedRaw: string | null = null;
let cachedParsed: UserPreferences = DEFAULT_PREFERENCES;
let cachedProfilesRaw: string | null = null;
let cachedProfilesParsed: StoredProfilesState = DEFAULT_PROFILES_STATE;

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

function getProfilesSnapshot(): StoredProfilesState {
  if (typeof window === "undefined") {
    return DEFAULT_PROFILES_STATE;
  }
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw === cachedProfilesRaw) {
      return cachedProfilesParsed;
    }
    cachedProfilesRaw = raw;
    if (!raw) {
      cachedProfilesParsed = DEFAULT_PROFILES_STATE;
      return cachedProfilesParsed;
    }
    const parsed = JSON.parse(raw) as Partial<StoredProfilesState>;
    const customProfiles = Array.isArray(parsed.customProfiles)
      ? parsed.customProfiles.filter(
          (item): item is OperatorProfile =>
            typeof item === "object" &&
            item !== null &&
            typeof item.id === "string" &&
            typeof item.profileName === "string" &&
            item.id !== MOCK_OPERATOR_PROFILE.id
        )
      : [];
    const requestedId =
      typeof parsed.activeProfileId === "string"
        ? parsed.activeProfileId
        : MOCK_OPERATOR_PROFILE.id;
    const validActive =
      requestedId === MOCK_OPERATOR_PROFILE.id ||
      customProfiles.some((p) => p.id === requestedId)
        ? requestedId
        : MOCK_OPERATOR_PROFILE.id;
    cachedProfilesParsed = {
      activeProfileId: validActive,
      customProfiles,
    };
    return cachedProfilesParsed;
  } catch {
    return DEFAULT_PROFILES_STATE;
  }
}

function getProfilesServerSnapshot(): StoredProfilesState {
  return DEFAULT_PROFILES_STATE;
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
  operatorProfiles: OperatorProfile[];
  activeOperatorProfile: OperatorProfile;
  selectOperatorProfile: (id: string) => void;
  createOperatorProfile: (
    input: Omit<OperatorProfile, "id" | "isDemo">
  ) => OperatorProfile;
  deleteOperatorProfile: (id: string) => void;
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
  const profilesState = useSyncExternalStore(
    subscribePreferences,
    getProfilesSnapshot,
    getProfilesServerSnapshot
  );

  const operatorProfiles: OperatorProfile[] = [
    MOCK_OPERATOR_PROFILE,
    ...profilesState.customProfiles,
  ];
  const activeOperatorProfile =
    operatorProfiles.find((p) => p.id === profilesState.activeProfileId) ??
    MOCK_OPERATOR_PROFILE;

  const [acknowledgedAlertIds, setAcknowledgedAlertIds] = useState<string[]>([
    "alert-05",
  ]);

  const persistProfilesState = useCallback((next: StoredProfilesState) => {
    try {
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(PROFILES_STORAGE_KEY, serialized);
      cachedProfilesRaw = serialized;
      cachedProfilesParsed = next;
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      const current = getPreferencesSnapshot();
      const next = { ...current, ...patch };
      try {
        const serialized = JSON.stringify(next);
        window.localStorage.setItem(STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedParsed = next;

        const currentProfiles = getProfilesSnapshot();
        if (currentProfiles.activeProfileId !== MOCK_OPERATOR_PROFILE.id) {
          const updatedCustom = currentProfiles.customProfiles.map((prof) =>
            prof.id === currentProfiles.activeProfileId
              ? {
                  ...prof,
                  profileName: next.profileName,
                  role: next.role,
                  organization: next.organization,
                  email: next.email,
                }
              : prof
          );
          const nextProfilesState: StoredProfilesState = {
            ...currentProfiles,
            customProfiles: updatedCustom,
          };
          const serializedProfiles = JSON.stringify(nextProfilesState);
          window.localStorage.setItem(PROFILES_STORAGE_KEY, serializedProfiles);
          cachedProfilesRaw = serializedProfiles;
          cachedProfilesParsed = nextProfilesState;
        }

        window.dispatchEvent(new Event(PREFS_EVENT));
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const selectOperatorProfile = useCallback(
    (id: string) => {
      const currentProfiles = getProfilesSnapshot();
      const all = [MOCK_OPERATOR_PROFILE, ...currentProfiles.customProfiles];
      const chosen = all.find((p) => p.id === id) ?? MOCK_OPERATOR_PROFILE;
      persistProfilesState({
        activeProfileId: chosen.id,
        customProfiles: currentProfiles.customProfiles,
      });
      const currentPrefs = getPreferencesSnapshot();
      const nextPrefs: UserPreferences = {
        ...currentPrefs,
        profileName: chosen.profileName,
        role: chosen.role,
        organization: chosen.organization,
        email: chosen.email,
      };
      try {
        const serialized = JSON.stringify(nextPrefs);
        window.localStorage.setItem(STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedParsed = nextPrefs;
        window.dispatchEvent(new Event(PREFS_EVENT));
      } catch {
        // Ignore
      }
    },
    [persistProfilesState]
  );

  const createOperatorProfile = useCallback(
    (input: Omit<OperatorProfile, "id" | "isDemo">): OperatorProfile => {
      const currentProfiles = getProfilesSnapshot();
      const created: OperatorProfile = {
        id: `user-${Date.now()}`,
        profileName: input.profileName.trim(),
        role: input.role.trim() || "Farm & Property Operator",
        organization: input.organization.trim() || "Independent Holding",
        email: input.email.trim(),
        isDemo: false,
      };
      persistProfilesState({
        activeProfileId: created.id,
        customProfiles: [...currentProfiles.customProfiles, created],
      });
      const currentPrefs = getPreferencesSnapshot();
      const nextPrefs: UserPreferences = {
        ...currentPrefs,
        profileName: created.profileName,
        role: created.role,
        organization: created.organization,
        email: created.email,
      };
      try {
        const serialized = JSON.stringify(nextPrefs);
        window.localStorage.setItem(STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedParsed = nextPrefs;
        window.dispatchEvent(new Event(PREFS_EVENT));
      } catch {
        // Ignore
      }
      return created;
    },
    [persistProfilesState]
  );

  const deleteOperatorProfile = useCallback(
    (id: string) => {
      if (id === MOCK_OPERATOR_PROFILE.id) return;
      const currentProfiles = getProfilesSnapshot();
      const remaining = currentProfiles.customProfiles.filter((p) => p.id !== id);
      const nextActiveId =
        currentProfiles.activeProfileId === id
          ? MOCK_OPERATOR_PROFILE.id
          : currentProfiles.activeProfileId;
      persistProfilesState({
        activeProfileId: nextActiveId,
        customProfiles: remaining,
      });
      if (currentProfiles.activeProfileId === id) {
        const currentPrefs = getPreferencesSnapshot();
        const fallbackPrefs: UserPreferences = {
          ...currentPrefs,
          profileName: MOCK_OPERATOR_PROFILE.profileName,
          role: MOCK_OPERATOR_PROFILE.role,
          organization: MOCK_OPERATOR_PROFILE.organization,
          email: MOCK_OPERATOR_PROFILE.email,
        };
        try {
          const serialized = JSON.stringify(fallbackPrefs);
          window.localStorage.setItem(STORAGE_KEY, serialized);
          cachedRaw = serialized;
          cachedParsed = fallbackPrefs;
        } catch {
          // Ignore
        }
      }
      window.dispatchEvent(new Event(PREFS_EVENT));
    },
    [persistProfilesState]
  );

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
      const currentProfiles = getProfilesSnapshot();
      persistProfilesState({
        activeProfileId: MOCK_OPERATOR_PROFILE.id,
        customProfiles: currentProfiles.customProfiles,
      });
      window.dispatchEvent(new Event(PREFS_EVENT));
    } catch {
      // Ignore
    }
  }, [persistProfilesState]);

  const toggleAcknowledgeAlert = useCallback((id: string) => {
    setAcknowledgedAlertIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        operatorProfiles,
        activeOperatorProfile,
        selectOperatorProfile,
        createOperatorProfile,
        deleteOperatorProfile,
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
