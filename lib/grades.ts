/**
 * Letter grades for a practice. Safe to import on both the server and the browser.
 *
 * Each practice is graded in up to four areas. The overall grade is worked out from them here
 * (not by the AI), so it is consistent and can be explained: "your overall is mostly your message".
 * The scale runs A+ to D, with no F: anything under 67 is a D.
 */

export type GradeArea = "message" | "confidence" | "paceAndRhythm" | "pauses";

export interface AreaGrade {
  /** 0-100. */
  score: number;
  /** One sentence on what earned this grade, tied to a moment in the recording. */
  why: string;
  /** One concrete thing to try next time to raise it. */
  nextStep: string;
}

export type Grades = Partial<Record<GradeArea, AreaGrade>>;

export const GRADE_AREAS: { id: GradeArea; label: string; about: string; weight: number }[] = [
  { id: "message", label: "Clear message", about: "Your main point comes through, in an order that's easy to follow.", weight: 0.4 },
  { id: "confidence", label: "Confidence", about: "You sound like you mean it: you commit to your points and make a clear ask.", weight: 0.2 },
  { id: "paceAndRhythm", label: "Pace & rhythm", about: "A speed listeners can follow comfortably, with changes of speed where they help.", weight: 0.2 },
  { id: "pauses", label: "Pauses", about: "Pausing on purpose, so your key points have room to land.", weight: 0.2 },
];

/** The areas about timing, which can only help the overall grade when timing is affected by how someone speaks. */
export const TIMING_AREAS: GradeArea[] = ["paceAndRhythm", "pauses"];

const SCALE: { min: number; letter: string }[] = [
  { min: 97, letter: "A+" },
  { min: 93, letter: "A" },
  { min: 90, letter: "A-" },
  { min: 87, letter: "B+" },
  { min: 83, letter: "B" },
  { min: 80, letter: "B-" },
  { min: 77, letter: "C+" },
  { min: 73, letter: "C" },
  { min: 70, letter: "C-" },
  { min: 67, letter: "D+" },
  { min: 0, letter: "D" },
];

export function letterFor(score: number): string {
  const s = Math.round(score);
  return (SCALE.find((g) => s >= g.min) ?? SCALE[SCALE.length - 1]).letter;
}

/** The next letter up and how many points away it is, or null at the top grade. */
export function nextGrade(score: number): { letter: string; points: number } | null {
  const s = Math.round(score);
  const i = SCALE.findIndex((g) => s >= g.min);
  if (i <= 0) return null;
  const up = SCALE[i - 1];
  return { letter: up.letter, points: up.min - s };
}

/** "an A" / "a B": for sentences like "4 points from an A-". */
export function withArticle(letter: string): string {
  return /^[AEF]/.test(letter) ? `an ${letter}` : `a ${letter}`;
}

function weightedAverage(grades: Grades, areas: GradeArea[]): number | null {
  let total = 0;
  let weights = 0;
  for (const area of GRADE_AREAS) {
    const g = grades[area.id];
    if (!g || !areas.includes(area.id)) continue;
    total += g.score * area.weight;
    weights += area.weight;
  }
  return weights > 0 ? Math.round(total / weights) : null;
}

/**
 * The overall score (0-100) from the area grades. When timing is affected by how someone speaks
 * (a stutter, blocks, cluttering, or help they asked for with speech patterns), pace and pauses
 * only count if they raise the overall, so they can never lower it.
 */
export function overallFrom(grades: Grades, timingOnlyHelps: boolean): number | null {
  const all = GRADE_AREAS.map((a) => a.id);
  const full = weightedAverage(grades, all);
  if (!timingOnlyHelps) return full;
  const core = weightedAverage(grades, all.filter((a) => !TIMING_AREAS.includes(a)));
  if (full === null) return core;
  if (core === null) return full;
  return Math.max(full, core);
}
