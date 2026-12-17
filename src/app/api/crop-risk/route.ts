import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type {
  CropRiskBundleResultContract,
  FarmProfileContract,
  OutdoorEnvironmentalReadingContract,
} from "@/types";

interface CropRiskRequestBody {
  profile?: FarmProfileContract;
  readings?: OutdoorEnvironmentalReadingContract[];
  spot_index?: number;
}

export async function POST(request: NextRequest) {
  let body: CropRiskRequestBody;
  try {
    body = (await request.json()) as CropRiskRequestBody;
  } catch {
    return Response.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  if (
    !body.profile ||
    !Array.isArray(body.readings) ||
    body.readings.length === 0
  ) {
    return Response.json(
      {
        error: "Request must include 'profile' and a non-empty 'readings' array.",
        code: "INVALID_CROP_RISK_PAYLOAD",
      },
      { status: 400 }
    );
  }

  try {
    const result = await runPythonModule<CropRiskBundleResultContract>(
      "backend.risk_engine",
      body
    );
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Crop risk engine execution failed.";
    const isValidation =
      message.includes("validation error") || message.includes("ValidationError");
    return Response.json(
      {
        error: message,
        code: isValidation ? "VALIDATION_ERROR" : "CROP_RISK_ENGINE_ERROR",
      },
      { status: isValidation ? 400 : 502 }
    );
  }
}
