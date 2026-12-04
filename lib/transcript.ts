// Timed-transcript helpers for replay. No React or browser APIs here, so they can be tested in Node.
import type { TranscriptSegment } from "./types";

const FRAME_SECONDS = 0.02;
// Speech has to pause at least this long for the next sound to count as a new start.
const MIN_QUIET_FRAMES = 10; // 200 ms

/** What the recording itself says about when someone is talking. */
export interface SpeechMap {
  /** Moments (seconds) where speech starts again after a short quiet stretch. */
  onsets: number[];
  /** How long the quiet stretch before each onset lasted, in seconds. */
  pauses: number[];
  /** For each 20 ms frame, how many seconds of talking came before it. */
  talkedBefore: Float32Array;
}

/**
 * Finds when the speaker is talking and where they pause. Works on noisy recordings too:
 * "quiet" is measured against the room's own level.
 */
export function mapSpeech(samples: Float32Array, sampleRate: number): SpeechMap {
  const frame = Math.max(1, Math.round(sampleRate * FRAME_SECONDS));
  const count = Math.floor(samples.length / frame);
  const talkedBefore = new Float32Array(count + 1);
  if (count < 2) return { onsets: [], pauses: [], talkedBefore };
  const levels = new Float32Array(count);
  for (let k = 0; k < count; k++) {
    let sum = 0;
    const base = k * frame;
    for (let j = 0; j < frame; j++) {
      const v = samples[base + j];
      sum += v * v;
    }
    levels[k] = Math.sqrt(sum / frame);
  }
  const sorted = Array.from(levels).sort((a, b) => a - b);
  const roomLevel = sorted[Math.floor(count * 0.2)];
  const loud = sorted[Math.floor(count * 0.98)];
  const threshold = Math.max(roomLevel * 3, loud * 0.06);

  const onsets: number[] = [];
  const pauses: number[] = [];
  let quiet = MIN_QUIET_FRAMES; // the very first sound counts as a start
  for (let k = 0; k < count; k++) {
    const talking = threshold > 0 && levels[k] >= threshold;
    talkedBefore[k + 1] = talkedBefore[k] + (talking ? FRAME_SECONDS : 0);
    if (!talking) quiet++;
    else {
      if (quiet >= MIN_QUIET_FRAMES) {
        onsets.push(Math.round(k * FRAME_SECONDS * 100) / 100);
        pauses.push(Math.round(quiet * FRAME_SECONDS * 100) / 100);
      }
      quiet = 0;
    }
  }
  return { onsets, pauses, talkedBefore };
}

const spokenLength = (text: string) =>
  Math.max(1, (text.replace(/\[(block|pause|long pause)\]/gi, "").match(/[a-z0-9]/gi) ?? []).length);

const totalTalk = (speech: SpeechMap) => speech.talkedBefore[speech.talkedBefore.length - 1];
const talkAt = (speech: SpeechMap, seconds: number) =>
  speech.talkedBefore[Math.min(speech.talkedBefore.length - 1, Math.max(0, Math.round(seconds / FRAME_SECONDS)))];

/**
 * How much talking (pauses don't count) probably came before each line: a line that comes after
 * 40% of the words starts after about 40% of the talking.
 */
function talkTargets(segments: TranscriptSegment[], speech: SpeechMap): number[] {
  const lengths = segments.map((s) => spokenLength(s.text));
  const total = lengths.reduce((a, b) => a + b, 0);
  let before = 0;
  return lengths.map((len) => {
    const target = (before / total) * totalTalk(speech);
    before += len;
    return target;
  });
}

/** The moment a given amount of talking has happened. */
function timeAtTalk(speech: SpeechMap, talk: number): number {
  const { talkedBefore } = speech;
  let lo = 0;
  let hi = talkedBefore.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (talkedBefore[mid + 1] > talk) hi = mid;
    else lo = mid + 1;
  }
  return Math.round(lo * FRAME_SECONDS * 100) / 100;
}

/** Where each line probably starts, from how much was said before it. */
export function estimateStarts(segments: TranscriptSegment[], speech: SpeechMap): number[] {
  return talkTargets(segments, speech).map((t) => timeAtTalk(speech, t));
}

// Cost of leaving a line unmatched to a pause (in seconds of talking). Lines split at a comma
// often have no pause before them.
const UNMATCHED_COST = 1.5;
// New lines usually start after a longer pause: each second of pause (up to 2) counts this much.
const PAUSE_PULL = 0.5;

/**
 * Times for each line, measured from the recording. Lines are matched to real pauses in order,
 * closest in talking time to where they probably start, preferring longer pauses. Distances are
 * in talking time, so a long thinking pause doesn't make the right pause look far away.
 * The coach's own times aren't used: in testing (2026-12-04) they were 0.5-5 seconds early
 * and varied between runs.
 */
