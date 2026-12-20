"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  User,
  UserPlus,
  Trash2,
  MapPin,
  Bell,
  Sliders,
  CheckCircle2,
  RotateCcw,
  Mail,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OVERVIEW_LOCATIONS } from "@/data/mockAlertsData";
import { usePreferences } from "@/hooks/usePreferences";
import {
  fetchStoredProfiles,
  fetchSubscriptionState,
  updateSubscriptionState,
} from "@/lib/api";
import { CUSTOM_LOCATION_ID, isValidCoordinatePair } from "@/lib/geocoding";
import { LocationLookupWidget } from "@/components/shared/LocationLookupWidget";
import type {
  AlertSubscriptionRecordContract,
  FarmProfileContract,
  TemperatureUnit,
  UserPreferences,
} from "@/types";
import { cn } from "@/lib/utils";

function SettingsPageContent() {
  const searchParams = useSearchParams();
  const {
    preferences,
    operatorProfiles,
    activeOperatorProfile,
    selectOperatorProfile,
    createOperatorProfile,
    deleteOperatorProfile,
    updatePreferences,
    resetPreferences,
  } = usePreferences();
  const [draftPatch, setDraftPatch] = useState<Partial<UserPreferences>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const [createFormOverride, setCreateFormOverride] = useState<boolean | null>(
    null
  );
  const showCreateForm =
    createFormOverride ?? searchParams.get("createProfile") === "1";
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("");
  const [newOrg, setNewOrg] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const [subState, setSubState] =
    useState<AlertSubscriptionRecordContract | null>(null);
  const [subEmail, setSubEmail] = useState("");
  const [subRhThreshold, setSubRhThreshold] = useState("70");
  const [subStatusMsg, setSubStatusMsg] = useState<string | null>(null);
  const [subError, setSubError] = useState<string | null>(null);
  const [subBusy, setSubBusy] = useState(false);

  const [savedFarms, setSavedFarms] = useState<FarmProfileContract[]>([]);
  const [customNameOverride, setCustomNameOverride] = useState<string | null>(
    null
  );
  const [customLatOverride, setCustomLatOverride] = useState<string | null>(
    null
  );
  const [customLonOverride, setCustomLonOverride] = useState<string | null>(
    null
  );
  const [customLocError, setCustomLocError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchSubscriptionState().then((res) => {
      if (cancelled || !res.ok) return;
      setSubState(res.data);
      if (res.data.email) setSubEmail(res.data.email);
      setSubRhThreshold(String(res.data.indoor_rh_threshold_pct));
    });
    fetchStoredProfiles().then((res) => {
      if (cancelled || !res.ok) return;
      const farmsOnly = res.data.profiles
        .filter((env) => env.profile_type === "farm")
        .map((env) => env.profile as FarmProfileContract);
      setSavedFarms(farmsOnly);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubscriptionAction = async (
    action: "subscribe" | "confirm" | "unsubscribe"
  ) => {
    setSubError(null);
    setSubStatusMsg(null);
    setSubBusy(true);
    const parsedThreshold = Number.parseFloat(subRhThreshold);
    const res = await updateSubscriptionState({
      action,
      email: subEmail.trim(),
      indoor_rh_threshold_pct:
        Number.isFinite(parsedThreshold) ? parsedThreshold : 70,
    });
    setSubBusy(false);

    if (!res.ok) {
      setSubError(res.error);
      return;
    }
    setSubState(res.data);
    setSubStatusMsg(
      action === "subscribe"
        ? "Subscription requested. Confirm via your SNS confirmation email when AWS SNS is active."
        : action === "confirm"
        ? "Subscription marked as confirmed."
        : "Unsubscribed from email alerts."
    );
  };

  const draft: UserPreferences = { ...preferences, ...draftPatch };
  const setDraft = (next: UserPreferences) => setDraftPatch(next);

  const customNameValue =
    customNameOverride ?? draft.customLocation?.name ?? "";
  const customLatValue =
    customLatOverride ??
    (draft.customLocation ? String(draft.customLocation.latitude) : "");
  const customLonValue =
    customLonOverride ??
    (draft.customLocation ? String(draft.customLocation.longitude) : "");

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    let nextToSave: UserPreferences = { ...draft };

    const hasCustomInputs =
      customNameValue.trim().length > 0 ||
      customLatValue.trim().length > 0 ||
      customLonValue.trim().length > 0;

    if (draft.preferredLocationId === CUSTOM_LOCATION_ID || hasCustomInputs) {
      const parsedLat = Number.parseFloat(customLatValue);
      const parsedLon = Number.parseFloat(customLonValue);

      if (draft.preferredLocationId === CUSTOM_LOCATION_ID) {
        if (!isValidCoordinatePair(parsedLat, parsedLon)) {
          setCustomLocError(
            "Search a city, tap Use My Location, or enter valid coordinates (Lat -90..90, Lon -180..180)."
          );
          return;
        }
        nextToSave = {
          ...nextToSave,
          customLocation: {
            name: customNameValue.trim() || "Custom Default Location",
            latitude: Number(parsedLat.toFixed(4)),
            longitude: Number(parsedLon.toFixed(4)),
          },
        };
      } else if (isValidCoordinatePair(parsedLat, parsedLon)) {
        nextToSave = {
          ...nextToSave,
          customLocation: {
            name: customNameValue.trim() || "Custom Default Location",
            latitude: Number(parsedLat.toFixed(4)),
            longitude: Number(parsedLon.toFixed(4)),
          },
        };
      }
    }

    setCustomLocError(null);
    updatePreferences(nextToSave);
    setDraftPatch({});
    setCustomNameOverride(null);
    setCustomLatOverride(null);
    setCustomLonOverride(null);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleReset = () => {
    resetPreferences();
    setDraftPatch({});
    setCustomNameOverride(null);
    setCustomLatOverride(null);
    setCustomLonOverride(null);
    setCustomLocError(null);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleCreateOperatorProfile = () => {
    if (!newName.trim()) {
      setCreateError("Please enter your full name for the new profile.");
      return;
    }
    setCreateError(null);
    createOperatorProfile({
      profileName: newName.trim(),
      role: newRole.trim() || "Farm & Property Operator",
      organization: newOrg.trim() || "Independent Holding",
      email: newEmail.trim(),
    });
    setDraftPatch({});
    setNewName("");
    setNewRole("");
    setNewOrg("");
    setNewEmail("");
    setCreateFormOverride(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleOpenCreateProfile = () => {
    setCreateError(null);
    setCreateFormOverride(true);
    const section = document.getElementById("operator-profiles");
    section?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <AppShell>
      <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-[#123B2A]">
              Settings &amp; Profiles
            </h2>
            <p className="text-xs text-[#53635A] mt-0.5">
              Manage operator profiles, units, and alert notifications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenCreateProfile}
            >
              <UserPlus className="h-4 w-4 text-[#238B57]" aria-hidden="true" />
              Create Your Own Profile
            </Button>
            <Button type="button" variant="outline" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Defaults
            </Button>
            <Button type="submit" variant="primary">
              Save Preferences
            </Button>
          </div>
        </div>

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-[#238B57]/30 bg-[#B7E4C7]/45 px-4 py-3 text-sm font-medium text-[#123B2A]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#238B57]" aria-hidden="true" />
            <span>
              Preferences saved. Temperature unit and location defaults are
              updated across the dashboard.
            </span>
          </div>
        )}

        {/* Profile Section */}
        <Card id="operator-profiles">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <User className="h-4.5 w-4.5 text-[#238B57]" aria-hidden="true" />
                  <CardTitle>Operator Profiles</CardTitle>
                </div>
                <CardDescription className="mt-1">
                  Keep the built-in mock profile (Ananya Verma) or create and
                  switch to your own operator profile
                </CardDescription>
              </div>
              <Button
                type="button"
                variant={showCreateForm ? "outline" : "primary"}
                size="sm"
                onClick={() => {
                  setCreateError(null);
                  setCreateFormOverride(!showCreateForm);
                }}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {showCreateForm ? "Close Form" : "Create Your Own Profile"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Switch between kept Mock Profile and user-created profiles */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#17251D]">
                Available Profiles (click to switch active profile)
              </p>
              <div className="flex flex-wrap gap-2">
                {operatorProfiles.map((prof) => {
                  const isActive = prof.id === activeOperatorProfile.id;
                  return (
                    <div
                      key={prof.id}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors",
                        isActive
                          ? "border-[#238B57] bg-[#B7E4C7]/35 text-[#123B2A] font-semibold"
                          : "border-[#DCE4DC] bg-[#F7F9F5] text-[#17251D] hover:bg-[#EDF5EF]"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDraftPatch({});
                          selectOperatorProfile(prof.id);
                        }}
                        className="inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>{prof.profileName}</span>
                        <Badge
                          variant={prof.isDemo ? "demo" : "primary"}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {prof.isDemo ? "Mock" : "Custom"}
                        </Badge>
                      </button>
                      {!prof.isDemo && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftPatch({});
                            deleteOperatorProfile(prof.id);
                          }}
                          aria-label={`Delete ${prof.profileName}`}
                          className="text-[#53635A] hover:text-[#E45B5B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {showCreateForm && (
              <div className="rounded-xl border border-[#238B57]/30 bg-[#F7F9F5] p-4 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-[#123B2A]">
                    Create Your Own Profile
                  </p>
                  <p className="text-xs text-[#53635A]">
                    Adds a new local profile while keeping the Ananya Verma mock
                    profile available in the switcher.
                  </p>
                </div>
                {createError && (
                  <p className="text-xs font-medium text-[#E45B5B]">
                    {createError}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="new-profile-name"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Full Name *
                    </label>
                    <input
                      id="new-profile-name"
                      type="text"
                      placeholder="e.g. Anubhav Bharadwaj"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="new-profile-role"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Role
                    </label>
                    <input
                      id="new-profile-role"
                      type="text"
                      placeholder="e.g. Farm Owner & Agronomist"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="new-profile-org"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Farm / Property Organization
                    </label>
                    <input
                      id="new-profile-org"
                      type="text"
                      placeholder="e.g. DewGuard Field Trial"
                      value={newOrg}
                      onChange={(e) => setNewOrg(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="new-profile-email"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Email
                    </label>
                    <input
                      id="new-profile-email"
                      type="email"
                      placeholder="you@example.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={handleCreateOperatorProfile}
                  >
                    Create &amp; Switch to Profile
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={draft.profileName}
                  onChange={(e) =>
                    setDraft({ ...draft, profileName: e.target.value })
                  }
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="profile-role"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Role
                </label>
                <input
                  id="profile-role"
                  type="text"
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="profile-org"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Farm / Property Organization
                </label>
                <input
                  id="profile-org"
                  type="text"
                  value={draft.organization}
                  onChange={(e) =>
                    setDraft({ ...draft, organization: e.target.value })
                  }
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Notification Email (Display)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Preferred Location & Temperature Units */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4.5 w-4.5 text-[#238B57]" aria-hidden="true" />
              <CardTitle>Location &amp; Measurement Units</CardTitle>
            </div>
            <CardDescription>
              Choose a custom city, GPS coordinate, saved DynamoDB farm, or
              demo preset as your default monitoring location
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="preferred-location"
                    className="block text-xs font-medium text-[#17251D]"
                  >
                    Preferred Default Location
                  </label>
                  {draft.preferredLocationId !== CUSTOM_LOCATION_ID && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          preferredLocationId: CUSTOM_LOCATION_ID,
                        })
                      }
                      className="text-[11px] font-medium text-[#238B57] hover:underline cursor-pointer"
                    >
                      + Use custom city / GPS
                    </button>
                  )}
                </div>
                <Select
                  value={draft.preferredLocationId}
                  onValueChange={(val) => {
                    setCustomLocError(null);
                    setDraft({ ...draft, preferredLocationId: val });
                  }}
                >
                  <SelectTrigger id="preferred-location">
                    <SelectValue placeholder="Choose default location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={CUSTOM_LOCATION_ID}>
                      {customNameValue.trim()
                        ? `Custom: ${customNameValue.trim()}`
                        : "Custom Location (City Search / GPS / Coords)"}
                    </SelectItem>
                    {savedFarms.map((farm) => (
                      <SelectItem key={farm.profile_id} value={farm.profile_id}>
                        Saved Farm: {farm.name}
                      </SelectItem>
                    ))}
                    {OVERVIEW_LOCATIONS.map((loc) => (
                      <SelectItem key={loc.id} value={loc.id}>
                        Demo: {loc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-[#53635A]">
                  Applied automatically on Overview, Crop Guard, and DewBot.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#17251D]">
                  Temperature Units
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(["C", "F"] as TemperatureUnit[]).map((unitOption) => {
                    const active = draft.temperatureUnit === unitOption;
                    return (
                      <button
                        key={unitOption}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, temperatureUnit: unitOption })
                        }
                        className={cn(
                          "h-10 rounded-xl border text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-[#123B2A] text-white border-[#123B2A]"
                            : "bg-white text-[#17251D] border-[#CBD7CD] hover:bg-[#EDF5EF]"
                        )}
                      >
                        {unitOption === "C" ? "Celsius (°C)" : "Fahrenheit (°F)"}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#53635A]">
                  Applies immediately to metric cards, dew points, and chart axes.
                </p>
              </div>
            </div>

            {draft.preferredLocationId === CUSTOM_LOCATION_ID && (
              <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#123B2A]">
                      Custom Default Location
                    </p>
                    <p className="text-[11px] text-[#53635A]">
                      Search any city, use browser GPS, or enter coordinates, then click Save Preferences below.
                    </p>
                  </div>
                  {customLatValue && customLonValue && (
                    <Badge variant="primary">
                      {customLatValue}°, {customLonValue}°
                    </Badge>
                  )}
                </div>

                <LocationLookupWidget
                  onSelectCoordinates={(coords) => {
                    setCustomNameOverride(coords.label);
                    setCustomLatOverride(String(coords.latitude));
                    setCustomLonOverride(String(coords.longitude));
                    setCustomLocError(null);
                    setDraft({
                      ...draft,
                      preferredLocationId: CUSTOM_LOCATION_ID,
                      customLocation: {
                        name: coords.label,
                        latitude: coords.latitude,
                        longitude: coords.longitude,
                      },
                    });
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="custom-loc-name"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Location Label
                    </label>
                    <input
                      id="custom-loc-name"
                      type="text"
                      value={customNameValue}
                      onChange={(e) => {
                        setCustomNameOverride(e.target.value);
                        setCustomLocError(null);
                      }}
                      placeholder="e.g. Nashik Vineyard"
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="custom-loc-lat"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Latitude (°)
                    </label>
                    <input
                      id="custom-loc-lat"
                      type="number"
                      step="0.0001"
                      value={customLatValue}
                      onChange={(e) => {
                        setCustomLatOverride(e.target.value);
                        setCustomLocError(null);
                      }}
                      placeholder="e.g. 19.9975"
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="custom-loc-lon"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Longitude (°)
                    </label>
                    <input
                      id="custom-loc-lon"
                      type="number"
                      step="0.0001"
                      value={customLonValue}
                      onChange={(e) => {
                        setCustomLonOverride(e.target.value);
                        setCustomLocError(null);
                      }}
                      placeholder="e.g. 73.7898"
                      className="w-full h-9 rounded-xl border border-[#CBD7CD] bg-white px-3 text-xs font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>
                </div>

                {customLocError && (
                  <p className="text-xs font-medium text-[#9B1C1C]">
                    {customLocError}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Bell className="h-4.5 w-4.5 text-[#238B57]" aria-hidden="true" />
              <CardTitle>Notification Preferences</CardTitle>
            </div>
            <CardDescription>
              Control which alert severities and digests are enabled when alerts
              go live
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-[#EEF2EE]">
            {[
              {
                id: "notify-critical",
                label: "Critical Frost & Condensation Warnings",
                desc: "Immediate notification when conditions enter Critical demo threshold.",
                checked: draft.notifyCritical,
                onChange: (val: boolean) =>
                  setDraft({ ...draft, notifyCritical: val }),
              },
              {
                id: "notify-high",
                label: "High Risk Alerts",
                desc: "Notify on narrow dew-point spreads and >70% sustained indoor humidity.",
                checked: draft.notifyHigh,
                onChange: (val: boolean) =>
                  setDraft({ ...draft, notifyHigh: val }),
              },
              {
                id: "notify-overnight",
                label: "Overnight Crop Frost Outlook Digest",
                desc: "Evening summary before radiative cooling windows begin.",
                checked: draft.notifyOvernightFrost,
                onChange: (val: boolean) =>
                  setDraft({ ...draft, notifyOvernightFrost: val }),
              },
              {
                id: "notify-indoor",
                label: "Indoor Moisture Persistence Notices",
                desc: "Highlight rooms experiencing repeated damp-conducive intervals.",
                checked: draft.notifyIndoorHumidity,
                onChange: (val: boolean) =>
                  setDraft({ ...draft, notifyIndoorHumidity: val }),
              },
              {
                id: "quiet-hours",
                label: "Quiet Hours (23:00 – 05:00) for Moderate Alerts",
                desc: "Hold non-critical notices until morning summary.",
                checked: draft.quietHoursEnabled,
                onChange: (val: boolean) =>
                  setDraft({ ...draft, quietHoursEnabled: val }),
              },
            ].map((item) => (
              <div
                key={item.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div>
                  <label
                    htmlFor={item.id}
                    className="text-sm font-medium text-[#17251D] cursor-pointer"
                  >
                    {item.label}
                  </label>
                  <p className="text-xs text-[#53635A] mt-0.5">{item.desc}</p>
                </div>
                <Switch
                  id={item.id}
                  checked={item.checked}
                  onCheckedChange={item.onChange}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* SNS Email Subscription & Alert Thresholds */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4.5 w-4.5 text-[#238B57]" aria-hidden="true" />
                <CardTitle>Email Alert Subscription (SNS Opt-In)</CardTitle>
              </div>
              <Badge
                variant={
                  subState?.status === "confirmed"
                    ? "primary"
                    : subState?.status === "pending_confirmation"
                    ? "amber"
                    : "demo"
                }
              >
                {subState?.status === "confirmed"
                  ? "Confirmed"
                  : subState?.status === "pending_confirmation"
                  ? "Pending Confirmation"
                  : "Unsubscribed"}
              </Badge>
            </div>
            <CardDescription>
              Opt-in email notifications via DewGuardAlerts SNS topic and user-controlled indoor humidity threshold
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label
                  htmlFor="sns-email"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Alert Delivery Email
                </label>
                <input
                  id="sns-email"
                  type="email"
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="alerts@example.com"
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="rh-threshold"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Indoor Sustained Humidity Alert Threshold (% RH)
                </label>
                <input
                  id="rh-threshold"
                  type="number"
                  min="40"
                  max="95"
                  value={subRhThreshold}
                  onChange={(e) => setSubRhThreshold(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3.5 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={subBusy}
                onClick={() => void handleSubscriptionAction("subscribe")}
              >
                Subscribe Email
              </Button>
              {subState?.status === "pending_confirmation" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={subBusy}
                  onClick={() => void handleSubscriptionAction("confirm")}
                >
                  Confirm Subscription (Local)
                </Button>
              )}
              {subState && subState.status !== "unsubscribed" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={subBusy}
                  onClick={() => void handleSubscriptionAction("unsubscribe")}
                >
                  Unsubscribe
                </Button>
              )}
            </div>

            {subError && (
              <p className="text-xs font-medium text-[#9B1C1C]">{subError}</p>
            )}
            {subStatusMsg && (
              <p className="text-xs font-medium text-[#123B2A]">
                {subStatusMsg}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Monitoring Preferences */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Sliders className="h-4.5 w-4.5 text-[#238B57]" aria-hidden="true" />
              <CardTitle>Monitoring Preferences</CardTitle>
            </div>
            <CardDescription>
              Interface defaults for workspace navigation and demo transparency
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-2">
                <label
                  htmlFor="default-module"
                  className="block text-xs font-medium text-[#17251D]"
                >
                  Default Workspace View
                </label>
                <Select
                  value={draft.defaultModuleView}
                  onValueChange={(val) =>
                    setDraft({
                      ...draft,
                      defaultModuleView:
                        val as UserPreferences["defaultModuleView"],
                    })
                  }
                >
                  <SelectTrigger id="default-module">
                    <SelectValue placeholder="Choose default view" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="overview">
                      Unified Overview (/dashboard)
                    </SelectItem>
                    <SelectItem value="crop-guard">
                      Crop Guard (/crop-guard)
                    </SelectItem>
                    <SelectItem value="indoor-guard">
                      Indoor Guard (/indoor-guard)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5 flex items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="show-demo-banner"
                    className="text-sm font-medium text-[#17251D] cursor-pointer"
                  >
                    Show Demo Data Disclosure Banner
                  </label>
                  <p className="text-xs text-[#53635A] mt-0.5">
                    Displays reminder that mock telemetry is active.
                  </p>
                </div>
                <Switch
                  id="show-demo-banner"
                  checked={draft.showDemoBanner}
                  onCheckedChange={(val) =>
                    setDraft({ ...draft, showDemoBanner: val })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </AppShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[#53635A]">Loading settings...</div>}>
      <SettingsPageContent />
    </Suspense>
  );
}
