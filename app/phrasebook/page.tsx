"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Copy, Loader2, Mic, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { deletePhrase, listPhrases } from "@/lib/phrasebook";
import { getScenario } from "@/lib/scenarios";
import type { SavedPhrase } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export default function PhrasebookPage() {
  const { loading: authLoading, user, configured } = useAuth();
  const [phrases, setPhrases] = useState<SavedPhrase[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      setPhrases(await listPhrases());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your phrasebook.");
      setPhrases([]);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) reload();
  }, [authLoading, user?.id, reload]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!phrases || !q) return phrases ?? [];
    return phrases.filter((p) => [p.text, p.style, p.scenario, p.original].some((f) => f?.toLowerCase().includes(q)));
  }, [phrases, query]);

  const remove = async (id: string) => {
    if (!window.confirm("Remove this phrase from your phrasebook?")) return;
    try {
      await deletePhrase(id);
      await reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not remove this phrase.");
    }
  };

  const copy = async (p: SavedPhrase) => {
    try {
      await navigator.clipboard.writeText(p.text);
      setCopied(p.id);
      window.setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 1500);
    } catch {
      /* ignore */
    }
  };

  const practiceHref = (p: SavedPhrase) => {
    const scenario = getScenario(p.scenario);
    const params = new URLSearchParams({
      ...(scenario ? { scenario: scenario.id } : {}),
      question: `Practice saying: "${p.text}"`,
    });
    return `/practice?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
          <BookOpen className="h-6 w-6 text-blue-600" /> Your phrasebook
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Ways of saying things that you liked, ready to rehearse whenever you need them.
          {configured && !user && " Saved on this device. Sign in to keep them across devices."}
        </p>
      </header>

      {phrases === null ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
        </div>
      ) : phrases.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <BookOpen className="mx-auto h-8 w-8 text-blue-600" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Nothing saved yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            After a practice run, look for &ldquo;Say it your way&rdquo; and tap &ldquo;Save to phrasebook&rdquo; on any wording that
            feels like you.
          </p>
          <Link
            href="/practice"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Mic className="h-4 w-4" /> Start practicing
          </Link>
        </section>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your phrases"
              aria-label="Search your phrases"
              className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

          <ul className="space-y-3">
            {filtered.map((p) => (
              <li key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {p.style && <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700">{p.style}</span>}
                  {p.scenario && <span>{p.scenario}</span>}
                  <span>· {formatDate(p.createdAt)}</span>
                </div>
                <p className="mt-2 text-base leading-relaxed text-slate-900">{p.text}</p>
                {p.original && p.original !== p.text && (
                  <p className="mt-2 text-sm text-slate-500">
                    <span className="font-medium">You originally said:</span> &ldquo;{p.original}&rdquo;
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href={practiceHref(p)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Mic className="h-3.5 w-3.5" /> Practice saying this
                  </Link>
                  <button
                    type="button"
                    onClick={() => copy(p)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copied === p.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === p.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </li>
            ))}
            {filtered.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No phrases match your search.</p>}
          </ul>
        </>
      )}
    </div>
  );
}
