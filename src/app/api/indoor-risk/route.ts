import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type {
  ContractRoomType,
  IndoorEnvironmentalReadingContract,
  IndoorRiskBundleResultContract,
} from "@/types";

interface IndoorRiskRequestBody {
  profile_id?: string;
  room_id?: string;
  room_type?: ContractRoomType;
  history?: IndoorEnvironmentalReadingContract[];
}

export async function POST(request: NextRequest) {
  let body: IndoorRiskRequestBody;
  try {
    body = (await request.json()) as IndoorRiskRequestBody;
  } catch {
    return Response.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  if (
    !body.profile_id ||
    !body.room_id ||
    !body.room_type ||
    !Array.isArray(body.history) ||
    body.history.length === 0
  ) {
    return Response.json(
      {
        error:
          "Request must include 'profile_id', 'room_id', 'room_type', and a non-empty 'history' array.",
        code: "INVALID_INDOOR_RISK_PAYLOAD",
      },
      { status: 400 }
    );
  }

  try {
    const result = await runPythonModule<IndoorRiskBundleResultContract>(
      "backend.indoor_engine",
      body
    );
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Indoor risk engine execution failed.";
    const isValidation =
      message.includes("validation error") || message.includes("ValidationError");
    return Response.json(
      {
        error: message,
        code: isValidation ? "VALIDATION_ERROR" : "INDOOR_RISK_ENGINE_ERROR",
      },
      { status: isValidation ? 400 : 502 }
    );
  }
}
