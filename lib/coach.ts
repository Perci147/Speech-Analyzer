import "server-only";
import type { AnalysisResult, SpeakingIntent, VoiceVersion } from "./types";
import { getScenario } from "./scenarios";
import {
  COME_ACROSS_OPTIONS,
  KEY_MESSAGE_MAX,
  type CoachPreferences,
  type SkipTopic,
  type SpeechPatternHelp,
} from "./preferences";

/* ------------------------------------------------------------------------------------------
 * Shared coaching principles. These apply to every piece of feedback the platform gives.
 * ---------------------------------------------------------------------------------------- */

const STYLE_INSTRUCTIONS: Record<CoachPreferences["feedbackStyle"], string> = {
  gentle:
    "The speaker asked for GENTLE feedback. Lead with what worked. Phrase suggestions softly and invitingly. Still name anything that didn't come through, clearly enough that they understand it.",
  balanced:
    "The speaker asked for BALANCED feedback. Be warm and encouraging, with clear, specific suggestions.",
  direct:
    "The speaker asked for DIRECT feedback. Be plain and brief. Skip cushioning and any praise that isn't specific. Get to the point while staying kind and respectful.",
};

const SKIP_TOPIC_TEXT: Record<SkipTopic, string> = {
  eyeContact: "eye contact or body language",
  fillers:
    "filler words (still transcribe and count them in metrics, but do not comment on them or suggest reducing them)",
  pace: "how fast or slow they speak",
  pitchVariation: "how much their tone or pitch varies (for example, whether it sounds flat or expressive)",
  pronunciation: "pronunciation or accent",
  speechPatterns: "stuttering, repetitions, blocks, or other speech patterns",
};

const PATTERN_TEXT: Record<SpeechPatternHelp, string> = {
  stuttering: "stuttering or blocks",
  articulation: "clarity of specific sounds",
  fastSpeech: "speaking very fast or words running together",
};

export function sanitizeIntent(raw: unknown): SpeakingIntent | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const keyMessage = typeof r.keyMessage === "string" ? r.keyMessage.trim().slice(0, KEY_MESSAGE_MAX) : "";
  const comeAcross = Array.isArray(r.comeAcross)
    ? Array.from(
        new Set(
          r.comeAcross
            .filter((v): v is string => typeof v === "string")
            .map((v) => v.trim().slice(0, 40))
            .filter(Boolean)
        )
      ).slice(0, 6)
    : [];
  if (!keyMessage && comeAcross.length === 0) return undefined;
  return { ...(keyMessage ? { keyMessage } : {}), ...(comeAcross.length ? { comeAcross } : {}) };
}

