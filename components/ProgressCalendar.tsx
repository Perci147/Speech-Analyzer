"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Mic } from "lucide-react";
import { dayKey, daysPracticedInMonth, heatLevel, monthWeeks, sessionsInWeek, startOfDay } from "@/lib/progress";
import type { SpeechSession } from "@/lib/types";
import { cn, formatTime } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const HEAT = ["bg-slate-100 text-slate-600", "heat-1", "heat-2", "heat-3"] as const;

const monthTitle = (d: Date) => d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
const dayTitle = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
const shortDay = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const clockTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * A month calendar of practice days. Shading shows how many sessions happened each day,
 * and the last column shows whether that week reached the weekly goal.
 */
export default function ProgressCalendar({
  byDay,
  weeklyGoal,
  today,
}: {
  byDay: Map<string, SpeechSession[]>;
  weeklyGoal: number;
  today: Date;
}) {
  const todayStart = startOfDay(today);
  const todayKey = dayKey(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string | null>(() => (byDay.has(todayKey) ? todayKey : null));

  // Earliest month worth paging back to: the first month with practice.
  const firstMonth = useMemo(() => {
    const keys = Array.from(byDay.keys()).sort();
    if (!keys.length) return new Date(today.getFullYear(), today.getMonth(), 1);
    const [y, m] = keys[0].split("-").map(Number);
    return new Date(y, m - 1, 1);
  }, [byDay, today]);

  const isCurrentMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const canGoBack = month > firstMonth;
  const weeks = monthWeeks(month.getFullYear(), month.getMonth());
  const practicedDays = daysPracticedInMonth(byDay, month.getFullYear(), month.getMonth());

  const goToMonth = (offset: number) => {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + offset, 1));
    setSelected(null);
  };

  const selectedSessions = selected ? byDay.get(selected) ?? [] : [];
  const selectedDate = selected ? new Date(`${selected}T00:00:00`) : null;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby="calendar-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="calendar-title" className="text-base font-semibold text-slate-900">
            {monthTitle(month)}
          </h2>
          <p className="text-sm text-slate-600">
            {practicedDays
              ? `You practiced on ${plural(practicedDays, "day")} ${isCurrentMonth ? "so far this month" : "this month"}.`
              : isCurrentMonth
                ? "No practice yet this month. Today is a great day to start."
                : "No practice this month."}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToMonth(-1)}
            disabled={!canGoBack}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelected(null);
              }}
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => goToMonth(1)}
            disabled={isCurrentMonth}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40"
            aria-label="Next month"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-[repeat(7,minmax(0,1fr))_2.75rem] gap-1 sm:grid-cols-[repeat(7,minmax(0,1fr))_4rem] sm:gap-1.5">
        {WEEKDAYS.map((d, i) => (
          <div key={d} className="pb-1 text-center text-xs font-medium text-slate-500">
            <span className="sm:hidden" aria-hidden>
              {d[0]}
            </span>
            <span className="hidden sm:inline" aria-hidden>{d}</span>
            <span className="sr-only">{WEEKDAY_NAMES[i]}</span>
          </div>
        ))}
        <div className="pb-1 text-center text-xs font-medium text-slate-500">Goal</div>

        {weeks.map((week) => {
          const weekStart = week[0];
          const count = sessionsInWeek(byDay, weekStart);
          const started = weekStart <= todayStart;
          const met = count >= weeklyGoal;
          return (
            <div key={dayKey(weekStart)} className="contents">
              {week.map((day) => {
                const key = dayKey(day);
                const inMonth = day.getMonth() === month.getMonth();
                const future = day > todayStart;
                const n = byDay.get(key)?.length ?? 0;
                const isToday = key === todayKey;
                const isSelected = key === selected;
                const base = cn(
                  "relative flex h-11 items-start justify-start rounded-lg p-1.5 text-xs font-medium sm:h-14 sm:p-2 sm:text-sm",
                  !inMonth && "opacity-35",
                  isToday && inMonth && "outline outline-2 outline-offset-2 outline-slate-900"
                );
                if (!inMonth) return <div key={key} className={cn(base, "bg-transparent text-slate-400")} aria-hidden />;
                if (n === 0) {
                  return (
                    <div
                      key={key}
                      className={cn(base, future ? "text-slate-400" : HEAT[0])}
                      aria-label={`${shortDay(day)}${isToday ? " (today)" : ""}: no practice`}
                    >
                      {day.getDate()}
                    </div>
                  );
                }
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(isSelected ? null : key)}
                    aria-pressed={isSelected}
                    aria-label={`${shortDay(day)}${isToday ? " (today)" : ""}: ${plural(n, "practice")}`}
                    className={cn(
                      base,
                      HEAT[heatLevel(n)],
                      "transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600",
                      isSelected && "outline outline-2 outline-offset-2 outline-blue-600"
                    )}
                  >
                    {day.getDate()}
                    {n > 1 && (
                      <span className="absolute bottom-1 right-1.5 text-[10px] font-semibold opacity-90 sm:text-xs" aria-hidden>
                        ×{n}
                      </span>
                    )}
                  </button>
                );
              })}
              <div
                className="flex items-center justify-center text-xs font-medium"
                aria-label={started ? met
                    ? `Week of ${shortDay(weekStart)}: ${count} ${count === 1 ? "practice" : "practices"}, goal of ${weeklyGoal} met`
                    : `Week of ${shortDay(weekStart)}: ${count} of ${weeklyGoal} practices` : undefined}
              >
                {!started ? null : met ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700" title="Weekly goal met">
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                  </span>
                ) : (
                  <span className={cn("tabular-nums", count ? "text-slate-700" : "text-slate-400")} aria-hidden>
                    {count}/{weeklyGoal}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span>Less</span>
          {HEAT.map((c) => (
            <span key={c} className={cn("h-3.5 w-3.5 rounded", c)} />
          ))}
          <span>More</span>
        </div>
        <span>
          Goal: {plural(weeklyGoal, "practice")} a week ·{" "}
          <Link href="/settings#weekly-goal" className="font-medium text-blue-700 hover:underline">
            Change
          </Link>
        </span>
      </div>

      {selectedDate && selectedSessions.length > 0 && (
        <div className="mt-5 border-t border-slate-200 pt-4" aria-live="polite">
          <h3 className="text-sm font-semibold text-slate-900">{dayTitle(selectedDate)}</h3>
          <ul className="mt-2 space-y-1">
            {selectedSessions.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/results/${s.id}`}
                  className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600" aria-hidden>
                    <Mic className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{s.scenario}</span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {clockTime(s.createdAt)} · {formatTime(s.analysis.metrics?.durationSeconds ?? 0)}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!selected && practicedDays > 0 && (
        <p className="mt-4 text-xs text-slate-500">Tap a shaded day to see what you practiced.</p>
      )}
    </section>
  );
}

