"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import {
  AlertCircle,
  Check,
  ChevronDown,
  FileAudio,
  Loader2,
  Mic,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Target,
  Upload,
  Wind,
} from "lucide-react";
import Waveform from "@/components/Waveform";
import WarmUp from "@/components/WarmUp";
import IntentFields from "@/components/IntentFields";
import DraftHelper from "@/components/DraftHelper";
import { useAuth } from "@/components/AuthProvider";
import { scenarioVisual } from "@/components/scenarioVisuals";
import type { AnalysisResult, SpeakingIntent, SpeechSession } from "@/lib/types";
import { usePreferences } from "@/lib/preferences-store";
import { COME_ACROSS_OPTIONS, KEY_MESSAGE_MAX } from "@/lib/preferences";
import { DEFAULT_SCENARIO, SCENARIOS, formatSecondsRange, getScenario } from "@/lib/scenarios";
import { saveSession } from "@/lib/sessions";
import { MAX_AUDIO_BYTES, RECORDING_BITS_PER_SECOND, TOO_LARGE_TIP, formatMegabytes } from "@/lib/audio-limits";
import { cn, formatTime } from "@/lib/utils";

interface UsageInfo {
  enabled: boolean;
  isGuest: boolean;
  used: number;
  limit: number;
}

type Status = "idle" | "recording" | "recorded" | "analyzing";

const MAX_RECORDING_SECONDS = 10 * 60;
const PROMPT_MAX = 2000;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

/** Audio goes to the coach as Base64 inside JSON (never FormData). */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") return reject(new Error("Failed to read audio."));
      // readAsDataURL returns "data:<mime>;base64,<payload>"; send only the payload.
      const idx = result.indexOf(",");
      resolve(idx === -1 ? result : result.slice(idx + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read audio."));
    reader.readAsDataURL(blob);
  });
}

