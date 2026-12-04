"use client";

/**
 * Milestones: gentle markers of practice, worked out from saved sessions, quick practice,
 * and the phrasebook. Nothing here can be lost or broken: milestones only add up.
 */
import { readLocal, writeLocal } from "./account";
import type { PracticeActivity } from "./activity";
import { addDays, dayKey, groupByDay, sessionsInWeek, startOfWeek } from "./progress";
import type { SavedPhrase, SpeechSession } from "./types";

export type MilestoneIcon = "mic" | "stack" | "compass" | "dumbbell" | "chat" | "dice" | "target" | "flame" | "heart" | "book";

export interface Milestone {
  id: string;
  title: string;
  description: string;
  icon: MilestoneIcon;
  /** When it was earned, if it has been. */
  earnedAt?: string;
  progress: { current: number; target: number };
  /** Milestones in the same series: only the next unearned one is shown as "coming up". */
  series?: string;
}

interface Input {
  sessions: SpeechSession[];
  activity: PracticeActivity[];
  phrases: Pick<SavedPhrase, "createdAt">[];
  weeklyGoal: number;
}

/** The date of the nth event (1-based) in time order, or undefined if there are fewer. */
function nthDate(datesAsc: string[], n: number): string | undefined {
  return datesAsc.length >= n ? datesAsc[n - 1] : undefined;
}

const asc = (dates: string[]) => [...dates].sort();

function countMilestone(
  base: Omit<Milestone, "earnedAt" | "progress">,
  datesAsc: string[],
  target: number
): Milestone {
  return { ...base, earnedAt: nthDate(datesAsc, target), progress: { current: Math.min(datesAsc.length, target), target } };
}

/** First session that brought a week up to the goal. */
function firstGoalWeek(sessions: SpeechSession[], goal: number): { earnedAt?: string; best: number } {
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const counts = new Map<string, number>();
  let best = 0;
  for (const s of sorted) {
    const week = dayKey(startOfWeek(new Date(s.createdAt)));
    const n = (counts.get(week) ?? 0) + 1;
    counts.set(week, n);
    best = Math.max(best, n);
    if (n >= goal) return { earnedAt: s.createdAt, best: goal };
  }
  return { best };
}

