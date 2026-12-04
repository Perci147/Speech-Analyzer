"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { currentAccount, readLocal, writeLocal } from "./account";
import { DEFAULT_PREFERENCES, sanitizePreferences, type CoachPreferences } from "./preferences";

const LOCAL_KEY = "speech-analyzer:preferences";

/** Signed in: the user_preferences row. Guest: this browser. */
export async function loadPreferences(): Promise<CoachPreferences> {
  const acct = await currentAccount();
  if (acct) {
    const { data, error } = await acct.supabase
      .from("user_preferences")
      .select("preferences")
      .eq("user_id", acct.userId)
      .maybeSingle();
    if (!error && data) return sanitizePreferences(data.preferences);
    if (error) console.error("Could not load account preferences, using this device's:", error.message);
  }
  return sanitizePreferences(readLocal(LOCAL_KEY, DEFAULT_PREFERENCES));
}

export async function savePreferences(prefs: CoachPreferences): Promise<"account" | "device"> {
  const clean = sanitizePreferences(prefs);
  // Always keep a device copy so the coach still follows them if the account is unreachable.
  writeLocal(LOCAL_KEY, clean);
  const acct = await currentAccount();
  if (!acct) return "device";
  const { error } = await acct.supabase
    .from("user_preferences")
    .upsert({ user_id: acct.userId, preferences: clean, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Saved on this device, but not to your account: ${error.message}`);
  return "account";
}

/** Preferences for the current guest or user, reloaded when they sign in or out. */
export function usePreferences(): { prefs: CoachPreferences; loaded: boolean; reload: () => void } {
  const { loading: authLoading, user } = useAuth();
  const [prefs, setPrefs] = useState<CoachPreferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(() => {
    loadPreferences()
      .then(setPrefs)
      .catch(() => setPrefs(DEFAULT_PREFERENCES))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!authLoading) reload();
  }, [authLoading, user?.id, reload]);

  return { prefs, loaded, reload };
}
