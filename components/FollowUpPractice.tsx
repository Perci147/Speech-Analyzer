"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, MessagesSquare, Mic, RotateCcw, Square, TrendingUp, Volume2, VolumeX } from "lucide-react";
import SupportResources from "@/components/SupportResources";
import Waveform from "@/components/Waveform";
import { logActivity } from "@/lib/activity";
import { MAX_DRILL_SECONDS } from "@/lib/audio-limits";
import { blobToBase64 } from "@/lib/audio-client";
import { MAX_FOLLOW_UPS, type Listener } from "@/lib/interactive";
import { checkMilestones } from "@/lib/milestones";
import type { CoachPreferences } from "@/lib/preferences";
import { primeAudio, speak, stopSpeaking, useReadAloud, useSpeakStatus, useVoiceChoice } from "@/lib/speak";
import type { FollowUpCheck, FollowUpQuestion, SpeakingIntent } from "@/lib/types";
import { clock, useRecorder } from "@/lib/use-recorder";
import { cn } from "@/lib/utils";
import { VOICE_OPTIONS, type VoiceChoice } from "@/lib/voices";

interface Turn extends FollowUpQuestion {
  check?: FollowUpCheck;
  audioUrl?: string;
  seconds?: number;
}

type Status = "idle" | "asking" | "checking";

/**
 * "Answer a follow-up": someone in the scenario's role (an interviewer, an investor...) asks
 * about what the speaker actually said, and they answer out loud. Up to three questions.
 * Recordings stay on this page; only a note that they practiced is kept, for milestones.
 */
