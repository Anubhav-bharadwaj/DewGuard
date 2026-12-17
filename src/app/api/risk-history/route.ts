import { runPythonModule } from "@/lib/python-runner";
import type { RiskHistoryResponseContract } from "@/types";

export async function GET() {
  try {
    const data = await runPythonModule<RiskHistoryResponseContract>(
      "backend.api.cli_bridge",
      { action: "get_risk_history", limit: 100 }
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
