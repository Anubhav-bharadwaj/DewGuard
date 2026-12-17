import { runPythonModule } from "@/lib/python-runner";
import type { AlertsResponseContract } from "@/types";

export async function GET() {
  try {
    const data = await runPythonModule<AlertsResponseContract>(
      "backend.api.cli_bridge",
      { action: "get_alerts", limit: 100 }
    );
    return Response.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch alerts.";
    return Response.json(
      { error: message, code: "ALERTS_READ_ERROR" },
      { status: 502 }
    );
  }
}
