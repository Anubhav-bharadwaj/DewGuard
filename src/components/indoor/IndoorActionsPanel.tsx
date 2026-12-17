import { Wind, CheckCircle2, ShieldAlert } from "lucide-react";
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-7">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Suggested Preventive Actions</CardTitle>
              <CardDescription>
                Practical moisture &amp; airflow steps for {room.roomName}
              </CardDescription>
            </div>
            <Wind className="h-5 w-5 text-[#144369] shrink-0" aria-hidden="true" />
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {room.preventiveActions.map((action, index) => (
            <div
              key={index}
              className="flex items-start gap-3 rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5"
            >
              <CheckCircle2
                className="h-4 w-4 text-[#238B57] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-sm text-[#17251D] leading-relaxed">{action}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="lg:col-span-5 flex flex-col justify-between">
        <div>
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle>Room Observations &amp; Scope</CardTitle>
                <CardDescription>
                  Distinguishing moisture conditions from mould detection
                </CardDescription>
              </div>
              <ShieldAlert
                className="h-5 w-5 text-[#F4B942] shrink-0"
                aria-hidden="true"
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[#53635A] leading-relaxed">
            <div className="rounded-xl border border-[#DCE4DC] bg-[#F7F9F5] p-3.5">
              <p className="font-semibold text-[#17251D] mb-1">
                Ventilation Context (Demo Note)
              </p>
              <p>{room.ventilationNote}</p>
            </div>

            <div className="rounded-xl border border-[#B9DDF5] bg-[#B9DDF5]/20 p-3.5 text-[#144369]">
              <p className="font-semibold mb-1">Scientific Honesty Notice</p>
              <p>
                A high relative humidity reading does not prove mould is
                present. Indoor Guard tracks{" "}
                <strong>mould-conducive moisture conditions</strong> across
                time and compares surface temperatures against indoor dew point
                where probes exist.
              </p>
            </div>
          </CardContent>
        </div>
      </Card>
    </div>
  );
}
