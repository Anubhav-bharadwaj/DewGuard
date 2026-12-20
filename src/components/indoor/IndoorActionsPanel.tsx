import { Wind, CheckCircle2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { IndoorRoomProfile } from "@/types";

interface IndoorActionsPanelProps {
  room: IndoorRoomProfile;
}

export function IndoorActionsPanel({ room }: IndoorActionsPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Preventive Actions</CardTitle>
            <CardDescription>{room.roomName}</CardDescription>
          </div>
          <Wind className="h-4.5 w-4.5 text-[#144369] shrink-0" aria-hidden="true" />
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {room.preventiveActions.map((action, index) => (
          <div
            key={index}
            className="flex items-start gap-2.5 rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5"
          >
            <CheckCircle2
              className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm text-[#17251D] leading-snug">
              {action}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
