"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AudioLines,
  ChevronDown,
  FileText,
  HeartHandshake,
  History,
  ListOrdered,
  Star,
  Sparkles,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  RotateCcw,
  Zap,
  type LucideIcon,
} from "lucide-react";
import SupportResources from "@/components/SupportResources";
import { COMFORT_LABELS, ReflectionCard } from "@/components/ResultsV2";
import { scenarioVisual } from "@/components/scenarioVisuals";
import { getScenario } from "@/lib/scenarios";
import { shouldShowScore, type CoachPreferences } from "@/lib/preferences";
import { listSessions } from "@/lib/sessions";
import type { SpeechSession } from "@/lib/types";
import { cn, formatDate, formatTime } from "@/lib/utils";

const SUPERPOWER_ICONS: LucideIcon[] = [Target, HeartHandshake, ListOrdered, Star];

const FOCUS_STYLES: Record<string, string> = {
  Tone: "bg-violet-100 text-violet-700",
  Pacing: "bg-sky-100 text-sky-700",
  Pauses: "bg-amber-100 text-amber-700",
  Fillers: "bg-cyan-100 text-cyan-700",
  Clarity: "bg-emerald-100 text-emerald-700",
  Structure: "bg-blue-100 text-blue-700",
  Content: "bg-indigo-100 text-indigo-700",
};

/** Splits "Title: detail" into its parts. */
function splitTitle(text: string): { title: string; detail: string } {
  const i = text.indexOf(":");
  if (i > 0 && i < 60) return { title: text.slice(0, i).trim(), detail: text.slice(i + 1).trim() };
  return { title: text, detail: "" };
}

function ConfidenceRing({ score }: { score: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center" role="img" aria-label={`Confidence ${clamped} out of 100`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} stroke="rgba(255,255,255,.22)" strokeWidth="8" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={r}
          stroke="white"
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          className="transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      <div className="text-center">
        <p className="text-4xl font-semibold">{clamped}</p>
        <p className="text-xs font-medium uppercase tracking-wide text-blue-100">Confidence</p>
      </div>
    </div>
  );
}

