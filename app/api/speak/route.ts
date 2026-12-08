import { NextResponse } from "next/server";
import { consumeAnalysis, identifyCaller, refundAnalysis, resetsIn, voiceCaller } from "@/lib/usage";
import { DEFAULT_VOICE, isVoiceChoice, SPEAK_MAX_CHARS, VOICE_OPTIONS } from "@/lib/voices";

export const runtime = "nodejs";
export const maxDuration = 30;

// Text-to-speech models, fastest first (tested 2026-12-03: about 2 seconds for one question).
// The 3.8 models return a WAV file; older ones return raw 16-bit PCM, which gets a WAV header here.
// Override with GEMINI_TTS_MODELS (comma-separated) in .env.local.
const TTS_MODELS = (process.env.GEMINI_TTS_MODELS || "gemini-3.8-flash-lite-tts,gemini-3.8-flash-tts,gemini-2.5-flash-preview-tts")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const PER_CALL_TIMEOUT_MS = 12_000;

/** Wraps raw 16-bit mono PCM (what older TTS models return) in a WAV header so browsers can play it. */
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesize(apiKey: string, model: string, text: string, voiceName: string): Promise<Buffer> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    // Only the words to say: these models read any style instructions out loud.
    body: JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
      },
    }),
    signal: AbortSignal.timeout(PER_CALL_TIMEOUT_MS),
  });
  const json = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[];
    error?: { message?: string };
  } | null;
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${json?.error?.message?.slice(0, 160) ?? "no details"}`);
  const audio = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
  if (!audio?.data) throw new Error("No audio in the response.");
  const bytes = Buffer.from(audio.data, "base64");
  const mime = (audio.mimeType ?? "").toLowerCase();
  if (mime.includes("wav")) return bytes;
  if (mime.includes("l16") || mime.includes("pcm")) {
    const rate = Number(mime.match(/rate=(\d+)/)?.[1]) || 24000;
    return pcmToWav(bytes, rate);
  }
  throw new Error(`Unexpected audio type: ${mime || "unknown"}`);
}

/** Reads a short piece of text (a follow-up question) aloud in a natural voice. Returns a WAV file. */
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

  const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
  if (!text) return NextResponse.json({ error: "Nothing to read aloud." }, { status: 400 });
  if (text.length > SPEAK_MAX_CHARS) return NextResponse.json({ error: "That's too long to read aloud." }, { status: 413 });
  const choice = isVoiceChoice(body.voice) ? body.voice : DEFAULT_VOICE;
  const voiceName = VOICE_OPTIONS.find((v) => v.value === choice)!.geminiVoice;

  const caller = voiceCaller(await identifyCaller(req));
  const quota = await consumeAnalysis(caller);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: `You've reached today's limit for questions read aloud. They reset ${resetsIn()}.`, code: "VOICE_LIMIT" },
      { status: 429 }
    );
  }

  for (const model of TTS_MODELS) {
    const startedAt = Date.now();
    try {
      const wav = await synthesize(apiKey, model, text, voiceName);
      console.log(`Gemini voice OK (model=${model}) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
      return new NextResponse(new Uint8Array(wav), {
        headers: { "Content-Type": "audio/wav", "Cache-Control": "private, max-age=86400" },
      });
    } catch (err) {
      const brief = err instanceof Error ? `${err.name}: ${err.message.slice(0, 200)}` : String(err);
      console.error(`Gemini voice failed (model=${model}, ${((Date.now() - startedAt) / 1000).toFixed(1)}s): ${brief}`);
    }
  }

  if (quota.counted) await refundAnalysis(caller);
  return NextResponse.json({ error: "The voice isn't available right now." }, { status: 503 });
}
