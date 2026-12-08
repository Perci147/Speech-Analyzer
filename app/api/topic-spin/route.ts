import { NextResponse } from "next/server";
import { buildSpinPrompt, normalizeSpinCheck } from "@/lib/coach";
import { generateJson } from "@/lib/gemini";
import { TOPICS } from "@/lib/interactive";
import { sanitizePreferences } from "@/lib/preferences";
import { readShortAudio } from "@/lib/short-audio";
import { consumeAnalysis, identifyCaller, refundAnalysis, resetsIn, spinCaller } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 60;

const KNOWN_TOPICS = new Set(Object.values(TOPICS).flat());

/** Topic Spin: a surprise topic, about a minute of speaking, and a quick check. */
export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "GEMINI_API_KEY is not configured on the server." }, { status: 500 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Only topics from the app's own list, so the prompt never carries arbitrary text.
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  if (!KNOWN_TOPICS.has(topic)) return NextResponse.json({ error: "Spin for a topic first." }, { status: 400 });
  const prepSeconds = Math.min(60, Math.max(0, Math.round(Number(body.prepSeconds)) || 15));
  const prefs = sanitizePreferences(body.preferences);
  const audio = readShortAudio(body);
  if (audio instanceof NextResponse) return audio;

  const caller = spinCaller(await identifyCaller(req));
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: `You've done today's ${quota.limit} Topic Spins. They reset ${resetsIn()}.`, code: "SPIN_LIMIT" },
      { status: 429 }
    );
  }

  const response = await generateJson(
    apiKey,
    [{ text: buildSpinPrompt({ topic, prepSeconds, prefs }) }, { inlineData: audio }],
    normalizeSpinCheck,
    "topic spin"
  );
  if (quota.counted && response.status !== 200) await refundAnalysis(caller);
  return response;
}
