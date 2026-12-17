import { runPythonModule } from "@/lib/python-runner";

export async function GET() {
  try {
    await runPythonModule("backend.api.cli_bridge", { action: "list_profiles" });
    return Response.json({
      status: "ok",
      service: "dewguard-nextjs-bridge",
      timestamp: new Date().toISOString(),
      modules: {
        weather: "ready",
        crop_risk_engine: "ready",
        indoor_risk_engine: "ready",
        storage: "local_json_bridge",
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Python backend bridge unreachable.";
    return Response.json(
      {
        error: message,
        code: "BACKEND_UNAVAILABLE",
      },
      { status: 503 }
    );
  }
}