export default function FollowUpPractice({
  listener,
  scenario,
  question,
  intent,
  transcript,
  prefs,
}: {
  listener: Listener;
  scenario: string;
  question?: string;
  intent?: SpeakingIntent;
  transcript: string;
  prefs: CoachPreferences;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [apiError, setApiError] = useState<string | null>(null);
  const [retryNote, setRetryNote] = useState<string | null>(null);
  const [readAloud, setReadAloud] = useReadAloud();
  const [voice, setVoice] = useVoiceChoice();
  const speech = useSpeakStatus();
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  useEffect(() => () => turnsRef.current.forEach((t) => t.audioUrl && URL.revokeObjectURL(t.audioUrl)), []);

  const current = turns.length ? turns[turns.length - 1] : undefined;
  const waitingForAnswer = Boolean(current && !current.check);
  const lastCheck = [...turns].reverse().find((t) => t.check)?.check;
  const finished = turns.length > 0 && !waitingForAnswer && !lastCheck?.nextQuestion;
  const ended = Boolean(lastCheck?.safety.concern);

  const say = useCallback((text: string) => readAloud && void speak(text, voice), [readAloud, voice]);

  // Hearing the current question again is the quickest way to compare the two voices.
  const chooseVoice = (next: VoiceChoice) => {
    setVoice(next);
    if (readAloud && current) {
      primeAudio();
      void speak(current.question, next);
    }
  };

  const replay = (text: string) => {
    if (speech.text === text && speech.state !== "idle") {
      stopSpeaking();
      return;
    }
    primeAudio();
    void speak(text, voice);
  };

  const answeredTurns = () =>
    turnsRef.current.filter((t) => t.check).map((t) => ({ question: t.question, answer: t.check!.transcript }));

  const ask = async () => {
    // Unlocks audio during this click, so the question can be read aloud when it arrives.
    if (readAloud) primeAudio();
    setApiError(null);
    setRetryNote(null);
    setStatus("asking");
    turnsRef.current.forEach((t) => t.audioUrl && URL.revokeObjectURL(t.audioUrl));
    setTurns([]);
    try {
      const res = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "ask", scenario, question, intent, preferences: prefs, transcript, turns: [] }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.question) {
        setApiError(json?.error ?? "Couldn't get a follow-up question. Please try again.");
        return;
      }
      setTurns([json as FollowUpQuestion]);
      say(json.question);
    } catch {
      setApiError("We couldn't reach your coach. Check your connection and try again.");
    } finally {
      setStatus("idle");
    }
  };

  const check = async (blob: Blob, seconds: number) => {
    const turn = turnsRef.current[turnsRef.current.length - 1];
    if (!turn) return;
    setStatus("checking");
    setRetryNote(null);
    const audioUrl = URL.createObjectURL(blob);
    try {
      const res = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "answer",
          audio: await blobToBase64(blob),
          mimeType: blob.type || "audio/webm",
          scenario,
          question,
          intent,
          preferences: prefs,
          transcript,
          turns: answeredTurns(),
          followUp: turn.question,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        URL.revokeObjectURL(audioUrl);
        setApiError(json?.error ?? "Your coach couldn't check that answer. Please try again.");
        return;
      }
      const result = json as FollowUpCheck;
      if (result.noSpeech) {
        URL.revokeObjectURL(audioUrl);
        setRetryNote(`${result.heard} ${result.tip}`.trim());
        return;
      }
      setTurns((list) => {
        const done = list.map((t, i) => (i === list.length - 1 ? { ...t, check: result, audioUrl, seconds } : t));
        return result.nextQuestion ? [...done, { question: result.nextQuestion, why: "" }] : done;
      });
      if (result.nextQuestion) say(result.nextQuestion);
      if (!result.safety.concern) void logActivity("follow-up", { scenario, landed: result.answered }).then(checkMilestones);
    } catch {
      URL.revokeObjectURL(audioUrl);
      setApiError("We couldn't reach your coach. Check your connection and try again.");
    } finally {
      setStatus("idle");
    }
  };

  const { recording, stream, elapsed, error: micError, start, stop } = useRecorder({
    maxSeconds: MAX_DRILL_SECONDS,
    onComplete: (blob, seconds) => void check(blob, seconds),
  });
  const error = micError ?? apiError;

  const beginAnswer = () => {
    stopSpeaking();
    setApiError(null);
    setRetryNote(null);
    void start();
  };

  const answeredCount = turns.filter((t) => t.check).length;

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="follow-up-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-blue-700">
            <MessagesSquare className="h-4 w-4" /> Keep the conversation going
          </p>
          <h2 id="follow-up-title" className="mt-2 text-lg font-semibold text-slate-900">
            Answer a follow-up
          </h2>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            {listener.label} has questions about what you said. Answer out loud, like you would in the real thing. Up to{" "}
            {MAX_FOLLOW_UPS} questions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReadAloud(!readAloud)}
            aria-pressed={readAloud}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {readAloud ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Read questions aloud: {readAloud ? "On" : "Off"}
          </button>
          {readAloud && (
            <div role="radiogroup" aria-label="Voice" className="inline-flex rounded-lg border border-slate-200 p-0.5">
              {VOICE_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={voice === o.value}
                  onClick={() => chooseVoice(o.value)}
                  title={o.description}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition",
                    voice === o.value ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  {o.label} voice
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {turns.length === 0 && (
        <button
          type="button"
          onClick={ask}
          disabled={status === "asking"}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-70"
        >
          {status === "asking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessagesSquare className="h-4 w-4" />}
          {status === "asking" ? "Thinking of a question…" : "Ask me a follow-up"}
        </button>
      )}

      {turns.length > 0 && (
        <ol className="mt-5 space-y-4" aria-live="polite">
          {turns.map((t, i) => (
            <li key={i} className="space-y-3">
              {/* The question */}
              <div className="max-w-xl rounded-2xl rounded-tl-sm bg-slate-100 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {listener.label} · Question {i + 1}
                  </p>
                  <button
                    type="button"
                    onClick={() => replay(t.question)}
                    className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    aria-label={
                      speech.text === t.question && speech.state !== "idle"
                        ? `Stop reading question ${i + 1}`
                        : `Read question ${i + 1} aloud`
                    }
                  >
                    {speech.text === t.question && speech.state === "loading" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : speech.text === t.question && speech.state === "playing" ? (
                      <Square className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-base font-medium text-slate-900">{t.question}</p>
                {t.why && <p className="mt-1 text-xs text-slate-600">{t.why}</p>}
              </div>

              {/* Their answer and the quick check */}
              {t.check && (
                <div className="ml-auto max-w-xl rounded-2xl rounded-tr-sm border border-blue-200 bg-blue-50 p-4">
                  {t.check.safety.concern ? (
                    <SupportResources message={t.check.safety.message} />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                          Your answer {t.seconds ? `· ${clock(t.seconds)}` : ""}
                        </p>
                        {t.check.answered ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Answered the question
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            <TrendingUp className="h-3.5 w-3.5" /> Wandered a little
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm text-slate-700">{t.check.heard}</p>
                      {t.check.tip && (
                        <p className="mt-2 text-sm text-slate-700">
                          <span className="font-medium text-blue-700">Next time: </span>
                          {t.check.tip}
                        </p>
                      )}
                      {t.check.tryOpening && (
                        <p className="mt-2 rounded-xl bg-white px-3 py-2 text-sm text-slate-800">
                          <span className="font-medium text-slate-900">Try opening with: </span>“{t.check.tryOpening}”
                        </p>
                      )}
                    </>
                  )}
                  {t.audioUrl && <audio controls src={t.audioUrl} className="mt-3 h-9 w-full" aria-label={`Listen to your answer ${i + 1}`} />}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      {/* Answer controls */}
      {waitingForAnswer && !ended && (
        <div className="mt-4">
          {recording ? (
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-blue-800">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" aria-hidden /> Recording your answer
                </span>
                <span className="font-mono tabular-nums text-slate-700">
                  {clock(elapsed)} / {clock(MAX_DRILL_SECONDS)}
                </span>
              </div>
              <Waveform stream={stream} active className="mt-3 h-14 w-full" />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => stop(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                >
                  <Square className="h-4 w-4" /> Done answering
                </button>
                <button type="button" onClick={() => stop(true)} className="text-sm font-medium text-slate-600 hover:text-slate-900">
                  Cancel
                </button>
              </div>
            </div>
          ) : status === "checking" ? (
            <p className="flex items-center gap-2 text-sm text-slate-600" role="status">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Listening to your answer…
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={beginAnswer}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Mic className="h-4 w-4" /> {retryNote ? "Try answering again" : "Record your answer"}
              </button>
              <span className="text-xs text-slate-500">Take a breath first. A short pause before answering is completely fine.</span>
            </div>
          )}
        </div>
      )}

      {retryNote && (
        <p className="mt-3 text-sm text-slate-700" role="status">
          {retryNote}
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}

      {finished && !ended && (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <p className="flex-1 text-sm text-slate-800">
            You handled {answeredCount} follow-up{answeredCount === 1 ? "" : "s"}. Thinking on your feet gets easier every time you do this.
          </p>
          <button
            type="button"
            onClick={ask}
            disabled={status === "asking"}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50",
              status === "asking" && "opacity-70"
            )}
          >
            {status === "asking" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} New questions
          </button>
        </div>
      )}
    </section>
  );
}
