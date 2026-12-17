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
import { mapRoomTypeToContract, mapStageToContract } from "@/lib/risk-mappers";
import type {
  FarmProfileContract,
  IndoorPropertyProfileContract,
  RiskLevel,
} from "@/types";

interface CustomFarmItem {
  id: string;
  name: string;
  region: string;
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
  const [cropType, setCropType] = useState("");
  const [growthStage, setGrowthStage] = useState("");
  const [areaAcres, setAreaAcres] = useState("4.5");
  const [farmNotice, setFarmNotice] = useState<string | null>(null);
  const [farmError, setFarmError] = useState<string | null>(null);

  const [propertyName, setPropertyName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [roomType, setRoomType] = useState("Bedroom");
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
    setFarmError(null);
    setSavingFarm(true);
    const parsedAcres = Number.parseFloat(areaAcres);
    const validAcres =
      Number.isFinite(parsedAcres) && parsedAcres > 0 ? parsedAcres : 5;
    const profileId = `farm-${Date.now()}`;
    const regionLabel = farmRegion.trim() || "Custom Plot";
    const stageStr = growthStage.trim() || "Vegetative";

    const saveRes = await saveStoredProfile({
      profile_id: profileId,
      name: farmName.trim(),
      location: {
        latitude: 26.8467,
        longitude: 80.9462,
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
          temperature_c: 19.0,
          relative_humidity: 64.0,
          surface_temperature_c: hasProbe ? 15.0 : null,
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
        <Card>
          <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="demo">Demo Profile Registry</Badge>
              </div>
              <h2 className="text-xl font-semibold text-[#123B2A]">
                Farm &amp; Indoor Property Profiles
              </h2>
              <p className="text-xs text-[#53635A]">
                Manage agricultural plots for Crop Guard and monitored rooms for
                Indoor Guard. Custom additions remain in session state during
                the frontend stage.
              </p>
            </div>
          </CardContent>
        </Card>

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
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-[#238B57]" aria-hidden="true" />
                  Add Demo Farm Profile
                </CardTitle>
                <CardDescription>
                  Create a local demonstration plot profile with crop and growth
                  stage metadata
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleAddFarm}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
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
                      placeholder="e.g. Upper Valley"
                      className="w-full h-10 rounded-xl border border-[#CBD7CD] bg-white px-3 text-sm text-[#17251D] placeholder:text-[#718078] focus:outline-none focus:ring-2 focus:ring-[#238B57]"
                    />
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
                          <Badge variant="demo">Session</Badge>
                        )}
                      </div>
                    </div>
                    <CardTitle className="pt-2">{farm.name}</CardTitle>
                    <CardDescription className="inline-flex items-center gap-1 text-xs">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {farm.region}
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
                        href="/crop-guard"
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
                  Add Demo Indoor Room Profile
                </CardTitle>
                <CardDescription>
                  Register a demonstration room and specify whether a cold-surface
                  temperature probe is attached
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleAddRoom}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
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
                          <Badge variant="demo">Session</Badge>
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
                        href="/indoor-guard"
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
