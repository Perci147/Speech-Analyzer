// Shared by the /api/speak route and the browser, so no "use client" here.

/** Which voice reads follow-up questions aloud. Saved per device. */
export type VoiceChoice = "female" | "male";

export const DEFAULT_VOICE: VoiceChoice = "female";

/**
 * Gemini's prebuilt voices, picked for a warm, natural, conversational sound
 * (tested 2026-12-03 with gemini-3.8-flash-lite-tts).
 */
export const VOICE_OPTIONS: { value: VoiceChoice; label: string; description: string; geminiVoice: string }[] = [
  { value: "female", label: "Female", description: "Warm and calm", geminiVoice: "Sulafat" },
  { value: "male", label: "Male", description: "Friendly and easygoing", geminiVoice: "Achird" },
];

export function isVoiceChoice(value: unknown): value is VoiceChoice {
  return value === "female" || value === "male";
}

/** Longest text the voice route will read. Follow-up questions are one or two sentences. */
export const SPEAK_MAX_CHARS = 400;
