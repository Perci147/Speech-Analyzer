"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, LogIn, LogOut, SlidersHorizontal, Square, UserPlus, Volume2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { savePreferences, usePreferences } from "@/lib/preferences-store";
import {
  ABOUT_ME_MAX,
  FEEDBACK_STYLE_OPTIONS,
  SCORE_OPTIONS,
  SKIP_TOPIC_OPTIONS,
  SPEECH_PATTERN_OPTIONS,
  WEEKLY_GOAL_OPTIONS,
  type CoachPreferences,
} from "@/lib/preferences";
import { clearRecordings, useKeepRecordings, useRecordingCount } from "@/lib/recordings";
import { primeAudio, speak, stopSpeaking, useReadAloud, useSpeakStatus, useVoiceChoice } from "@/lib/speak";
import { THEME_OPTIONS, useThemeChoice } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { VOICE_OPTIONS } from "@/lib/voices";

const VOICE_SAMPLE = "Thanks for walking me through that. What made you choose that approach?";

function Section({ title, hint, id, children }: { title: string; hint?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function RadioCard({
  selected,
  onSelect,
  label,
  description,
  name,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  description?: string;
  name: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition",
        selected ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-slate-200 hover:bg-slate-50"
      )}
    >
      <input type="radio" name={name} checked={selected} onChange={onSelect} className="sr-only" />
      <span
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-blue-600 bg-blue-600" : "border-slate-300"
        )}
        aria-hidden
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span>
        <span className="block text-sm font-medium text-slate-900">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-slate-600">{description}</span>}
      </span>
    </label>
  );
}

function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
          checked ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white"
        )}
        aria-hidden
      >
        {checked && <Check className="h-3.5 w-3.5" />}
      </span>
      <span className="text-sm text-slate-800">{label}</span>
    </label>
  );
}

/** Sign up or sign in as a guest; see who you're signed in as and sign out otherwise. */
function AccountSection() {
  const { configured, user, loading, signOut } = useAuth();
  const router = useRouter();
  if (!configured) return null;

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <Section
      id="account"
      title="Account"
      hint={
        user
          ? "Your practices, phrases, and settings are saved to your account, so they're there on any device."
          : "Create a free account to save your progress and keep your practices, phrases, and settings on any device."
      }
    >
      {loading ? (
        <div className="h-11 animate-pulse rounded-lg bg-slate-100" />
      ) : user ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold uppercase text-white">
            {(user.email ?? "?").charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900" title={user.email ?? undefined}>
              {user.email ?? "Your account"}
            </p>
            <p className="text-xs text-slate-500">Signed in</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" /> Create a free account
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogIn className="h-4 w-4" /> Sign in
          </Link>
        </div>
      )}
    </Section>
  );
}

function toggleIn<T>(list: T[], value: T, on: boolean): T[] {
  return on ? Array.from(new Set([...list, value])) : list.filter((v) => v !== value);
}

