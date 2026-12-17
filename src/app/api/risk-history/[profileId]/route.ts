import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type { RiskHistoryResponseContract } from "@/types";

export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/risk-history/[profileId]">
) {
  const { profileId } = await ctx.params;
  try {
    const data = await runPythonModule<RiskHistoryResponseContract>(
      "backend.api.cli_bridge",
      { action: "get_risk_history", profile_id: profileId, limit: 50 }
    );
    return Response.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch risk history.";
    return Response.json(
      { error: message, code: "HISTORY_READ_ERROR" },
      { status: 502 }
    );
  }
}
