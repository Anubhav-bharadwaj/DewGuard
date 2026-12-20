"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sprout,
  Home,
  Plus,
  MapPin,
  Trash2,
  ArrowRight,
  CheckCircle2,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RiskBadge } from "@/components/dashboard/RiskBadge";
import { MOCK_CROP_PROFILES } from "@/data/mockCropData";
import { MOCK_INDOOR_ROOMS } from "@/data/mockIndoorData";
import { fetchStoredProfiles, saveStoredProfile } from "@/lib/api";
import { isValidCoordinatePair } from "@/lib/geocoding";
import { mapRoomTypeToContract, mapStageToContract } from "@/lib/risk-mappers";
import { isValidHumidity, isValidIndoorTempC } from "@/lib/validation";
import { LocationLookupWidget } from "@/components/shared/LocationLookupWidget";
import type {
  FarmProfileContract,
  IndoorPropertyProfileContract,
  RiskLevel,
} from "@/types";

interface CustomFarmItem {
  id: string;
  name: string;
  region: string;
  coordinatesLabel: string;
  latitude: number;
  longitude: number;
  cropType: string;
  growthStage: string;
  areaAcres: number;
  isCustom: boolean;
  vulnerability: RiskLevel;
}

interface CustomRoomItem {
  id: string;
  propertyName: string;
  roomName: string;
  roomType: string;
  hasSurfaceProbe: boolean;
  isCustom: boolean;
  riskLevel: RiskLevel;
}

