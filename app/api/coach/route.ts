import { NextResponse } from "next/server";
import type { AnalyzeRequestBody } from "@/lib/types";
import { buildCoachPrompt, normalizeCoaching, sanitizeIntent } from "@/lib/coach";
import { generateJson } from "@/lib/gemini";
import { sanitizePreferences } from "@/lib/preferences";
import { consumeAnalysis, identifyCaller, refundAnalysis, resetsIn } from "@/lib/usage";
import { DAILY_LIMIT_USER } from "@/lib/supabase/config";
import { MAX_AUDIO_BYTES, TOO_LARGE_TIP, base64DecodedBytes, formatMegabytes } from "@/lib/audio-limits";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Positive AI coaching: the browser sends recorded audio as Base64 inside JSON (no FormData),
 * and gets back a strengths-first coaching report (see lib/coach.ts).
 */
export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on the server. Add it to .env.local and restart." },
      { status: 500 }
    );
  }

  let body: AnalyzeRequestBody;
  try {
    body = (await req.json()) as AnalyzeRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { audio, mimeType, scenario, customQuestion } = body ?? {};

  if (!audio || typeof audio !== "string") {
    return NextResponse.json({ error: "Missing 'audio' (base64 string)." }, { status: 400 });
  }

  // Accept both raw base64 and data URLs ("data:audio/webm;base64,....").
  const commaIdx = audio.indexOf(",");
  const base64Data = audio.startsWith("data:") && commaIdx !== -1 ? audio.slice(commaIdx + 1) : audio;

  // Checked before the daily limit so oversized uploads never use up an analysis.
  const audioBytes = base64DecodedBytes(base64Data);
  if (audioBytes > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      {
        error: `This audio is ${formatMegabytes(audioBytes)}, and the limit is ${formatMegabytes(MAX_AUDIO_BYTES)}. ${TOO_LARGE_TIP}`,
        code: "AUDIO_TOO_LARGE",
      },
      { status: 413 }
    );
  }

  // MediaRecorder often reports "audio/webm;codecs=opus"; strip the codec parameter for Gemini.
  const cleanMime = (typeof mimeType === "string" && mimeType.trim() ? mimeType : "audio/webm").split(";")[0].trim();

  const safeScenario = typeof scenario === "string" && scenario.trim() ? scenario.trim().slice(0, 120) : "General Public Speaking";
  const safeQuestion = typeof customQuestion === "string" && customQuestion.trim() ? customQuestion.trim().slice(0, 2000) : undefined;
  const intent = sanitizeIntent(body.intent);
  const prefs = sanitizePreferences(body.preferences);

  // Daily limits (only when Supabase is configured): guests per IP, signed-in users per account.
  const caller = await identifyCaller(req);
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      caller.isGuest
        ? {
            error: `You've used all ${quota.limit} free coached practices for guests today. Create a free account to get ${DAILY_LIMIT_USER} a day, or come back tomorrow. Your recording is still here.`,
            code: "GUEST_LIMIT",
          }
        : {
            error: `You've used all ${quota.limit} coached practices for today. Your limit resets ${resetsIn()}. Your recording is still here.`,
            code: "USER_LIMIT",
          },
      { status: 429 }
    );
  }

  const prompt = buildCoachPrompt({ scenario: safeScenario, question: safeQuestion, intent, prefs });
  const response = await generateJson(
    apiKey,
    [{ text: prompt }, { inlineData: { data: base64Data, mimeType: cleanMime } }],
    (raw) => normalizeCoaching(raw, prefs),
    "coaching"
  );
  // Don't charge the user's daily count for analyses that failed.
  if (quota.counted && response.status !== 200) await refundAnalysis(caller);
  return response;
}
