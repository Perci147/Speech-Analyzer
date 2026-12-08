// Scenario definitions and preloaded questions live in lib/scenarios.ts.
// Coach preferences live in lib/preferences.ts.
import type { CoachPreferences } from "./preferences";
import type { Grades } from "./grades";

export interface ScenarioRecommendation {
  title: string;
  recommendation: string;
  /** A concrete phrasing, example line, or practice step. */
  example: string;
}

export interface ScenarioDelivery {
  /** How well the delivery suited this specific scenario. */
  fitSummary: string;
  recommendations: ScenarioRecommendation[];
}

export type ImprovementCategory =
  | "Tone"
  | "Cadence"
  | "Pauses"
  | "Fillers"
  | "Articulation"
  | "Content";

export interface Improvement {
  title: string;
  category: ImprovementCategory | string;
  context: string;
  exercise: string;
}

/** What the speaker wanted to get across, collected before recording. All optional. */
export interface SpeakingIntent {
  /** "What do you want them to understand?" */
  keyMessage?: string;
  /** "How do you want to come across?" e.g. ["Calm", "Warm"]. */
  comeAcross?: string[];
}

// ---- Version 2 report: centered on the speaker's own goals and voice ----

export interface MessageCheck {
  /** What a listener would most likely take away, in 1-2 sentences. */
  summary: string;
  /** Points that came through clearly. */
  landed: string[];
  /** Points that were missing or hard to follow, each with a short reason. */
  unclear: string[];
}

export interface Highlight {
  /** A quote or specific moment from the recording. */
  moment: string;
  /** Why it worked. */
  why: string;
}

export interface NextStep {
  title: string;
  /** Why this matters for what the speaker wants. */
  why: string;
  /** A concrete thing to try next time. */
  tryThis: string;
  /** Optional example line or drill. */
  example: string;
}

export interface VoiceVersion {
  /** e.g. "More direct", "Softer", "More relaxed". */
  style: string;
  text: string;
}

export interface YourVoice {
  /** A sentence from the speaker's own transcript. */
  original: string;
  versions: VoiceVersion[];
}

export interface SafetyNote {
  concern: boolean;
  message: string;
}

/** One sentence or phrase of the transcript, with when it starts in the recording. */
export interface TranscriptSegment {
  /** Seconds from the start of the recording. */
  start: number;
  text: string;
}

export interface AnalysisResult {
  /** 2 for goal-centered reports. Missing on older sessions. */
  version?: number;
  overallScore: number;
  rating: string;
  transcript: string;
  scores: {
    tone: number;
    cadence: number;
    pauses: number;
    clarityAndArticulation: number;
    structureAndContent: number;
  };
  metrics: {
    durationSeconds: number;
    wpm: number;
    fillerWordCount: number;
    fillerWordsDetected: string[];
  };
  detailedAnalysis: {
    tone: string;
    cadence: string;
    pauses: string;
    fillers: string;
    speechImpedimentsAndArticulation: string;
    questionAlignment?: string;
  };
  improvements: Improvement[];
  strengths: string[];
  /** Scenario-specific delivery coaching. Missing on sessions saved before this feature. */
  scenarioDelivery?: ScenarioDelivery;

  // Version 2 fields.
  messageCheck?: MessageCheck;
  /** How the speaker came across, compared with how they wanted to. */
  cameAcross?: string;
  highlights?: Highlight[];
  nextSteps?: NextStep[];
  yourVoice?: YourVoice[];
  /** What this setting often expects, offered as information rather than rules. */
  settingNotes?: { summary: string; notes: string[] };
  /** Opt-in only: supportive notes on stuttering, articulation, or fast speech. */
  speechPatterns?: string;
  /** One sincere, specific closing sentence. */
  encouragement?: string;
  safety?: SafetyNote;

  // Version 3 fields (positive coaching format).
  encouragingHook?: string;
  confidenceScore?: number;
  superpowers?: string[];
  coachingBreakdown?: CoachingBreakdown;
  actionPlan?: ActionPlanItem[];

  // Version 4 fields (executive coaching format).
  /** One sentence: what the audience will actually remember. */
  bottomLine?: string;
  expertBreakdown?: ExpertBreakdown;
  coachingExercise?: CoachingExercise;
  /** A stutter, blocks, cluttering, or involuntary repetition was noticed. Never lowers the score. */
  dysfluencyDetected?: boolean;
  /** The transcript in timed pieces, for replay. Missing on sessions saved before replay. */
  transcriptSegments?: TranscriptSegment[];
  /** A grade for each area (message, confidence, pace and rhythm, pauses). Missing on older sessions. */
  grades?: Grades;
  /** One sentence: the change most likely to raise the overall grade next time. */
  toNextGrade?: string;
  /** Pace and pauses could only raise the overall grade (how someone speaks affects their timing). */
  timingOnlyHelps?: boolean;
}

