import "server-only";
import type {
  AnalysisResult,
  Highlight,
  NextStep,
  SpeakingIntent,
  VoiceVersion,
  YourVoice,
} from "./types";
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
function contextBlock(scenario: string, question: string | undefined, intent: SpeakingIntent | undefined, prefs: CoachPreferences) {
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
- Maximum number of next steps: ${prefs.feedbackAmount}${prefs.feedbackAmount === 1 ? " (they want to focus on ONE thing at a time)" : ""}
- ${STYLE_INSTRUCTIONS[prefs.feedbackStyle]}
- Topics they asked you NOT to comment on:${skip ? `\n${skip}` : " none."}
- Speech patterns they asked for help with: ${
    patterns
      ? `${patterns}. Give brief, supportive, practical notes on these in "speechPatterns", framed as options they can try, never as something wrong with them.`
      : `none. Do NOT comment on stuttering, repetitions, blocks, sound clarity, or speaking-speed patterns anywhere, and leave "speechPatterns" as "".`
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

/* ------------------------------------------------------------------------------------------
 * Recording analysis
 * ---------------------------------------------------------------------------------------- */

export function buildAnalysisPrompt(args: {
  scenario: string;
  question?: string;
  intent?: SpeakingIntent;
  prefs: CoachPreferences;
}): string {
  const { prefs } = args;
  return `
You are a warm, enthusiastic, and honest communication coach. You are listening to a recording of someone practicing something they want to say.

Your job is to help THIS person say what THEY want to say, in a way that sounds like them and that they feel good about. You are not grading them against one "correct" way of speaking. Many people who use this tool are autistic, socially anxious, stutter, are speaking a second language, or simply communicate differently. Their way of speaking is valid.

${contextBlock(args.scenario, args.question, args.intent, prefs)}

${PRINCIPLES}

### WHAT TO PRODUCE
- "transcript": a verbatim transcript. Keep every word as spoken, including fillers and repetitions. Mark noticeable pauses as [pause] and long ones as [long pause].
- "messageCheck": "summary" is what a listener would most likely take away, in 1-2 sentences. "landed" lists points that came through clearly. "unclear" lists points that were missing or hard to follow, each with a short reason. If they gave a key message, say plainly in the summary whether it came through.
- "cameAcross": 1-3 honest sentences on how they came across, compared with how they wanted to come across if they said.
- "highlights": 2-4 specific moments that worked. Give a short quote or moment and why it helped their goal.
- "nextSteps": AT MOST ${prefs.feedbackAmount}, ordered by how much they would help THEIR goal. Each has a "title", a "why" tied to their goal, a concrete "tryThis", and an "example" (a line they could say, or a short drill). Never include topics they asked you to skip.
- "yourVoice": choose 1-2 sentences from their transcript that matter most for their goal. For each, give 3 "versions". The FIRST must have the style "Closest to yours": their own sentence with only the smallest edits that help (for example, dropping a filler or tightening one phrase). If a sentence works against their goal so much that small edits can't fix it (for example, it blames the listener), label the first version "Reworded" instead, and still keep their key words. When "safety.concern" is true, rule 9 takes priority over these labels. The other two get "style" labels that fit how they want to come across (for example "Calmer", "More direct", "Warmer", "Shorter"). Every version must keep as many of their own words as possible and sound like something they would naturally say. Avoid business jargon and stock phrases such as "drives me", "passionate about", "leverage", or "excited to bring".
- "settingNotes": a 1-2 sentence "summary" of how their delivery fits common expectations in this setting, plus 2-3 "notes" phrased as information ("In interviews, people often..."), not instructions.
- "deliveryDetails": 1-2 sentences each on "tone", "pace", "pauses", and "fillers". Use "" for any topic they asked you to skip.
- "speechPatterns": see their preferences above.
- "encouragement": one sincere, specific closing sentence. Not generic.
- "safety": see rule 9.
- "metrics": "durationSeconds" (integer estimate of speaking time), "wpm" (integer, from transcript word count and duration), "fillerWordCount" (exact integer), "fillerWordsDetected" (distinct lowercase fillers, [] if none).
- "scores": five categories, each 0-20: "tone", "cadence", "pauses", "clarityAndArticulation", "structureAndContent". Scores may be hidden from the speaker. Score how well they achieved THEIR goal in this setting. Never lower a score for any difference listed in rule 6. "overallScore" is the sum (0-100). "rating" is "Getting started" (0-49), "Building" (50-69), "Strong" (70-84), or "Excellent" (85-100).

If the audio has no speech, still return every field: say so kindly in "messageCheck.summary", use an empty transcript, and give low scores.

### OUTPUT FORMAT (STRICT)
Return ONLY one JSON object with exactly these keys. No markdown, no commentary. Strings are never null (use ""); arrays are never null (use []).
{
  "transcript": "",
  "messageCheck": { "summary": "", "landed": [""], "unclear": [""] },
  "cameAcross": "",
  "highlights": [{ "moment": "", "why": "" }],
  "nextSteps": [{ "title": "", "why": "", "tryThis": "", "example": "" }],
  "yourVoice": [{ "original": "", "versions": [{ "style": "", "text": "" }] }],
  "settingNotes": { "summary": "", "notes": [""] },
  "deliveryDetails": { "tone": "", "pace": "", "pauses": "", "fillers": "" },
  "speechPatterns": "",
  "encouragement": "",
  "safety": { "concern": false, "message": "" },
  "metrics": { "durationSeconds": 0, "wpm": 0, "fillerWordCount": 0, "fillerWordsDetected": [] },
  "scores": { "tone": 0, "cadence": 0, "pauses": 0, "clarityAndArticulation": 0, "structureAndContent": 0 },
  "overallScore": 0,
  "rating": ""
}`.trim();
}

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

const RATINGS = ["Getting started", "Building", "Strong", "Excellent"];

function normalizeVersions(v: unknown): VoiceVersion[] {
  return objArray(v, 4)
    .map((x) => ({ style: str(x.style, "Another way").slice(0, 60), text: str(x.text) }))
    .filter((x) => x.text);
}

/** Coerce whatever the model returned into a complete version 2 report, so the UI never crashes. */
export function normalizeAnalysis(rawInput: unknown, prefs: CoachPreferences): AnalysisResult {
  const raw = obj(rawInput);
  const scoresRaw = obj(raw.scores);
  const scores = {
    tone: clampInt(scoresRaw.tone, 0, 20, 0),
    cadence: clampInt(scoresRaw.cadence, 0, 20, 0),
    pauses: clampInt(scoresRaw.pauses, 0, 20, 0),
    clarityAndArticulation: clampInt(scoresRaw.clarityAndArticulation, 0, 20, 0),
    structureAndContent: clampInt(scoresRaw.structureAndContent, 0, 20, 0),
  };
  const summed = Object.values(scores).reduce((a, b) => a + b, 0);
  const overallScore = clampInt(raw.overallScore, 0, 100, summed) || summed;
  const rating = RATINGS.includes(str(raw.rating)) ? str(raw.rating) : ratingFor(overallScore);

  const metricsRaw = obj(raw.metrics);
  const fillerWordsDetected = Array.from(new Set(strArray(metricsRaw.fillerWordsDetected, 30).map((w) => w.toLowerCase())));

  const mc = obj(raw.messageCheck);
  const messageCheck = {
    summary: str(mc.summary),
    landed: strArray(mc.landed, 6),
    unclear: strArray(mc.unclear, 6),
  };

  const highlights: Highlight[] = objArray(raw.highlights, 4)
    .map((h) => ({ moment: str(h.moment), why: str(h.why) }))
    .filter((h) => h.moment || h.why);

  // Enforce the person's "one thing at a time" choice even if the model gives more.
  const nextSteps: NextStep[] = objArray(raw.nextSteps, prefs.feedbackAmount)
    .map((s) => ({
      title: str(s.title, "Something to try"),
      why: str(s.why),
      tryThis: str(s.tryThis),
      example: str(s.example),
    }))
    .filter((s) => s.tryThis || s.why);

  const yourVoice: YourVoice[] = objArray(raw.yourVoice, 2)
    .map((y) => ({ original: str(y.original), versions: normalizeVersions(y.versions) }))
    .filter((y) => y.versions.length > 0);

  const sn = obj(raw.settingNotes);
  const dd = obj(raw.deliveryDetails);
  const skip = new Set(prefs.skipTopics);
  const safetyRaw = obj(raw.safety);
  const speechPatterns = prefs.speechPatternHelp.length ? str(raw.speechPatterns) : "";

  return {
    version: 2,
    overallScore,
    rating,
    transcript: str(raw.transcript),
    scores,
    metrics: {
      durationSeconds: clampInt(metricsRaw.durationSeconds, 0, 60 * 60 * 3, 0),
      wpm: clampInt(metricsRaw.wpm, 0, 400, 0),
      fillerWordCount: clampInt(metricsRaw.fillerWordCount, 0, 10000, fillerWordsDetected.length),
      fillerWordsDetected,
    },
    // Older fields, filled so dashboards and older screens keep working.
    detailedAnalysis: {
      tone: skip.has("pitchVariation") ? "" : str(dd.tone),
      cadence: skip.has("pace") ? "" : str(dd.pace),
      pauses: str(dd.pauses),
      fillers: skip.has("fillers") ? "" : str(dd.fillers),
      speechImpedimentsAndArticulation: speechPatterns,
      questionAlignment: messageCheck.summary,
    },
    improvements: nextSteps.map((s) => ({ title: s.title, category: "Content", context: s.why, exercise: s.tryThis })),
    strengths: highlights.map((h) => h.why || h.moment),
    messageCheck,
    cameAcross: str(raw.cameAcross),
    highlights,
    nextSteps,
    yourVoice,
    settingNotes: { summary: str(sn.summary), notes: strArray(sn.notes, 4) },
    speechPatterns,
    encouragement: str(raw.encouragement),
    safety: { concern: safetyRaw.concern === true, message: safetyRaw.concern === true ? str(safetyRaw.message) : "" },
  };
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
