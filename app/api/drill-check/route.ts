import { NextResponse } from "next/server";
import { buildDrillCheckPrompt, normalizeDrillCheck, sanitizeDrill, sanitizeIntent } from "@/lib/coach";
import { generateJson } from "@/lib/gemini";
import { sanitizePreferences } from "@/lib/preferences";
import { consumeAnalysis, drillCaller, identifyCaller, refundAnalysis, resetsIn } from "@/lib/usage";
import { MAX_DRILL_BYTES, base64DecodedBytes, formatMegabytes } from "@/lib/audio-limits";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Drill check: the browser sends one short recorded try at the report's drill (Base64 audio
 * inside JSON, like /api/coach) and gets back quick feedback on just that skill.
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

  const drill = sanitizeDrill(body.drill);
  if (!drill) return NextResponse.json({ error: "Missing the drill to check." }, { status: 400 });

  const audio = typeof body.audio === "string" ? body.audio : "";
  const commaIdx = audio.indexOf(",");
  const base64Data = audio.startsWith("data:") && commaIdx !== -1 ? audio.slice(commaIdx + 1) : audio;
  if (!base64Data) return NextResponse.json({ error: "Missing the recording." }, { status: 400 });

  // Checked before the daily limit so an oversized try never uses up a check.
  const audioBytes = base64DecodedBytes(base64Data);
  if (audioBytes > MAX_DRILL_BYTES) {
    return NextResponse.json(
      {
        error: `This try is ${formatMegabytes(audioBytes)}, and drill tries can be up to ${formatMegabytes(MAX_DRILL_BYTES)}. Try a shorter take.`,
        code: "AUDIO_TOO_LARGE",
      },
      { status: 413 }
    );
  }

  const mimeType = typeof body.mimeType === "string" && body.mimeType.trim() ? body.mimeType : "audio/webm";
  const cleanMime = mimeType.split(";")[0].trim();
  const scenario = typeof body.scenario === "string" && body.scenario.trim() ? body.scenario.trim().slice(0, 120) : "General Public Speaking";
  const question = typeof body.question === "string" && body.question.trim() ? body.question.trim().slice(0, 2000) : undefined;
  const previousTip = typeof body.previousTip === "string" && body.previousTip.trim() ? body.previousTip.trim().slice(0, 400) : undefined;
  const attempt = Math.min(99, Math.max(1, Math.round(Number(body.attempt)) || 1));
  const intent = sanitizeIntent(body.intent);
  const prefs = sanitizePreferences(body.preferences);

  // Drill tries are short, so they have their own, larger daily allowance.
  const caller = drillCaller(await identifyCaller(req));
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error: `You've used today's ${quota.limit} drill checks. They reset ${resetsIn()}. You can still do the drill with the timer.`,
        code: "DRILL_LIMIT",
      },
      { status: 429 }
    );
  }

  const response = await generateJson(
    apiKey,
    [
      { text: buildDrillCheckPrompt({ drill, scenario, question, intent, prefs, attempt, previousTip }) },
      { inlineData: { data: base64Data, mimeType: cleanMime } },
    ],
    normalizeDrillCheck,
    "drill check"
  );
  if (quota.counted && response.status !== 200) await refundAnalysis(caller);
  return response;
}
