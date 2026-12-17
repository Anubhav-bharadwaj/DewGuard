import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type { AlertsResponseContract } from "@/types";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/alerts/[profileId]">
) {
  const { profileId } = await ctx.params;
  try {
    const data = await runPythonModule<AlertsResponseContract>(
      "backend.api.cli_bridge",
      { action: "get_alerts", profile_id: profileId, limit: 50 }
    );
    return Response.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch profile alerts.";
    return Response.json(
      { error: message, code: "ALERTS_READ_ERROR" },
      { status: 502 }
    );
  }
}
