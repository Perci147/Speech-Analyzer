"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Activity,
  AudioLines,
  CheckCircle2,
  Compass,
  Clock,
  Ear,
  FileText,
  Gauge,
  HeartHandshake,
  Lightbulb,
  Loader2,
  MessageSquareQuote,
  Mic,
  Music2,
  PauseCircle,
  Target,
  Trash2,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import ScoreRing from "@/components/ScoreRing";
import { deleteSession, getSession } from "@/lib/sessions";
import { useAuth } from "@/components/AuthProvider";
import ResultsV2 from "@/components/ResultsV2";
import CoachingReport from "@/components/CoachingReport";
import { usePreferences } from "@/lib/preferences-store";
import type { SpeechSession } from "@/lib/types";
import { formatSecondsRange, getScenario } from "@/lib/scenarios";
import { cn, formatDate, formatTime, scoreBg, scoreColor } from "@/lib/utils";

const SCORE_LABELS: Array<{ key: keyof SpeechSession["analysis"]["scores"]; label: string; icon: LucideIcon }> = [
  { key: "tone", label: "Tone", icon: Music2 },
  { key: "cadence", label: "Pace & rhythm", icon: Activity },
  { key: "pauses", label: "Pauses", icon: PauseCircle },
  { key: "clarityAndArticulation", label: "Speaking clearly", icon: Ear },
  { key: "structureAndContent", label: "Structure & Content", icon: FileText },
];

const CATEGORY_STYLES: Record<string, string> = {
  Tone: "bg-violet-100 text-violet-700",
  Cadence: "bg-sky-100 text-sky-700",
  Pauses: "bg-amber-100 text-amber-700",
  Fillers: "bg-rose-100 text-rose-700",
  Articulation: "bg-emerald-100 text-emerald-700",
  Content: "bg-blue-100 text-blue-700",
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

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-blue-600 shadow-sm">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className="whitespace-nowrap text-lg font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function compareToRange(value: number, [min, max]: [number, number], unitsLow: string, unitsHigh: string) {
  if (!value) return { label: "Not measured", tone: "bg-slate-100 text-slate-600" };
  if (value < min) return { label: unitsLow, tone: "bg-amber-100 text-amber-800" };
  if (value > max) return { label: unitsHigh, tone: "bg-amber-100 text-amber-800" };
  return { label: "On target", tone: "bg-emerald-100 text-emerald-800" };
}

function Benchmark({
  icon: Icon,
  label,
  actual,
  ideal,
  status,
}: {
  icon: LucideIcon;
  label: string;
  actual: string;
  ideal: string;
  status: { label: string; tone: string };
}) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <Icon className="h-4 w-4 text-slate-500" />
          {label}
        </span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", status.tone)}>{status.label}</span>
      </div>
      <p className="mt-2 text-lg font-semibold text-slate-900">{actual}</p>
      <p className="text-xs text-slate-500">Typical for this situation: {ideal}</p>
    </div>
  );
}

