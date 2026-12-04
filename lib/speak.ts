"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { readLocal, writeLocal } from "./account";
import { DEFAULT_VOICE, isVoiceChoice, type VoiceChoice } from "./voices";

/**
 * Reads follow-up questions aloud in a natural voice (Gemini text-to-speech via /api/speak),
 * so practicing feels like talking with someone. If that voice isn't available, it falls back
 * to the browser's built-in voice, picking one that matches the chosen voice where it can.
 */

export type SpeakState = "idle" | "loading" | "playing";
interface SpeakStatus {
  state: SpeakState;
  text: string | null;
}

const IDLE: SpeakStatus = { state: "idle", text: null };
let status: SpeakStatus = IDLE;
const listeners = new Set<() => void>();

function setStatus(next: SpeakStatus) {
  status = next;
  listeners.forEach((l) => l());
}

/** What's being read aloud right now, for spinners and stop buttons. */
export function useSpeakStatus(): SpeakStatus {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => status,
    () => IDLE
  );
}

/* ---------------- playback ---------------- */

let player: HTMLAudioElement | null = null;
let primed = false;
// Each call to speak() takes a ticket; a newer call or stopSpeaking() makes older ones give up.
let ticket = 0;

function getPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = "auto";
    player.addEventListener("ended", () => {
      if (status.state === "playing") setStatus(IDLE);
    });
  }
  return player;
}

// A tiny silent WAV: playing it during a click lets later questions play on their own (Safari, iOS).
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

/** Call from a click or tap before a question will be read aloud after a wait. */
export function primeAudio(): void {
  if (primed || typeof window === "undefined") return;
  primed = true;
  const p = getPlayer();
  p.src = SILENT_WAV;
  p.play().catch(() => {
    primed = false;
  });
}

const cache = new Map<string, string>(); // "voice|text" -> object URL of the WAV
const pending = new Map<string, Promise<string>>();
const CACHE_LIMIT = 30;

async function fetchVoice(text: string, voice: VoiceChoice): Promise<string> {
  const key = `${voice}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const inFlight = pending.get(key);
  if (inFlight) return inFlight;
  const request = (async () => {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice }),
    });
    if (!res.ok || !(res.headers.get("Content-Type") ?? "").startsWith("audio/")) {
      throw new Error(`Voice unavailable (HTTP ${res.status})`);
    }
    const url = URL.createObjectURL(await res.blob());
    cache.set(key, url);
    if (cache.size > CACHE_LIMIT) {
      const [oldestKey, oldestUrl] = cache.entries().next().value as [string, string];
      cache.delete(oldestKey);
      URL.revokeObjectURL(oldestUrl);
    }
    return url;
  })();
  pending.set(key, request);
  try {
    return await request;
  } finally {
    pending.delete(key);
  }
}

// Names of common built-in voices, used only for the backup voice.
const FEMALE_HINT = /female|woman|aria|jenny|samantha|zira|sonia|libby|natasha|ava|allison|susan|karen|moira|tessa|fiona|victoria|google us english/i;
const MALE_HINT = /\bmale\b|\bman\b|guy|david|mark|daniel|ryan|christopher|eric|james|alex|fred|aaron|arthur|oliver|thomas|rishi|google uk english male/i;

function browserVoice(voice: VoiceChoice): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const lang = navigator.language?.startsWith("en") ? navigator.language : "en-US";
  const english = voices.filter((v) => v.lang.startsWith("en"));
  const local = english.filter((v) => v.lang === lang);
  const wanted = (v: SpeechSynthesisVoice) => (voice === "male" ? MALE_HINT.test(v.name) && !/female/i.test(v.name) : FEMALE_HINT.test(v.name));
  const natural = (v: SpeechSynthesisVoice) => /natural|neural|online|enhanced|premium/i.test(v.name);
  return (
    local.find((v) => wanted(v) && natural(v)) ??
    english.find((v) => wanted(v) && natural(v)) ??
    local.find(wanted) ??
    english.find(wanted) ??
    local[0] ??
    english[0] ??
    null
  );
}

function speakWithBrowser(text: string, voice: VoiceChoice, mine: number): boolean {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = browserVoice(voice);
  utterance.rate = 0.98;
  utterance.onend = utterance.onerror = () => {
    if (mine === ticket) setStatus(IDLE);
  };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

/** Reads text aloud in the chosen voice. Stops anything already playing. */
export async function speak(text: string, voice: VoiceChoice): Promise<void> {
  if (typeof window === "undefined" || !text) return;
  stopSpeaking();
  const mine = ++ticket;
  setStatus({ state: "loading", text });

  let url: string | null = null;
  try {
    url = await fetchVoice(text, voice);
  } catch (err) {
    console.warn("Natural voice unavailable, using the browser's voice instead.", err);
  }
  if (mine !== ticket) return;

  if (url) {
    const p = getPlayer();
    p.src = url;
    try {
      await p.play();
      if (mine === ticket) setStatus({ state: "playing", text });
      return;
    } catch {
      if (mine !== ticket) return;
      // Playback blocked or failed: try the browser's voice below.
    }
  }
  if (speakWithBrowser(text, voice, mine)) setStatus({ state: "playing", text });
  else setStatus(IDLE);
}

export function stopSpeaking(): void {
  if (typeof window === "undefined") return;
  ticket++;
  if (player && !player.paused) player.pause();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (status.state !== "idle") setStatus(IDLE);
}

/* ---------------- choices, remembered on this device ---------------- */

const READ_ALOUD_KEY = "speech-analyzer:read-aloud";
const VOICE_KEY = "speech-analyzer:voice";
const CHOICE_EVENT = "speech-analyzer:voice-change";

function useLocalChoice<T>(key: string, fallback: T, valid: (v: unknown) => v is T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const sync = () => {
      const stored = readLocal<unknown>(key, fallback);
      setValue(valid(stored) ? stored : fallback);
    };
    sync();
    window.addEventListener(CHOICE_EVENT, sync);
    return () => window.removeEventListener(CHOICE_EVENT, sync);
  }, [key, fallback, valid]);
  const set = (next: T) => {
    setValue(next);
    writeLocal(key, next);
    window.dispatchEvent(new Event(CHOICE_EVENT));
  };
  return [value, set];
}

const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";

/** "Read questions aloud", on by default. Stops reading when the component goes away. */
export function useReadAloud(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useLocalChoice(READ_ALOUD_KEY, true, isBoolean);
  useEffect(() => () => stopSpeaking(), []);
  return [
    on,
    (value: boolean) => {
      setOn(value);
      if (!value) stopSpeaking();
    },
  ];
}

/** Female or male voice for questions read aloud. */
export function useVoiceChoice(): [VoiceChoice, (voice: VoiceChoice) => void] {
  return useLocalChoice<VoiceChoice>(VOICE_KEY, DEFAULT_VOICE, isVoiceChoice);
}
