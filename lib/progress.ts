// Progress tracking: practice days, weekly goals, streaks, and the score trend.
// Weeks start on Sunday, and all dates use the person's local time zone.
import type { SpeechSession } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-02" in local time, used to group sessions by calendar day. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function startOfWeek(d: Date): Date {
  const day = startOfDay(d);
  day.setDate(day.getDate() - day.getDay());
  return day;
}

export function addDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

/** Sessions grouped by local day, newest first within each day. */
export function groupByDay(sessions: SpeechSession[]): Map<string, SpeechSession[]> {
  const map = new Map<string, SpeechSession[]>();
  for (const s of [...sessions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = dayKey(new Date(s.createdAt));
    map.set(key, [...(map.get(key) ?? []), s]);
  }
  return map;
}

/** Calendar shading: 0 = none, then 1, 2, and 3 or more sessions. */
export function heatLevel(count: number): 0 | 1 | 2 | 3 {
  return count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;
}

export function sessionsInWeek(byDay: Map<string, SpeechSession[]>, weekStart: Date): number {
  let total = 0;
  for (let i = 0; i < 7; i++) total += byDay.get(dayKey(addDays(weekStart, i)))?.length ?? 0;
  return total;
}

/** The weeks (rows of 7 days, Sunday first) that cover a month, including edge days from nearby months. */
export function monthWeeks(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const weeks: Date[][] = [];
  for (let start = startOfWeek(first); start <= last; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)));
  }
  return weeks;
}

/**
 * Weeks in a row with at least `perWeek` sessions, counting back from this week.
 * The current week only adds to the streak once it qualifies, and never breaks it while in progress.
 */
export function weekStreak(byDay: Map<string, SpeechSession[]>, today: Date, perWeek = 1): number {
  let streak = 0;
  let week = startOfWeek(today);
  if (sessionsInWeek(byDay, week) >= perWeek) streak++;
  week = addDays(week, -7);
  while (sessionsInWeek(byDay, week) >= perWeek) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

export function daysPracticedInMonth(byDay: Map<string, SpeechSession[]>, year: number, month: number): number {
  let days = 0;
  for (const key of Array.from(byDay.keys())) {
    const [y, m] = key.split("-").map(Number);
    if (y === year && m === month + 1) days++;
  }
  return days;
}

export interface ScorePoint {
  id: string;
  date: string;
  score: number;
  scenario: string;
}

/** Scored sessions in time order (oldest first), limited to the most recent `limit`. */
export function scoreSeries(sessions: SpeechSession[], include: (s: SpeechSession) => boolean, limit = 20): ScorePoint[] {
  return sessions
    .filter((s) => include(s) && typeof s.analysis.overallScore === "number" && !s.analysis.safety?.concern)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-limit)
    .map((s) => ({ id: s.id, date: s.createdAt, score: Math.round(s.analysis.overallScore ?? 0), scenario: s.scenario }));
}

/** Change from your first few scores to your latest few (averages smooth out one-off sessions). */
export function scoreChange(points: ScorePoint[]): number | null {
  if (points.length < 2) return null;
  const n = Math.min(3, Math.floor(points.length / 2));
  const avg = (xs: ScorePoint[]) => xs.reduce((a, p) => a + p.score, 0) / xs.length;
  return Math.round(avg(points.slice(-n)) - avg(points.slice(0, n)));
}
