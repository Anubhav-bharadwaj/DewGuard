import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type { AlertRecordContract } from "@/types";

export async function POST(request: NextRequest) {
  let body: { alert_id?: string; acknowledged?: boolean };
  try {
    body = (await request.json()) as { alert_id?: string; acknowledged?: boolean };
  } catch {
    return Response.json(
      { error: "Invalid JSON payload.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  if (!body.alert_id) {
    return Response.json(
      { error: "'alert_id' is required.", code: "INVALID_ALERT_ID" },
      { status: 400 }
    );
  }

  try {
    const updated = await runPythonModule<AlertRecordContract>(
      "backend.api.cli_bridge",
      {
        action: "acknowledge_alert",
        alert_id: body.alert_id,
        acknowledged: body.acknowledged ?? true,
      }
    );
    return Response.json(updated);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to acknowledge alert.";
    return Response.json(
      { error: message, code: "ALERT_ACK_ERROR" },
      { status: message.includes("not found") ? 404 : 502 }
    );
  }
}
