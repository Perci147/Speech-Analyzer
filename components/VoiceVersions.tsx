"use client";

import { useState } from "react";
import { BookmarkCheck, BookmarkPlus, Copy, Check } from "lucide-react";
import { savePhrase } from "@/lib/phrasebook";
import type { VoiceVersion } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A list of alternative phrasings, each copyable and savable to the phrasebook. */
export default function VoiceVersions({
  versions,
  original,
  scenario,
}: {
  versions: VoiceVersion[];
  original?: string;
  scenario?: string;
}) {
  const [saved, setSaved] = useState<Record<number, "saving" | "saved" | "error">>({});
  const [copied, setCopied] = useState<number | null>(null);

  const save = async (i: number, v: VoiceVersion) => {
    setSaved((s) => ({ ...s, [i]: "saving" }));
    try {
      await savePhrase({ text: v.text, style: v.style, original, scenario });
      setSaved((s) => ({ ...s, [i]: "saved" }));
    } catch {
      setSaved((s) => ({ ...s, [i]: "error" }));
    }
  };

  const copy = async (i: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(i);
      window.setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500);
    } catch {
      /* clipboard unavailable: ignore */
    }
  };

  return (
    <ul className="space-y-2">
      {versions.map((v, i) => {
        const state = saved[i];
        return (
          <li key={i} className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">{v.style}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">{v.text}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => save(i, v)}
                disabled={state === "saving" || state === "saved"}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition",
                  state === "saved"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                {state === "saved" ? <BookmarkCheck className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                {state === "saved" ? "In your phrasebook" : state === "saving" ? "Saving…" : state === "error" ? "Try saving again" : "Save to phrasebook"}
              </button>
              <button
                type="button"
                onClick={() => copy(i, v.text)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied === i ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === i ? "Copied" : "Copy"}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
