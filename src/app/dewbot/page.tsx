"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Bot,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  User,
  Volume2,
  Square,
  Radio,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePreferences } from "@/hooks/usePreferences";
import { fetchStoredProfiles } from "@/lib/api";
import { resolveSelectedLocation } from "@/lib/locations";
import type { FarmProfileContract } from "@/types";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  mode?: "groq" | "fallback";
  model?: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const CHAT_STORAGE_KEY = "dewguard_dewbot_history_v1";
const CHAT_EVENT = "dewguard-dewbot-history-change";
const EMPTY_MESSAGES: ChatMessage[] = [];

let cachedChatRaw: string | null = null;
let cachedChatParsed: ChatMessage[] = EMPTY_MESSAGES;

function getChatSnapshot(): ChatMessage[] {
  if (typeof window === "undefined") return EMPTY_MESSAGES;
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (raw === cachedChatRaw) return cachedChatParsed;
    cachedChatRaw = raw;
    if (!raw) {
      cachedChatParsed = EMPTY_MESSAGES;
      return cachedChatParsed;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      cachedChatParsed = EMPTY_MESSAGES;
      return cachedChatParsed;
    }
    cachedChatParsed = parsed.filter(
      (m): m is ChatMessage =>
        typeof m === "object" &&
        m !== null &&
        typeof (m as ChatMessage).id === "string" &&
        ((m as ChatMessage).role === "user" ||
          (m as ChatMessage).role === "assistant") &&
        typeof (m as ChatMessage).content === "string"
    );
    return cachedChatParsed;
  } catch {
    return EMPTY_MESSAGES;
  }
}

function getChatServerSnapshot(): ChatMessage[] {
  return EMPTY_MESSAGES;
}

function subscribeChat(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(CHAT_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CHAT_EVENT, handler);
  };
}

function saveChatMessages(messages: ChatMessage[]) {
  try {
    const trimmed = messages.slice(-30);
    const serialized = JSON.stringify(trimmed);
    window.localStorage.setItem(CHAT_STORAGE_KEY, serialized);
    cachedChatRaw = serialized;
    cachedChatParsed = trimmed;
    window.dispatchEvent(new Event(CHAT_EVENT));
  } catch {
    // Ignore storage errors
  }
}

const subscribeNoop = () => () => {};

function getSpeechRecConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`b-${key++}`} className="font-semibold text-[#123B2A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`i-${key++}`} className="italic text-[#53635A]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedBotMessage({ content }: { content: string }) {
  // Normalize collapsed inline bullets like ":** - **Air..." into separate lines
  const normalized = content
    .replace(/\r\n/g, "\n")
    .replace(/\s+-\s+(?=\*\*)/g, "\n- ")
    .replace(/(\*\*[^*]+:\*\*)\s+(?=\*\*)/g, "$1\n")
    .replace(/\s+(\*\*(?:Active alert|Recent risk|Recommendation|Summary)[^*]*\*\*)/gi, "\n\n$1");

  const lines = normalized.split("\n");
  const blocks: Array<
    | { type: "p"; text: string }
    | { type: "ul"; items: string[] }
  > = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^[-*•]\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^[-*•]\s+/, "");
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "ul") {
        prev.items.push(itemText);
      } else {
        blocks.push({ type: "ul", items: [itemText] });
      }
    } else {
      blocks.push({ type: "p", text: trimmed });
    }
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed text-[#17251D]">
      {blocks.map((block, idx) =>
        block.type === "ul" ? (
          <ul key={idx} className="space-y-1.5 pl-4 list-disc marker:text-[#238B57]">
            {block.items.map((item, itemIdx) => (
              <li key={itemIdx}>{renderInlineFormatting(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={idx}>{renderInlineFormatting(block.text)}</p>
        )
      )}
    </div>
  );
}

const AGENT_VOICE_OPTIONS = [
  { id: "EXAVITQu4vr4xnSDxMaL", label: "Sarah" },
  { id: "JBFqnCBsd6RMkjVDRZzb", label: "George" },
  { id: "onwK4e9ZLuTAKqWW03F9", label: "Daniel" },
  { id: "pNInz6obpgDQGcFmaJgB", label: "Adam" },
  { id: "browser", label: "Standard" },
] as const;

const SUGGESTED_QUESTIONS: Array<{ tag: string; prompt: string }> = [
  {
    tag: "Live Telemetry",
    prompt: "Summarize my current live DewGuard weather readings and alerts.",
  },
  {
    tag: "Crop Guard",
    prompt: "How do dew point spread and clear skies create overnight dew or frost risk?",
  },
  {
    tag: "Indoor Guard",
    prompt: "Explain cold-surface condensation vs. mould-conducive humidity.",
  },
  {
    tag: "Action Plan",
    prompt: "What immediate steps should I take today for my crops and indoor rooms?",
  },
  {
    tag: "Quick Check",
    prompt: "If a bedroom is 17°C at 74% RH with an 11.8°C window, is condensation likely?",
  },
  {
    tag: "Science Q&A",
    prompt: "Why does 2m air temperature differ from crop leaf temperature at night?",
  },
];

export default function DewBotPage() {
  const { preferences } = usePreferences();
  const messages = useSyncExternalStore(
    subscribeChat,
    getChatSnapshot,
    getChatServerSnapshot
  );
  const voiceInputSupported = useSyncExternalStore(
    subscribeNoop,
    () => getSpeechRecConstructor() !== null,
    () => false
  );
  const voiceOutputSupported = useSyncExternalStore(
    subscribeNoop,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false
  );

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [groqConfigured, setGroqConfigured] = useState<boolean | null>(null);
  const [elevenLabsConfigured, setElevenLabsConfigured] = useState<boolean>(false);

  const [selectedVoice, setSelectedVoice] = useState<string>(
    AGENT_VOICE_OPTIONS[0].id
  );
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [savedFarms, setSavedFarms] = useState<FarmProfileContract[]>([]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const speechGenRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetchStoredProfiles().then((res) => {
      if (cancelled || !res.ok) return;
      setSavedFarms(
        res.data.profiles
          .filter((env) => env.profile_type === "farm")
          .map((env) => env.profile as FarmProfileContract)
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const resolvedLocation = resolveSelectedLocation(
    preferences.preferredLocationId,
    preferences.customLocation,
    savedFarms
  );
  const activeCrop = resolvedLocation.cropProfile;

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({
      lat: String(activeCrop.latitude),
      lon: String(activeCrop.longitude),
      label: activeCrop.region,
    });
    fetch(`/api/dewbot?${qs.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (typeof data.groqConfigured === "boolean") {
          setGroqConfigured(data.groqConfigured);
        }
      })
      .catch(() => {
        // Non-blocking
      });
    fetch("/api/dewbot/speak")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (typeof data.elevenLabsConfigured === "boolean") {
          setElevenLabsConfigured(data.elevenLabsConfigured);
        }
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, [activeCrop.latitude, activeCrop.longitude, activeCrop.region]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const stopSpeaking = useCallback(() => {
    speechGenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const speakWithBrowserFallback = useCallback((text: string, msgId: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = text
      .replace(/[*_`#>-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  }, []);

  const speakText = useCallback(
    async (text: string, msgId: string) => {
      stopSpeaking();
      const myGen = speechGenRef.current;
      setSpeakingId(msgId);

      if (selectedVoice !== "browser" && elevenLabsConfigured) {
        try {
          const ttsRes = await fetch("/api/dewbot/speak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voiceId: selectedVoice }),
          });

          if (myGen !== speechGenRef.current) return;

          if (ttsRes.ok) {
            const blob = await ttsRes.blob();
            if (myGen !== speechGenRef.current) return;
            const objectUrl = URL.createObjectURL(blob);
            audioUrlRef.current = objectUrl;
            const audio = new Audio(objectUrl);
            audioRef.current = audio;

            const cleanup = () => {
              if (audioUrlRef.current === objectUrl) {
                URL.revokeObjectURL(objectUrl);
                audioUrlRef.current = null;
              }
              if (audioRef.current === audio) {
                audioRef.current = null;
              }
              setSpeakingId((curr) => (curr === msgId ? null : curr));
            };

            audio.onended = cleanup;
            audio.onerror = cleanup;
            await audio.play();
            return;
          }
        } catch {
          // Fall through to browser speech synthesis
        }
      }

      if (myGen !== speechGenRef.current) return;
      speakWithBrowserFallback(text, msgId);
    },
    [elevenLabsConfigured, selectedVoice, speakWithBrowserFallback, stopSpeaking]
  );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      stopSpeaking();
    };
  }, [stopSpeaking]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || sending) return;

      setErrorMsg(null);
      setVoiceStatus(null);
      stopSpeaking();

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      const nextHistory = [...messages, userMsg];
      saveChatMessages(nextHistory);
      setInput("");
      setSending(true);

      try {
        const res = await fetch("/api/dewbot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextHistory.slice(-10).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            context: {
              operatorName: preferences.profileName,
              temperatureUnit: preferences.temperatureUnit,
              preferredLocationName: activeCrop.name,
              latitude: activeCrop.latitude,
              longitude: activeCrop.longitude,
            },
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          mode?: "groq" | "fallback";
          model?: string;
          error?: string;
        };

        if (!res.ok || !data.reply) {
          setErrorMsg(data.error || "DewBot could not respond right now.");
          setSending(false);
          return;
        }

        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          mode: data.mode,
          model: data.model,
        };

        saveChatMessages([...nextHistory, botMsg]);
      } catch {
        setErrorMsg("Network error reaching /api/dewbot.");
      } finally {
        setSending(false);
      }
    },
    [
      activeCrop.latitude,
      activeCrop.name,
      activeCrop.longitude,
      messages,
      preferences.profileName,
      preferences.temperatureUnit,
      sending,
      stopSpeaking,
    ]
  );

  const handleToggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      setVoiceStatus(null);
      return;
    }

    const SpeechRec = getSpeechRecConstructor();
    if (!SpeechRec) {
      setVoiceStatus("Voice input works in Chrome and Edge browsers.");
      return;
    }

    stopSpeaking();
    setErrorMsg(null);
    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    let latestFinal = "";

    recognition.onresult = (event) => {
      let interim = "";
      let finalChunk = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalChunk += txt;
        } else {
          interim += txt;
        }
      }
      if (finalChunk.trim()) {
        latestFinal = finalChunk.trim();
        setInput(latestFinal);
      } else if (interim.trim()) {
        setInput(interim.trim());
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      setVoiceStatus(
        event.error === "not-allowed"
          ? "Microphone permission was blocked."
          : "Could not hear clearly — try again or type your question."
      );
    };

    recognition.onend = () => {
      setListening(false);
      setVoiceStatus(null);
      if (latestFinal) {
        void sendMessage(latestFinal);
      }
    };

    recognitionRef.current = recognition;
    setListening(true);
    setVoiceStatus("Listening... speak your question.");
    recognition.start();
  };

  const handleClearChat = () => {
    stopSpeaking();
    saveChatMessages([]);
    setErrorMsg(null);
  };

  const inputBar = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void sendMessage(input);
      }}
      className={cn(
        "space-y-2",
        messages.length === 0
          ? "rounded-2xl border border-[#CBD7CD] bg-white p-3 shadow-xs"
          : "p-3 sm:p-4 border-t border-[#DCE4DC] bg-white"
      )}
    >
      {(voiceStatus || errorMsg) && (
        <p
          className={cn(
            "text-xs px-1",
            errorMsg
              ? "text-[#9B1C1C] font-medium"
              : listening
              ? "text-[#238B57] font-medium"
              : "text-[#53635A]"
          )}
        >
          {errorMsg || voiceStatus}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant={listening ? "primary" : "outline"}
          size="icon"
          onClick={handleToggleMic}
          disabled={!voiceInputSupported && !listening}
          aria-label={listening ? "Stop listening" : "Speak question"}
          title={
            voiceInputSupported
              ? listening
                ? "Stop listening"
                : "Ask with your voice"
              : "Voice input requires Chrome or Edge"
          }
          className={cn(
            "shrink-0 h-10 w-10",
            listening &&
              "bg-[#E45B5B] hover:bg-[#C94848] border-[#E45B5B] animate-pulse"
          )}
        >
          {listening ? (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4 text-[#238B57]" aria-hidden="true" />
          )}
        </Button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            listening
              ? "Listening..."
              : "Ask DewBot about dew, frost, indoor condensation, or live readings..."
          }
          className="flex-1 h-10 rounded-xl border border-[#CBD7CD] bg-[#F7F9F5] px-3.5 text-sm text-[#17251D] placeholder:text-[#64746B] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#238B57]"
        />

        {speakingId && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={stopSpeaking}
            className="h-10 shrink-0"
          >
            <Square className="h-3.5 w-3.5 fill-current text-[#E45B5B]" />
            Stop
          </Button>
        )}

        <Button
          type="submit"
          variant="primary"
          disabled={sending || !input.trim()}
          className="h-10 shrink-0 px-4"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Send</span>
        </Button>
      </div>
    </form>
  );

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Compact Status & Controls Bar */}
        <Card>
          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7]">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-[#123B2A]">
                DewBot
              </h2>
              <Badge variant="primary" className="text-[11px]">
                <Radio className="h-3 w-3" aria-hidden="true" />
                {groqConfigured === false ? "Built-in Rules" : "Groq AI + Live Data"}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(elevenLabsConfigured || voiceOutputSupported) && (
                <Select
                  value={selectedVoice}
                  onValueChange={(val) => {
                    stopSpeaking();
                    setSelectedVoice(val);
                  }}
                >
                  <SelectTrigger
                    aria-label="Choose Agent Voice"
                    className="h-9 w-auto rounded-xl border-[#CBD7CD] bg-white px-3.5 text-xs font-medium text-[#17251D] shadow-2xs hover:bg-[#EDF5EF]/60"
                  >
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <Volume2
                        className="h-3.5 w-3.5 text-[#238B57] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-[#53635A]">Choose Agent Voice</span>
                      <span className="h-3.5 w-px bg-[#DCE4DC]" aria-hidden="true" />
                      <span className="font-semibold text-[#123B2A]">
                        <SelectValue />
                      </span>
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    {AGENT_VOICE_OPTIONS.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {messages.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearChat}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Chat
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Conversation Area */}
        <Card className="overflow-hidden">
          <CardContent className="p-0 flex flex-col">
            <div className="min-h-[380px] max-h-[520px] overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#F7F9F5]/60">
              {messages.length === 0 ? (
                <div className="py-5 flex flex-col gap-6">
                  <div className="text-center space-y-2 max-w-md mx-auto pb-1">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDF5EF] text-[#238B57] mx-auto">
                      <Sparkles className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-[#123B2A]">
                      Ask DewBot anything about crops, moisture, or live alerts
                    </h3>
                    <p className="text-xs text-[#53635A] pb-1">
                      Type below, tap the microphone to speak, or pick a suggested question:
                    </p>
                  </div>

                  {inputBar}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {SUGGESTED_QUESTIONS.map((item) => (
                      <button
                        key={item.prompt}
                        type="button"
                        onClick={() => void sendMessage(item.prompt)}
                        className="text-left rounded-xl border border-[#DCE4DC] bg-white p-3.5 hover:border-[#238B57]/60 hover:bg-[#EDF5EF]/40 transition-colors cursor-pointer group"
                      >
                        <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-[#238B57] mb-1">
                          {item.tag}
                        </span>
                        <p className="text-xs sm:text-sm text-[#17251D] group-hover:text-[#123B2A] leading-snug">
                          {item.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const isSpeakingThis = speakingId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex items-start gap-3",
                          isUser ? "justify-end" : "justify-start"
                        )}
                      >
                        {!isUser && (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7] mt-0.5">
                            <Bot className="h-4 w-4" aria-hidden="true" />
                          </span>
                        )}

                        <div
                          className={cn(
                            "max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs",
                            isUser
                              ? "bg-[#123B2A] text-white rounded-tr-sm"
                              : "bg-white border border-[#DCE4DC] text-[#17251D] rounded-tl-sm"
                          )}
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          ) : (
                            <FormattedBotMessage content={msg.content} />
                          )}
                          <div
                            className={cn(
                              "mt-3 flex flex-wrap items-center justify-between gap-3",
                              !isUser && "pt-3 border-t border-[#EEF2EE]"
                            )}
                          >
                            <span
                              className={cn(
                                "text-[11px]",
                                isUser ? "text-white/65" : "text-[#64746B]"
                              )}
                            >
                              {msg.timestamp}
                            </span>

                            {!isUser && (elevenLabsConfigured || voiceOutputSupported) && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  isSpeakingThis
                                    ? stopSpeaking()
                                    : void speakText(msg.content, msg.id)
                                }
                                className={cn(
                                  "h-9 px-4 text-xs font-semibold transition-colors",
                                  isSpeakingThis
                                    ? "bg-[#FEECEC] border-[#F5B7B7] text-[#9B1C1C] hover:bg-[#E45B5B] hover:border-[#E45B5B] hover:text-white"
                                    : "bg-[#EDF5EF] border-[#CBE0CF] text-[#123B2A] hover:bg-[#238B57] hover:border-[#238B57] hover:text-white"
                                )}
                              >
                                {isSpeakingThis ? (
                                  <>
                                    <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                    Stop
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                                    Listen Response
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </div>

                        {isUser && (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF5EF] border border-[#DCE4DC] text-[#123B2A] mt-0.5">
                            <User className="h-4 w-4" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {sending && (
                    <div className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#123B2A] text-[#B7E4C7]">
                        <Bot className="h-4 w-4 animate-pulse" aria-hidden="true" />
                      </span>
                      <div className="rounded-2xl rounded-tl-sm bg-white border border-[#DCE4DC] px-4 py-3 text-xs text-[#53635A]">
                        Checking live DewGuard readings...
                      </div>
                    </div>
                  )}

                  <div ref={bottomRef} />
                </>
              )}
            </div>

            {/* Input & Voice Bar + Quick Suggested Prompts when chat is active */}
            {messages.length > 0 && (
              <>
                {inputBar}
                <div className="px-4 pb-3 pt-1 bg-white flex items-center gap-2 overflow-x-auto">
                  {SUGGESTED_QUESTIONS.slice(0, 4).map((item) => (
                    <button
                      key={item.tag}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(item.prompt)}
                      className="shrink-0 rounded-full border border-[#DCE4DC] bg-[#F7F9F5] px-3 py-1 text-[11px] font-medium text-[#123B2A] hover:border-[#238B57] hover:bg-[#EDF5EF] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {item.tag}
                    </button>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
