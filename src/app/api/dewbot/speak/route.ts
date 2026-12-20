const FREE_PREMADE_VOICES = [
  "EXAVITQu4vr4xnSDxMaL", // Sarah
  "JBFqnCBsd6RMkjVDRZzb", // George
  "onwK4e9ZLuTAKqWW03F9", // Daniel
  "pNInz6obpgDQGcFmaJgB", // Adam
] as const;

const VOICE_ID_RE = /^[a-zA-Z0-9]{10,40}$/;

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^[-*•#>\s]+/gm, "")
    .replace(/[_`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export async function GET() {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim();
  return Response.json({
    elevenLabsConfigured: Boolean(apiKey && (voiceId || FREE_PREMADE_VOICES[0])),
  });
}

export async function POST(request: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const configuredVoiceId = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error: "ElevenLabs API key is not configured.",
        fallback: true,
      },
      { status: 503 }
    );
  }

  let body: { text?: string; voiceId?: string };
  try {
    body = (await request.json()) as { text?: string; voiceId?: string };
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON.", fallback: true },
      { status: 400 }
    );
  }

  const cleaned = cleanTextForSpeech(typeof body.text === "string" ? body.text : "");
  if (!cleaned) {
    return Response.json(
      { error: "Speech text cannot be empty.", fallback: true },
      { status: 400 }
    );
  }

  const requestedVoice =
    typeof body.voiceId === "string" && VOICE_ID_RE.test(body.voiceId.trim())
      ? body.voiceId.trim()
      : null;

  const candidateVoices = Array.from(
    new Set(
      [
        requestedVoice,
        configuredVoiceId,
        ...FREE_PREMADE_VOICES,
      ].filter((v): v is string => Boolean(v))
    )
  );

  const configuredModel =
    process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_flash_v2_5";
  const candidateModels = Array.from(
    new Set([configuredModel, "eleven_flash_v2_5", "eleven_multilingual_v2"])
  );

  let usedLibraryFallback = false;

  for (const voiceId of candidateVoices) {
    for (const modelId of candidateModels) {
      try {
        const ttsRes = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
            voiceId
          )}`,
          {
            method: "POST",
            headers: {
              "xi-api-key": apiKey,
              "Content-Type": "application/json",
              Accept: "audio/mpeg",
            },
            body: JSON.stringify({
              text: cleaned,
              model_id: modelId,
              voice_settings: {
                stability: 0.45,
                similarity_boost: 0.78,
              },
            }),
            signal: AbortSignal.timeout(15000),
          }
        );

        if (ttsRes.status === 402 || ttsRes.status === 404) {
          // Library voices return 402 on ElevenLabs free tier; try premade fallback
          if (voiceId === configuredVoiceId || voiceId === requestedVoice) {
            usedLibraryFallback = true;
          }
          break;
        }

        if (!ttsRes.ok) {
          continue;
        }

        const audioBuffer = await ttsRes.arrayBuffer();
        if (audioBuffer.byteLength === 0) {
          continue;
        }

        return new Response(audioBuffer, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-DewBot-Voice-Id": voiceId,
            "X-DewBot-Voice-Fallback": usedLibraryFallback ? "premade" : "none",
          },
        });
      } catch {
        // Try next candidate
      }
    }
  }

  return Response.json(
    {
      error: "ElevenLabs TTS request failed; use browser speech fallback.",
      fallback: true,
    },
    { status: 502 }
  );
}