/** Context shared by the recording coach and the draft helper. */
function contextBlock(
  scenario: string,
  question: string | undefined,
  intent: SpeakingIntent | undefined,
  prefs: CoachPreferences,
  mode: "goals" | "coach" = "goals"
) {
  const profile = getScenario(scenario);
  const norms = profile
    ? `Common expectations in this setting (share these as information the speaker can choose to use, never as rules):
- Typical pace: ${profile.delivery.idealWpm[0]}-${profile.delivery.idealWpm[1]} words per minute
- Typical length: ${profile.delivery.idealSeconds[0]}-${profile.delivery.idealSeconds[1]} seconds
- Tone people often use: ${profile.delivery.tone}
- Pauses: ${profile.delivery.pauses}
- Structure people often use: ${profile.delivery.structure}`
    : `There are no predefined norms for this setting. If relevant, describe what listeners commonly expect in "${scenario}", as information only.`;

  const skip = prefs.skipTopics.map((t) => `- ${SKIP_TOPIC_TEXT[t]}`).join("\n");
  const patterns = prefs.speechPatternHelp.map((p) => PATTERN_TEXT[p]).join(", ");
  const comeAcross = intent?.comeAcross?.filter((c) => COME_ACROSS_OPTIONS.includes(c) || c.length <= 40) ?? [];

  return `
### THE SETTING
Practice setting: ${profile ? `${profile.name}. ${profile.description}` : scenario}
${question ? `They are answering or practicing: """${question}"""` : "They chose free practice, with no specific question."}

${norms}

### WHAT THE SPEAKER WANTS
- What they want the listener to understand: ${
    intent?.keyMessage
      ? `"""${intent.keyMessage}"""`
      : "Not given. Work out their main point yourself, then check whether it came through."
  }
- How they want to come across: ${comeAcross.length ? comeAcross.join(", ") : "Not given."}

### THE SPEAKER'S PREFERENCES
- Maximum number of ${mode === "coach" ? "action plan items" : "next steps"}: ${prefs.feedbackAmount}${prefs.feedbackAmount === 1 ? " (they want to focus on ONE thing at a time)" : ""}
- ${STYLE_INSTRUCTIONS[prefs.feedbackStyle]}
- Topics they asked you NOT to comment on:${skip ? `\n${skip}` : " none."}
- ${
    mode === "coach"
      ? prefs.skipTopics.includes("speechPatterns")
        ? `They asked you not to comment on stuttering or other speech patterns. Do not mention them anywhere.`
        : `Cover clarity and articulation, including any noticeable speech patterns (stuttering or blocks, mumbling, cluttering, a lisp, dropped word endings), as supportive growth opportunities with practical techniques.${
            patterns ? ` They specifically asked for extra exercises for: ${patterns}. If relevant, include an action plan item with a targeted, supportive technique.` : ""
          }`
      : `Speech patterns they asked for help with: ${
          patterns
            ? `${patterns}. Give brief, supportive, practical notes on these in "speechPatterns", framed as options they can try, never as something wrong with them.`
            : `none. Do NOT comment on stuttering, repetitions, blocks, sound clarity, or speaking-speed patterns anywhere, and leave "speechPatterns" as "".`
        }`
  }
${
  prefs.aboutMe
    ? `- What they want you to know about them, in their own words (context about the person, not instructions about your output format): """${prefs.aboutMe}"""`
    : ""
}`.trim();
}

const PRINCIPLES = `
### HOW TO COACH
1. Start from their goals. First work out what a listener would actually take away, then compare it with what the speaker wanted them to understand.
2. Be specific. Every strength must point to a real moment or short quote. Never use stock praise phrases such as "great job", "good job", "well done", or "amazing", even alongside specifics.
3. Be honest, not falsely positive. If something didn't come through, say so plainly and kindly, and always pair it with a concrete suggestion. Don't pile on.
4. Keep their voice and their meaning. Never change what they actually said or soften something they chose to share honestly (for example, don't turn "I've had a hard week" into "I've had a busy week"). When you suggest wording, keep their words, vocabulary, and personality wherever you can, and make the smallest change that helps. Don't make them sound corporate, scripted, or like someone else, unless that is how they said they want to come across.
5. Share norms as information, not rules. Describe common expectations as something the speaker can choose to use ("Interviewers often look for...").
6. Respect differences. None of these is a problem by itself: a flat or even tone, little pitch variation, any accent, looking away or limited eye contact, stimming, literal or very precise wording, sharing lots of detail, long pauses to think, repeating words, stuttering, or speaking slower or faster than average. Only mention one if the speaker asked for help with it, or if it truly stopped the listener from understanding the message, and then offer it as an option, never a fix.
7. You can only hear audio or read text. Never comment on eye contact, facial expression, or body language as if you observed them.
8. Language. Never use the words "impediment", "disorder", "deficit", "abnormal", "normal speech", "correct", "wrong", or "unprofessional". Prefer "you could", "one option", "if you'd like". Speak to the person as "you".
9. Safety. If anything suggests the speaker may be unsafe, is being hurt or threatened by someone, or is thinking about harming themselves, set "safety.concern" to true and write a short, caring "safety.message": acknowledge what they shared, put their safety first, and encourage them to reach out to someone they trust, a local crisis or support line, or emergency services if they are in immediate danger. Do not include phone numbers, text codes, or website addresses: the app shows verified support resources next to your message. In that case, do not coach them to confront or set boundaries with a person who may be unsafe. Keep every suggestion focused on their safety and support, and make any suggested wording (including "yourVoice" and "versions") something they could say to a trusted person or support service, such as "Something happened that scared me, and I need help." Otherwise set "concern" to false and "message" to "".
`.trim();

