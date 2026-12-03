import "server-only";
import { NextResponse } from "next/server";
import { GoogleGenerativeAI, type Part } from "@google/generative-ai";
import { classifyGeminiError, describeWait, type GeminiFailure } from "./gemini-errors";

// Model choice (tested 2026-11-16 with a 45s spoken answer, webm and wav):
// - gemini-3.6-flash: full report in ~12-30s, reliable.
// - gemini-3.5-flash: full report in ~11-30s, reliable.
// - gemini-3.8-flash: often hangs for minutes or returns 503, so it is not a default.
// - gemini-2.0-flash / gemini-2.5-flash: retired or unavailable to new API keys.
// Default: gemini-3.5-flash (per the coaching spec), falling back to gemini-3.6-flash.
// Override with GEMINI_MODEL and GEMINI_FALLBACK_MODELS (comma-separated) in .env.local.
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS || "gemini-3.6-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
// Quick "overloaded" or short rate-limit replies get one retry on the same model.
// Timeouts and daily-quota errors move straight to the next model (see lib/gemini-errors.ts).
const ATTEMPTS_PER_MODEL = 2;
// Normal calls take ~15-35s (longer for long recordings). Anything past this is treated as hung.
const PER_CALL_TIMEOUT_MS = 60_000;
// Stay under the route's maxDuration so the client always gets a JSON response.
const TOTAL_BUDGET_MS = 110_000;

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip code fences or surrounding prose if the model ignored responseMimeType.
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        /* fall through */
      }
    }
    const first = trimmed.indexOf("{");
    const last = trimmed.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(trimmed.slice(first, last + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

/**
 * Sends a prompt to Gemini with retries and fallbacks, and returns either the normalized JSON
 * (HTTP 200) or a JSON error response people can understand.
 */
export async function generateJson<T>(
  apiKey: string,
  parts: Part[],
  normalize: (raw: unknown) => T,
  label: string
): Promise<NextResponse> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const models = Array.from(new Set([MODEL_NAME, ...FALLBACK_MODELS]));
  let lastError: unknown = null;
  // Remember the most informative failure seen across all attempts.
  let dailyQuota: GeminiFailure | null = null;
  let rateLimit: GeminiFailure | null = null;
  let sawTransient = false;

  const deadline = Date.now() + TOTAL_BUDGET_MS;

  // Try the primary model, then each fallback.
  outer: for (let modelIndex = 0; modelIndex < models.length; modelIndex++) {
    const modelName = models[modelIndex];
    for (let attempt = 0; attempt < ATTEMPTS_PER_MODEL; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 5000) break outer; // not enough time left for a useful attempt
      const model = genAI.getGenerativeModel(
        {
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.4,
          },
        },
        { timeout: Math.min(PER_CALL_TIMEOUT_MS, remaining) }
      );
      const startedAt = Date.now();
      try {
        const result = await model.generateContent(parts);
        const output = normalize(extractJson(result.response.text()));
        console.log(`Gemini ${label} OK (model=${modelName}) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
        return NextResponse.json(output);
      } catch (err: unknown) {
        lastError = err;
        const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
        const brief = err instanceof Error ? `${err.name}: ${err.message.slice(0, 200)}` : String(err);
        const failure = classifyGeminiError(err);
        console.error(
          `Gemini ${label} failed (model=${modelName}, attempt=${attempt + 1}, ${seconds}s, kind=${failure.kind}): ${brief}`
        );

        if (failure.kind === "daily-quota") {
          // Retrying this model cannot help until the quota resets. Try the next model once.
          if (!dailyQuota || (failure.retryAfterSeconds ?? 0) < (dailyQuota.retryAfterSeconds ?? Infinity)) {
            dailyQuota = failure;
          }
          break;
        }
        if (failure.kind === "rate-limit") {
          rateLimit = failure;
          const wait = failure.retryAfterSeconds ?? 2;
          // Only wait if it is short and fits in the time budget; otherwise try the next model.
          if (attempt < ATTEMPTS_PER_MODEL - 1 && wait <= 10 && deadline - Date.now() > wait * 1000 + 15_000) {
            await new Promise((r) => setTimeout(r, wait * 1000));
            continue;
          }
          break;
        }
        if (failure.kind === "timeout") {
          sawTransient = true;
          break; // hung model: move on to the next one instead of waiting again
        }
        if (failure.kind === "overloaded") {
          sawTransient = true;
          if (attempt < ATTEMPTS_PER_MODEL - 1) {
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          break;
        }
        break; // 404 model retired, bad JSON, etc.: try the next model
      }
    }
  }

  // A daily quota only matters if nothing else succeeded, so it wins over "busy".
  if (dailyQuota) {
    const wait = describeWait(dailyQuota.retryAfterSeconds);
    return NextResponse.json(
      {
        error: `The AI coach has reached its daily usage limit. ${
          wait ? `It resets in ${wait}.` : "It resets within 24 hours."
        } Your work is still here, so you can try again later.`,
        code: "DAILY_LIMIT",
        retryAfterSeconds: dailyQuota.retryAfterSeconds ?? null,
      },
      { status: 429, headers: dailyQuota.retryAfterSeconds ? { "Retry-After": String(dailyQuota.retryAfterSeconds) } : {} }
    );
  }
  if (rateLimit) {
    const wait = describeWait(rateLimit.retryAfterSeconds) ?? "about a minute";
    return NextResponse.json(
      {
        error: `Too many requests are running right now. Please wait ${wait} and try again.`,
        code: "RATE_LIMIT",
        retryAfterSeconds: rateLimit.retryAfterSeconds ?? null,
      },
      { status: 429, headers: rateLimit.retryAfterSeconds ? { "Retry-After": String(rateLimit.retryAfterSeconds) } : {} }
    );
  }
  if (sawTransient) {
    return NextResponse.json(
      { error: "The AI coach is busy right now. Please wait a moment and try again.", code: "BUSY" },
      { status: 503 }
    );
  }
  const message =
    lastError instanceof Error && lastError.message ? lastError.message : "Something went wrong. Please try again.";
  return NextResponse.json({ error: message, code: "FAILED" }, { status: 502 });
}