export default function PracticeStudioPage() {
  const router = useRouter();
  const auth = useAuth();
  const { prefs } = usePreferences();

  const [scenarioId, setScenarioId] = useState<string>(DEFAULT_SCENARIO.id);
  const [prompt, setPrompt] = useState("");
  const [intent, setIntent] = useState<SpeakingIntent>({});
  const [showIntent, setShowIntent] = useState(false);
  const [showWarmUp, setShowWarmUp] = useState(false);

  const [status, setStatus] = useState<Status>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [analysisStep, setAnalysisStep] = useState("");
  const [usage, setUsage] = useState<UsageInfo | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const scenarioDef = getScenario(scenarioId) ?? DEFAULT_SCENARIO;
  const scenario = scenarioDef.name;
  const targetPrompt = prompt.trim();

  // Links like /practice?scenario=job-interview&question=...&goal=...&feel=Calm,Direct
  // (used by the dashboard's scenario cards and by "Practice again").
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = getScenario(params.get("scenario"));
    if (fromUrl) setScenarioId(fromUrl.id);
    const question = params.get("question")?.trim();
    if (question) setPrompt(question.slice(0, PROMPT_MAX));
    const goal = params.get("goal")?.trim();
    const feel = params
      .get("feel")
      ?.split(",")
      .map((f) => f.trim())
      .filter((f) => COME_ACROSS_OPTIONS.includes(f));
    if (goal || feel?.length) {
      setIntent({
        ...(goal ? { keyMessage: goal.slice(0, KEY_MESSAGE_MAX) } : {}),
        ...(feel?.length ? { comeAcross: feel.slice(0, 4) } : {}),
      });
      setShowIntent(true);
    }
  }, []);

  const cleanIntent = useMemo<SpeakingIntent | undefined>(() => {
    const keyMessage = intent.keyMessage?.trim();
    const comeAcross = intent.comeAcross?.filter(Boolean) ?? [];
    if (!keyMessage && comeAcross.length === 0) return undefined;
    return { ...(keyMessage ? { keyMessage } : {}), ...(comeAcross.length ? { comeAcross } : {}) };
  }, [intent]);

  const surpriseMe = () => {
    const pool = scenarioDef.questions.filter((q) => q !== prompt);
    setPrompt(pool[Math.floor(Math.random() * pool.length)]);
  };

  // "N of M coaching sessions left today" (only when daily limits are configured on the server).
  const refreshUsage = useCallback(() => {
    fetch("/api/usage", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((u: UsageInfo | null) => setUsage(u))
      .catch(() => setUsage(null));
  }, []);

  useEffect(() => {
    if (!auth.loading) refreshUsage();
  }, [auth.loading, auth.user?.id, refreshUsage]);

  const stopStream = useCallback((s: MediaStream | null) => {
    s?.getTracks().forEach((t) => t.stop());
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      stopStream(stream);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetPractice = useCallback(() => {
    clearTimer();
    setElapsed(0);
    setAudioBlob(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSourceLabel("");
    setError(null);
    setErrorCode(null);
    setStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [audioUrl, clearTimer]);

  const startPractice = useCallback(async () => {
    setError(null);
    setErrorCode(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Your browser doesn't support the microphone here. You can upload a recording instead.");
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(mediaStream, {
        ...(mimeType ? { mimeType } : {}),
        // Speech-quality bitrate keeps long practice runs under the upload limit.
        audioBitsPerSecond: RECORDING_BITS_PER_SECOND,
      });
      chunksRef.current = [];
      let recordedBytes = 0;
      let stoppedForSize = false;

      recorder.ondataavailable = (e) => {
        if (!e.data || e.data.size === 0) return;
        chunksRef.current.push(e.data);
        recordedBytes += e.data.size;
        // Safety net in case the browser ignores the requested bitrate.
        if (recordedBytes > MAX_AUDIO_BYTES * 0.95 && recorder.state === "recording") {
          stoppedForSize = true;
          recorder.stop();
          clearTimer();
        }
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (stoppedForSize) {
          setError("We stopped automatically at the maximum length. Your coach can still review what you said.");
        }
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setSourceLabel("Your practice run");
        setStatus("recorded");
        stopStream(mediaStream);
        setStream(null);
      };
      recorder.onerror = () => {
        setError("Something interrupted the microphone. Please try again.");
        clearTimer();
        stopStream(mediaStream);
        setStream(null);
        setStatus("idle");
      };

      recorderRef.current = recorder;
      setStream(mediaStream);
      setAudioBlob(null);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
      setElapsed(0);
      setStatus("recording");
      recorder.start(250);

      startedAtRef.current = Date.now();
      clearTimer();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsed(secs);
        if (secs >= MAX_RECORDING_SECONDS && recorderRef.current?.state === "recording") {
          recorderRef.current.stop();
          clearTimer();
        }
      }, 250);
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError("Microphone access is off. Allow it in your browser, or upload a recording instead.");
      } else if (name === "NotFoundError") {
        setError("No microphone was found. Connect one, or upload a recording instead.");
      } else {
        setError("We couldn't start the microphone. Please try again, or upload a recording instead.");
      }
      setStatus("idle");
    }
  }, [audioUrl, clearTimer, stopStream]);

  const finishPractice = useCallback(() => {
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, [clearTimer]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setError(null);
      if (!file.type.startsWith("audio/")) {
        setError("Please choose an audio file (mp3, wav, m4a, webm, ogg, and so on).");
        e.target.value = "";
        return;
      }
      if (file.size > MAX_AUDIO_BYTES) {
        setError(`That file is ${formatMegabytes(file.size)}, and the limit is ${formatMegabytes(MAX_AUDIO_BYTES)}. ${TOO_LARGE_TIP}`);
        e.target.value = "";
        return;
      }
      clearTimer();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(file);
      setAudioUrl(URL.createObjectURL(file));
      setSourceLabel(file.name);
      setElapsed(0);
      setStatus("recorded");
    },
    [audioUrl, clearTimer]
  );

  const getCoaching = useCallback(async () => {
    if (!audioBlob) return;
    setError(null);
    setErrorCode(null);
    if (audioBlob.size > MAX_AUDIO_BYTES) {
      setError(`This practice run is ${formatMegabytes(audioBlob.size)}, and the limit is ${formatMegabytes(MAX_AUDIO_BYTES)}. ${TOO_LARGE_TIP}`);
      return;
    }
    setStatus("analyzing");
    try {
      setAnalysisStep("Getting your practice ready…");
      const base64Audio = await blobToBase64(audioBlob);

      setAnalysisStep("Your coach is listening…");
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio: base64Audio,
          mimeType: audioBlob.type || "audio/webm",
          scenario,
          customQuestion: targetPrompt || undefined,
          intent: cleanIntent,
          preferences: prefs,
        }),
      });
      // Hosting platforms reject oversized requests before our code runs, with a non-JSON body.
      if (res.status === 413) throw new Error(`This audio is too large to upload. ${TOO_LARGE_TIP}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) {
        setErrorCode(typeof data?.code === "string" ? data.code : null);
        refreshUsage();
        throw new Error(data?.error || `Something went wrong (${res.status}). Please try again.`);
      }

      setAnalysisStep("Writing your coaching notes…");
      const session: SpeechSession = {
        id: uuidv4(),
        createdAt: new Date().toISOString(),
        scenario,
        customQuestion: targetPrompt || undefined,
        ...(cleanIntent ? { intent: cleanIntent } : {}),
        analysis: data as AnalysisResult,
      };
      await saveSession(session);
      router.push(`/results/${session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setStatus("recorded");
    }
  }, [audioBlob, scenario, targetPrompt, cleanIntent, prefs, refreshUsage, router]);

  const isRecording = status === "recording";
  const isAnalyzing = status === "analyzing";
  const setupLocked = isRecording || isAnalyzing;
  const statusLabel = isRecording
    ? "Practicing"
    : status === "recorded"
      ? "Nice work! Ready for feedback"
      : isAnalyzing
        ? "Your coach is listening"
        : "Ready when you are";

  return (
    <div className="space-y-8">
      {showWarmUp && <WarmUp onClose={() => setShowWarmUp(false)} />}

      <header>
        <p className="text-sm font-medium text-blue-600">Practice Studio</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Let&apos;s practice.</h1>
        <p className="mt-1 text-slate-500">Only you hear this. Take as many tries as you like.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Scenario + target prompt */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-700" id="scenario-label">
              Scenario
            </p>
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="scenario-label">
              {SCENARIOS.map((s) => {
                const on = s.id === scenarioId;
                const { icon: Icon, accent } = scenarioVisual(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={setupLocked}
                    onClick={() => setScenarioId(s.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm transition disabled:opacity-60",
                      on
                        ? "bg-blue-600 font-medium text-white shadow-sm shadow-blue-600/30"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <Icon className={cn("h-4 w-4", on ? "text-white" : accent)} />
                    {s.name}
                  </button>
                );
              })}
            </div>

            <label htmlFor="target-prompt" className="mt-6 block text-sm font-medium text-slate-700">
              Target prompt
            </label>
            <textarea
              id="target-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value.slice(0, PROMPT_MAX))}
              disabled={setupLocked}
              rows={2}
              placeholder="Type the question you're answering, or pick one below."
              className="mt-2 block w-full resize-y rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Need ideas?</span>
              {scenarioDef.questions.slice(0, 3).map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={setupLocked}
                  onClick={() => setPrompt(q)}
                  className={cn(
                    "rounded-full px-3 py-1 text-left transition disabled:opacity-60",
                    prompt === q ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {q}
                </button>
              ))}
              <button
                type="button"
                disabled={setupLocked}
                onClick={surpriseMe}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-slate-600 hover:bg-slate-200 disabled:opacity-60"
              >
                <Shuffle className="h-3.5 w-3.5" /> Surprise me
              </button>
            </div>
          </section>

          {/* Studio */}
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium",
                  isRecording ? "bg-rose-50 text-rose-600" : status === "recorded" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                )}
              >
                <span className={cn("h-2 w-2 rounded-full", isRecording ? "animate-pulse bg-rose-500" : status === "recorded" ? "bg-emerald-500" : "bg-slate-400")} />
                {statusLabel}
              </span>
              <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900">{formatTime(elapsed)}</span>
            </div>

            {targetPrompt && (
              <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                <span className="font-medium text-slate-900">{scenario}: </span>
                {targetPrompt}
              </p>
            )}

            <div className="mt-5 overflow-hidden rounded-2xl bg-gradient-to-b from-blue-50 to-white px-4">
              <Waveform stream={stream} active={isRecording} className="h-44 w-full" />
            </div>

            {audioUrl && !isRecording && (
              <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-sm text-slate-700">
                  <FileAudio className="h-4 w-4 text-blue-600" />
                  <span className="truncate font-medium">{sourceLabel}</span>
                </div>
                <audio controls src={audioUrl} className="h-10 w-full sm:ml-auto sm:max-w-sm" />
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {errorCode === "GUEST_LIMIT" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Link href="/signup" className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
                        Create a free account
                      </Link>
                      <Link href="/login?next=/practice" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                        Sign in
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {isAnalyzing ? (
              <div className="mt-8 flex flex-col items-center justify-center gap-3 py-6 text-center" aria-live="polite">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                <p className="text-sm font-medium text-slate-900">{analysisStep || "Your coach is listening…"}</p>
                <p className="text-xs text-slate-500">This usually takes 15 to 30 seconds.</p>
              </div>
            ) : (
              <div className="mt-8 flex flex-col items-center gap-3">
                {status !== "recorded" ? (
                  <button
                    type="button"
                    onClick={isRecording ? finishPractice : startPractice}
                    className={cn(
                      "flex h-20 w-20 items-center justify-center rounded-full text-white shadow-xl transition-transform focus:outline-none focus:ring-4 active:scale-95",
                      isRecording
                        ? "bg-rose-500 shadow-rose-500/30 hover:bg-rose-600 focus:ring-rose-500/30"
                        : "bg-blue-600 shadow-blue-600/30 hover:bg-blue-700 focus:ring-blue-600/30"
                    )}
                    aria-label={isRecording ? "Finish practicing" : "Start practicing"}
                  >
                    {isRecording ? <Square className="h-7 w-7 fill-current" /> : <Mic className="h-8 w-8" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={getCoaching}
                    className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-7 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-600/30 transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-600/30 active:scale-95"
                  >
                    <Sparkles className="h-4 w-4" /> Get my coaching
                  </button>
                )}

                <p className="text-sm text-slate-500">
                  {isRecording
                    ? "Tap to finish when you're done. You can always practice again."
                    : status === "recorded"
                      ? "Happy with that run? Your coach is ready."
                      : "Tap the microphone and start speaking."}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {status === "recorded" && (
                    <button
                      type="button"
                      onClick={resetPractice}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-4 w-4" /> Try again
                    </button>
                  )}
                  {!isRecording && (
                    <>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        <Upload className="h-4 w-4" /> Upload a recording instead
                      </button>
                      <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileChange} className="hidden" />
                    </>
                  )}
                </div>

                {usage?.enabled && (
                  <p className="text-center text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {Math.max(0, usage.limit - usage.used)} of {usage.limit}
                    </span>{" "}
                    coaching sessions left today{usage.isGuest ? " as a guest." : "."}
                    {usage.isGuest && auth.configured && (
                      <>
                        {" "}
                        <Link href="/signup" className="font-medium text-blue-600 hover:text-blue-700">
                          Sign up free
                        </Link>{" "}
                        to save your progress and get more.
                      </>
                    )}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Optional: intention */}
          <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
            <button
              type="button"
              onClick={() => setShowIntent((o) => !o)}
              aria-expanded={showIntent}
              className="flex w-full items-center gap-3 p-6 text-left"
            >
              <Target className="h-5 w-5 shrink-0 text-blue-600" />
              <span className="flex-1">
                <span className="block text-base font-semibold text-slate-900">Set an intention</span>
                <span className="block text-sm text-slate-500">
                  Optional. Tell your coach the message you want to land and how you want to come across.
                </span>
              </span>
              <ChevronDown className={cn("h-5 w-5 text-slate-400 transition", showIntent && "rotate-180")} />
            </button>
            {showIntent && (
              <div className="border-t border-slate-200 p-6">
                <IntentFields intent={intent} onChange={setIntent} disabled={setupLocked} />
              </div>
            )}
          </section>

          <DraftHelper scenario={scenario} question={targetPrompt || undefined} intent={cleanIntent ?? {}} prefs={prefs} disabled={setupLocked} />
        </div>

        {/* Coach sidebar */}
        <aside className="space-y-6">
          <section className="keep-light rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-6 text-white shadow-xl shadow-blue-600/20">
            <p className="flex items-center gap-2 text-sm font-medium text-blue-50">
              <Sparkles className="h-4 w-4" /> Coach&apos;s game plan
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              {scenarioDef.gamePlan.map((step) => (
                <li key={step} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  {step}
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">What&apos;s common here</p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Pace</dt>
                <dd className="font-medium text-slate-900">
                  {scenarioDef.delivery.idealWpm[0]}–{scenarioDef.delivery.idealWpm[1]} wpm
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Length</dt>
                <dd className="font-medium text-slate-900">{formatSecondsRange(scenarioDef.delivery.idealSeconds)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Structure</dt>
                <dd className="mt-1 text-slate-700">{scenarioDef.delivery.structure}</dd>
              </div>
            </dl>
          </section>

          {prefs.offerWarmUp && (
            <button
              type="button"
              onClick={() => setShowWarmUp(true)}
              disabled={setupLocked}
              className="block w-full rounded-3xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-blue-200 hover:bg-blue-50/40 disabled:opacity-60"
            >
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Wind className="h-4 w-4 text-blue-600" /> Nervous? Take a calm minute.
              </p>
              <p className="mt-2 text-sm text-slate-500">A short breathing warm-up before you start.</p>
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
