import { Home, Clock, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { IndoorRoomProfile } from "@/types";

interface IndoorRoomHeaderProps {
  rooms: IndoorRoomProfile[];
  selectedRoom: IndoorRoomProfile;
  onSelectRoom: (id: string) => void;
}

export function IndoorRoomHeader({
  rooms,
  selectedRoom,
  onSelectRoom,
}: IndoorRoomHeaderProps) {
  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="frost">Indoor Guard · Building Module</Badge>
              <Badge variant="demo">{selectedRoom.dataSourceLabel}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#53635A]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {selectedRoom.lastUpdated}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-semibold text-[#123B2A]">
              {selectedRoom.roomName}
            </h2>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#53635A]">
              <span className="inline-flex items-center gap-1.5">
                <Home className="h-3.5 w-3.5 text-[#144369]" aria-hidden="true" />
                Property:{" "}
                <strong className="text-[#17251D]">
                  {selectedRoom.propertyName}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#144369]" aria-hidden="true" />
                Room type:{" "}
                <strong className="text-[#17251D]">
                  {selectedRoom.roomType}
                </strong>
              </span>
              <span className="font-mono text-[#17251D]">
                &gt;70% RH duration: {selectedRoom.elevatedHumidityHours}h (24h demo)
              </span>
            </div>
          </div>

          <div className="w-full sm:w-80 shrink-0">
            <label
              htmlFor="indoor-room-select"
              className="block text-[11px] font-medium text-[#53635A] mb-1.5"
            >
              Switch Demo Room Sensor
            </label>
            <Select value={selectedRoom.id} onValueChange={onSelectRoom}>
              <SelectTrigger id="indoor-room-select">
                <SelectValue placeholder="Choose a room" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map((room) => (
                  <SelectItem key={room.id} value={room.id}>
                    {room.roomName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
