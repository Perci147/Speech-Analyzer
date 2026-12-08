"use client";

import { ArrowUpRight, Award, Info } from "lucide-react";
import { GRADE_AREAS, letterFor, nextGrade, withArticle, type GradeArea } from "@/lib/grades";
import type { AnalysisResult } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Badge colors by letter. No red: a low grade is a starting point, not an alarm. */
export function gradeTone(letter: string): { badge: string; bar: string } {
  switch (letter[0]) {
    case "A":
      return { badge: "bg-emerald-100 text-emerald-800", bar: "bg-emerald-500" };
    case "B":
      return { badge: "bg-blue-100 text-blue-800", bar: "bg-blue-500" };
    case "C":
      return { badge: "bg-amber-100 text-amber-800", bar: "bg-amber-500" };
    default:
      return { badge: "bg-orange-100 text-orange-800", bar: "bg-orange-500" };
  }
}

/** The overall grade in the report's hero: a big letter in a ring, with the score underneath. */
export function GradeBadge({ score, label }: { score: number; label: string }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const letter = letterFor(clamped);
  return (
    <div
      className="relative flex h-36 w-36 shrink-0 items-center justify-center"
      role="img"
      aria-label={`${label}: ${letter}, ${clamped} out of 100`}
    >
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
        <p className="text-5xl font-semibold leading-none">{letter}</p>
        <p className="mt-1.5 text-xs font-medium text-blue-50">{clamped} / 100</p>
        <p className="text-[11px] font-medium uppercase tracking-wide text-blue-50">{label}</p>
      </div>
    </div>
  );
}

/** "Up from B to B+" style progress since the last try, or null when there's nothing to say. */
export function gradeChange(now: number, before: number): string {
  const delta = Math.round(now) - Math.round(before);
  const [from, to] = [letterFor(before), letterFor(now)];
  if (delta > 0)
    return from !== to
      ? `Up from ${withArticle(from)} to ${withArticle(to)} since your last try at this. Your practice is paying off.`
      : `Up ${delta} ${delta === 1 ? "point" : "points"} since your last try at this. Your practice is paying off.`;
  if (delta === 0) return "Holding steady since your last try. Steady is a skill too.";
  return "A little lower than last time, which is normal. Every run teaches you something.";
}

const SKIP_FOR_AREA: Partial<Record<GradeArea, string>> = { paceAndRhythm: "pace", pauses: "pauses" };

/**
 * A grade for each area with the reason and what to try next. When someone chose not to see
 * grades, the same guidance shows without letters or numbers.
 */
export function GradeBreakdown({
  analysis: a,
  showGrades,
  oneThingAtATime,
  skipTopics,
}: {
  analysis: AnalysisResult;
  showGrades: boolean;
  oneThingAtATime: boolean;
  skipTopics: string[];
}) {
  const grades = a.grades ?? {};
  const areas = GRADE_AREAS.filter((area) => grades[area.id]);
  if (!areas.length) return null;
  const overall = Math.round(a.overallScore ?? 0);
  const letter = letterFor(overall);
  const up = nextGrade(overall);
  const notGraded = GRADE_AREAS.filter((area) => !grades[area.id] && SKIP_FOR_AREA[area.id] && skipTopics.includes(SKIP_FOR_AREA[area.id]!));
  const timingGraded = areas.some((area) => area.id === "paceAndRhythm" || area.id === "pauses");

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Award className="h-5 w-5 text-blue-600" /> {showGrades ? "Your grades" : "How each part went"}
          </h2>
          {showGrades && (
            <p className="mt-1 text-sm text-slate-600">
              Overall {withArticle(letter)} ({overall} out of 100).{" "}
              {up ? `${up.points} ${up.points === 1 ? "point" : "points"} from ${withArticle(up.letter)}.` : "That's the top grade."}
            </p>
          )}
        </div>
      </div>

      {a.toNextGrade && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-blue-50 p-4 text-sm text-slate-800">
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <span>
            <span className="font-semibold text-blue-700">
              {showGrades && up ? `To reach ${withArticle(up.letter)}: ` : showGrades ? "To stay at the top: " : "Your next step: "}
            </span>
            {a.toNextGrade}
          </span>
        </p>
      )}

      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {areas.map((area) => {
          const g = grades[area.id]!;
          const areaLetter = letterFor(g.score);
          const tone = gradeTone(areaLetter);
          return (
            <li key={area.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{area.label}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{area.about}</p>
                </div>
                {showGrades && (
                  <span
                    className={cn("shrink-0 rounded-xl px-2.5 py-1 text-base font-semibold", tone.badge)}
                    aria-label={`${area.label}: ${areaLetter}, ${g.score} out of 100`}
                  >
                    {areaLetter}
                  </span>
                )}
              </div>
              {showGrades && (
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                  <div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${g.score}%` }} />
                </div>
              )}
              {g.why && <p className="mt-3 text-sm text-slate-700">{g.why}</p>}
              {g.nextStep && !oneThingAtATime && (
                <p className="mt-2 text-sm text-slate-700">
                  <span className="font-medium text-blue-700">Next time: </span>
                  {g.nextStep}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-5 space-y-1.5 text-xs text-slate-500">
        {showGrades && (
          <p className="flex items-start gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>
              Your overall grade counts your message most, then confidence, pace, and pauses. Grades run from A+ to D.
            </span>
          </p>
        )}
        {showGrades && a.timingOnlyHelps && timingGraded && (
          <p className="flex items-start gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>
              {skipTopics.includes("speechPatterns")
                ? "Here, pace and pauses can only raise your overall grade, never lower it."
                : "Pace and pauses can only raise your overall grade, never lower it, and repeated sounds or moments where words get stuck never count against you."}
            </span>
          </p>
        )}
        {notGraded.length > 0 && (
          <p className="flex items-start gap-1.5">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>
              Not graded, as you asked in Settings: {notGraded.map((area) => area.label.toLowerCase()).join(" and ")}.
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