export default function ProfilesPage() {
  const [farms, setFarms] = useState<CustomFarmItem[]>(() =>
    MOCK_CROP_PROFILES.map((c) => ({
      id: c.id,
      name: c.name,
      region: c.region,
      coordinatesLabel: c.coordinatesLabel,
      latitude: c.latitude,
      longitude: c.longitude,
      cropType: c.cropType,
      growthStage: c.growthStage,
      areaAcres: c.areaAcres,
      isCustom: false,
      vulnerability: c.cropVulnerability,
    }))
  );

  const [rooms, setRooms] = useState<CustomRoomItem[]>(() =>
    MOCK_INDOOR_ROOMS.map((r) => ({
      id: r.id,
      propertyName: r.propertyName,
      roomName: r.roomName,
      roomType: r.roomType,
      hasSurfaceProbe: r.surfaceTempC !== null,
      isCustom: false,
      riskLevel: r.condensationRisk.level,
    }))
  );

  const [farmName, setFarmName] = useState("");
  const [farmRegion, setFarmRegion] = useState("");
  const [farmLat, setFarmLat] = useState("26.8467");
  const [farmLon, setFarmLon] = useState("80.9462");
  const [cropType, setCropType] = useState("");
  const [growthStage, setGrowthStage] = useState("");
  const [areaAcres, setAreaAcres] = useState("4.5");
  const [farmNotice, setFarmNotice] = useState<string | null>(null);
  const [farmError, setFarmError] = useState<string | null>(null);

  const [propertyName, setPropertyName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [roomType, setRoomType] = useState("Bedroom");
  const [roomTempC, setRoomTempC] = useState("21.0");
  const [roomRh, setRoomRh] = useState("65");
  const [roomSurfaceC, setRoomSurfaceC] = useState("15.5");
  const [hasProbe, setHasProbe] = useState(true);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [savingFarm, setSavingFarm] = useState(false);
  const [savingRoom, setSavingRoom] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchStoredProfiles().then((res) => {
      if (cancelled || !res.ok) return;
      const savedFarms: CustomFarmItem[] = [];
      const savedRooms: CustomRoomItem[] = [];
      for (const env of res.data.profiles) {
        if (env.profile_type === "farm") {
          const fp = env.profile as FarmProfileContract;
          savedFarms.push({
            id: fp.profile_id,
            name: fp.name,
            region:
              fp.location.region_label ??
              `${fp.location.latitude.toFixed(2)}°, ${fp.location.longitude.toFixed(2)}°`,
            coordinatesLabel: `${Math.abs(fp.location.latitude).toFixed(2)}° ${
              fp.location.latitude >= 0 ? "N" : "S"
            }, ${Math.abs(fp.location.longitude).toFixed(2)}° ${
              fp.location.longitude >= 0 ? "E" : "W"
            }`,
            latitude: fp.location.latitude,
            longitude: fp.location.longitude,
            cropType: fp.crop,
            growthStage: fp.growth_stage.replaceAll("_", " "),
            areaAcres: fp.farm_size_acres,
            isCustom: true,
            vulnerability: "Moderate",
          });
        } else {
          const ip = env.profile as IndoorPropertyProfileContract;
          for (const rm of ip.rooms) {
            savedRooms.push({
              id: `${ip.profile_id}-${rm.room_id}`,
              propertyName: ip.property_name,
              roomName: rm.room_name,
              roomType: rm.room_type.replaceAll("_", " "),
              hasSurfaceProbe: rm.surface_temperature_c !== null && rm.surface_temperature_c !== undefined,
              isCustom: true,
              riskLevel: "Low",
            });
          }
        }
      }
      if (savedFarms.length > 0) {
        setFarms((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [...savedFarms.filter((s) => !existingIds.has(s.id)), ...prev];
        });
      }
      if (savedRooms.length > 0) {
        setRooms((prev) => {
          const existingIds = new Set(prev.map((r) => r.id));
          return [...savedRooms.filter((s) => !existingIds.has(s.id)), ...prev];
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmName.trim() || !cropType.trim()) {
      setFarmError("Please provide both a farm/plot name and crop type.");
      return;
    }
    const parsedLat = Number.parseFloat(farmLat);
    const parsedLon = Number.parseFloat(farmLon);
    if (!isValidCoordinatePair(parsedLat, parsedLon)) {
      setFarmError(
        "Please enter valid coordinates (Latitude -90..90, Longitude -180..180) or search a city above."
      );
      return;
    }
    setFarmError(null);
    setSavingFarm(true);
    const parsedAcres = Number.parseFloat(areaAcres);
    const validAcres =
      Number.isFinite(parsedAcres) && parsedAcres > 0 ? parsedAcres : 5;
    const profileId = `farm-${Date.now()}`;
    const regionLabel = farmRegion.trim() || "Custom Plot";
    const stageStr = growthStage.trim() || "Vegetative";
    const latFixed = Number(parsedLat.toFixed(4));
    const lonFixed = Number(parsedLon.toFixed(4));

    const saveRes = await saveStoredProfile({
      profile_id: profileId,
      name: farmName.trim(),
      location: {
        latitude: latFixed,
        longitude: lonFixed,
        region_label: regionLabel,
      },
      crop: cropType.trim().toLowerCase(),
      growth_stage: mapStageToContract(stageStr),
      farm_size_acres: validAcres,
    });
    setSavingFarm(false);

    if (!saveRes.ok) {
      setFarmError(saveRes.error);
      return;
    }

    const next: CustomFarmItem = {
      id: profileId,
      name: farmName.trim(),
      region: regionLabel,
      coordinatesLabel: `${Math.abs(latFixed).toFixed(2)}° ${
        latFixed >= 0 ? "N" : "S"
      }, ${Math.abs(lonFixed).toFixed(2)}° ${lonFixed >= 0 ? "E" : "W"}`,
      latitude: latFixed,
      longitude: lonFixed,
      cropType: cropType.trim(),
      growthStage: stageStr,
      areaAcres: validAcres,
      isCustom: true,
      vulnerability: "Moderate",
    };
    setFarms((prev) => [next, ...prev]);
    setFarmName("");
    setFarmRegion("");
    setCropType("");
    setGrowthStage("");
    setFarmNotice(`Saved farm profile "${next.name}" to backend store.`);
    window.setTimeout(() => setFarmNotice(null), 3000);
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyName.trim() || !roomName.trim()) {
      setRoomError("Please provide both a property name and room name.");
      return;
    }
    const parsedTemp = Number.parseFloat(roomTempC);
    const parsedRh = Number.parseFloat(roomRh);
    const parsedSurface =
      hasProbe && roomSurfaceC.trim() !== ""
        ? Number.parseFloat(roomSurfaceC)
        : null;

    if (!isValidIndoorTempC(parsedTemp)) {
      setRoomError("Room temperature must be between -20°C and 60°C.");
      return;
    }
    if (!isValidHumidity(parsedRh)) {
      setRoomError("Relative humidity must be between 0% and 100%.");
      return;
    }
    if (
      parsedSurface !== null &&
      (!Number.isFinite(parsedSurface) ||
        parsedSurface < -30 ||
        parsedSurface > 60)
    ) {
      setRoomError("Surface temperature must be between -30°C and 60°C.");
      return;
    }

    setRoomError(null);
    setSavingRoom(true);
    const profileId = `home-${Date.now()}`;
    const roomId = `room-${Date.now()}`;

    const saveRes = await saveStoredProfile({
      profile_id: profileId,
      property_name: propertyName.trim(),
      rooms: [
        {
          room_id: roomId,
          room_name: roomName.trim(),
          room_type: mapRoomTypeToContract(roomType),
          temperature_c: Number(parsedTemp.toFixed(1)),
          relative_humidity: Number(parsedRh.toFixed(1)),
          surface_temperature_c:
            parsedSurface !== null ? Number(parsedSurface.toFixed(1)) : null,
        },
      ],
    });
    setSavingRoom(false);

    if (!saveRes.ok) {
      setRoomError(saveRes.error);
      return;
    }

    const next: CustomRoomItem = {
      id: `${profileId}-${roomId}`,
      propertyName: propertyName.trim(),
      roomName: roomName.trim(),
      roomType,
      hasSurfaceProbe: hasProbe,
      isCustom: true,
      riskLevel: "Low",
    };
    setRooms((prev) => [next, ...prev]);
    setPropertyName("");
    setRoomName("");
    setRoomNotice(`Saved room profile "${next.roomName}" to backend store.`);
    window.setTimeout(() => setRoomNotice(null), 3000);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-[#123B2A]">
              Farm &amp; Indoor Profiles
            </h2>
            <p className="text-xs text-[#53635A] mt-0.5">
              Saved plots and rooms synced with your backend store.
            </p>
          </div>
        </div>

        <Tabs defaultValue="farms">
          <TabsList>
            <TabsTrigger value="farms">
              Crop Guard Farms ({farms.length})
            </TabsTrigger>
            <TabsTrigger value="rooms">
              Indoor Guard Rooms ({rooms.length})
            </TabsTrigger>
          </TabsList>

          {/* Farms Tab */}
          <TabsContent value="farms" className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-[#238B57]" aria-hidden="true" />
                  Add Farm Plot
                </CardTitle>
                <CardDescription>
                  Save a new plot to DynamoDB for Crop Guard monitoring
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5 space-y-2">
                  <p className="text-xs font-medium text-[#123B2A]">
                    Plot Location Lookup (City Search or Browser GPS)
                  </p>
                  <LocationLookupWidget
                    placeholder="Search city or town to fill coordinates..."
                    onSelectCoordinates={(coords) => {
                      setFarmLat(String(coords.latitude));
                      setFarmLon(String(coords.longitude));
                      setFarmRegion(coords.region);
                      setFarmError(null);
                    }}
                  />
                </div>

                <form
                  onSubmit={handleAddFarm}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end"
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="farm-name"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Plot / Farm Name
                    </label>
                    <input
                      id="farm-name"
                      type="text"
                      value={farmName}
                      onChange={(e) => setFarmName(e.target.value)}
                      placeholder="e.g. West Meadow Plot"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="farm-region"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Region
                    </label>
                    <input
                      id="farm-region"
                      type="text"
                      value={farmRegion}
                      onChange={(e) => setFarmRegion(e.target.value)}
                      placeholder="e.g. Nashik, Maharashtra"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="farm-lat"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Latitude &amp; Longitude (°)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="farm-lat"
                        aria-label="Farm latitude"
                        type="number"
                        step="0.0001"
                        value={farmLat}
                        onChange={(e) => setFarmLat(e.target.value)}
                        placeholder="Lat"
                        className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                      />
                      <input
                        id="farm-lon"
                        aria-label="Farm longitude"
                        type="number"
                        step="0.0001"
                        value={farmLon}
                        onChange={(e) => setFarmLon(e.target.value)}
                        placeholder="Lon"
                        className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="farm-crop"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Crop Type
                    </label>
                    <input
                      id="farm-crop"
                      type="text"
                      value={cropType}
                      onChange={(e) => setCropType(e.target.value)}
                      placeholder="e.g. Mustard / Tomato"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="farm-stage"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Growth Stage &amp; Acres
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        id="farm-stage"
                        type="text"
                        value={growthStage}
                        onChange={(e) => setGrowthStage(e.target.value)}
                        placeholder="Flowering"
                        className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                      />
                      <input
                        aria-label="Area in acres"
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={areaAcres}
                        onChange={(e) => setAreaAcres(e.target.value)}
                        className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingFarm}
                    className="w-full"
                  >
                    {savingFarm ? "Saving..." : "Add Plot"}
                  </Button>
                </form>

                {farmError && (
                  <p className="mt-3 text-xs font-medium text-[#9B1C1C]">
                    {farmError}
                  </p>
                )}
                {farmNotice && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#123B2A]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#238B57]" />
                    {farmNotice}
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {farms.map((farm) => (
                <Card
                  key={farm.id}
                  className="flex flex-col justify-between"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7]">
                        <Sprout className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="flex items-center gap-2">
                        <RiskBadge level={farm.vulnerability} />
                        {farm.isCustom && (
                          <Badge variant="primary">Saved</Badge>
                        )}
                      </div>
                    </div>
                    <CardTitle className="pt-2">{farm.name}</CardTitle>
                    <CardDescription className="inline-flex items-center gap-1 text-xs">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {farm.region} · {farm.coordinatesLabel}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[#53635A]">Crop</span>
                        <span className="font-semibold text-[#17251D]">
                          {farm.cropType}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#53635A]">Stage</span>
                        <span className="font-medium text-[#17251D]">
                          {farm.growthStage}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#53635A]">Area</span>
                        <span className="font-mono text-[#17251D]">
                          {farm.areaAcres} acres
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/crop-guard?farmId=${encodeURIComponent(farm.id)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#238B57] hover:text-[#123B2A]"
                      >
                        Open Crop Guard
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      {farm.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            setFarms((prev) =>
                              prev.filter((item) => item.id !== farm.id)
                            )
                          }
                          aria-label={`Remove ${farm.name}`}
                          className="inline-flex items-center gap-1 text-xs text-[#9B1C1C] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Rooms Tab */}
          <TabsContent value="rooms" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-[#144369]" aria-hidden="true" />
                  Add Indoor Room Profile
                </CardTitle>
                <CardDescription>
                  Save a monitored room and initial hygrometer readings to
                  DynamoDB for Indoor Guard
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleAddRoom}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
                >
                  <div className="space-y-1.5">
                    <label
                      htmlFor="prop-name"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Property Name
                    </label>
                    <input
                      id="prop-name"
                      type="text"
                      value={propertyName}
                      onChange={(e) => setPropertyName(e.target.value)}
                      placeholder="e.g. Oakridge Residence"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="room-name"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Room Name
                    </label>
                    <input
                      id="room-name"
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="e.g. Attic Study Window"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="room-type"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Room Type
                    </label>
                    <select
                      id="room-type"
                      value={roomType}
                      onChange={(e) => setRoomType(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    >
                      <option value="Bedroom">Bedroom</option>
                      <option value="Kitchen / Utility">Kitchen / Utility</option>
                      <option value="Bathroom">Bathroom</option>
                      <option value="Storage / Basement">
                        Storage / Basement
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[#17251D]">
                      Surface Probe
                    </span>
                    <button
                      type="button"
                      onClick={() => setHasProbe((prev) => !prev)}
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-[#F7F9F5] px-3 text-xs font-medium text-[#17251D] text-left cursor-pointer"
                    >
                      {hasProbe
                        ? "Probe Attached (Measured)"
                        : "No Probe (Estimated Only)"}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="room-init-temp"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Initial Temp (°C)
                    </label>
                    <input
                      id="room-init-temp"
                      type="number"
                      step="0.1"
                      value={roomTempC}
                      onChange={(e) => setRoomTempC(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="room-init-rh"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Relative Humidity (%)
                    </label>
                    <input
                      id="room-init-rh"
                      type="number"
                      step="1"
                      value={roomRh}
                      onChange={(e) => setRoomRh(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="room-init-surface"
                      className="block text-xs font-medium text-[#17251D]"
                    >
                      Surface Temp (°C)
                    </label>
                    <input
                      id="room-init-surface"
                      type="number"
                      step="0.1"
                      disabled={!hasProbe}
                      value={hasProbe ? roomSurfaceC : ""}
                      onChange={(e) => setRoomSurfaceC(e.target.value)}
                      placeholder={hasProbe ? "15.5" : "No probe"}
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm font-mono text-[#17251D] disabled:bg-[#F7F9F5] disabled:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="forest"
                    disabled={savingRoom}
                    className="w-full"
                  >
                    {savingRoom ? "Saving..." : "Add Room"}
                  </Button>
                </form>

                {roomError && (
                  <p className="mt-3 text-xs font-medium text-[#9B1C1C]">
                    {roomError}
                  </p>
                )}
                {roomNotice && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#123B2A]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#238B57]" />
                    {roomNotice}
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {rooms.map((room) => (
                <Card
                  key={room.id}
                  className="flex flex-col justify-between"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#144369] text-[#B9DDF5]">
                        <Home className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div className="flex items-center gap-2">
                        <RiskBadge level={room.riskLevel} />
                        {room.isCustom && (
                          <Badge variant="primary">Saved</Badge>
                        )}
                      </div>
                    </div>
                    <CardTitle className="pt-2">{room.roomName}</CardTitle>
                    <CardDescription className="text-xs">
                      {room.propertyName}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-xl bg-[#F7F9F5] border border-[#DCE4DC] p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[#53635A]">Room Type</span>
                        <span className="font-semibold text-[#17251D]">
                          {room.roomType}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#53635A]">Surface Sensor</span>
                        <span className="font-mono text-[#17251D]">
                          {room.hasSurfaceProbe ? "Available" : "Not Measured"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/indoor-guard?roomId=${encodeURIComponent(
                          room.id
                        )}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#144369] hover:text-[#238B57]"
                      >
                        Open Indoor Guard
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      {room.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            setRooms((prev) =>
                              prev.filter((item) => item.id !== room.id)
                            )
                          }
                          aria-label={`Remove ${room.roomName}`}
                          className="inline-flex items-center gap-1 text-xs text-[#9B1C1C] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}