// ---- Version 3 report: the positive coaching format (strengths first, growth opportunities) ----

export interface CoachingBreakdown {
  toneAndEnergy: string;
  pacingAndPauses: string;
  fillersAndClarity: string;
}

export interface ActionPlanItem {
  /** e.g. "Pauses", "Fillers", "Tone", "Clarity", "Structure". */
  focusArea: string;
  /** What the coach noticed in this recording. */
  observation: string;
  /** A specific, positive exercise to try next time. */
  coachTip: string;
}

export interface CoachingReport {
  encouragingHook: string;
  /** 0-100. */
  confidenceScore: number;
  transcript: string;
  /** Each is "Short title: one-sentence detail". */
  superpowers: string[];
  coachingBreakdown: CoachingBreakdown;
  actionPlan: ActionPlanItem[];
}

// ---- Version 4 report: executive coaching format ----

export interface StructureSuggestion {
  /** What to simplify, cut, or reorder, and why. */
  suggestion: string;
  /** The speaker's own phrase, when the suggestion rewrites one. */
  original?: string;
  /** A simpler or stronger version of that phrase. */
  revised?: string;
}

export interface ExpertBreakdown {
  /** Specific things they did well (including resilience through blocks). */
  strengths: string[];
  /** Where to pause, breathe, or change volume or pace. */
  vocalAndPace: string[];
  /** Phrases to simplify or points to reorder. */
  structureAndClarity: StructureSuggestion[];
}

export type ExerciseKind = "breathing" | "tension-release" | "phrasing" | "vocal" | "structure";

export interface CoachingExercise {
  title: string;
  kind: ExerciseKind;
  /** Why this drill helps this speaker right now. */
  why: string;
  steps: string[];
  seconds: number;
}

/** Quick feedback on one recorded try at the report's drill (POST /api/drill-check). */
export interface DrillCheck {
  /** The drill's main goal came through on this try (not necessarily perfect). */
  landed: boolean;
  /** One specific thing that went well on this skill. */
  heard: string;
  /** One small tweak for the next try. */
  nextTry: string;
  /** No clear speech in the recording (silence or noise). */
  noSpeech: boolean;
  safety: SafetyNote;
}

/** A follow-up question the listener asks after the practice (POST /api/follow-up, "ask"). */
export interface FollowUpQuestion {
  question: string;
  /** One sentence on why a listener would ask this. */
  why: string;
}

/** Quick feedback on a recorded answer to a follow-up (POST /api/follow-up, "answer"). */
export interface FollowUpCheck {
  /** They answered the question that was asked, early and directly enough to follow. */
  answered: boolean;
  /** What came through, pointing to a specific moment. */
  heard: string;
  /** One thing to try next time. */
  tip: string;
  /** Optional: a stronger opening line, in their own voice. */
  tryOpening: string;
  /** The next follow-up, or "" when the conversation is done. */
  nextQuestion: string;
  /** What they said. */
  transcript: string;
  noSpeech: boolean;
  safety: SafetyNote;
}

/** Quick feedback on a Topic Spin (POST /api/topic-spin). */
export interface SpinCheck {
  heard: string;
  tip: string;
  /** Simple structure checklist: a clear point, an example or story, and a clear ending. */
  structure: { point: boolean; example: boolean; ending: boolean };
  transcript: string;
  noSpeech: boolean;
  safety: SafetyNote;
}

export interface Reflection {
  /** 1 = very hard ... 5 = great. */
  comfort: 1 | 2 | 3 | 4 | 5;
  note?: string;
  at: string;
}

export interface SpeechSession {
  id: string;
  createdAt: string; // ISO timestamp
  scenario: string;
  customQuestion?: string;
  intent?: SpeakingIntent;
  reflection?: Reflection;
  analysis: AnalysisResult;
}

export interface SavedPhrase {
  id: string;
  createdAt: string;
  text: string;
  style?: string;
  original?: string;
  scenario?: string;
}

export interface AnalyzeRequestBody {
  audio: string; // base64 (with or without a data: prefix)
  mimeType: string;
  scenario: string;
  customQuestion?: string;
  intent?: SpeakingIntent;
  preferences?: Partial<CoachPreferences>;
}
