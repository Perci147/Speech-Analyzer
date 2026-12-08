/**
 * Speaking scenarios, their preloaded practice questions, and the delivery
 * benchmarks the AI coach uses to give scenario-specific recommendations.
 *
 * Names are stored on saved sessions, so keep existing names stable.
 */

export interface DeliveryProfile {
  /** Comfortable words-per-minute range for this context. */
  idealWpm: [number, number];
  /** Typical answer length in seconds for a single practice run. */
  idealSeconds: [number, number];
  tone: string;
  pacing: string;
  pauses: string;
  structure: string;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  description: string;
  delivery: DeliveryProfile;
  questions: string[];
  /** Three short steps the coach suggests before you start. */
  gamePlan: string[];
  /** Earlier names, so sessions saved under them still match. */
  aliases?: string[];
}

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: "job-interview",
    name: "Job Interview",
    description: "Answer common interview questions with clear, confident, specific stories.",
    gamePlan: ["Open with the situation in one sentence.","Spend most of your time on what you did.","Share the result, then pause."],
    delivery: {
      idealWpm: [130, 160],
      idealSeconds: [60, 120],
      tone: "Confident, warm, and conversational. Sound engaged, not rehearsed.",
      pacing: "Steady and unhurried. Slow down slightly when stating results and numbers.",
      pauses: "A brief pause to gather your thoughts before answering is fine. Pause just before your key result so it lands.",
      structure: "STAR: Situation, Task, Action, Result. Finish by tying the answer back to the role.",
    },
    questions: [
      "Tell me about yourself.",
      "Why do you want this role?",
      "Tell me about a time you handled a difficult client or coworker.",
      "Describe a time you failed and what you learned from it.",
      "What is your greatest strength, and how has it helped you at work?",
      "Tell me about a time you led a project under a tight deadline.",
      "Where do you see yourself in five years?",
    ],
  },
  {
    id: "sales-pitch",
    name: "Sales Pitch",
    description: "Pitch a product, answer concerns, and ask for the next step.",
    gamePlan: ["Name the customer's problem first.","Show how you solve it, with one real example.","Close with a clear, easy next step."],
    delivery: {
      idealWpm: [140, 170],
      idealSeconds: [60, 180],
      tone: "Energetic, empathetic, and assured. Enthusiastic without sounding pushy.",
      pacing: "Lively overall, but slow down for the customer's problem and for what your product is worth to them.",
      pauses: "Pause after naming the customer's problem and after stating price or value, and let it sink in.",
      structure: "The customer's problem, your solution, proof (results or a customer story), then a clear ask.",
    },
    questions: [
      "Pitch your product to a busy decision-maker in two minutes.",
      "A possible customer says, \"Your price is too high.\" How do you respond?",
      "Open a first phone call with someone who has never heard of you.",
      "Explain how your product solves this customer's biggest problem.",
      "A possible customer says they're happy with who they buy from now. Respond.",
      "Close the meeting by asking for a clear next step.",
    ],
  },
  {
    id: "keynote-presentation",
    name: "Keynote Presentation",
    description: "Deliver an inspiring talk to a large audience with a memorable message.",
    gamePlan: ["Hook them in the first 30 seconds.","Tell one story that carries your big idea.","End by telling people what to do next, then pause."],
    delivery: {
      idealWpm: [120, 175],
      idealSeconds: [120, 300],
      tone: "Confident and inspiring. Let your voice rise and fall, and let your feelings show.",
      pacing: "Unhurried. Go a little faster for stories and slower for big ideas.",
      pauses: "Use long pauses of 2 to 3 seconds after key ideas and before you ask people to act.",
      structure: "An opening that grabs attention, one big idea backed by a story, then tell people what you want them to do.",
    },
    questions: [
      "Open your keynote with a hook that grabs the audience in the first 30 seconds.",
      "Share a personal story that illustrates the core message of your talk.",
      "Explain the one big idea you want your audience to remember.",
      "End your keynote by telling the audience what you want them to do next.",
      "Describe a trend that will change your industry in the next five years.",
      "Tell the audience about a moment that changed how you think about your work.",
    ],
  },
  {
    id: "elevator-pitch",
    name: "Elevator Pitch / Networking",
    description: "Introduce yourself or your idea in under a minute and leave people wanting more.",
    gamePlan: ["Say who you are and what you do.","Add one memorable detail.","Invite them to keep talking."],
    delivery: {
      idealWpm: [140, 160],
      idealSeconds: [30, 60],
      tone: "Friendly, clear, and memorable. Sound genuinely curious about the other person.",
      pacing: "Quick but clear. Keep only the sentences that really matter.",
      pauses: "Short pauses between who you are, what you do, and why it matters.",
      structure: "Who you are, the value you bring, one memorable detail, then an invitation to continue the conversation.",
    },
    questions: [
      "Introduce yourself at a networking event in 30 seconds.",
      "Explain what you do to someone outside your industry.",
      "Pitch your startup idea in under a minute.",
      "Introduce yourself to a hiring manager at a career fair.",
      "Describe what makes you different from others in your field.",
      "Ask a senior leader for a follow-up conversation after a brief introduction.",
    ],
  },
  {
    id: "investor-pitch",
    name: "Startup Pitch",
    aliases: ["Investor Pitch"],
    description: "Make a convincing case for your company, backed by numbers, and say what you need.",
    gamePlan: ["Start with the problem and why now.","Prove it with real progress and numbers.","Finish with a confident, specific ask."],
    delivery: {
      idealWpm: [130, 170],
      idealSeconds: [120, 300],
      tone: "Confident and believable. Passionate about what you're building, backed by real numbers.",
      pacing: "Steady. Slow down for numbers, market size, and what you're asking for.",
      pauses: "Pause after each key number and after saying what you need. Silence shows confidence.",
      structure: "Problem, solution, who will buy it, progress so far, how you make money, your team, then what you're asking for.",
    },
    questions: [
      "Give your two-minute investor pitch, from the problem to the ask.",
      "Why is now the right time for your company?",
      "How big is the market, and how will you win your share of it?",
      "Walk us through your progress so far and your key numbers.",
      "Why is your team the right one to win this market?",
      "An investor asks, \"What happens if a big competitor copies you?\" Respond.",
      "How will you use this funding, and what milestones will it reach?",
    ],
  },
  {
    id: "team-meeting",
    name: "Team Meeting Update",
    description: "Give a clear, quick update and make any requests obvious.",
    gamePlan: ["Start with your main point.","Briefly share progress and anything in your way.","Make your ask clear, then pause for questions."],
    delivery: {
      idealWpm: [140, 160],
      idealSeconds: [60, 120],
      tone: "Clear, calm, and direct. Collaborative rather than defensive.",
      pacing: "Efficient. Respect people's time without rushing the important parts.",
      pauses: "Pause between topics and after any request so people can respond.",
      structure: "Main point first, then progress, anything in your way, and next steps or requests.",
    },
    questions: [
      "Give a weekly status update on your current project.",
      "Explain a delay to your team and propose a new timeline.",
      "Present a process change and explain why the team should adopt it.",
      "Summarize the results of a recent project in under two minutes.",
      "Ask your team for help with something that's holding you up.",
      "Kick off a new project and set expectations for the team.",
    ],
  },
  {
    id: "boardroom-presentation",
    name: "Boardroom Presentation",
    description: "Present to senior leaders: bottom line first, then the story behind it.",
    gamePlan: ["Give your recommendation in the first sentence.", "Support it with two or three key facts.", "Name the decision you need, then stop."],
    delivery: {
      idealWpm: [125, 150],
      idealSeconds: [60, 180],
      tone: "Calm, confident, and brief. Senior leaders care more about clarity than polish.",
      pacing: "Steady. Slow down for numbers and the decision you need.",
      pauses: "Pause after your recommendation and after key numbers so they register.",
      structure: "Recommendation first, then supporting facts, risks, and the decision you need.",
    },
    questions: [
      "Present your quarterly results to the leadership team in two minutes.",
      "Recommend a budget increase for your team and justify it.",
      "Explain why a key project is behind schedule and what you need.",
      "Pitch a big new project to the board.",
      "Respond when a board member challenges your numbers.",
      "Explain a serious risk and how you plan to reduce it.",
    ],
  },
  {
    id: "academic-presentation",
    name: "Class / Academic Presentation",
    description: "Present research or coursework clearly and handle tough questions.",
    gamePlan: ["State your main argument up front.","Walk through your evidence, saying which part you're on.","Close with what it means."],
    delivery: {
      idealWpm: [120, 150],
      idealSeconds: [120, 300],
      tone: "Clear, curious, and credible. Show interest in your own topic.",
      pacing: "Moderate. Slow down for definitions, data, and complex ideas.",
      pauses: "Pause after definitions and before transitions so the audience can keep up.",
      structure: "Main argument, evidence, what it means, then your conclusion. Say out loud when you move to a new part.",
    },
    questions: [
      "Introduce your research topic and explain why it matters.",
      "Explain a complex concept from your field to classmates who are new to it.",
      "Explain how you did your research and what you found.",
      "Defend your main argument against a strong objection.",
      "Present your conclusion and why it matters.",
      "Answer a professor's question about a limitation of your study.",
    ],
  },
  {
    id: "toast",
    name: "Wedding / Special Occasion Toast",
    description: "Give a heartfelt, well-timed toast or tribute.",
    gamePlan: ["Introduce yourself and your connection.","Tell one warm, specific story.","Raise a glass with a sincere wish."],
    delivery: {
      idealWpm: [120, 140],
      idealSeconds: [120, 240],
      tone: "Warm, heartfelt, and personal, with light, kind humor.",
      pacing: "Relaxed. Slower for emotional moments, a little quicker when building to a joke.",
      pauses: "Pause for laughter and emotion. Don't talk over the room's reaction.",
      structure: "Introduce yourself and your relationship, tell one story, share a sincere wish, then raise a glass.",
    },
    questions: [
      "Give a toast at your best friend's wedding.",
      "Deliver a toast at a retirement party for a mentor.",
      "Say a few words at a milestone birthday celebration.",
      "Give a toast at a graduation dinner.",
      "Share a farewell tribute to a colleague who is leaving the company.",
      "Welcome guests at a family reunion or holiday gathering.",
    ],
  },
  {
    id: "difficult-conversation",
    name: "Difficult Conversation",
    description: "Handle feedback, disagreement, and bad news with calm and empathy.",
    gamePlan: ["Kindly say why you want to talk.","Describe what happened and how it affected things.","Ask how they see it, then agree on next steps."],
    delivery: {
      idealWpm: [110, 140],
      idealSeconds: [60, 180],
      tone: "Calm, empathetic, and steady. Firm where needed, never defensive or sharp.",
      pacing: "Slower than usual. Rushing reads as nervousness or avoidance.",
      pauses: "Pause before sensitive points and leave room for the other person to respond.",
      structure: "Say why you want to talk, describe what happened, explain how it affected things, ask how they see it, then agree on next steps.",
    },
    questions: [
      "Give constructive feedback to a teammate who keeps missing deadlines.",
      "Tell your manager you disagree with a decision.",
      "Decline a request from a colleague without damaging the relationship.",
      "Apologize to a client for a mistake your team made.",
      "Ask your manager for a raise or promotion.",
      "Address a conflict between two members of your team.",
      "Tell your team that a project they worked hard on has been canceled.",
    ],
  },
  {
    id: "general-public-speaking",
    name: "General Public Speaking",
    description: "Practice speaking without a script about everyday topics, with a clear beginning, middle, and end.",
    gamePlan: ["Make your point.","Give a reason and an example.","Restate your point to finish."],
    delivery: {
      idealWpm: [130, 160],
      idealSeconds: [60, 120],
      tone: "Engaging and natural, like talking to an interested friend.",
      pacing: "Comfortable and conversational. Slow down and stress your main point.",
      pauses: "Pause silently to think instead of filling the gap with \"um\" or \"so\".",
      structure: "PREP: Point, Reason, Example, then restate your Point.",
    },
    questions: [
      "Talk about a book, movie, or podcast that changed your perspective.",
      "Describe a challenge you overcame and what it taught you.",
      "Is remote work better than working in an office? Take a position.",
      "Tell a story about a memorable trip.",
      "What is one skill everyone should learn, and why?",
      "Describe a person who inspires you.",
    ],
  },
];

export const DEFAULT_SCENARIO = SCENARIOS[0];

/** Look up a scenario by id or display name (saved sessions store the name). */
export function getScenario(idOrName: string | undefined | null): ScenarioDefinition | undefined {
  if (!idOrName) return undefined;
  const key = idOrName.trim().toLowerCase();
  return SCENARIOS.find(
    (s) => s.id === key || s.name.toLowerCase() === key || s.aliases?.some((a) => a.toLowerCase() === key)
  );
}

export function formatSecondsRange([min, max]: [number, number]): string {
  const fmt = (s: number) => (s < 60 ? `${s} sec` : s % 60 === 0 ? `${s / 60} min` : `${(s / 60).toFixed(1)} min`);
  if (min < 60 && max <= 60) return `${min}–${max} sec`;
  if (min % 60 === 0 && max % 60 === 0) return `${min / 60}–${max / 60} min`;
  return `${fmt(min)} – ${fmt(max)}`;
}
