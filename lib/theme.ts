"use client";

import { useEffect, useState } from "react";
import { DARK_QUERY, THEME_KEY } from "./theme-script";

/** Light, dark, or follow the device. Saved per device, like most apps' appearance settings. */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "Match my device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const THEME_EVENT = "speech-analyzer:theme-change";

export function getThemeChoice(): ThemeChoice {
  try {
    const t = window.localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode or full storage: still switch for this visit.
  }
  applyTheme(choice);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** True when the page is currently dark (for canvas drawing and other non-CSS colors). */
export function isDarkNow(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

/** Whether the page is dark right now, whatever the reason (a saved choice or the device). */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const update = () => setDark(isDarkNow());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

/** The saved choice, kept in sync across components and with the device setting. */
export function useThemeChoice(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    const sync = () => setChoice(getThemeChoice());
    sync();
    const media = window.matchMedia(DARK_QUERY);
    const onDeviceChange = () => {
      if (getThemeChoice() === "system") applyTheme("system");
    };
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    media.addEventListener("change", onDeviceChange);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
      media.removeEventListener("change", onDeviceChange);
    };
  }, []);

  return [choice, setThemeChoice];
}
