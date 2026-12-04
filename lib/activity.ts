"use client";

/**
 * Quick practice that isn't a full session: drill tries, follow-up answers, and Topic Spins.
 * Used for milestones. Signed in: the practice_activity table. Guest: this browser.
 * Logging never blocks practice: if saving fails, it's logged and skipped.
 */
import { v4 as uuidv4 } from "uuid";
import { currentAccount, readLocal, removeLocal, writeLocal } from "./account";

export type ActivityKind = "drill" | "follow-up" | "topic-spin";

export interface PracticeActivity {
  id: string;
  createdAt: string;
  kind: ActivityKind;
  /** Scenario name, or the topic for Topic Spin. */
  scenario?: string;
  /** The skill or answer came through. */
  landed?: boolean;
}

const LOCAL_KEY = "speech-analyzer:activity";
const LOCAL_MAX = 1000;
const KINDS: ActivityKind[] = ["drill", "follow-up", "topic-spin"];

interface ActivityRow {
  id: string;
  created_at: string;
  kind: string;
  scenario: string | null;
  landed: boolean | null;
}

const fromRow = (r: ActivityRow): PracticeActivity => ({
  id: r.id,
  createdAt: r.created_at,
  kind: r.kind as ActivityKind,
  scenario: r.scenario ?? undefined,
  landed: r.landed ?? undefined,
});

const toRow = (a: PracticeActivity) => ({
  id: a.id,
  created_at: a.createdAt,
  kind: a.kind,
  scenario: a.scenario?.slice(0, 200) ?? null,
  landed: a.landed ?? null,
});

function localActivity(): PracticeActivity[] {
  const list = readLocal<PracticeActivity[]>(LOCAL_KEY, []);
  return Array.isArray(list) ? list.filter((a) => a && KINDS.includes(a.kind) && typeof a.createdAt === "string") : [];
}

export async function logActivity(kind: ActivityKind, details: { scenario?: string; landed?: boolean } = {}): Promise<void> {
  const entry: PracticeActivity = { id: uuidv4(), createdAt: new Date().toISOString(), kind, ...details };
  const acct = await currentAccount();
  if (acct) {
    const { error } = await acct.supabase.from("practice_activity").insert(toRow(entry));
    if (!error) return;
    console.error("Saving practice activity to account failed, keeping on this device:", error.message);
  }
  writeLocal(LOCAL_KEY, [entry, ...localActivity()].slice(0, LOCAL_MAX));
}

/** Newest first. Never throws: milestones are a bonus, not something to block a page on. */
export async function listActivity(): Promise<PracticeActivity[]> {
  const local = localActivity();
  const acct = await currentAccount();
  if (!acct) return local.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const { data, error } = await acct.supabase
    .from("practice_activity")
    .select("id, created_at, kind, scenario, landed")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) {
    console.error("Could not load practice activity (did you run supabase/schema.sql?):", error.message);
    return local;
  }
  // Anything that fell back to this device while signed in still counts.
  const ids = new Set((data as ActivityRow[]).map((r) => r.id));
  return [...(data as ActivityRow[]).map(fromRow), ...local.filter((a) => !ids.has(a.id))].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

/** Copies this device's activity into the signed-in account, then removes it from the device. */
export async function importDeviceActivity(): Promise<number> {
  const acct = await currentAccount();
  if (!acct) return 0;
  const list = localActivity();
  if (list.length === 0) return 0;
  const { error } = await acct.supabase.from("practice_activity").upsert(list.map(toRow), { onConflict: "id", ignoreDuplicates: true });
  if (error) {
    console.error("Could not save practice activity to your account:", error.message);
    return 0;
  }
  removeLocal(LOCAL_KEY);
  return list.length;
}
