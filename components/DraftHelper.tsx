"use client";

import { useState } from "react";
import { AlertCircle, ChevronDown, Loader2, PenLine, Sparkles } from "lucide-react";
import VoiceVersions from "@/components/VoiceVersions";
import SupportResources from "@/components/SupportResources";
import type { CoachPreferences } from "@/lib/preferences";
import type { SpeakingIntent, VoiceVersion } from "@/lib/types";
import { cn } from "@/lib/utils";

const DRAFT_MAX = 3000;

interface DraftHelp {
  messageCheck: { summary: string; landed: string[]; unclear: string[] };
  cameAcross: string;
  versions: VoiceVersion[];
  tips: { title: string; tryThis: string }[];
  safety: { concern: boolean; message: string };
}

/** "Write it first": shape the words in writing before saying them out loud. */
export default function DraftHelper({
  scenario,
  question,
  intent,
  prefs,
  disabled,
}: {
  scenario: string;
  question?: string;
  intent: SpeakingIntent;
  prefs: CoachPreferences;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState<DraftHelp | null>(null);

  const ask = async () => {
    setLoading(true);
    setError(null);
    setHelp(null);
    try {
      const res = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, scenario, question, intent, preferences: prefs }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) throw new Error(data?.error || "Something went wrong on our end. Please try again.");
      setHelp(data as DraftHelp);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-6 text-left"
      >
        <PenLine className="h-5 w-5 shrink-0 text-blue-600" />
        <span className="flex-1">
          <span className="block text-base font-semibold text-slate-900">Write it first</span>
          <span className="block text-sm text-slate-500">
            Optional. Type what you want to say and get help shaping it before you say it out loud.
          </span>
        </span>
        <ChevronDown className={cn("h-5 w-5 text-slate-500 transition", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-200 p-6">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, DRAFT_MAX))}
            disabled={disabled || loading}
            rows={5}
            aria-label="Your draft"
            placeholder="Write it however it comes out. It doesn't need to be polished."
            className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {draft.length}/{DRAFT_MAX}
            </span>
            <button
              type="button"
              onClick={ask}
              disabled={disabled || loading || draft.trim().length < 3}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? "Reading your draft…" : "Help me shape it"}
            </button>
          </div>

          {error && (
            <p className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          {help && (
            <div className="space-y-4">
              {help.safety.concern && <SupportResources message={help.safety.message} />}

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">What would come across</p>
                <p className="mt-1 text-sm text-slate-700">{help.messageCheck.summary}</p>
                {help.messageCheck.unclear.length > 0 && (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                    {help.messageCheck.unclear.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                )}
                {help.cameAcross && <p className="mt-2 text-sm text-slate-600">{help.cameAcross}</p>}
              </div>

              {help.versions.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-900">Ways you could say it</p>
                  <VoiceVersions versions={help.versions} original={draft} scenario={scenario} />
                </div>
              )}

              {help.tips.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-semibold text-slate-900">When you say it out loud</p>
                  <ul className="space-y-2">
                    {help.tips.map((t, i) => (
                      <li key={i} className="rounded-lg border border-slate-200 p-3 text-sm">
                        <span className="font-medium text-slate-900">{t.title}: </span>
                        <span className="text-slate-700">{t.tryThis}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
