"use client";

/**
 * Phrasebook: phrasings the person liked and saved to rehearse.
 * Signed in: the saved_phrases table. Guest: this browser.
 */
import { v4 as uuidv4 } from "uuid";
import type { SavedPhrase } from "./types";
import { currentAccount, readLocal, removeLocal, writeLocal } from "./account";
import { checkMilestones } from "./milestones";

const LOCAL_KEY = "speech-analyzer:phrasebook";
export const PHRASE_MAX = 1000;

interface PhraseRow {
  id: string;
  created_at: string;
  text: string;
  style: string | null;
  original: string | null;
  scenario: string | null;
}

const fromRow = (r: PhraseRow): SavedPhrase => ({
  id: r.id,
  createdAt: r.created_at,
  text: r.text,
  style: r.style ?? undefined,
  original: r.original ?? undefined,
  scenario: r.scenario ?? undefined,
});

const toRow = (p: SavedPhrase) => ({
  id: p.id,
  created_at: p.createdAt,
  text: p.text.slice(0, PHRASE_MAX),
  style: p.style ?? null,
  original: p.original?.slice(0, PHRASE_MAX) ?? null,
  scenario: p.scenario ?? null,
});

function localPhrases(): SavedPhrase[] {
  const list = readLocal<SavedPhrase[]>(LOCAL_KEY, []);
  return Array.isArray(list) ? list.filter((p) => p && typeof p.text === "string") : [];
}

export async function listPhrases(): Promise<SavedPhrase[]> {
  const acct = await currentAccount();
  if (!acct) return localPhrases().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const { data, error } = await acct.supabase
    .from("saved_phrases")
    .select("id, created_at, text, style, original, scenario")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Could not load your phrasebook: ${error.message}`);
  return (data as PhraseRow[]).map(fromRow);
}

export async function savePhrase(input: Omit<SavedPhrase, "id" | "createdAt">): Promise<SavedPhrase> {
  const phrase: SavedPhrase = { id: uuidv4(), createdAt: new Date().toISOString(), ...input };
  const acct = await currentAccount();
  if (acct) {
    const { error } = await acct.supabase.from("saved_phrases").insert(toRow(phrase));
    if (!error) {
      checkMilestones();
      return phrase;
    }
    console.error("Saving phrase to account failed, keeping on this device:", error.message);
  }
  writeLocal(LOCAL_KEY, [phrase, ...localPhrases()]);
  checkMilestones();
  return phrase;
}

export async function deletePhrase(id: string): Promise<void> {
  writeLocal(
    LOCAL_KEY,
    localPhrases().filter((p) => p.id !== id)
  );
  const acct = await currentAccount();
  if (!acct) return;
  const { error } = await acct.supabase.from("saved_phrases").delete().eq("id", id);
  if (error) throw new Error(`Could not delete this phrase: ${error.message}`);
}

export function devicePhraseCount(): number {
  return localPhrases().length;
}

/** Copies this device's phrases into the signed-in account, then removes them from the device. */
export async function importDevicePhrases(): Promise<number> {
  const acct = await currentAccount();
  if (!acct) throw new Error("Sign in first to save phrases to your account.");
  const phrases = localPhrases();
  if (phrases.length === 0) return 0;
  const { error } = await acct.supabase
    .from("saved_phrases")
    .upsert(phrases.map(toRow), { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(`Could not save phrases to your account: ${error.message}`);
  removeLocal(LOCAL_KEY);
  return phrases.length;
}
