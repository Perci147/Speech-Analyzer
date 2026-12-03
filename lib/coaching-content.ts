/**
 * Daily coaching content for the dashboard: speaking tips and short warm-ups.
 * One of each is picked per calendar day, so everyone sees a fresh one each day.
 */

export interface SpeakingTip {
  title: string;
  body: string;
  tags: string[];
}

export type WarmUpKind = "breathing" | "steps";

export interface WarmUpExercise {
  id: string;
  title: string;
  /** One-line summary for cards. */
  summary: string;
  seconds: number;
  kind: WarmUpKind;
  /** For "steps" exercises: what to do, in order. */
  steps?: string[];
}

export const SPEAKING_TIPS: SpeakingTip[] = [
  {
    title: "Pause for emphasis",
    body: "Right before your most important point, stop for one full second. Silence tells the room \"this matters\" better than any word can.",
    tags: ["Pauses", "Presence"],
  },
  {
    title: "Breathe from the diaphragm",
    body: "Put a hand on your stomach and breathe so your hand moves, not your shoulders. Deep breaths give your voice support and steady your nerves.",
    tags: ["Breath", "Voice"],
  },
  {
    title: "Swap fillers for a breath",
    body: "When you feel an \"um\" coming, close your mouth and take a quick breath instead. To listeners, the silence sounds thoughtful, not unsure.",
    tags: ["Fillers"],
  },
  {
    title: "Lead with your point",
    body: "Say your main idea in the first sentence, then explain. People remember what they hear first and last.",
    tags: ["Structure"],
  },
  {
    title: "Make numbers land",
    body: "Slow down slightly before a key number and pause after it. \"Retention went up... twelve percent\" sticks far better than a rushed figure.",
    tags: ["Pacing", "Impact"],
  },
  {
    title: "Tell one specific story",
    body: "A single concrete example beats three general claims. Name the place, the moment, and what changed.",
    tags: ["Storytelling"],
  },
  {
    title: "End on purpose",
    body: "Plan your last sentence word for word, say it clearly, then stop. A strong finish is more memorable than a long one.",
    tags: ["Structure", "Presence"],
  },
  {
    title: "Vary your pace",
    body: "Speed up a little for background details and slow down for what matters most. Changes in pace keep attention without any extra effort.",
    tags: ["Pacing"],
  },
  {
    title: "Practice out loud, not in your head",
    body: "Reading silently feels like practice, but your mouth needs the reps too. Even one spoken run-through makes the real moment easier.",
    tags: ["Practice"],
  },
  {
    title: "Nerves are energy",
    body: "A racing heart is your body getting ready to perform. Try telling yourself \"I'm excited\" instead of \"I'm nervous\". It helps more than you'd expect.",
    tags: ["Confidence"],
  },
  {
    title: "Signpost your structure",
    body: "Phrases like \"there are two reasons\" or \"here's the result\" help listeners follow along and make you sound organized.",
    tags: ["Structure", "Clarity"],
  },
  {
    title: "Finish your sentences",
    body: "Let your voice come down at the end of a statement instead of trailing off or rising like a question. It sounds instantly more confident.",
    tags: ["Tone", "Confidence"],
  },
  {
    title: "Speak to one person",
    body: "In a group, deliver each thought to one person, then move to the next. It feels more natural and keeps your delivery personal.",
    tags: ["Presence"],
  },
  {
    title: "Shorter sentences, clearer ideas",
    body: "If a sentence has more than one \"and\", try splitting it. Short sentences are easier to say well and easier to remember.",
    tags: ["Clarity"],
  },
];

export const WARM_UPS: WarmUpExercise[] = [
  {
    id: "box-breathing",
    title: "Box breathing for a steady voice",
    summary: "Breathe in for 4, hold for 4, out for 4, hold for 4. Three rounds settles your nerves and gives your voice support.",
    seconds: 48,
    kind: "breathing",
  },
  {
    id: "lip-trills",
    title: "Lip trills to loosen up",
    summary: "Gentle lip buzzes relax your face and warm up your voice without straining it.",
    seconds: 60,
    kind: "steps",
    steps: [
      "Relax your lips and blow air through them so they buzz, like a motorboat.",
      "Keep the buzz going while you slide your voice up and down.",
      "Do it for three slow breaths, then speak a sentence. Notice how loose it feels.",
    ],
  },
  {
    id: "tongue-twisters",
    title: "Tongue twisters for crisp words",
    summary: "Three quick tongue twisters wake up your articulation before you speak.",
    seconds: 60,
    kind: "steps",
    steps: [
      "Say slowly: \"Red leather, yellow leather.\" Repeat three times, getting a little faster.",
      "Say: \"Unique New York, you know you need unique New York.\"",
      "Say: \"The tip of the tongue, the teeth, the lips.\" Exaggerate every sound.",
    ],
  },
  {
    id: "power-pose",
    title: "Grounding posture",
    summary: "One minute of steady posture and slow breathing helps you feel settled and present.",
    seconds: 60,
    kind: "steps",
    steps: [
      "Stand or sit tall with your feet flat on the floor.",
      "Let your shoulders drop and breathe slowly into your stomach.",
      "Say your first line out loud, calmly, at a comfortable volume.",
    ],
  },
  {
    id: "humming",
    title: "Humming warm-up",
    summary: "Gentle humming warms your voice and helps you find a comfortable, resonant tone.",
    seconds: 45,
    kind: "steps",
    steps: [
      "Close your lips and hum gently on a comfortable note.",
      "Feel the buzz in your lips and nose. Slide the hum up and down slowly.",
      "Open into an \"mmm-ahh\" and say your first sentence on that warm tone.",
    ],
  },
];

/** Same pick for everyone on a given day, changing daily. */
function dayIndex(date: Date): number {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((today - start) / 86_400_000) + date.getFullYear() * 400;
}

export function tipForDay(date = new Date()): SpeakingTip {
  return SPEAKING_TIPS[dayIndex(date) % SPEAKING_TIPS.length];
}

export function warmUpForDay(date = new Date()): WarmUpExercise {
  return WARM_UPS[dayIndex(date) % WARM_UPS.length];
}

export function getWarmUp(id: string | null | undefined): WarmUpExercise | undefined {
  return WARM_UPS.find((w) => w.id === id);
}
