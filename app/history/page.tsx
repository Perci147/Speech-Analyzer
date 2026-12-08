"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  CloudUpload,
  Flame,
  Heart,
  Mic,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import { clearSessions, deleteSession, deviceSessionCount, importDeviceSessions, listSessions } from "@/lib/sessions";
import { devicePhraseCount, importDevicePhrases, listPhrases } from "@/lib/phrasebook";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/lib/preferences-store";
import { shouldShowScore } from "@/lib/preferences";
import { getScenario } from "@/lib/scenarios";
import { groupByDay, scoreChange, scoreSeries, sessionsInWeek, startOfWeek, weekStreak } from "@/lib/progress";
import ProgressCalendar from "@/components/ProgressCalendar";
import ScoreTrend from "@/components/ScoreTrend";
import { MilestonesSection } from "@/components/Milestones";
import { importDeviceActivity } from "@/lib/activity";
import type { Reflection, SpeechSession } from "@/lib/types";
import { cn, formatDate, formatTime, scoreBg } from "@/lib/utils";
import { letterFor } from "@/lib/grades";

const COMFORT_LABELS: Record<Reflection["comfort"], string> = { 1: "Really hard", 2: "Hard", 3: "Okay", 4: "Good", 5: "Great" };

function average(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function comfortWord(avg: number): string {
  return COMFORT_LABELS[Math.min(5, Math.max(1, Math.round(avg))) as Reflection["comfort"]];
}

export default function HistoryPage() {
  const { configured, user, loading: authLoading } = useAuth();
  const { prefs } = usePreferences();
  const [sessions, setSessions] = useState<SpeechSession[] | null>(null);
  const [phraseCount, setPhraseCount] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [device, setDevice] = useState({ sessions: 0, phrases: 0 });
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoadError(null);
    try {
      setSessions(await listSessions());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load your practices.");
      setSessions([]);
    }
    listPhrases()
      .then((p) => setPhraseCount(p.length))
      .catch(() => setPhraseCount(null));
    setDevice({ sessions: deviceSessionCount(), phrases: devicePhraseCount() });
  }, []);

  // Reload whenever the user signs in or out: the list comes from the account or from this device.
  useEffect(() => {
    if (authLoading) return;
    setSessions(null);
    reload();
  }, [authLoading, user?.id, reload]);

  const handleImport = async () => {
    setImporting(true);
    setImportMessage(null);
    try {
      const s = await importDeviceSessions();
      const p = await importDevicePhrases();
      await importDeviceActivity();
      const parts = [s && `${s} practice${s === 1 ? "" : "s"}`, p && `${p} phrase${p === 1 ? "" : "s"}`].filter(Boolean);
      setImportMessage(`Saved ${parts.join(" and ")} to your account.`);
      await reload();
    } catch (err) {
      setImportMessage(err instanceof Error ? err.message : "Could not save to your account.");
    } finally {
      setImporting(false);
    }
  };

  const stats = useMemo(() => {
    if (!sessions || sessions.length === 0) return null;
    const reflections = sessions.filter((s) => s.reflection).map((s) => s.reflection!.comfort);
    const recentComfort = average(reflections.slice(0, 5));
    const earlierComfort = average(reflections.slice(5, 10));
    const today = new Date();
    const byDay = groupByDay(sessions);
    const allPoints = scoreSeries(sessions, (s) => shouldShowScore(prefs, getScenario(s.scenario)?.id), Infinity);
    const points = allPoints.slice(-20);
    return {
      count: sessions.length,
      totalPracticeSeconds: sessions.reduce((a, s) => a + (s.analysis.metrics?.durationSeconds ?? 0), 0),
      recentComfort,
      comfortTrend: recentComfort !== null && earlierComfort !== null ? recentComfort - earlierComfort : null,
      reflectionCount: reflections.length,
      today,
      byDay,
      thisWeek: sessionsInWeek(byDay, startOfWeek(today)),
      streak: weekStreak(byDay, today),
      points,
      change: scoreChange(allPoints),
    };
  }, [sessions, prefs]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this practice?")) return;
    try {
      await deleteSession(id);
      await reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not delete this practice.");
    }
  };

  const handleClearAll = async () => {
    const where = user ? "from your account" : "from this device";
    if (!window.confirm(`Delete all your practices ${where}? This cannot be undone.`)) return;
    try {
      await clearSessions();
      await reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not clear your practices.");
    }
  };

  const deviceTotal = device.sessions + device.phrases;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Your progress</h1>
          <p className="mt-1 text-sm text-slate-600">See when you practiced, keep your weekly goal, and look back at any practice.</p>
        </div>
        <Link
          href="/practice"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          <Mic className="h-4 w-4" /> Start practicing
        </Link>
      </header>

      {user && deviceTotal > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:flex-row sm:items-center">
          <CloudUpload className="h-6 w-6 shrink-0 text-blue-600" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-900">
              {[
                device.sessions && `${device.sessions} practice${device.sessions === 1 ? "" : "s"}`,
                device.phrases && `${device.phrases} saved phrase${device.phrases === 1 ? "" : "s"}`,
              ]
                .filter(Boolean)
                .join(" and ")}{" "}
              {deviceTotal === 1 ? "is" : "are"} only on this device
            </p>
            <p className="text-sm text-slate-600">Save them to your account to keep them on every device.</p>
          </div>
          <button
            type="button"
            onClick={handleImport}
            disabled={importing}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {importing ? "Saving…" : "Save to my account"}
          </button>
        </section>
      )}

      {importMessage && <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">{importMessage}</p>}
      {loadError && <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{loadError}</p>}

      {configured && !authLoading && !user && sessions !== null && sessions.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-900">Your history is only saved in this browser</p>
            <p className="text-sm text-slate-600">Create a free account to keep your practices and phrases safe on any device.</p>
          </div>
          <Link
            href="/signup"
            className="rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            Create free account
          </Link>
        </section>
      )}

      {sessions === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-slate-900">Ready when you are</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Pick something you want to say, tell the coach what you want to get across, and practice saying it your way.
            There&apos;s no single right way to speak.
          </p>
          <Link
            href="/practice"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            Start your first practice <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : (
        <>
          {stats && (
            <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <GoalCard count={stats.thisWeek} goal={prefs.weeklyGoal} />
              <StatCard
                icon={Flame}
                label="Week streak"
                value={stats.streak ? plural(stats.streak, "week") : "Start one"}
                sub={
                  stats.streak
                    ? "Weeks in a row you practiced"
                    : "Practice this week to start a streak"
                }
              />
              <StatCard
                icon={Heart}
                label="How practice feels"
                value={stats.recentComfort !== null ? comfortWord(stats.recentComfort) : "No check-ins yet"}
                sub={
                  stats.comfortTrend !== null
                    ? stats.comfortTrend > 0.25
                      ? "Feeling easier than before"
                      : stats.comfortTrend < -0.25
                        ? "A bit harder lately, and that's okay"
                        : "About the same as before"
                    : stats.reflectionCount
                      ? `From ${stats.reflectionCount} check-in${stats.reflectionCount === 1 ? "" : "s"}`
                      : "Answer “How did that feel?” after practicing"
                }
              />
              <StatCard
                icon={BookOpen}
                label="Phrases saved"
                value={phraseCount === null ? "—" : String(phraseCount)}
                sub="Your phrasebook"
                href="/phrasebook"
              />
            </section>
          )}

          {stats && <ProgressCalendar byDay={stats.byDay} weeklyGoal={prefs.weeklyGoal} today={stats.today} />}

          {stats && stats.points.length >= 2 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="trend-title">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 id="trend-title" className="text-base font-semibold text-slate-900">
                    Grades over time
                  </h2>
                  <p className="text-sm text-slate-600">
                    {prefs.showScores === "always" ? "Your" : "Your interview and pitch"} grades from your last {stats.points.length} practices.
                  </p>
                </div>
                {stats.change !== null && (
                  <p className="text-sm text-slate-700">
                    {stats.change > 0
                      ? `Up ${stats.change} ${stats.change === 1 ? "point" : "points"} since you started`
                      : stats.change < 0
                        ? `${Math.abs(stats.change)} ${stats.change === -1 ? "point" : "points"} lower lately. Grades move around, and that's normal`
                        : "Steady since you started"}
                  </p>
                )}
              </div>
              <div className="mt-4">
                <ScoreTrend points={stats.points} />
              </div>
            </section>
          )}

          {prefs.showMilestones && <MilestonesSection sessions={sessions} weeklyGoal={prefs.weeklyGoal} />}

          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                All practices <span className="font-normal text-slate-500">({sessions.length})</span>
              </h2>
              <button type="button" onClick={handleClearAll} className="text-xs font-medium text-slate-500 hover:text-rose-600">
                Clear all
              </button>
            </div>
            <ul className="divide-y divide-slate-200">
              {sessions.map((s) => {
                const score = s.analysis.overallScore ?? 0;
                const showScore = shouldShowScore(prefs, getScenario(s.scenario)?.id) && !s.analysis.safety?.concern;
                const landed = s.analysis.messageCheck?.landed.length;
                return (
                  <li key={s.id} className="group flex items-center gap-4 px-6 py-4 transition hover:bg-slate-50">
                    {showScore ? (
                      <div
                        className={cn(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-semibold text-white",
                          scoreBg(score)
                        )}
                        aria-label={`Grade ${letterFor(score)}, ${score} out of 100`}
                        title={`${score} out of 100`}
                      >
                        {letterFor(score)}
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600" aria-hidden>
                        <Mic className="h-5 w-5" />
                      </div>
                    )}
                    <Link href={`/results/${s.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{s.scenario}</p>
                      <p className="truncate text-xs text-slate-500">
                        {formatDate(s.createdAt)}
                        {s.customQuestion ? ` · “${s.customQuestion}”` : ""}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {typeof landed === "number" && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {landed} point{landed === 1 ? "" : "s"} came through
                          </span>
                        )}
                        {s.reflection && <span>Felt: {COMFORT_LABELS[s.reflection.comfort]}</span>}
                        <span>{formatTime(s.analysis.metrics?.durationSeconds ?? 0)}</span>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label="Delete this practice"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <Link href={`/results/${s.id}`} aria-label="View results" className="text-slate-300 group-hover:text-blue-600">
                      <ChevronRight className="h-5 w-5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** This week's sessions against the weekly goal, with a small meter. */
function GoalCard({ count, goal }: { count: number; goal: number }) {
  const met = count >= goal;
  const left = goal - count;
  return (
    <div className="flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:flex">
        {met ? <CheckCircle2 className="h-5 w-5" /> : <Target className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">This week</p>
        <p className="text-xl font-semibold text-slate-900">
          {count} <span className="text-sm font-normal text-slate-500">of {goal}</span>
        </p>
        <div
          className="mt-1.5 flex gap-0.5"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(count, goal)}
          aria-label="Weekly goal progress"
        >
          {Array.from({ length: goal }).map((_, i) => (
            <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < count ? "bg-blue-600" : "bg-slate-200")} />
          ))}
        </div>
        <p className="mt-1 truncate text-xs text-slate-500">
          {met ? "Goal met. Nice work!" : `${plural(left, "practice")} to go`}
        </p>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  href?: string;
}) {
  const body = (
    <div className="flex h-full items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 transition hover:border-slate-300">
      <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:flex">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-xl font-semibold leading-tight text-slate-900">{value}</p>
        {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
