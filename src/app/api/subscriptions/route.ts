import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type { AlertSubscriptionRecordContract } from "@/types";

export async function GET() {
  try {
    const sub = await runPythonModule<AlertSubscriptionRecordContract>(
      "backend.api.cli_bridge",
      { action: "get_subscription" }
    );
    return Response.json(sub);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch subscription state.";
    return Response.json(
      { error: message, code: "SUBSCRIPTION_READ_ERROR" },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: {
    action?: "subscribe" | "confirm" | "unsubscribe";
    email?: string;
    indoor_rh_threshold_pct?: number;
  };
  try {
    body = (await request.json()) as {
      action?: "subscribe" | "confirm" | "unsubscribe";
      email?: string;
      indoor_rh_threshold_pct?: number;
    };
  } catch {
    return Response.json(
      { error: "Invalid JSON payload.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  try {
    const saved = await runPythonModule<AlertSubscriptionRecordContract>(
      "backend.api.cli_bridge",
      {
        action: "update_subscription",
        sub_action: body.action ?? "subscribe",
        email: body.email ?? "",
        indoor_rh_threshold_pct: body.indoor_rh_threshold_pct ?? 70,
      }
    );
    return Response.json(saved);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update subscription.";
    return Response.json(
      { error: message, code: "SUBSCRIPTION_UPDATE_ERROR" },
      { status: 400 }
    );
  }
}