export default function CoachingReport({
  session: initialSession,
  prefs,
  practiceAgainHref,
  onDelete,
}: {
  session: SpeechSession;
  prefs: CoachPreferences;
  practiceAgainHref: string;
  onDelete: () => void;
}) {
  const [session, setSession] = useState(initialSession);
  const [previous, setPrevious] = useState<SpeechSession | null>(null);
  const a = session.analysis;
  const profile = getScenario(session.scenario);
  const { icon: ScenarioIcon } = scenarioVisual(profile?.id);
  const showScore = shouldShowScore(prefs, profile?.id);
  const superpowers = a.superpowers ?? [];
  const breakdown = a.coachingBreakdown;
  const plan = a.actionPlan ?? [];
  const skip = new Set(prefs.skipTopics);

  // Last attempt at the same scenario and prompt, for "since last time".
  useEffect(() => {
    let cancelled = false;
    listSessions()
      .then((all) => {
        if (cancelled) return;
        const prior = all
          .filter(
            (s) =>
              s.id !== session.id &&
              s.scenario === session.scenario &&
              (s.customQuestion ?? "") === (session.customQuestion ?? "") &&
              s.createdAt < session.createdAt
          )
          .sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0];
        setPrevious(prior ?? null);
      })
      .catch(() => setPrevious(null));
    return () => {
      cancelled = true;
    };
  }, [session.id, session.scenario, session.customQuestion, session.createdAt]);

  const delta = previous && showScore && !a.safety?.concern ? (a.confidenceScore ?? 0) - (previous.analysis.overallScore ?? 0) : null;

  const breakdownCards: { title: string; icon: LucideIcon; text: string }[] = breakdown
    ? [
        { title: "Tone & energy", icon: Zap, text: breakdown.toneAndEnergy },
        { title: "Pacing & pauses", icon: Timer, text: breakdown.pacingAndPauses },
        { title: "Fillers & clarity", icon: AudioLines, text: breakdown.fillersAndClarity },
      ].filter((c) => c.text)
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to coach
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={practiceAgainHref}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700"
          >
            <RotateCcw className="h-4 w-4" /> Practice again
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-50 hover:text-rose-600"
            aria-label="Delete this session"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero */}
      <section className="flex flex-col gap-6 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-7 text-white shadow-xl shadow-blue-600/20 sm:flex-row sm:items-center sm:p-8">
        <div className="min-w-0 flex-1">
          <p className="flex items-start gap-2 text-sm font-medium text-blue-100">
            <ScenarioIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {session.scenario}
              {session.customQuestion ? ` · “${session.customQuestion}”` : ""} · {formatDate(session.createdAt)}
            </span>
          </p>
          <h1
            className={cn(
              "mt-3 font-semibold leading-snug",
              (a.encouragingHook?.length ?? 0) > 140 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
            )}
          >
            {a.encouragingHook || "Thanks for practicing. Every run makes the next one easier."}
          </h1>
          {delta !== null && (
            <p className="mt-3 text-sm text-blue-100">
              {delta > 0
                ? `Up ${delta} points since your last try at this. Your practice is paying off.`
                : delta === 0
                  ? "Holding steady since your last try. Consistency is a skill too."
                  : "A little lower than last time, which is normal. Every run teaches you something."}
            </p>
          )}
        </div>
        {showScore && !a.safety?.concern && <ConfidenceRing score={a.confidenceScore ?? 0} />}
      </section>

      {a.safety?.concern && <SupportResources message={a.safety.message} />}

      {prefs.askReflection && !session.reflection && !a.safety?.concern && (
        <ReflectionCard session={session} onSaved={(r) => setSession((s) => ({ ...s, reflection: r }))} />
      )}

      {/* Superpowers */}
      {superpowers.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Sparkles className="h-5 w-5 text-amber-500" /> Your superpowers
          </h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {superpowers.map((p, i) => {
              const { title, detail } = splitTitle(p);
              const Icon = SUPERPOWER_ICONS[i % SUPERPOWER_ICONS.length];
              return (
                <div key={i} className="rounded-3xl border border-amber-200 bg-amber-50/60 p-5">
                  <Icon className="h-5 w-5 text-amber-600" />
                  <p className="mt-3 font-semibold text-slate-900">{title}</p>
                  {detail && <p className="mt-1 text-sm text-slate-600">{detail}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Coaching breakdown */}
      {breakdownCards.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-slate-900">Coaching breakdown</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-3">
            {breakdownCards.map(({ title, icon: Icon, text }) => (
              <div key={title} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="flex items-center gap-2 font-semibold text-slate-900">
                  <Icon className="h-4 w-4 text-blue-600" /> {title}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Growth opportunities */}
      {plan.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
            {plan.length === 1 ? "Your growth opportunity" : "Growth opportunities"}
          </h2>
          <ol className="mt-5 space-y-4">
            {plan.map((item, i) => (
              <li key={i} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center gap-2">
                  {plan.length > 1 && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">{i + 1}</span>
                  )}
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", FOCUS_STYLES[item.focusArea] ?? "bg-slate-100 text-slate-700")}>
                    {item.focusArea}
                  </span>
                </div>
                {item.observation && (
                  <p className="mt-3 text-sm text-slate-600">
                    <span className="font-medium text-slate-900">What I noticed: </span>
                    {item.observation}
                  </p>
                )}
                {item.coachTip && (
                  <p className="mt-2 rounded-xl bg-blue-50 p-3 text-sm text-slate-700">
                    <span className="font-semibold text-blue-700">Coach tip: </span>
                    {item.coachTip}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {previous && (
        <section className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <History className="h-5 w-5 shrink-0 text-blue-600" />
          <p className="flex-1 text-sm text-slate-700">
            You last practiced this on {formatDate(previous.createdAt)}
            {previous.reflection ? `, and it felt ${COMFORT_LABELS[previous.reflection.comfort].toLowerCase()}` : ""}.
            {session.reflection ? ` This time it felt ${COMFORT_LABELS[session.reflection.comfort].toLowerCase()}.` : ""}
          </p>
          <Link href={`/results/${previous.id}`} className="text-sm font-medium text-blue-600 hover:text-blue-700">
            Open your last try
          </Link>
        </section>
      )}

      {/* Details */}
      <details className="group rounded-3xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-6 text-base font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-blue-600" /> Transcript and numbers
          <ChevronDown className="ml-auto h-5 w-5 text-slate-400 transition group-open:rotate-180" />
        </summary>
        <div className="space-y-4 border-t border-slate-100 p-6">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
            {a.metrics?.durationSeconds ? <span>Length: {formatTime(a.metrics.durationSeconds)}</span> : null}
            {!skip.has("pace") && a.metrics?.wpm ? (
              <span>
                Pace: {a.metrics.wpm} wpm
                {profile ? ` (common here: ${profile.delivery.idealWpm[0]}–${profile.delivery.idealWpm[1]})` : ""}
              </span>
            ) : null}
            {!skip.has("fillers") && (a.metrics?.fillerWordsDetected?.length ?? 0) > 0 && (
              <span>
                Filler words ({a.metrics.fillerWordCount}): {a.metrics.fillerWordsDetected.map((w) => `“${w}”`).join(", ")}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
            {a.transcript || "No transcript was generated. The recording may have been silent."}
          </p>
        </div>
      </details>

      {session.reflection && (
        <p className="text-center text-xs text-slate-500">
          You said this felt: {COMFORT_LABELS[session.reflection.comfort]}
          {session.reflection.note ? ` · “${session.reflection.note}”` : ""}
        </p>
      )}
    </div>
  );
}
