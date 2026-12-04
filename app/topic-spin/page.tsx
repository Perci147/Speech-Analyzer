"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Circle, Dices, Loader2, Mic, RotateCcw, Square, Timer } from "lucide-react";
import SupportResources from "@/components/SupportResources";
import Waveform from "@/components/Waveform";
import { logActivity } from "@/lib/activity";
import { blobToBase64 } from "@/lib/audio-client";
import {
  SPIN_MAX_SECONDS,
  SPIN_PREP_OPTIONS,
  SPIN_TALK_SECONDS,
  TOPIC_CATEGORIES,
  pickTopic,
  type TopicCategory,
} from "@/lib/interactive";
import { checkMilestones } from "@/lib/milestones";
import { usePreferences } from "@/lib/preferences-store";
import type { SpinCheck } from "@/lib/types";
import { clock, useRecorder } from "@/lib/use-recorder";
import { cn } from "@/lib/utils";

type Phase = "setup" | "spinning" | "prep" | "talking" | "checking" | "result";

const STRUCTURE_ITEMS: { key: keyof SpinCheck["structure"]; label: string; hint: string }[] = [
  { key: "point", label: "A clear point", hint: "Say your answer in the first sentence." },
  { key: "example", label: "An example", hint: "Back it up with one story, example, or reason." },
  { key: "ending", label: "A clear ending", hint: "Finish by coming back to your point." },
];

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export default function TopicSpinPage() {
  const { prefs } = usePreferences();
  const [category, setCategory] = useState<TopicCategory | "any">("any");
  const [prepSeconds, setPrepSeconds] = useState<number>(15);
  const [phase, setPhase] = useState<Phase>("setup");
  const [topic, setTopic] = useState("");
  const [prepLeft, setPrepLeft] = useState(0);
  const [result, setResult] = useState<{ check: SpinCheck; audioUrl: string; seconds: number } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [spins, setSpins] = useState(0);

  const spinTimer = useRef<number | null>(null);
  const prepTimer = useRef<number | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const clearTimers = useCallback(() => {
    if (spinTimer.current) window.clearInterval(spinTimer.current);
    if (prepTimer.current) window.clearInterval(prepTimer.current);
    spinTimer.current = prepTimer.current = null;
  }, []);

  useEffect(
    () => () => {
      clearTimers();
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    },
    [clearTimers]
  );

  const check = async (blob: Blob, seconds: number) => {
    setPhase("checking");
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    const audioUrl = URL.createObjectURL(blob);
    audioUrlRef.current = audioUrl;
    try {
      const res = await fetch("/api/topic-spin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audio: await blobToBase64(blob),
          mimeType: blob.type || "audio/webm",
          topic,
          prepSeconds,
          preferences: prefs,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        setApiError(json?.error ?? "Your coach couldn't check that one. Please try again.");
        setPhase("prep");
        setPrepLeft(0);
        return;
      }
      const spin = json as SpinCheck;
      setResult({ check: spin, audioUrl, seconds });
      setPhase("result");
      if (!spin.noSpeech && !spin.safety.concern) {
        setSpins((n) => n + 1);
        void logActivity("topic-spin", { scenario: topic, landed: spin.structure.point }).then(checkMilestones);
      }
    } catch {
      setApiError("We couldn't reach your coach. Check your connection and try again.");
      setPhase("prep");
      setPrepLeft(0);
    }
  };

  const { recording, stream, elapsed, error: micError, start, stop } = useRecorder({
    maxSeconds: SPIN_MAX_SECONDS,
    minSeconds: 3,
    onComplete: (blob, seconds) => void check(blob, seconds),
  });
  const error = micError ?? apiError;

  // The recorder's own state decides when talking ends (stopped, cancelled, or too short).
  useEffect(() => {
    if (phase === "talking" && !recording) {
      const t = window.setTimeout(() => setPhase((p) => (p === "talking" ? "prep" : p)), 50);
      return () => window.clearTimeout(t);
    }
  }, [phase, recording]);

  const startTalking = useCallback(async () => {
    clearTimers();
    setPrepLeft(0);
    setApiError(null);
    const ok = await start();
    setPhase(ok ? "talking" : "prep");
  }, [clearTimers, start]);

  const beginPrep = useCallback(
    (chosen: string) => {
      setTopic(chosen);
      setPhase("prep");
      setPrepLeft(prepSeconds);
      const endsAt = Date.now() + prepSeconds * 1000;
      prepTimer.current = window.setInterval(() => {
        const left = Math.ceil((endsAt - Date.now()) / 1000);
        setPrepLeft(Math.max(0, left));
        if (left <= 0) void startTalking();
      }, 200);
    },
    [prepSeconds, startTalking]
  );

  const spin = (sameTopic = false) => {
    clearTimers();
    setApiError(null);
    setResult(null);
    if (sameTopic && topic) {
      beginPrep(topic);
      return;
    }
    const landed = pickTopic(category, topic).topic;
    if (prefersReducedMotion()) {
      beginPrep(landed);
      return;
    }
    setPhase("spinning");
    let ticks = 0;
    spinTimer.current = window.setInterval(() => {
      ticks++;
      if (ticks >= 14) {
        if (spinTimer.current) window.clearInterval(spinTimer.current);
        spinTimer.current = null;
        beginPrep(landed);
      } else {
        setTopic(pickTopic(category).topic);
      }
    }, 80);
  };

  const backToSetup = () => {
    clearTimers();
    if (recording) stop(true);
    setPhase("setup");
    setResult(null);
    setApiError(null);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Practice Studio
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
            <Dices className="h-6 w-6 text-blue-600" /> Topic Spin
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            A surprise topic, a few seconds to think, then talk for about a minute. It builds the skill of speaking without a script.
          </p>
        </div>
        {spins > 0 && (
          <p className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-800">
            {spins} spin{spins === 1 ? "" : "s"} this visit
          </p>
        )}
      </header>

      {phase === "setup" && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">Kind of topic</h2>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Kind of topic">
            {TOPIC_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={category === c.value}
                onClick={() => setCategory(c.value)}
                className={cn(
                  "rounded-xl border px-3.5 py-2 text-sm font-medium transition",
                  category === c.value ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 text-slate-800 hover:bg-slate-50"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          <h2 className="mt-5 text-sm font-semibold text-slate-900">Time to think first</h2>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Time to think first">
            {SPIN_PREP_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={prepSeconds === s}
                onClick={() => setPrepSeconds(s)}
                className={cn(
                  "rounded-xl border px-3.5 py-2 text-sm font-medium transition",
                  prepSeconds === s ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 text-slate-800 hover:bg-slate-50"
                )}
              >
                {s} seconds
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-medium text-slate-900">A simple shape that works</p>
            <p className="mt-1">
              <span className="font-medium">Point</span> (your answer) → <span className="font-medium">Example</span> (one story or reason) →{" "}
              <span className="font-medium">Point again</span> (to finish).
            </p>
          </div>

          <button
            type="button"
            onClick={() => spin()}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700"
          >
            <Dices className="h-5 w-5" /> Spin
          </button>
          <p className="mt-3 text-xs text-slate-500">Recording starts on its own when the thinking time ends. You can start sooner.</p>
        </section>
      )}

      {(phase === "spinning" || phase === "prep" || phase === "talking" || phase === "checking") && (
        <section className="keep-light rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-7 text-white shadow-xl shadow-blue-600/20 sm:p-8">
          <p className="text-sm font-medium text-blue-50">{phase === "spinning" ? "Spinning…" : "Your topic"}</p>
          <p
            className={cn("mt-3 min-h-[4rem] text-2xl font-semibold leading-snug sm:text-3xl", phase === "spinning" && "opacity-80")}
            aria-live={phase === "spinning" ? "off" : "polite"}
          >
            {topic}
          </p>

          {phase === "prep" && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {prepLeft > 0 && (
                <p className="flex items-center gap-2 text-blue-50" role="timer" aria-live="off">
                  <Timer className="h-5 w-5" />
                  <span className="font-mono text-3xl font-semibold tabular-nums text-white">{prepLeft}</span>
                  <span className="text-sm">seconds to think</span>
                </p>
              )}
              <button
                type="button"
                onClick={() => void startTalking()}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
              >
                <Mic className="h-4 w-4" /> {prepLeft > 0 ? "Start talking now" : "Start talking"}
              </button>
              <button type="button" onClick={() => spin()} className="text-sm font-medium text-blue-50 underline-offset-2 hover:underline">
                Spin again
              </button>
              <button type="button" onClick={backToSetup} className="text-sm font-medium text-blue-50 underline-offset-2 hover:underline">
                Change settings
              </button>
            </div>
          )}

          {phase === "talking" && (
            <div className="mt-6">
              <div className="flex items-center justify-between text-sm text-blue-50">
                <span className="flex items-center gap-2 font-medium">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-400" aria-hidden /> Recording
                </span>
                <span className="font-mono tabular-nums text-white">
                  {clock(elapsed)} / {clock(SPIN_TALK_SECONDS)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25" aria-hidden>
                <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${Math.min(100, (elapsed / SPIN_TALK_SECONDS) * 100)}%` }} />
              </div>
              {elapsed >= SPIN_TALK_SECONDS && <p className="mt-2 text-sm text-blue-50">That&apos;s a minute. Wrap up when you&apos;re ready.</p>}
              <Waveform stream={stream} active className="mt-3 h-14 w-full" />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => stop(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <Square className="h-4 w-4" /> Done
                </button>
                <button type="button" onClick={() => stop(true)} className="text-sm font-medium text-blue-50 hover:text-white">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {phase === "checking" && (
            <p className="mt-6 flex items-center gap-2 text-blue-50" role="status">
              <Loader2 className="h-5 w-5 animate-spin" /> Your coach is listening…
            </p>
          )}
        </section>
      )}

      {error && phase !== "result" && (
        <p className="text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}

      {phase === "result" && result && (
        <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" aria-live="polite">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your topic · {clock(result.seconds)}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{topic}</p>
          </div>

          {result.check.safety.concern ? (
            <SupportResources message={result.check.safety.message} />
          ) : result.check.noSpeech ? (
            <p className="text-sm text-slate-700">
              {result.check.heard} {result.check.tip}
            </p>
          ) : (
            <>
              <p className="text-slate-800">{result.check.heard}</p>
              <ul className="grid gap-3 sm:grid-cols-3">
                {STRUCTURE_ITEMS.map((item) => {
                  const ok = result.check.structure[item.key];
                  return (
                    <li
                      key={item.key}
                      className={cn("rounded-2xl border p-4", ok ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50")}
                    >
                      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        {ok ? (
                          <Check className="h-4 w-4 text-emerald-700" strokeWidth={3} aria-hidden />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-400" aria-hidden />
                        )}
                        {item.label}
                        <span className="sr-only">{ok ? ": yes" : ": not this time"}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{item.hint}</p>
                    </li>
                  );
                })}
              </ul>
              {result.check.tip && (
                <p className="text-sm text-slate-700">
                  <span className="font-medium text-blue-700">Next spin: </span>
                  {result.check.tip}
                </p>
              )}
            </>
          )}

          <audio controls src={result.audioUrl} className="h-9 w-full" aria-label="Listen to your answer" />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => spin()}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Dices className="h-4 w-4" /> Spin again
            </button>
            <button
              type="button"
              onClick={() => spin(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" /> Same topic again
            </button>
            <button type="button" onClick={backToSetup} className="text-sm font-medium text-slate-600 hover:text-slate-900">
              Change settings
            </button>
          </div>
          {result.check.transcript && (
            <details className="text-sm">
              <summary className="cursor-pointer font-medium text-slate-700">What you said</summary>
              <p className="mt-2 whitespace-pre-wrap leading-7 text-slate-600">{result.check.transcript}</p>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
