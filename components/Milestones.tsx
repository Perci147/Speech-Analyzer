"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Compass,
  Dices,
  Dumbbell,
  Flame,
  Heart,
  Layers,
  MessagesSquare,
  Mic,
  PartyPopper,
  Target,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { listActivity } from "@/lib/activity";
import { computeMilestones, earnedMilestones, takeNewMilestones, upcomingMilestones, type Milestone, type MilestoneIcon } from "@/lib/milestones";
import { listPhrases } from "@/lib/phrasebook";
import { usePreferences } from "@/lib/preferences-store";
import { listSessions } from "@/lib/sessions";
import type { SpeechSession } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const ICONS: Record<MilestoneIcon, LucideIcon> = {
  mic: Mic,
  stack: Layers,
  compass: Compass,
  dumbbell: Dumbbell,
  chat: MessagesSquare,
  dice: Dices,
  target: Target,
  flame: Flame,
  heart: Heart,
  book: BookOpen,
};

async function loadMilestones(weeklyGoal: number, sessions?: SpeechSession[]): Promise<Milestone[]> {
  const [s, activity, phrases] = await Promise.all([
    sessions ? Promise.resolve(sessions) : listSessions().catch(() => []),
    listActivity(),
    listPhrases().catch(() => []),
  ]);
  return computeMilestones({ sessions: s, activity, phrases, weeklyGoal });
}

function Badge({ milestone, earned, isNew }: { milestone: Milestone; earned: boolean; isNew?: boolean }) {
  const Icon = ICONS[milestone.icon];
  const { current, target } = milestone.progress;
  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4",
        earned ? "border-amber-200 bg-amber-50/60" : "border-dashed border-slate-300 bg-white"
      )}
    >
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          earned ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"
        )}
        aria-hidden
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
          {milestone.title}
          {isNew && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">New</span>}
        </p>
        <p className="mt-0.5 text-xs text-slate-600">{milestone.description}</p>
        {earned ? (
          <p className="mt-1 text-xs text-slate-500">{formatDate(milestone.earnedAt!).split(",").slice(0, 2).join(",")}</p>
        ) : (
          <div className="mt-2">
            <div
              className="h-1.5 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={target}
              aria-valuenow={current}
              aria-label={`${milestone.title}: ${current} of ${target}`}
            >
              <div className="h-full rounded-full bg-blue-600" style={{ width: `${(current / target) * 100}%` }} />
            </div>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {current} of {target}
            </p>
          </div>
        )}
      </div>
    </li>
  );
}

/** Progress page: earned milestones and the next few to work toward. */
export function MilestonesSection({ sessions, weeklyGoal }: { sessions: SpeechSession[]; weeklyGoal: number }) {
  const { user } = useAuth();
  const [all, setAll] = useState<Milestone[] | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMilestones(weeklyGoal, sessions).then((list) => {
      if (cancelled) return;
      setAll(list);
      setFresh(new Set(takeNewMilestones(earnedMilestones(list), user?.id ?? "guest").map((m) => m.id)));
    });
    return () => {
      cancelled = true;
    };
  }, [sessions, weeklyGoal, user?.id]);

  if (!all) return null;
  const earned = earnedMilestones(all);
  const upcoming = upcomingMilestones(all);
  const shown = showAll ? earned : earned.slice(0, 6);

  return (
    <section id="milestones" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="milestones-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="milestones-title" className="text-base font-semibold text-slate-900">
          Milestones
        </h2>
        <p className="text-sm text-slate-600">
          {earned.length ? `${earned.length} earned so far` : "Your first one is one practice away"}
        </p>
      </div>

      {earned.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((m) => (
            <Badge key={m.id} milestone={m} earned isNew={fresh.has(m.id)} />
          ))}
        </ul>
      )}
      {earned.length > 6 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 text-sm font-medium text-blue-700 hover:underline">
          {showAll ? "Show fewer" : `Show all ${earned.length}`}
        </button>
      )}

      {upcoming.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-semibold text-slate-900">Coming up</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((m) => (
              <Badge key={m.id} milestone={m} earned={false} />
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 text-xs text-slate-500">
        Milestones only add up. Nothing is ever taken away.{" "}
        <Link href="/settings#practice-routine" className="font-medium text-blue-700 hover:underline">
          Turn them off
        </Link>
      </p>
    </section>
  );
}

/**
 * Listens for saved practice anywhere in the app and shows a small, dismissible note when a
 * milestone is newly earned. Mounted once in the layout.
 */
export function MilestoneWatcher() {
  const { user, loading: authLoading } = useAuth();
  const { prefs, loaded } = usePreferences();
  const [toast, setToast] = useState<Milestone[]>([]);
  const timerRef = useRef<number | null>(null);
  const scope = user?.id ?? "guest";

  const check = useCallback(async () => {
    if (!prefs.showMilestones) return;
    const fresh = takeNewMilestones(earnedMilestones(await loadMilestones(prefs.weeklyGoal)), scope);
    if (!fresh.length) return;
    setToast(fresh);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast([]), 9000);
  }, [prefs.showMilestones, prefs.weeklyGoal, scope]);

  // Once per account on load: marks earlier milestones as seen (silently, the first time).
  useEffect(() => {
    if (authLoading || !loaded) return;
    void check();
  }, [authLoading, loaded, check]);

  useEffect(() => {
    const handler = () => void check();
    window.addEventListener("speech-analyzer:milestones", handler);
    return () => window.removeEventListener("speech-analyzer:milestones", handler);
  }, [check]);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  if (!toast.length) return <div className="sr-only" aria-live="polite" />;
  const first = toast[0];
  const Icon = ICONS[first.icon];
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:right-6 sm:w-96" aria-live="polite">
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-xl">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700" aria-hidden>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
            <PartyPopper className="h-3.5 w-3.5" aria-hidden /> Milestone
          </p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">
            {first.title}
            {toast.length > 1 ? ` and ${toast.length - 1} more` : ""}
          </p>
          <p className="text-xs text-slate-600">{first.description}</p>
          <Link href="/history#milestones" onClick={() => setToast([])} className="mt-1 inline-block text-xs font-medium text-blue-700 hover:underline">
            See your milestones
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setToast([])}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