export default function ResultsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { loading: authLoading, user } = useAuth();
  const { prefs, loaded: prefsLoaded } = usePreferences();
  const [session, setSession] = useState<SpeechSession | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return; // wait until we know whether to look in the account or on this device
    const id = Array.isArray(params?.id) ? params.id[0] : params?.id;
    if (!id) {
      setSession(null);
      return;
    }
    let cancelled = false;
    getSession(id)
      .then((s) => !cancelled && setSession(s ?? null))
      .catch((err: Error) => {
        if (cancelled) return;
        setLoadError(err.message);
        setSession(null);
      });
    return () => {
      cancelled = true;
    };
  }, [params, authLoading, user?.id]);

  if (session === undefined) {
    return (
      <div className="flex items-center justify-center py-32 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading results…
      </div>
    );
  }

  if (session === null) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Session not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          {loadError ??
            (user
              ? "This result may have been deleted, or it belongs to a different account."
              : "This result may have been deleted, or it was saved in a different browser. If you have an account, sign in to see your saved sessions.")}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Coach home
          </Link>
          <Link
            href="/practice"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Start practicing
          </Link>
        </div>
      </div>
    );
  }

  const { analysis } = session;
  const scores = analysis.scores ?? {};
  const metrics = analysis.metrics ?? {};
  const detailed = analysis.detailedAnalysis ?? {};
  const improvements = Array.isArray(analysis.improvements) ? analysis.improvements : [];
  const strengths = Array.isArray(analysis.strengths) ? analysis.strengths : [];
  const fillers = Array.isArray(metrics.fillerWordsDetected) ? metrics.fillerWordsDetected : [];
  const profile = getScenario(session.scenario);
  const scenarioDelivery = analysis.scenarioDelivery;
  const scenarioRecs = Array.isArray(scenarioDelivery?.recommendations) ? scenarioDelivery.recommendations : [];
  const practiceAgainHref = `/practice?${new URLSearchParams({
    ...(profile ? { scenario: profile.id } : {}),
    ...(session.customQuestion ? { question: session.customQuestion } : {}),
    // Bring the same goals back so a retry doesn't mean retyping them.
    ...(session.intent?.keyMessage ? { goal: session.intent.keyMessage } : {}),
    ...(session.intent?.comeAcross?.length ? { feel: session.intent.comeAcross.join(",") } : {}),
  }).toString()}`;

  const handleDelete = async () => {
    if (!window.confirm("Delete this practice? This cannot be undone.")) return;
    try {
      await deleteSession(session.id);
      router.push("/");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Could not delete this session.");
    }
  };

  // Coaching reports (version 3) and goal-centered reports (version 2) have their own layouts;
  // the oldest sessions keep the original one below.
  if (analysis.version === 4 || analysis.version === 3 || analysis.version === 2) {
    if (!prefsLoaded) {
      return (
        <div className="flex items-center justify-center py-32 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your coaching…
        </div>
      );
    }
    return analysis.version === 4 || analysis.version === 3 ? (
      <CoachingReport session={session} prefs={prefs} practiceAgainHref={practiceAgainHref} onDelete={handleDelete} />
    ) : (
      <ResultsV2 session={session} prefs={prefs} practiceAgainHref={practiceAgainHref} onDelete={handleDelete} />
    );
  }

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
            onClick={handleDelete}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-rose-600"
            aria-label="Delete this practice"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero */}
      <section className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-[auto,1fr]">
        <div className="flex flex-col items-center justify-center gap-2">
          <ScoreRing score={analysis.overallScore ?? 0} size={168} label="Overall" />
          <span
            className={cn(
              "rounded-full px-3 py-1 text-xs font-semibold text-white",
              scoreBg(analysis.overallScore ?? 0)
            )}
          >
            {analysis.rating || "—"}
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{formatDate(session.createdAt)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{session.scenario}</h1>
          {session.customQuestion && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-slate-700">
              <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <p>
                <span className="font-medium text-slate-900">Prompt: </span>
                {session.customQuestion}
              </p>
            </div>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Duration" value={formatTime(metrics.durationSeconds ?? 0)} icon={Clock} />
            <Metric label="Pace" value={`${metrics.wpm ?? 0} words a minute`} icon={Gauge} />
            <Metric label="Filler words" value={String(metrics.fillerWordCount ?? 0)} icon={AudioLines} />
          </div>
        </div>
      </section>

      {/* Score breakdown */}
      <Card title="Score breakdown" icon={Target}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SCORE_LABELS.map(({ key, label, icon: Icon }) => {
            const value = Math.max(0, Math.min(20, Number(scores[key] ?? 0)));
            const pct = (value / 20) * 100;
            return (
              <li key={key} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Icon className="h-4 w-4 text-slate-500" />
                    {label}
                  </span>
                  <span className={cn("text-sm font-semibold", scoreColor(pct))}>{value}/20</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className={cn("h-full rounded-full transition-all", scoreBg(pct))} style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Strengths */}
        <Card title="What worked well" icon={Trophy}>
          {strengths.length === 0 ? (
            <p className="text-sm text-slate-500">No strengths were listed for this session.</p>
          ) : (
            <ul className="space-y-2.5">
              {strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Fillers */}
        <Card title="Filler words" icon={AudioLines}>
          <p className="text-sm leading-relaxed text-slate-700">{detailed.fillers || "Nothing to show for filler words."}</p>
          {fillers.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {fillers.map((w) => (
                <span key={w} className="rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                  “{w}”
                </span>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Scenario-specific delivery */}
      <Card title={`Delivery coaching: ${session.scenario}`} icon={Compass}>
        {profile && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Benchmark
              icon={Gauge}
              label="Pace"
              actual={metrics.wpm ? `${metrics.wpm} words a minute` : "—"}
              ideal={`${profile.delivery.idealWpm[0]}–${profile.delivery.idealWpm[1]} words a minute`}
              status={compareToRange(metrics.wpm ?? 0, profile.delivery.idealWpm, "Slower than typical", "Faster than typical")}
            />
            <Benchmark
              icon={Clock}
              label="Length"
              actual={metrics.durationSeconds ? formatTime(metrics.durationSeconds) : "—"}
              ideal={formatSecondsRange(profile.delivery.idealSeconds)}
              status={compareToRange(
                metrics.durationSeconds ?? 0,
                profile.delivery.idealSeconds,
                "Shorter than typical",
                "Longer than typical"
              )}
            />
          </div>
        )}

        {scenarioDelivery?.fitSummary && (
          <p className={cn("text-sm leading-relaxed text-slate-700", profile && "mt-4")}>{scenarioDelivery.fitSummary}</p>
        )}

        {scenarioRecs.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {scenarioRecs.map((rec, i) => (
              <li key={i} className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">{rec.title}</h3>
                {rec.recommendation && <p className="mt-1.5 text-sm text-slate-700">{rec.recommendation}</p>}
                {rec.example && (
                  <div className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-slate-700">
                    <span className="font-medium text-blue-700">Try this: </span>
                    <span className="whitespace-pre-line">{rec.example}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            This practice was recorded before tips for each situation were added. Practice again to get them.
          </p>
        )}

        {profile && (
          <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tone that works</dt>
              <dd className="mt-1 text-slate-700">{profile.delivery.tone}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pauses that work</dt>
              <dd className="mt-1 text-slate-700">{profile.delivery.pauses}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order that works</dt>
              <dd className="mt-1 text-slate-700">{profile.delivery.structure}</dd>
            </div>
          </dl>
        )}
      </Card>

      {/* What to work on first */}
      <Card title="What to work on first" icon={Lightbulb}>
        {improvements.length === 0 ? (
          <p className="text-sm text-slate-500">No specific improvements were listed.</p>
        ) : (
          <ol className="space-y-4">
            {improvements.map((imp, i) => (
              <li key={i} className="rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">{imp.title}</h3>
                  <span
                    className={cn(
                      "ml-auto rounded-full px-2.5 py-0.5 text-xs font-medium",
                      CATEGORY_STYLES[imp.category] ?? "bg-slate-100 text-slate-700"
                    )}
                  >
                    {imp.category}
                  </span>
                </div>
                {imp.context && (
                  <p className="mt-3 text-sm text-slate-600">
                    <span className="font-medium text-slate-900">Observation: </span>
                    {imp.context}
                  </p>
                )}
                {imp.exercise && (
                  <div className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-slate-700">
                    <span className="font-medium text-blue-700">Exercise: </span>
                    <span className="whitespace-pre-line">{imp.exercise}</span>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </Card>

      {/* Detailed analysis */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Tone" icon={Music2}>
          <p className="text-sm leading-relaxed text-slate-700">{detailed.tone || "—"}</p>
        </Card>
        <Card title="Pace & rhythm" icon={Activity}>
          <p className="text-sm leading-relaxed text-slate-700">{detailed.cadence || "—"}</p>
        </Card>
        <Card title="Pauses & breath control" icon={PauseCircle}>
          <p className="text-sm leading-relaxed text-slate-700">{detailed.pauses || "—"}</p>
        </Card>
        <Card title="Speaking clearly" icon={HeartHandshake}>
          <p className="text-sm leading-relaxed text-slate-700">
            {detailed.speechImpedimentsAndArticulation || "Nothing to note here."}
          </p>
        </Card>
        {session.customQuestion && (
          <Card title="Did you answer the question?" icon={Target} className="md:col-span-2">
            <p className="text-sm leading-relaxed text-slate-700">
              {detailed.questionAlignment || "Your coach didn't leave a note on this."}
            </p>
          </Card>
        )}
      </div>

      {/* Transcript */}
      <Card title="Transcript" icon={FileText}>
        {analysis.transcript ? (
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{analysis.transcript}</p>
        ) : (
          <p className="text-sm text-slate-500">No transcript was generated. The recording may have been silent.</p>
        )}
      </Card>
    </div>
  );
}
