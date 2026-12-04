/**
 * Shared by the browser and the server: who asks follow-up questions in each scenario,
 * and the Topic Spin topics. Safe to import on both sides.
 */

export const MAX_FOLLOW_UPS = 3;

export interface Listener {
  /** Who is asking, shown in the UI ("Your interviewer"). */
  label: string;
  /** Who the model plays, used in the prompt. */
  role: string;
}

const LISTENERS: Record<string, Listener | null> = {
  "job-interview": { label: "Your interviewer", role: "a fair, curious hiring manager interviewing them for the role" },
  "sales-pitch": { label: "A potential customer", role: "a busy but interested potential customer hearing the pitch" },
  "keynote-presentation": { label: "Someone in the audience", role: "an engaged audience member during the Q&A after the talk" },
  "elevator-pitch": { label: "Your new contact", role: "a friendly person they just met at a networking event" },
  "investor-pitch": { label: "An investor", role: "a thoughtful early-stage investor who wants to understand the business" },
  "team-meeting": { label: "A teammate", role: "a teammate in the meeting who wants to understand the update" },
  "boardroom-presentation": { label: "A board member", role: "a senior leader on the board who wants the bottom line and the risks" },
  "academic-presentation": { label: "Your professor", role: "a professor or classmate asking a question after the presentation" },
  // A toast is a speech, not a conversation, so there are no follow-ups.
  toast: null,
  "difficult-conversation": { label: "The other person", role: "the other person in the conversation, responding calmly and honestly" },
  "general-public-speaking": { label: "A listener", role: "a curious listener who wants to hear more" },
};

/** The person asking follow-ups for a scenario, or null when follow-ups don't fit. */
export function followUpListener(scenarioId: string | undefined): Listener | null {
  if (!scenarioId) return { label: "A listener", role: "a curious listener who wants to hear more" };
  return scenarioId in LISTENERS ? LISTENERS[scenarioId] : { label: "A listener", role: "a curious listener who wants to hear more" };
}

/* ---------------- Topic Spin ---------------- */

export type TopicCategory = "everyday" | "opinion" | "story" | "work";

export const TOPIC_CATEGORIES: { value: TopicCategory | "any"; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "everyday", label: "Everyday" },
  { value: "opinion", label: "Opinions" },
  { value: "story", label: "Stories" },
  { value: "work", label: "Work & school" },
];

export const TOPICS: Record<TopicCategory, string[]> = {
  everyday: [
    "Describe your perfect weekend morning.",
    "What's a small thing that always makes your day better?",
    "Explain how to make your favorite simple meal.",
    "What's the best place you've ever visited, and why?",
    "Describe a hobby you'd like to try and what draws you to it.",
    "What does a good neighbor do?",
    "Talk about a song, show, or book you keep coming back to.",
    "What's something you've learned to do from a video?",
    "Describe your ideal place to live.",
    "What would you do with one extra hour every day?",
    "Explain a game you enjoy to someone who's never played it.",
    "What's a tradition you'd like to keep or start?",
  ],
  opinion: [
    "Should everyone learn to cook? Why or why not?",
    "Is it better to be a morning person or a night person?",
    "What's one thing schools should teach that they don't?",
    "Are phones making conversations better or worse?",
    "Is it better to plan a trip in detail or keep it loose?",
    "Should people work four days a week?",
    "What makes a good teacher?",
    "Is it better to be a specialist or try lots of things?",
    "What's an underrated skill everyone should have?",
    "Should cities have fewer cars?",
    "What makes advice actually useful?",
    "Is it okay to quit something you've started?",
  ],
  story: [
    "Tell me about a time you were proud of yourself.",
    "Describe a time something went wrong and turned out fine.",
    "Tell me about someone who helped you when you needed it.",
    "Describe a moment you learned something the hard way.",
    "Tell me about the best gift you've given or received.",
    "Describe a time you changed your mind about something.",
    "Tell me about a first day you remember.",
    "Describe a time you tried something new and enjoyed it.",
    "Tell me about a mistake that taught you something.",
    "Describe a time you laughed so hard you couldn't stop.",
    "Tell me about a challenge you're glad you faced.",
    "Describe a time you helped a stranger or a stranger helped you.",
  ],
  work: [
    "Explain what you do (or study) to a ten-year-old.",
    "Describe a project you're proud of.",
    "What makes a meeting worth having?",
    "How do you stay focused when work gets busy?",
    "Describe the best team you've been part of.",
    "What's one thing you'd change about how your workplace or school runs?",
    "Give a one-minute update on something you're working on.",
    "Explain a decision you made and why.",
    "What does good feedback sound like?",
    "Pitch an idea that would make your week easier.",
    "Describe a skill you're building right now.",
    "What advice would you give someone starting where you started?",
  ],
};

export const SPIN_PREP_OPTIONS = [10, 15, 30] as const;
export const SPIN_TALK_SECONDS = 60;
/** A little grace past the target before recording stops on its own. */
export const SPIN_MAX_SECONDS = 90;

export function pickTopic(category: TopicCategory | "any", exclude?: string): { topic: string; category: TopicCategory } {
  const cats = category === "any" ? (Object.keys(TOPICS) as TopicCategory[]) : [category];
  const pool = cats.flatMap((c) => TOPICS[c].map((topic) => ({ topic, category: c })));
  const options = pool.filter((p) => p.topic !== exclude);
  return options[Math.floor(Math.random() * options.length)] ?? pool[0];
}
