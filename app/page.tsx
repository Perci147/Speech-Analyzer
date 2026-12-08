"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, Dices, Lightbulb, Mic, Play, Sparkles, Sunrise, TrendingUp } from "lucide-react";
import WarmUp from "@/components/WarmUp";
import { useAuth } from "@/components/AuthProvider";
import { scenarioVisual } from "@/components/scenarioVisuals";
import { SCENARIOS, formatSecondsRange, getScenario } from "@/lib/scenarios";
import { tipForDay, warmUpForDay } from "@/lib/coaching-content";
import { listSessions } from "@/lib/sessions";
import { usePreferences } from "@/lib/preferences-store";
import { shouldShowScore } from "@/lib/preferences";
import type { SpeechSession } from "@/lib/types";
import { groupByDay, scoreChange, scoreSeries, sessionsInWeek, startOfWeek, weekStreak } from "@/lib/progress";
import { cn, formatDate } from "@/lib/utils";
import { letterFor } from "@/lib/grades";

const PLACEHOLDER_DAY = new Date(2000, 0, 1);

function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** "carson.white151@gmail.com" -> "Carson". Returns "" when there's no clear first name. */
function firstName(email: string | undefined): string {
  const match = email?.match(/^[a-zA-Z]+/);
  if (!match || match[0].length < 2) return "";
  return match[0].charAt(0).toUpperCase() + match[0].slice(1).toLowerCase();
}

/** The title part of "Title: detail", or the whole string. */
function titleOf(text: string): string {
  const i = text.indexOf(":");
  return i > 0 && i < 60 ? text.slice(0, i) : text;
}

