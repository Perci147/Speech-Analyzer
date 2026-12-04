"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  FileText,
  Gauge,
  History,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  Quote,
  Sparkles,
  Target,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import ScoreRing from "@/components/ScoreRing";
import SupportResources from "@/components/SupportResources";
import VoiceVersions from "@/components/VoiceVersions";
import { getScenario, formatSecondsRange } from "@/lib/scenarios";
import { shouldShowScore, type CoachPreferences } from "@/lib/preferences";
import { listSessions, saveReflection } from "@/lib/sessions";
import type { Reflection, SpeechSession } from "@/lib/types";
import { cn, formatDate, formatTime, scoreBg } from "@/lib/utils";

export const COMFORT_LABELS: Record<Reflection["comfort"], string> = {
  1: "Really hard",
  2: "Hard",
  3: "Okay",
  4: "Good",
  5: "Great",
};

function Card({
  title,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-slate-200 bg-white p-6 shadow-sm", className)}>
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        <Icon className="h-4 w-4 text-blue-600" />
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ReflectionCard({ session, onSaved }: { session: SpeechSession; onSaved: (r: Reflection) => void }) {
  const [comfort, setComfort] = useState<Reflection["comfort"] | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!comfort) return;
    setSaving(true);
    setError(null);
    const reflection: Reflection = { comfort, ...(note.trim() ? { note: note.trim().slice(0, 500) } : {}), at: new Date().toISOString() };
    try {
      await saveReflection(session.id, reflection);
      onSaved(reflection);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-blue-200 bg-blue-50/60 p-6">
      <h2 className="text-base font-semibold text-slate-900">How did that feel?</h2>
      <p className="mt-1 text-sm text-slate-600">Just for you. It helps you see how practice changes things over time.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="How it felt">
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={comfort === n}
            onClick={() => setComfort(n)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm transition",
              comfort === n ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            )}
          >
            {COMFORT_LABELS[n]}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 500))}
        rows={2}
        placeholder="Anything you noticed? (Optional)"
        aria-label="Anything you noticed"
        className="mt-3 block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
      />
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
      <button
        type="button"
        onClick={save}
        disabled={!comfort || saving}
        className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save"}
      </button>
    </section>
  );
}

