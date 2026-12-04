"use client";

import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "./account";

/**
 * Reads text aloud with the browser's built-in voice. Free, and it happens on the device.
 * Used for follow-up questions, so practicing feels like talking with someone.
 */
export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function speak(text: string): void {
  if (!canSpeak() || !text) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.98;
  // Prefer a natural-sounding English voice when the browser offers one.
  const voices = synth.getVoices();
  const lang = navigator.language?.startsWith("en") ? navigator.language : "en-US";
  utterance.voice =
    voices.find((v) => v.lang === lang && /natural|neural|google|samantha|aria|jenny/i.test(v.name)) ??
    voices.find((v) => v.lang === lang) ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

const READ_ALOUD_KEY = "speech-analyzer:read-aloud";

/** "Read questions aloud", remembered on this device. On by default where the browser supports it. */
export function useReadAloud(): [boolean, (on: boolean) => void, boolean] {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(true);
  useEffect(() => {
    setSupported(canSpeak());
    setOn(readLocal<boolean>(READ_ALOUD_KEY, true));
    // Some browsers load their voice list late.
    if (canSpeak()) window.speechSynthesis.getVoices();
    return () => stopSpeaking();
  }, []);
  const set = (value: boolean) => {
    setOn(value);
    writeLocal(READ_ALOUD_KEY, value);
    if (!value) stopSpeaking();
  };
  return [supported && on, set, supported];
}