function superpowerOf(s: SpeechSession): string | undefined {
  const a = s.analysis;
  const first = a.superpowers?.[0] ?? a.expertBreakdown?.strengths?.[0] ?? a.highlights?.[0]?.why ?? a.strengths?.[0];
  if (!first) return undefined;
  const title = titleOf(first);
  if (title.length <= 48) return title;
  // Older reports have no short name: cut at a word boundary instead of mid-word.
  const cut = title.slice(0, 48);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;—-]+$/, "")}…`;
}

function nextFocusOf(s: SpeechSession): { label: string; tip: string } | undefined {
  const a = s.analysis;
  if (a.coachingExercise?.title) {
    return { label: `Your drill: ${a.coachingExercise.title}`, tip: a.coachingExercise.steps[0] ?? a.coachingExercise.why };
  }
  if (a.actionPlan?.[0]) return { label: a.actionPlan[0].observation || a.actionPlan[0].focusArea, tip: a.actionPlan[0].coachTip };
  if (a.nextSteps?.[0]) return { label: a.nextSteps[0].why || a.nextSteps[0].title, tip: a.nextSteps[0].tryThis };
  if (a.improvements?.[0]) return { label: a.improvements[0].context || a.improvements[0].title, tip: a.improvements[0].exercise };
  return undefined;
}

export default function CoachDashboard() {
  const { user, loading: authLoading, configured } = useAuth();
  const { prefs } = usePreferences();
  const [sessions, setSessions] = useState<SpeechSession[] | null>(null);
  const [showWarmUp, setShowWarmUp] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  // Dates come from the visitor's clock, so set them after the page loads.
  useEffect(() => setNow(new Date()), []);

  useEffect(() => {
    if (authLoading) return;
    listSessions()
      .then(setSessions)
      .catch(() => setSessions([]));
  }, [authLoading, user?.id]);

  // Until the visitor's date is known, use a fixed placeholder that is the same date in every time zone
  // (new Date(0) is Dec 31 in the Americas but Jan 1 on the server), and keep the picks hidden.
  const tip = tipForDay(now ?? PLACEHOLDER_DAY);
  const warmUp = warmUpForDay(now ?? PLACEHOLDER_DAY);
  const hideUntilDated = now ? "" : " invisible";
  const name = firstName(user?.email);

  const progress = useMemo(() => {
    if (!sessions || !now) return null;
    // Same math as the Progress page, so both pages always agree.
    const byDay = groupByDay(sessions);
    const minutes = Math.round(sessions.reduce((sum, s) => sum + (s.analysis.metrics?.durationSeconds ?? 0), 0) / 60);
    const points = scoreSeries(sessions, (s) => shouldShowScore(prefs, getScenario(s.scenario)?.id), Infinity);
    const recent = points.slice(-3);
    return {
      thisWeek: sessionsInWeek(byDay, startOfWeek(now)),
      streak: weekStreak(byDay, now),
      minutes,
      recentScore: recent.length ? Math.round(recent.reduce((a, p) => a + p.score, 0) / recent.length) : null,
      scoreGain: scoreChange(points),
      superpower: sessions.map(superpowerOf).find(Boolean),
    };
  }, [sessions, now, prefs]);

  const latest = sessions?.[0];
  const focus = latest ? nextFocusOf(latest) : undefined;

  return (
    <div className="space-y-10">
      {showWarmUp && <WarmUp exercise={warmUp} onClose={() => setShowWarmUp(false)} />}

      {/* Greeting */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-blue-600" suppressHydrationWarning>
            {now ? now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) : " "}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900" suppressHydrationWarning>
            {now ? greeting(now) : "Welcome"}
            {name ? `, ${name}` : ""}.
          </h1>
          <p className="mt-1 text-slate-500">
            {sessions && sessions.length > 0 ? "Every bit of practice counts. Ready to practice today?" : "Your personal public speaking coach is ready when you are."}
          </p>
        </div>
        <Link
          href="/practice"
          className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700"
        >
          <Mic className="h-4 w-4" /> Start practicing
        </Link>
      </header>

      {/* Warm-up + tip of the day */}
      <section className="grid gap-5 lg:grid-cols-5">
        <div className="keep-light rounded-3xl bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-600 p-7 text-white shadow-xl shadow-blue-600/20 lg:col-span-3">
          <p className="flex items-center gap-2 text-sm font-medium text-blue-50">
            <Sunrise className="h-4 w-4" />
            <span>
              Today&apos;s warm-up<span className={hideUntilDated}> · {warmUp.seconds} seconds</span>
            </span>
          </p>
          <h2 className={`mt-3 text-2xl font-semibold${hideUntilDated}`}>{warmUp.title}</h2>
          <p className={`mt-2 max-w-md text-blue-50${hideUntilDated}`}>{warmUp.summary}</p>
          <button
            type="button"
            onClick={() => setShowWarmUp(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
          >
            <Play className="h-4 w-4" /> Start warm-up
          </button>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-2">
          <p className="flex items-center gap-2 text-sm font-medium text-amber-700">
            <Lightbulb className="h-4 w-4" /> Coach&apos;s tip of the day
          </p>
          <h2 className={`mt-3 text-xl font-semibold text-slate-900${hideUntilDated}`}>{tip.title}</h2>
          <p className={`mt-2 text-slate-600${hideUntilDated}`}>{tip.body}</p>
          <div className={`mt-5 flex flex-wrap gap-2${hideUntilDated}`}>
            {tip.tags.map((t) => (
              <span key={t} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Progress */}
      {sessions === null ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      ) : progress && sessions.length > 0 ? (
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Tile
            label="This week"
            value={`${progress.thisWeek} of ${prefs.weeklyGoal}`}
            sub={
              progress.thisWeek >= prefs.weeklyGoal
                ? "Weekly goal met"
                : progress.streak > 1
                  ? `${progress.streak}-week streak. Keep it going`
                  : `${prefs.weeklyGoal - progress.thisWeek} more to reach your goal`
            }
            good={progress.thisWeek >= prefs.weeklyGoal}
            href="/history"
          />
          <Tile label="Practice time" value={`${progress.minutes} min`} sub="Speaking out loud" />
          {progress.recentScore !== null ? (
            <Tile
              label="Recent grade"
              value={`${letterFor(progress.recentScore)} · ${progress.recentScore}`}
              sub={
                progress.scoreGain !== null && progress.scoreGain > 0
                  ? `Up ${progress.scoreGain} ${progress.scoreGain === 1 ? "point" : "points"} since you started`
                  : "Average of your last few practices"
              }
              good={progress.scoreGain !== null && progress.scoreGain > 0}
              href="/history"
            />
          ) : (
            <Tile label="Practices" value={String(sessions.length)} sub="All time" />
          )}
          <Tile label="Superpower" value={progress.superpower ?? "Keep practicing"} sub="From your coaching" small />
        </section>
      ) : (
        <section className="flex flex-col gap-4 rounded-3xl border border-dashed border-blue-200 bg-blue-50/50 p-6 sm:flex-row sm:items-center">
          <Sparkles className="h-8 w-8 shrink-0 text-blue-600" />
          <div className="flex-1">
            <p className="font-semibold text-slate-900">Your first practice is the hardest one. Let&apos;s make it easy.</p>
            <p className="mt-1 text-sm text-slate-600">
              Pick a situation below, speak for a minute, and your coach will start with what you did well.
            </p>
          </div>
          {configured && !user && (
            <Link href="/signup" className="text-sm font-medium text-blue-600 hover:text-blue-700">
              Create a free account to save progress
            </Link>
          )}
        </section>
      )}

      {/* Quick practice */}
      <Link
        href="/topic-spin"
        className="group flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-md sm:flex-row sm:items-center"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white" aria-hidden>
          <Dices className="h-6 w-6" />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-slate-900">Topic Spin</span>
          <span className="mt-0.5 block text-sm text-slate-600">
            Got two minutes? Spin for a surprise topic, think for a few seconds, then talk for one minute.
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 group-hover:text-blue-800">
          Spin a topic <ArrowRight className="h-4 w-4" />
        </span>
      </Link>

      {/* Situations to practice */}
      <section>
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Situations to practice</h2>
          <p className="text-sm text-slate-500">Pick a moment you want to feel ready for.</p>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SCENARIOS.map((s) => {
            const { icon: Icon, tile } = scenarioVisual(s.id);
            return (
              <Link
                key={s.id}
                href={`/practice?scenario=${s.id}`}
                className="group flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", tile)}>
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">{s.name}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-500">{s.description}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {s.questions.length} prompts · {formatSecondsRange(s.delivery.idealSeconds)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent practice + next focus */}
      {sessions && sessions.length > 0 && (
        <section className="grid gap-5 lg:grid-cols-3">
          <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent practice</h2>
              <Link href="/history" className="text-sm font-medium text-blue-600 hover:text-blue-700">
                See all
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-slate-100">
              {sessions.slice(0, 3).map((s) => {
                const showScore = shouldShowScore(prefs, getScenario(s.scenario)?.id) && !s.analysis.safety?.concern;
                const power = superpowerOf(s);
                const { icon: Icon, tile } = scenarioVisual(getScenario(s.scenario)?.id);
                return (
                  <li key={s.id}>
                    <Link href={`/results/${s.id}`} className="group flex items-center gap-4 py-3">
                      {showScore ? (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-sm font-semibold text-blue-700">
                          {letterFor(s.analysis.overallScore ?? 0)}
                        </div>
                      ) : (
                        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", tile)}>
                          <Icon className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {s.scenario}
                          {s.customQuestion ? ` · “${s.customQuestion}”` : ""}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {formatDate(s.createdAt)}
                          {power ? ` · Superpower: ${power}` : ""}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-600" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-700" /> Your next focus
            </h2>
            {focus ? (
              <>
                <p className="mt-2 text-sm text-slate-600">{focus.label}</p>
                {focus.tip && (
                  <p className="mt-4 rounded-2xl bg-blue-50 p-4 text-sm text-slate-700">
                    <span className="font-semibold text-blue-700">Try this: </span>
                    {focus.tip}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-600">Practice once more and your coach will suggest what to work on next.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  good,
  small,
  href,
}: {
  label: string;
  value: string;
  sub?: string;
  good?: boolean;
  small?: boolean;
  href?: string;
}) {
  const body = (
    <div className={cn("h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm", href && "transition hover:border-blue-300")}>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={cn("mt-1 font-semibold text-slate-900", small ? "text-lg leading-snug" : "text-2xl")}>{value}</p>
      {sub && <p className={cn("text-xs", good ? "text-emerald-700" : "text-slate-500")}>{sub}</p>}
    </div>
  );
  return href ? (
    <Link href={href} aria-label={`${label}: ${value}. See your progress`}>
      {body}
    </Link>
  ) : (
    body
  );
}
