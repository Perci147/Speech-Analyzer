import "server-only";
import { NextResponse } from "next/server";
import { MAX_DRILL_BYTES, base64DecodedBytes, formatMegabytes } from "./audio-limits";

/**
 * Reads a short recording (drill-sized: 90 seconds or less) from a JSON body.
 * Returns the Base64 payload and MIME type, or an error response to send back.
 */
export function readShortAudio(body: Record<string, unknown>): { data: string; mimeType: string } | NextResponse {
  const audio = typeof body.audio === "string" ? body.audio : "";
  const commaIdx = audio.indexOf(",");
  const data = audio.startsWith("data:") && commaIdx !== -1 ? audio.slice(commaIdx + 1) : audio;
  if (!data) return NextResponse.json({ error: "Missing the recording." }, { status: 400 });

  const bytes = base64DecodedBytes(data);
  if (bytes > MAX_DRILL_BYTES) {
    return NextResponse.json(
      {
        error: `This recording is ${formatMegabytes(bytes)}, and these can be up to ${formatMegabytes(MAX_DRILL_BYTES)}. Try a shorter take.`,
        code: "AUDIO_TOO_LARGE",
      },
      { status: 413 }
    );
  }
  const raw = typeof body.mimeType === "string" && body.mimeType.trim() ? body.mimeType : "audio/webm";
  return { data, mimeType: raw.split(";")[0].trim() };
}
