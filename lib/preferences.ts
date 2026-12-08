/**
 * How each person wants to be coached. Shared by the browser (settings page) and the
 * server (analysis prompt), so everything here must be safe to import on both sides.
 */

export type FeedbackStyle = "gentle" | "balanced" | "direct";
export type ScoreVisibility = "professional" | "always" | "never";
export type SkipTopic = "eyeContact" | "fillers" | "pace" | "pauses" | "pitchVariation" | "pronunciation" | "speechPatterns";
export type SpeechPatternHelp = "stuttering" | "articulation" | "fastSpeech";

export interface CoachPreferences {
  /** How many "try next" suggestions per session. */
  feedbackAmount: 1 | 3;
  feedbackStyle: FeedbackStyle;
  /** When to show grades and scores. "professional" = interviews and pitches only. */
  showScores: ScoreVisibility;
  /** Topics the coach should not comment on. */
  skipTopics: SkipTopic[];
  /** Speech patterns the person has asked for help with. Off unless chosen. */
  speechPatternHelp: SpeechPatternHelp[];
  /** Anything the person wants the coach to know about them. */
  aboutMe: string;
  /** Offer a short calming exercise before recording. */
  offerWarmUp: boolean;
  /** Ask "how did that feel?" after each session. */
  askReflection: boolean;
  /** Practice sessions to aim for each week (1-7), shown on the Progress page. */
  weeklyGoal: number;
  /** Show milestones on the Progress page and a small note when one is earned. */
  showMilestones: boolean;
}

export const WEEKLY_GOAL_OPTIONS = [1, 2, 3, 4, 5, 7] as const;

export const DEFAULT_PREFERENCES: CoachPreferences = {
  feedbackAmount: 3,
  feedbackStyle: "balanced",
  showScores: "always",
  skipTopics: [],
  speechPatternHelp: [],
  aboutMe: "",
  offerWarmUp: true,
  askReflection: true,
  weeklyGoal: 3,
  showMilestones: true,
};

export const ABOUT_ME_MAX = 500;

export const FEEDBACK_STYLE_OPTIONS: { value: FeedbackStyle; label: string; description: string }[] = [
  { value: "gentle", label: "Gentle", description: "Lead with what worked and phrase suggestions softly." },
  { value: "balanced", label: "Balanced", description: "Warm and encouraging, with clear suggestions." },
  { value: "direct", label: "Direct", description: "Plain and brief. Skip the cushioning, keep it kind." },
];

export const SCORE_OPTIONS: { value: ScoreVisibility; label: string; description: string }[] = [
  { value: "professional", label: "Interviews and pitches only", description: "Grades can help when there's a clear standard." },
  { value: "always", label: "Always", description: "Show a grade after every practice." },
  { value: "never", label: "Never", description: "Focus on your goals, not a grade. You still get the advice." },
];

export const SKIP_TOPIC_OPTIONS: { value: SkipTopic; label: string }[] = [
  { value: "eyeContact", label: "Eye contact and body language" },
  { value: "fillers", label: "Filler words like \"um\" and \"like\"" },
  { value: "pace", label: "How fast or slow I speak" },
  { value: "pauses", label: "My pauses, including long pauses to think" },
  { value: "pitchVariation", label: "How much my tone or pitch varies" },
  { value: "pronunciation", label: "Pronunciation and accent" },
  { value: "speechPatterns", label: "Stuttering and other speech patterns" },
];

export const SPEECH_PATTERN_OPTIONS: { value: SpeechPatternHelp; label: string }[] = [
  { value: "stuttering", label: "Stuttering or blocks" },
  { value: "articulation", label: "Clarity of specific sounds" },
  { value: "fastSpeech", label: "Speaking very fast or words running together" },
];

/** Interviews and pitches, where a grade reflects a fairly shared standard. */
export const PROFESSIONAL_SCENARIO_IDS = ["job-interview", "sales-pitch", "elevator-pitch", "investor-pitch", "boardroom-presentation"];

export function shouldShowScore(prefs: CoachPreferences, scenarioId: string | undefined): boolean {
  if (prefs.showScores === "always") return true;
  if (prefs.showScores === "never") return false;
  return Boolean(scenarioId && PROFESSIONAL_SCENARIO_IDS.includes(scenarioId));
}

function pickList<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((v): v is T => allowed.includes(v as T))));
}

/** Coerce anything (saved JSON, request bodies) into valid preferences. */
export function sanitizePreferences(raw: unknown): CoachPreferences {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_PREFERENCES;
  return {
    feedbackAmount: r.feedbackAmount === 1 ? 1 : 3,
    feedbackStyle: (["gentle", "balanced", "direct"] as const).includes(r.feedbackStyle as FeedbackStyle)
      ? (r.feedbackStyle as FeedbackStyle)
      : d.feedbackStyle,
    showScores: (["professional", "always", "never"] as const).includes(r.showScores as ScoreVisibility)
      ? (r.showScores as ScoreVisibility)
      : d.showScores,
    skipTopics: pickList(r.skipTopics, SKIP_TOPIC_OPTIONS.map((o) => o.value)),
    speechPatternHelp: pickList(r.speechPatternHelp, SPEECH_PATTERN_OPTIONS.map((o) => o.value)),
    aboutMe: typeof r.aboutMe === "string" ? r.aboutMe.trim().slice(0, ABOUT_ME_MAX) : "",
    offerWarmUp: typeof r.offerWarmUp === "boolean" ? r.offerWarmUp : d.offerWarmUp,
    askReflection: typeof r.askReflection === "boolean" ? r.askReflection : d.askReflection,
    weeklyGoal:
      typeof r.weeklyGoal === "number" && Number.isFinite(r.weeklyGoal)
        ? Math.min(7, Math.max(1, Math.round(r.weeklyGoal)))
        : d.weeklyGoal,
    showMilestones: typeof r.showMilestones === "boolean" ? r.showMilestones : d.showMilestones,
  };
}

// ---- Speaking intent options ----

export const COME_ACROSS_OPTIONS = [
  "Calm",
  "Warm",
  "Confident",
  "Direct",
  "Friendly",
  "Gentle",
  "Honest",
  "Enthusiastic",
  "Playful",
  "Professional",
];

export const KEY_MESSAGE_MAX = 500;
