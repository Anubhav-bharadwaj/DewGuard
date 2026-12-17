import type { NextRequest } from "next/server";
import { runPythonModule } from "@/lib/python-runner";
import type {
  ProfilesListResponseContract,
  StoredProfileEnvelopeContract,
} from "@/types";

export async function GET() {
  try {
    const data = await runPythonModule<ProfilesListResponseContract>(
      "backend.api.cli_bridge",
      { action: "list_profiles" }
    );
    return Response.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load stored profiles.";
    return Response.json(
      { error: message, code: "PROFILES_READ_ERROR" },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON profile payload.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  try {
    const envelope = await runPythonModule<StoredProfileEnvelopeContract>(
      "backend.api.cli_bridge",
      { action: "save_profile", profile: body }
    );
    return Response.json(envelope, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to validate or save profile.";
    const isValidation =
      message.includes("validation error") || message.includes("ValidationError");
    return Response.json(
      {
        error: message,
        code: isValidation ? "VALIDATION_ERROR" : "PROFILE_SAVE_ERROR",
      },
      { status: isValidation ? 422 : 502 }
    );
  }
}