export default function SettingsPage() {
  const [theme, setTheme] = useThemeChoice();
  const [readAloud, setReadAloud] = useReadAloud();
  const [voice, setVoice] = useVoiceChoice();
  const speech = useSpeakStatus();
  const sampleBusy = speech.text === VOICE_SAMPLE && speech.state !== "idle";
  const [keepRecordings, setKeepRecordings] = useKeepRecordings();
  const recordingCount = useRecordingCount();
  const [confirmClear, setConfirmClear] = useState(false);
  const { prefs: loadedPrefs, loaded } = usePreferences();
  const [prefs, setPrefs] = useState<CoachPreferences>(loadedPrefs);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => setPrefs(loadedPrefs), [loadedPrefs]);

  // Links like /settings#weekly-goal: the sections only render once preferences load, so scroll then.
  useEffect(() => {
    if (!loaded || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [loaded]);

  const update = <K extends keyof CoachPreferences>(key: K, value: CoachPreferences[K]) => {
    setPrefs((p) => ({ ...p, [key]: value }));
    setStatus(null);
  };

  const save = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const where = await savePreferences(prefs);
      setStatus({ kind: "ok", text: where === "account" ? "Saved to your account." : "Saved on this device." });
    } catch (err) {
      setStatus({ kind: "error", text: err instanceof Error ? err.message : "Could not save your settings." });
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-32 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your settings…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-slate-900">
          <SlidersHorizontal className="h-6 w-6 text-blue-600" /> Your settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          The coach follows these every time you practice. There are no right answers here. Choose what helps you.
        </p>
      </header>

      <AccountSection />

      <Section title="How much feedback" hint="Some people like a full picture. Others prefer to focus on one thing.">
        <div className="grid gap-3 sm:grid-cols-2">
          <RadioCard
            name="amount"
            selected={prefs.feedbackAmount === 1}
            onSelect={() => update("feedbackAmount", 1)}
            label="One thing at a time"
            description="A single, focused suggestion after each practice."
          />
          <RadioCard
            name="amount"
            selected={prefs.feedbackAmount === 3}
            onSelect={() => update("feedbackAmount", 3)}
            label="Up to three things"
            description="A few suggestions, most helpful first."
          />
        </div>
      </Section>

      <Section title="Feedback style" hint="The coach always stays kind and always tells you what didn't come through. This changes how.">
        <div className="grid gap-3 sm:grid-cols-3">
          {FEEDBACK_STYLE_OPTIONS.map((o) => (
            <RadioCard
              key={o.value}
              name="style"
              selected={prefs.feedbackStyle === o.value}
              onSelect={() => update("feedbackStyle", o.value)}
              label={o.label}
              description={o.description}
            />
          ))}
        </div>
      </Section>

      <Section title="Grades" hint="A letter grade (A+ to D) for your message, confidence, pace, and pauses. Grades can be motivating or stressful. Your progress is always tracked against your own earlier tries.">
        <div className="grid gap-3 sm:grid-cols-3">
          {SCORE_OPTIONS.map((o) => (
            <RadioCard
              key={o.value}
              name="scores"
              selected={prefs.showScores === o.value}
              onSelect={() => update("showScores", o.value)}
              label={o.label}
              description={o.description}
            />
          ))}
        </div>
      </Section>

      <Section title="Topics to skip" hint="The coach won't comment on or grade anything you check here.">
        <div className="grid gap-1 sm:grid-cols-2">
          {SKIP_TOPIC_OPTIONS.map((o) => (
            <CheckRow
              key={o.value}
              label={o.label}
              checked={prefs.skipTopics.includes(o.value)}
              onChange={(on) => update("skipTopics", toggleIn(prefs.skipTopics, o.value, on))}
            />
          ))}
        </div>
      </Section>

      <Section
        title="Extra exercises I'd like"
        hint="Check anything you'd like extra practice exercises for. If you'd rather your coach not bring these up at all, choose “Stuttering and other speech patterns” under Topics to skip."
      >
        <div className="grid gap-1 sm:grid-cols-2">
          {SPEECH_PATTERN_OPTIONS.map((o) => (
            <CheckRow
              key={o.value}
              label={o.label}
              checked={prefs.speechPatternHelp.includes(o.value)}
              onChange={(on) => update("speechPatternHelp", toggleIn(prefs.speechPatternHelp, o.value, on))}
            />
          ))}
        </div>
      </Section>

      <Section title="About me (optional)" hint="Anything you'd like the coach to know or keep in mind about how you communicate.">
        <textarea
          value={prefs.aboutMe}
          onChange={(e) => update("aboutMe", e.target.value.slice(0, ABOUT_ME_MAX))}
          rows={4}
          placeholder={`For example: "I'm autistic and prefer literal, specific feedback." or "English is my second language." or "I get nervous and talk fast when I care about something."`}
          className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
        <p className="mt-1 text-right text-xs text-slate-500">
          {prefs.aboutMe.length}/{ABOUT_ME_MAX}
        </p>
      </Section>

      <Section id="practice-routine" title="Practice routine">
        <div className="space-y-1">
          <CheckRow
            label="Offer a short calming exercise before I record"
            checked={prefs.offerWarmUp}
            onChange={(on) => update("offerWarmUp", on)}
          />
          <CheckRow
            label='Ask "how did that feel?" after each practice'
            checked={prefs.askReflection}
            onChange={(on) => update("askReflection", on)}
          />
          <CheckRow
            label="Show milestones on my Progress page, with a short note when I earn one"
            checked={prefs.showMilestones}
            onChange={(on) => update("showMilestones", on)}
          />
        </div>
      </Section>

      <Section
        id="weekly-goal"
        title="Weekly practice goal"
        hint="How many times you'd like to practice each week. Your Progress calendar marks the weeks you reach it."
      >
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Practices per week">
          {WEEKLY_GOAL_OPTIONS.map((n) => {
            const selected = prefs.weeklyGoal === n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update("weeklyGoal", n)}
                className={cn(
                  "rounded-xl border px-4 py-2.5 text-sm font-medium transition",
                  selected
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 text-slate-800 hover:bg-slate-50"
                )}
              >
                {n === 7 ? "Every day" : `${n} a week`}
              </button>
            );
          })}
        </div>
      </Section>

      <Section
        id="voice"
        title="Follow-up voice"
        hint="The voice that reads follow-up questions aloud. Changes right away on this device."
      >
        <CheckRow label="Read follow-up questions aloud" checked={readAloud} onChange={setReadAloud} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Voice">
          {VOICE_OPTIONS.map((o) => (
            <RadioCard
              key={o.value}
              name="voice"
              label={o.label}
              description={o.description}
              selected={voice === o.value}
              onSelect={() => setVoice(o.value)}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            if (sampleBusy) return stopSpeaking();
            primeAudio();
            void speak(VOICE_SAMPLE, voice);
          }}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          {speech.text === VOICE_SAMPLE && speech.state === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : sampleBusy ? (
            <Square className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
          {sampleBusy ? "Stop" : "Play a sample"}
        </button>
      </Section>

      <Section
        id="recordings"
        title="Recordings"
        hint="Lets you play back a practice and tap any line of what you said to hear it again. Recordings are saved only in this browser, not online. The newest 50 are kept. Changes right away on this device."
      >
        <CheckRow label="Keep my recordings on this device so I can listen back" checked={keepRecordings} onChange={setKeepRecordings} />
        <div className="mt-3 flex flex-wrap items-center gap-3 px-2 text-sm">
          <span className="text-slate-600">
            {recordingCount === null
              ? "Checking this device…"
              : recordingCount === 0
                ? "No recordings kept on this device."
                : `${recordingCount} recording${recordingCount === 1 ? "" : "s"} kept on this device.`}
          </span>
          {(recordingCount ?? 0) > 0 &&
            (confirmClear ? (
              <span className="flex items-center gap-2">
                <span className="text-slate-700">Delete them all? Your coaching reports stay.</span>
                <button
                  type="button"
                  onClick={async () => {
                    await clearRecordings();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Delete all
                </button>
                <button type="button" onClick={() => setConfirmClear(false)} className="text-xs font-medium text-slate-600 hover:text-slate-900">
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-700"
              >
                Delete all recordings
              </button>
            ))}
        </div>
      </Section>

      <Section title="Appearance" hint="Changes right away on this device. You can also flip the Dark mode switch in the menu.">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Appearance">
          {THEME_OPTIONS.map((o) => (
            <RadioCard key={o.value} name="theme" label={o.label} selected={theme === o.value} onSelect={() => setTheme(o.value)} />
          ))}
        </div>
      </Section>

      <div className="sticky bottom-4 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur">
        {status && (
          <p className={cn("mr-auto text-sm", status.kind === "ok" ? "text-emerald-700" : "text-rose-700")} role="status">
            {status.text}
          </p>
        )}
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        Speech Analyzer is a practice tool, not therapy or medical advice. If you&apos;d like support with communication,
        a speech-language pathologist or therapist can help, and many specialize in working with autistic, ADHD, and other neurodivergent people.
      </p>
    </div>
  );
}
