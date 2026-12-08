import { NextResponse } from "next/server";
import { DRAFT_MAX, buildDraftPrompt, normalizeDraft, sanitizeIntent } from "@/lib/coach";
import { generateJson } from "@/lib/gemini";
import { sanitizePreferences } from "@/lib/preferences";
import { consumeAnalysis, draftCaller, identifyCaller, refundAnalysis, resetsIn } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 120;

/** "Write it first": helps shape a written draft before the person practices saying it. */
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

  const draft = typeof body.draft === "string" ? body.draft.trim() : "";
  if (draft.length < 3) {
    return NextResponse.json({ error: "Write a few words first, then ask for help shaping them." }, { status: 400 });
  }
  if (draft.length > DRAFT_MAX) {
    return NextResponse.json(
      { error: `That draft is a bit long. Please keep it under ${DRAFT_MAX.toLocaleString()} characters.` },
      { status: 413 }
    );
  }

  const scenario = typeof body.scenario === "string" && body.scenario.trim() ? body.scenario.trim().slice(0, 120) : "General Public Speaking";
  const question = typeof body.question === "string" && body.question.trim() ? body.question.trim().slice(0, 2000) : undefined;
  const intent = sanitizeIntent(body.intent);
  const prefs = sanitizePreferences(body.preferences);

  // Drafts are text-only and cheap, so they have their own, larger daily allowance.
  const caller = draftCaller(await identifyCaller(req));
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: `You've used all ${quota.limit} of today's requests for writing help. They reset ${resetsIn()}.`, code: "DRAFT_LIMIT" },
      { status: 429 }
    );
  }

  const response = await generateJson(
    apiKey,
    [{ text: buildDraftPrompt({ draft, scenario, question, intent, prefs }) }],
    (raw) => normalizeDraft(raw, prefs),
    "draft"
  );
  if (quota.counted && response.status !== 200) await refundAnalysis(caller);
  return response;
}