export default function ResultsV2({
  session: initialSession,
  prefs,
  practiceAgainHref,
  onDelete,
}: {
  session: SpeechSession;
  prefs: CoachPreferences;
  practiceAgainHref: string;
  onDelete: () => void;
}) {
  const [session, setSession] = useState(initialSession);
  const [previous, setPrevious] = useState<SpeechSession | null>(null);
  const a = session.analysis;
  const profile = getScenario(session.scenario);
  const showScore = shouldShowScore(prefs, profile?.id);
  const mc = a.messageCheck ?? { summary: "", landed: [], unclear: [] };
  const highlights = a.highlights ?? [];
  const nextSteps = a.nextSteps ?? [];
  const yourVoice = a.yourVoice ?? [];
  const skip = new Set(prefs.skipTopics);

  // Compare with the last attempt at the same setting and question.
  useEffect(() => {
    let cancelled = false;
    listSessions()
      .then((all) => {
        if (cancelled) return;
        const prior = all
          .filter(
            (s) =>
              s.id !== session.id &&
              s.scenario === session.scenario &&
              (s.customQuestion ?? "") === (session.customQuestion ?? "") &&
              s.createdAt < session.createdAt
          )
          .sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0];
        setPrevious(prior ?? null);
      })
      .catch(() => setPrevious(null));
    return () => {
      cancelled = true;
    };
  }, [session.id, session.scenario, session.customQuestion, session.createdAt]);

  const comparison = useMemo(() => {
    if (!previous) return null;
    const prevLanded = previous.analysis.messageCheck?.landed.length;
    const prevUnclear = previous.analysis.messageCheck?.unclear.length;
    return { prevLanded, prevUnclear, prevComfort: previous.reflection?.comfort };
  }, [previous]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to Coach home
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={practiceAgainHref}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          >
            <Mic className="h-4 w-4" /> Practice again
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-rose-600"
            aria-label="Delete this practice"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Header */}
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatDate(session.createdAt)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{session.scenario}</h1>
          {session.customQuestion && (
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-700">
              <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              {session.customQuestion}
            </p>
          )}
          {session.intent?.comeAcross && session.intent.comeAcross.length > 0 && (
            <p className="mt-2 text-sm text-slate-500">
              You wanted to come across as: <span className="text-slate-700">{session.intent.comeAcross.join(", ")}</span>
            </p>
          )}
        </div>
        {showScore && (
          <div className="flex flex-col items-center gap-1">
            <ScoreRing score={a.overallScore ?? 0} size={104} strokeWidth={9} />
            <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold text-white", scoreBg(a.overallScore ?? 0))}>
              {a.rating}
            </span>
          </div>
        )}
      </section>

      {a.safety?.concern && <SupportResources message={a.safety.message} />}

      {prefs.askReflection && !session.reflection && !a.safety?.concern && (
        <ReflectionCard session={session} onSaved={(r) => setSession((s) => ({ ...s, reflection: r }))} />
      )}

      {/* Message received */}
      <Card title="What came across" icon={Target}>
        {session.intent?.keyMessage && (
          <p className="mb-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            <span className="font-medium text-slate-900">You wanted them to understand: </span>
            {session.intent.keyMessage}
          </p>
        )}
        <p className="text-sm leading-relaxed text-slate-800">{mc.summary || "No summary was returned for this session."}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {mc.landed.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Came through clearly</p>
              <ul className="mt-2 space-y-1.5">
                {mc.landed.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {mc.unclear.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Didn&apos;t quite come through</p>
              <ul className="mt-2 space-y-1.5">
                {mc.unclear.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden /> {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {a.cameAcross && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-700">
            <span className="font-medium text-slate-900">How you came across: </span>
            {a.cameAcross}
          </p>
        )}
      </Card>

      {highlights.length > 0 && (
        <Card title="What worked" icon={Sparkles}>
          <ul className="space-y-3">
            {highlights.map((h, i) => (
              <li key={i} className="rounded-xl bg-emerald-50/60 p-4">
                {h.moment && (
                  <p className="flex items-start gap-2 text-sm italic text-slate-800">
                    <Quote className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {h.moment}
                  </p>
                )}
                {h.why && <p className="mt-1.5 text-sm text-slate-700">{h.why}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {nextSteps.length > 0 && (
        <Card title={nextSteps.length === 1 ? "One thing to try next" : "Things to try next"} icon={Lightbulb}>
          <ol className="space-y-4">
            {nextSteps.map((s, i) => (
              <li key={i} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center gap-2">
                  {nextSteps.length > 1 && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                      {i + 1}
                    </span>
                  )}
                  <h3 className="text-sm font-semibold text-slate-900">{s.title}</h3>
                </div>
                {s.why && <p className="mt-2 text-sm text-slate-600">{s.why}</p>}
                {s.tryThis && (
                  <p className="mt-2 text-sm text-slate-800">
                    <span className="font-medium">Try this: </span>
                    {s.tryThis}
                  </p>
                )}
                {s.example && (
                  <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm text-slate-700">
                    <span className="font-medium text-blue-700">For example: </span>
                    <span className="whitespace-pre-line">{s.example}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {yourVoice.length > 0 && (
        <Card title="Say it your way" icon={MessageSquareQuote}>
          <p className="mb-4 text-sm text-slate-500">
            A few ways to say the same thing, keeping your words. Pick what feels like you, and save any to your phrasebook.
          </p>
          <div className="space-y-5">
            {yourVoice.map((y, i) => (
              <div key={i}>
                {y.original && (
                  <p className="mb-2 text-sm text-slate-600">
                    <span className="font-medium text-slate-900">You said: </span>&ldquo;{y.original}&rdquo;
                  </p>
                )}
                <VoiceVersions versions={y.versions} original={y.original} scenario={session.scenario} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {previous && comparison && (
        <Card title="Compared with your last try" icon={History}>
          <p className="text-sm text-slate-700">
            Last time was {formatDate(previous.createdAt)}.
            {typeof comparison.prevLanded === "number" &&
              ` Then, ${comparison.prevLanded} point${comparison.prevLanded === 1 ? "" : "s"} came through clearly. This time, ${mc.landed.length} did.`}
          </p>
          {(comparison.prevComfort || session.reflection) && (
            <p className="mt-2 text-sm text-slate-700">
              How it felt:{" "}
              {comparison.prevComfort ? COMFORT_LABELS[comparison.prevComfort] : "not recorded"} last time
              {session.reflection ? `, ${COMFORT_LABELS[session.reflection.comfort]} this time.` : "."}
            </p>
          )}
          <Link href={`/results/${previous.id}`} className="mt-3 inline-block text-sm font-medium text-blue-600 hover:text-blue-700">
            Open your last try
          </Link>
        </Card>
      )}

      {(a.settingNotes?.summary || (a.settingNotes?.notes.length ?? 0) > 0 || profile) && (
        <Card title={`About this setting: ${session.scenario}`} icon={Compass}>
          <p className="text-sm text-slate-500">This is information about common expectations, not rules. You decide what to use.</p>
          {a.settingNotes?.summary && <p className="mt-3 text-sm leading-relaxed text-slate-700">{a.settingNotes.summary}</p>}
          {(a.settingNotes?.notes.length ?? 0) > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {a.settingNotes!.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
          {profile && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {!skip.has("pace") && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                  <Gauge className="h-4 w-4 text-slate-500" />
                  <span className="text-slate-700">
                    Your pace: <strong>{a.metrics?.wpm ? `${a.metrics.wpm} words a minute` : "not measured"}</strong>
                    <span className="block text-xs text-slate-500">
                      Typical here: {profile.delivery.idealWpm[0]}–{profile.delivery.idealWpm[1]} words a minute
                    </span>
                  </span>
                </div>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                <Clock className="h-4 w-4 text-slate-500" />
                <span className="text-slate-700">
                  Your length: <strong>{a.metrics?.durationSeconds ? formatTime(a.metrics.durationSeconds) : "not measured"}</strong>
                  <span className="block text-xs text-slate-500">Typical here: {formatSecondsRange(profile.delivery.idealSeconds)}</span>
                </span>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Details, collapsed by default */}
      <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-6 text-base font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-blue-600" /> More detail: delivery notes and transcript
          <ChevronDown className="ml-auto h-5 w-5 text-slate-500 transition group-open:rotate-180" />
        </summary>
        <div className="space-y-5 border-t border-slate-100 p-6">
          {[
            ["Tone", a.detailedAnalysis?.tone],
            ["Pace", a.detailedAnalysis?.cadence],
            ["Pauses", a.detailedAnalysis?.pauses],
            ["Filler words", a.detailedAnalysis?.fillers],
          ]
            .filter(([, text]) => text)
            .map(([label, text]) => (
              <div key={label}>
                <p className="text-sm font-semibold text-slate-900">{label}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{text}</p>
              </div>
            ))}
          {a.speechPatterns && (
            <div>
              <p className="text-sm font-semibold text-slate-900">Speech patterns you asked about</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{a.speechPatterns}</p>
            </div>
          )}
          {!skip.has("fillers") && (a.metrics?.fillerWordsDetected?.length ?? 0) > 0 && (
            <p className="text-sm text-slate-600">
              Filler words heard ({a.metrics.fillerWordCount}): {a.metrics.fillerWordsDetected.map((w) => `“${w}”`).join(", ")}
            </p>
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900">Transcript</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-7 text-slate-700">
              {a.transcript || "No transcript was generated. The recording may have been silent."}
            </p>
          </div>
          {showScore && a.scores && (
            <div>
              <p className="text-sm font-semibold text-slate-900">Score breakdown (out of 20 each)</p>
              <p className="mt-1 text-sm text-slate-700">
                Tone {a.scores.tone} · Pace {a.scores.cadence} · Pauses {a.scores.pauses} · Clarity {a.scores.clarityAndArticulation} ·
                Structure and content {a.scores.structureAndContent}
              </p>
            </div>
          )}
        </div>
      </details>

      {a.encouragement && (
        <p className="rounded-2xl bg-gradient-to-r from-blue-50 to-emerald-50 p-5 text-center text-sm font-medium text-slate-800">
          {a.encouragement}
        </p>
      )}

      {session.reflection && (
        <p className="text-center text-xs text-slate-500">
          You said this felt: {COMFORT_LABELS[session.reflection.comfort]}
          {session.reflection.note ? ` · “${session.reflection.note}”` : ""}
        </p>
      )}
    </div>
  );
}