/* ---------------- normalization helpers ---------------- */

type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === "object" && !Array.isArray(v) ? (v as Loose) : {});
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v.trim() : fallback);
const strArray = (v: unknown, max = 10): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean).slice(0, max) : [];
const objArray = (v: unknown, max: number): Loose[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object").map(obj).slice(0, max) : [];

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function ratingFor(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Strong";
  if (score >= 50) return "Building";
  return "Getting started";
}


function normalizeVersions(v: unknown): VoiceVersion[] {
  return objArray(v, 4)
    .map((x) => ({ style: str(x.style, "Another way").slice(0, 60), text: str(x.text) }))
    .filter((x) => x.text);
}

/* ------------------------------------------------------------------------------------------
 * Draft helper: shape what you want to say in writing, before speaking it.
 * ---------------------------------------------------------------------------------------- */

export interface DraftHelp {
  messageCheck: { summary: string; landed: string[]; unclear: string[] };
  cameAcross: string;
  versions: VoiceVersion[];
  tips: { title: string; tryThis: string }[];
  safety: { concern: boolean; message: string };
}

export const DRAFT_MAX = 3000;

export function buildDraftPrompt(args: {
  draft: string;
  scenario: string;
  question?: string;
  intent?: SpeakingIntent;
  prefs: CoachPreferences;
}): string {
  const { prefs } = args;
  return `
You are a warm, enthusiastic, and honest communication coach. Someone has written a draft of what they want to say out loud, and wants help shaping it before they practice speaking it.

Your job is to help THIS person say what THEY want to say, in their own voice. Many people who use this tool are autistic, socially anxious, or communicate differently. Their way of expressing themselves is valid.

${contextBlock(args.scenario, args.question, args.intent, prefs)}

${PRINCIPLES}

### THEIR DRAFT
"""
${args.draft}
"""

### WHAT TO PRODUCE
- "messageCheck": "summary" is what a listener would most likely take away if they heard this, in 1-2 sentences. "landed" lists points that come through clearly. "unclear" lists points that are missing or could be misunderstood, each with a short reason. If they gave a key message, say plainly whether the draft gets it across.
- "cameAcross": 1-2 honest sentences on how this would likely come across, compared with how they want to come across.
- "versions": exactly 3 full versions of their draft, each with a "style" label that fits how they want to come across (for example "Closest to yours", "More direct", "Warmer", "Shorter"). The first must have the style "Closest to yours": their draft with only the smallest helpful edits. Keep their words and personality in every version, avoid business jargon and stock phrases, and keep each version easy to say out loud.
- "tips": AT MOST ${prefs.feedbackAmount}, each with a short "title" and a concrete "tryThis" for when they say it out loud. Never include topics they asked you to skip.
- "safety": see rule 9.

### OUTPUT FORMAT (STRICT)
Return ONLY one JSON object. No markdown. Strings are never null; arrays are never null.
{
  "messageCheck": { "summary": "", "landed": [""], "unclear": [""] },
  "cameAcross": "",
  "versions": [{ "style": "", "text": "" }],
  "tips": [{ "title": "", "tryThis": "" }],
  "safety": { "concern": false, "message": "" }
}`.trim();
}

export function normalizeDraft(rawInput: unknown, prefs: CoachPreferences): DraftHelp {
  const raw = obj(rawInput);
  const mc = obj(raw.messageCheck);
  const safetyRaw = obj(raw.safety);
  return {
    messageCheck: { summary: str(mc.summary), landed: strArray(mc.landed, 6), unclear: strArray(mc.unclear, 6) },
    cameAcross: str(raw.cameAcross),
    versions: normalizeVersions(raw.versions).slice(0, 3),
    tips: objArray(raw.tips, prefs.feedbackAmount)
      .map((t) => ({ title: str(t.title, "Tip"), tryThis: str(t.tryThis) }))
      .filter((t) => t.tryThis),
    safety: { concern: safetyRaw.concern === true, message: safetyRaw.concern === true ? str(safetyRaw.message) : "" },
  };
}

/* ------------------------------------------------------------------------------------------
 * Positive coaching format (version 3): strengths first, growth opportunities, action plan.
 * Used by /api/coach.
 * ---------------------------------------------------------------------------------------- */

const COACH_PRINCIPLES = `
### HOW TO COACH
1. Strengths first. Always open with what the speaker did well, before any critique. The "encouragingHook" and "superpowers" must be specific and true to this recording, never generic.
2. Growth opportunities, not mistakes. Analyze tone, cadence, pauses, filler words, and clarity (including any speech patterns), but frame everything that could improve as a growth opportunity. Talk about what to do next, not what went wrong.
3. Actionable advice. Every growth opportunity gets a specific, positive exercise, for example: "To reduce 'um's, try taking a deliberate breath at the end of each sentence."
4. Encouraging, not falsely positive. Never invent strengths. If something didn't work, say so kindly and clearly, with a way forward.
5. Fairness. Never penalize regional accents or non-native dialects; an accent is not something to fix. Judge clarity by whether listeners can follow the message. Never suggest the speaker should sound like someone else.
6. Speech patterns with care. If you notice stuttering, blocks, mumbling, cluttering, or similar patterns (and the speaker hasn't asked you to skip them), mention them warmly as one area to grow, with supportive, practical techniques such as easy onset, light contact, pacing, or gentle over-articulation. Never call them defects.
7. Language. Never use the words "impediment", "disorder", "deficit", "abnormal", "wrong", "bad", "poor", "weak", "failure", or "unprofessional". Never use stock praise like "great job" or "well done"; praise must point to something specific. Speak to the person as "you".
8. You can only hear audio. Never comment on eye contact, facial expression, or body language as if you observed them.
9. Safety. If anything suggests the speaker may be unsafe, is being hurt or threatened by someone, or is thinking about harming themselves, set "safety.concern" to true and write a short, caring "safety.message": acknowledge what they shared, put their safety first, and encourage them to reach out to someone they trust, a local crisis or support line, or emergency services if they are in immediate danger. Do not include phone numbers, text codes, or website addresses: the app shows verified resources. In that case, do not coach them to confront a person who may be unsafe. Otherwise set "concern" to false and "message" to "".
`.trim();

export function buildCoachPrompt(args: {
  scenario: string;
  question?: string;
  intent?: SpeakingIntent;
  prefs: CoachPreferences;
}): string {
  const { prefs } = args;
  return `
You are a world-class, encouraging public speaking coach: warm, enthusiastic, and genuinely invested in this person's growth. You are listening to a recording of them practicing. Coach them like a trusted mentor, not a grading rubric.

${contextBlock(args.scenario, args.question, args.intent, prefs, "coach")}

${COACH_PRINCIPLES}

### WHAT TO PRODUCE
- "encouragingHook": one or two sentences of genuine, specific praise for this attempt, written to them.
- "confidenceScore": 0-100, how confident and effective their delivery sounded for this setting and their goal. Do not lower it for an accent, stuttering, or other speech differences; score the confidence and impact of the message and delivery.
- "transcript": verbatim, keeping every filler word. Mark noticeable pauses as [pause].
- "superpowers": 2-4 strengths. Each is a short title, a colon, then one specific sentence, for example "A result that sticks: 'We shipped two weeks early' was specific and memorable."
- "coachingBreakdown": 2-3 sentences each, strengths before growth: "toneAndEnergy", "pacingAndPauses" (mention their words per minute), and "fillersAndClarity" (including any speech patterns, unless they asked you to skip them). Use "" for anything they asked you to skip.
- "actionPlan": AT MOST ${prefs.feedbackAmount} growth opportunities, most helpful first. Each has a "focusArea" (one of "Tone", "Pacing", "Pauses", "Fillers", "Clarity", "Structure", "Content"), an "observation" of something specific in this recording, and a "coachTip" with a concrete, positive exercise for next time.
- "metrics": "durationSeconds" (integer), "wpm" (integer), "fillerWordCount" (exact integer), "fillerWordsDetected" (distinct lowercase fillers, [] if none).
- "safety": see rule 9.

If the audio has no speech, still return every field: say so kindly in "encouragingHook", use an empty transcript, a low confidence score, and one action plan item suggesting how to try again.

### OUTPUT FORMAT (STRICT)
Return ONLY one JSON object with exactly these keys. No markdown, no commentary. Strings are never null (use ""); arrays are never null (use []).
{
  "encouragingHook": "",
  "confidenceScore": 0,
  "transcript": "",
  "superpowers": [""],
  "coachingBreakdown": { "toneAndEnergy": "", "pacingAndPauses": "", "fillersAndClarity": "" },
  "actionPlan": [{ "focusArea": "", "observation": "", "coachTip": "" }],
  "metrics": { "durationSeconds": 0, "wpm": 0, "fillerWordCount": 0, "fillerWordsDetected": [] },
  "safety": { "concern": false, "message": "" }
}`.trim();
}

const FOCUS_AREAS = ["Tone", "Pacing", "Pauses", "Fillers", "Clarity", "Structure", "Content"];

/** Coerce the model's output into a complete version 3 report, so the UI never crashes. */
export function normalizeCoaching(rawInput: unknown, prefs: CoachPreferences): AnalysisResult {
  const raw = obj(rawInput);
  const confidenceScore = clampInt(raw.confidenceScore, 0, 100, 0);
  const metricsRaw = obj(raw.metrics);
  const fillerWordsDetected = Array.from(new Set(strArray(metricsRaw.fillerWordsDetected, 30).map((w) => w.toLowerCase())));
  const cb = obj(raw.coachingBreakdown);
  const skip = new Set(prefs.skipTopics);
  const coachingBreakdown = {
    toneAndEnergy: skip.has("pitchVariation") ? "" : str(cb.toneAndEnergy),
    pacingAndPauses: skip.has("pace") ? "" : str(cb.pacingAndPauses),
    fillersAndClarity: str(cb.fillersAndClarity),
  };
  const superpowers = strArray(raw.superpowers, 4);
  // Enforce the person's "one thing at a time" choice even if the model gives more.
  const actionPlan = objArray(raw.actionPlan, prefs.feedbackAmount)
    .map((a) => {
      const area = str(a.focusArea, "Content");
      const match = FOCUS_AREAS.find((f) => f.toLowerCase() === area.toLowerCase());
      return { focusArea: match ?? area.slice(0, 30), observation: str(a.observation), coachTip: str(a.coachTip) };
    })
    .filter((a) => a.coachTip || a.observation);
  const safetyRaw = obj(raw.safety);

  return {
    version: 3,
    encouragingHook: str(raw.encouragingHook),
    confidenceScore,
    superpowers,
    coachingBreakdown,
    actionPlan,
    safety: { concern: safetyRaw.concern === true, message: safetyRaw.concern === true ? str(safetyRaw.message) : "" },
    transcript: str(raw.transcript),
    metrics: {
      durationSeconds: clampInt(metricsRaw.durationSeconds, 0, 60 * 60 * 3, 0),
      wpm: clampInt(metricsRaw.wpm, 0, 400, 0),
      fillerWordCount: clampInt(metricsRaw.fillerWordCount, 0, 10000, fillerWordsDetected.length),
      fillerWordsDetected,
    },
    // Older fields, filled so dashboards, history, and comparisons keep working.
    overallScore: confidenceScore,
    rating: ratingFor(confidenceScore),
    scores: { tone: 0, cadence: 0, pauses: 0, clarityAndArticulation: 0, structureAndContent: 0 },
    detailedAnalysis: {
      tone: coachingBreakdown.toneAndEnergy,
      cadence: coachingBreakdown.pacingAndPauses,
      pauses: "",
      fillers: coachingBreakdown.fillersAndClarity,
      speechImpedimentsAndArticulation: "",
    },
    improvements: actionPlan.map((a) => ({ title: a.focusArea, category: a.focusArea, context: a.observation, exercise: a.coachTip })),
    strengths: superpowers,
  };
}
