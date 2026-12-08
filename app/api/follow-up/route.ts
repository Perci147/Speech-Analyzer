import { NextResponse } from "next/server";
import {
  buildFollowUpAnswerPrompt,
  buildFollowUpAskPrompt,
  normalizeFollowUpCheck,
  normalizeFollowUpQuestion,
  sanitizeIntent,
  sanitizeTranscript,
  sanitizeTurns,
} from "@/lib/coach";
import { generateJson } from "@/lib/gemini";
import { MAX_FOLLOW_UPS, followUpListener } from "@/lib/interactive";
import { sanitizePreferences } from "@/lib/preferences";
import { getScenario } from "@/lib/scenarios";
import { readShortAudio } from "@/lib/short-audio";
import { consumeAnalysis, draftCaller, followUpCaller, identifyCaller, refundAnalysis, resetsIn } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Follow-up questions after a practice.
 * - mode "ask": text only. Returns the first follow-up question for what they said.
 * - mode "answer": a short recorded answer. Returns quick feedback and the next question.
 */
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

  const scenario = typeof body.scenario === "string" && body.scenario.trim() ? body.scenario.trim().slice(0, 120) : "General Public Speaking";
  const listener = followUpListener(getScenario(scenario)?.id);
  if (!listener) {
    return NextResponse.json({ error: "Follow-up questions aren't available for this kind of practice." }, { status: 400 });
  }
  const question = typeof body.question === "string" && body.question.trim() ? body.question.trim().slice(0, 2000) : undefined;
  const intent = sanitizeIntent(body.intent);
  const prefs = sanitizePreferences(body.preferences);
  const transcript = sanitizeTranscript(body.transcript);
  const turns = sanitizeTurns(body.turns);
  if (!transcript) {
    return NextResponse.json({ error: "This practice has no transcript, so there's nothing to ask about yet." }, { status: 400 });
  }

  const base = await identifyCaller(req);

  if (body.mode === "ask") {
    // Text only, so it shares the larger drafting allowance.
    const caller = draftCaller(base);
    const quota = await consumeAnalysis(caller);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: `You've reached today's limit for follow-up questions. It resets ${resetsIn()}.`, code: "FOLLOW_UP_LIMIT" },
        { status: 429 }
      );
    }
    const response = await generateJson(
      apiKey,
      [{ text: buildFollowUpAskPrompt({ role: listener.role, scenario, question, intent, prefs, transcript, turns }) }],
      normalizeFollowUpQuestion,
      "follow-up question"
    );
    if (quota.counted && response.status !== 200) await refundAnalysis(caller);
    return response;
  }

  if (body.mode !== "answer") return NextResponse.json({ error: "Unknown mode." }, { status: 400 });

  const followUp = typeof body.followUp === "string" ? body.followUp.trim().slice(0, 400) : "";
  if (!followUp) return NextResponse.json({ error: "Missing the question you're answering." }, { status: 400 });
  const audio = readShortAudio(body);
  if (audio instanceof NextResponse) return audio;
  const wantNext = turns.length + 1 < MAX_FOLLOW_UPS;

  const caller = followUpCaller(base);
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: `You've answered today's ${quota.limit} follow-ups. They reset ${resetsIn()}.`, code: "FOLLOW_UP_LIMIT" },
      { status: 429 }
    );
  }
  const response = await generateJson(
    apiKey,
    [
      { text: buildFollowUpAnswerPrompt({ role: listener.role, scenario, question, intent, prefs, transcript, turns, followUp, wantNext }) },
      { inlineData: audio },
    ],
    (raw) => normalizeFollowUpCheck(raw, wantNext),
    "follow-up answer"
  );
  if (quota.counted && response.status !== 200) await refundAnalysis(caller);
  return response;
}