export function alignSegments(segments: TranscriptSegment[], speech: SpeechMap): TranscriptSegment[] {
  const { onsets, pauses } = speech;
  if (!segments.length || !onsets.length || totalTalk(speech) <= 0) return segments;
  const targets = talkTargets(segments, speech);
  const onsetTalk = onsets.map((o) => talkAt(speech, o));
  const pull = pauses.map((p) => PAUSE_PULL * Math.min(p, 2));
  const S = segments.length;
  const O = onsets.length;
  // cost[j + 1]: best total so far with onset j the last one used (cost[0]: none used yet).
  let cost = new Float64Array(O + 1).fill(Infinity);
  cost[0] = 0;
  const choice = Array.from({ length: S }, () => new Int32Array(O + 1)); // -2: unmatched, else previous index
  for (let i = 0; i < S; i++) {
    const next = new Float64Array(O + 1).fill(Infinity);
    for (let j = 0; j <= O; j++) {
      next[j] = cost[j] + UNMATCHED_COST;
      choice[i][j] = -2;
    }
    let bestPrev = Infinity;
    let bestPrevAt = -1;
    for (let j = 0; j < O; j++) {
      if (cost[j] < bestPrev) {
        bestPrev = cost[j];
        bestPrevAt = j;
      }
      const c = bestPrev + Math.abs(onsetTalk[j] - targets[i]) - pull[j];
      if (c < next[j + 1]) {
        next[j + 1] = c;
        choice[i][j + 1] = bestPrevAt;
      }
    }
    cost = next;
  }
  let at = 0;
  for (let j = 1; j <= O; j++) if (cost[j] < cost[at]) at = j;
  const matched: (number | null)[] = new Array(S).fill(null);
  for (let i = S - 1; i >= 0; i--) {
    const c = choice[i][at];
    if (c === -2) continue;
    matched[i] = onsets[at - 1];
    at = c;
  }
  // Unmatched lines use their estimate, kept between their neighbours.
  const out: TranscriptSegment[] = [];
  let last = 0;
  for (let i = 0; i < S; i++) {
    let start = matched[i] ?? timeAtTalk(speech, targets[i]);
    const nextMatched = matched.slice(i + 1).find((m) => m !== null);
    if (matched[i] === null && nextMatched != null) start = Math.min(start, nextMatched - 0.1);
    start = Math.max(start, last);
    out.push({ ...segments[i], start: Math.round(start * 100) / 100 });
    last = start;
  }
  return out;
}

/** Whether the times are usable (not all zero, which happens if the coach couldn't time them). */
export function hasTimes(segments: TranscriptSegment[]): boolean {
  return segments.length === 1 || segments.some((s) => s.start > 0);
}

/** The line being spoken at a moment in the recording. */
export function activeSegmentIndex(segments: TranscriptSegment[], seconds: number): number {
  let index = -1;
  for (let i = 0; i < segments.length; i++) {
    if (segments[i].start <= seconds + 0.05) index = i;
    else break;
  }
  return index;
}

/* ---------------- filler words ---------------- */

// Always fillers when the coach heard them.
const CLEAR_FILLERS = new Set(["um", "uh", "er", "erm", "ah", "uhm", "umm", "uhh", "hmm", "mm"]);

export interface TextPart {
  text: string;
  filler: boolean;
}

/**
 * Splits a line so filler words can be marked. Sounds like "um" are always marked. Words that
 * also have real meanings ("like", "so", "you know") are marked only when set off by commas,
 * so "I like this" is left alone but "it was, like, huge" is marked.
 */
export function markFillers(text: string, fillers: string[]): TextPart[] {
  const wanted = fillers.map((f) => f.toLowerCase().trim()).filter(Boolean);
  if (!wanted.length) return [{ text, filler: false }];
  const escaped = wanted
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  const pattern = new RegExp(`\\b(${escaped.join("|")})\\b`, "gi");
  const parts: TextPart[] = [];
  let cursor = 0;
  for (const match of Array.from(text.matchAll(pattern))) {
    const word = match[0];
    const at = match.index ?? 0;
    const before = text.slice(0, at).trimEnd();
    const after = text.slice(at + word.length);
    const setOff = before.endsWith(",") || before === "" || /^\s*[,.!?]/.test(after);
    if (!CLEAR_FILLERS.has(word.toLowerCase()) && !setOff) continue;
    if (at > cursor) parts.push({ text: text.slice(cursor, at), filler: false });
    parts.push({ text: word, filler: true });
    cursor = at + word.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), filler: false });
  return parts;
}

/* ---------------- finding a quote in the transcript ---------------- */

const words = (text: string) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];

/**
 * The line where a quote from the coach ("You said: ...") starts, or -1. The coach's quotes leave
 * out repetitions, so this matches on the quote's first few meaningful words, not exact text.
 */
export function findQuote(segments: TranscriptSegment[], quote: string, fillers: string[] = []): number {
  const skip = new Set(Array.from(CLEAR_FILLERS).concat(fillers.map((f) => f.toLowerCase())));
  const key = words(quote).filter((w) => w.length >= 3 && !skip.has(w)).slice(0, 5);
  if (key.length < 2) return -1;
  let best = -1;
  let bestScore = 0;
  segments.forEach((s, i) => {
    const have = new Set(words(s.text));
    const score = key.filter((w) => have.has(w)).length / key.length;
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return bestScore >= 0.6 ? best : -1;
}

export function clockTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