/** First time there were `target` weeks in a row with practice, and the longest run so far. */
function weeksInARow(sessions: SpeechSession[], target: number): { earnedAt?: string; best: number } {
  if (sessions.length === 0) return { best: 0 };
  const byDay = groupByDay(sessions);
  const sorted = [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let week = startOfWeek(new Date(sorted[0].createdAt));
  const lastWeek = startOfWeek(new Date(sorted[sorted.length - 1].createdAt));
  let run = 0;
  let best = 0;
  while (week <= lastWeek) {
    if (sessionsInWeek(byDay, week) > 0) {
      run++;
      best = Math.max(best, run);
      if (run === target) {
        const weekEnd = addDays(week, 7);
        const first = sorted.find((s) => new Date(s.createdAt) >= week && new Date(s.createdAt) < weekEnd);
        return { earnedAt: first?.createdAt, best: target };
      }
    } else {
      run = 0;
    }
    week = addDays(week, 7);
  }
  return { best };
}

export function computeMilestones({ sessions, activity, phrases, weeklyGoal }: Input): Milestone[] {
  const sessionDates = asc(sessions.map((s) => s.createdAt));
  const ofKind = (kind: PracticeActivity["kind"]) => asc(activity.filter((a) => a.kind === kind).map((a) => a.createdAt));
  const drills = ofKind("drill");
  const followUps = ofKind("follow-up");
  const spins = ofKind("topic-spin");
  const checkIns = asc(sessions.filter((s) => s.reflection).map((s) => s.reflection!.at || s.createdAt));

  // Explorer: the first session of each new kind of practice.
  const seen = new Set<string>();
  const newScenarioDates: string[] = [];
  for (const s of [...sessions].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (!seen.has(s.scenario)) {
      seen.add(s.scenario);
      newScenarioDates.push(s.createdAt);
    }
  }

  const goal = firstGoalWeek(sessions, weeklyGoal);
  const streak = weeksInARow(sessions, 3);

  return [
    countMilestone({ id: "first-practice", title: "First practice", description: "You recorded your first practice.", icon: "mic", series: "practices" }, sessionDates, 1),
    countMilestone({ id: "practices-5", title: "5 practices", description: "Five practice sessions done.", icon: "stack", series: "practices" }, sessionDates, 5),
    countMilestone({ id: "practices-10", title: "10 practices", description: "Ten practice sessions done.", icon: "stack", series: "practices" }, sessionDates, 10),
    countMilestone({ id: "practices-25", title: "25 practices", description: "Twenty-five practice sessions done.", icon: "stack", series: "practices" }, sessionDates, 25),
    countMilestone({ id: "practices-50", title: "50 practices", description: "Fifty practice sessions done.", icon: "stack", series: "practices" }, sessionDates, 50),
    countMilestone({ id: "explorer", title: "Explorer", description: "You practiced 3 different kinds of moments.", icon: "compass" }, newScenarioDates, 3),
    countMilestone({ id: "drill-out-loud", title: "Said the drill out loud", description: "You recorded a try at a coaching drill.", icon: "dumbbell" }, drills, 1),
    countMilestone({ id: "follow-up-1", title: "Handled a follow-up", description: "You answered a follow-up question.", icon: "chat", series: "follow-ups" }, followUps, 1),
    countMilestone({ id: "follow-up-10", title: "10 follow-ups", description: "You answered ten follow-up questions.", icon: "chat", series: "follow-ups" }, followUps, 10),
    countMilestone({ id: "spin-1", title: "First Topic Spin", description: "You spoke on a surprise topic.", icon: "dice", series: "spins" }, spins, 1),
    countMilestone({ id: "spin-10", title: "10 Topic Spins", description: "Ten surprise topics, handled.", icon: "dice", series: "spins" }, spins, 10),
    {
      id: "weekly-goal",
      title: "Weekly goal reached",
      description: `You practiced ${weeklyGoal === 1 ? "once" : `${weeklyGoal} times`} in one week.`,
      icon: "target",
      earnedAt: goal.earnedAt,
      progress: { current: goal.best, target: weeklyGoal },
    },
    {
      id: "weeks-3",
      title: "3 weeks in a row",
      description: "You practiced three weeks in a row.",
      icon: "flame",
      earnedAt: streak.earnedAt,
      progress: { current: streak.best, target: 3 },
    },
    countMilestone({ id: "check-ins-5", title: "5 check-ins", description: "You noted how practice felt five times.", icon: "heart" }, checkIns, 5),
    countMilestone({ id: "first-phrase", title: "Started your phrasebook", description: "You saved a phrase to rehearse.", icon: "book" }, asc(phrases.map((p) => p.createdAt)), 1),
  ];
}

export function earnedMilestones(all: Milestone[]): Milestone[] {
  return all.filter((m) => m.earnedAt).sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!));
}

/** The next few to work toward: one per series, closest first. */
export function upcomingMilestones(all: Milestone[], count = 3): Milestone[] {
  const seenSeries = new Set<string>();
  const next: Milestone[] = [];
  for (const m of all) {
    if (m.earnedAt) continue;
    if (m.series) {
      if (seenSeries.has(m.series)) continue;
      seenSeries.add(m.series);
    }
    next.push(m);
  }
  return next.sort((a, b) => b.progress.current / b.progress.target - a.progress.current / a.progress.target).slice(0, count);
}

/* ---------------- which milestones the person has already seen ---------------- */

const SEEN_KEY = "speech-analyzer:milestones-seen";

/**
 * Earned milestones the person hasn't been shown yet, marking them as seen.
 * The first time this runs for an account (or guest) on a device, everything already earned
 * counts as seen, so nobody gets a pile of announcements for practice they did earlier.
 */
export function takeNewMilestones(earned: Milestone[], scope: string): Milestone[] {
  const key = `${SEEN_KEY}:${scope}`;
  const stored = readLocal<string[] | null>(key, null);
  const ids = earned.map((m) => m.id);
  if (!Array.isArray(stored)) {
    writeLocal(key, ids);
    return [];
  }
  const seen = new Set(stored);
  const fresh = earned.filter((m) => !seen.has(m.id));
  if (fresh.length) writeLocal(key, Array.from(new Set([...stored, ...ids])));
  return fresh;
}

/** Ask the app to check for newly earned milestones (after practice is saved). */
export function checkMilestones(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("speech-analyzer:milestones"));
}
