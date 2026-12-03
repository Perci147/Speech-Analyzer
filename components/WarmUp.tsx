"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { WarmUpExercise } from "@/lib/coaching-content";

const PHASES = [
  { label: "Breathe in", seconds: 4, scale: 1 },
  { label: "Hold", seconds: 4, scale: 1 },
  { label: "Breathe out", seconds: 4, scale: 0.6 },
  { label: "Hold", seconds: 4, scale: 0.6 },
];
const ROUNDS = 3;

/**
 * Optional box-breathing exercise before recording. Fully skippable, no sound,
 * and the circle stays still for people who prefer reduced motion.
 */
export default function WarmUp({
  onClose,
  exercise,
  drill = false,
}: {
  onClose: () => void;
  exercise?: WarmUpExercise;
  /** A coaching drill from a report rather than a pre-practice warm-up (changes the labels). */
  drill?: boolean;
}) {
  if (exercise && exercise.kind === "steps") return <StepsWarmUp exercise={exercise} onClose={onClose} drill={drill} />;
  return <BreathingWarmUp onClose={onClose} />;
}

function BreathingWarmUp({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0); // index across all rounds
  const [remaining, setRemaining] = useState(PHASES[0].seconds);
  const total = PHASES.length * ROUNDS;
  const done = step >= total;
  const phase = PHASES[step % PHASES.length];

  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => {
      if (remaining > 1) setRemaining((r) => r - 1);
      else {
        const next = step + 1;
        setStep(next);
        setRemaining(PHASES[next % PHASES.length].seconds);
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [remaining, step, done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label="Calming warm-up">
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close the warm-up"
        >
          <X className="h-5 w-5" />
        </button>

        {done ? (
          <>
            <p className="text-lg font-semibold text-slate-900">Nice and steady.</p>
            <p className="mt-2 text-sm text-slate-600">
              Take your time when you record. Pausing to think is completely fine.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              I&apos;m ready
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-500">
              Box breathing · round {Math.floor(step / PHASES.length) + 1} of {ROUNDS}
            </p>
            <div className="mx-auto my-8 flex h-40 w-40 items-center justify-center">
              <div
                className="flex h-40 w-40 items-center justify-center rounded-full bg-blue-100 transition-transform duration-[4000ms] ease-in-out motion-reduce:transition-none"
                style={{ transform: `scale(${phase.scale})` }}
              >
                <span className="text-3xl font-semibold tabular-nums text-blue-700">{remaining}</span>
              </div>
            </div>
            <p className="text-lg font-medium text-slate-900" aria-live="polite">
              {phase.label}
            </p>
            <button type="button" onClick={onClose} className="mt-6 text-sm font-medium text-slate-500 hover:text-slate-800">
              Skip
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** A warm-up with written steps and a gentle countdown (lip buzzes, tongue twisters, and so on). */
function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function StepsWarmUp({ exercise, onClose, drill }: { exercise: WarmUpExercise; onClose: () => void; drill: boolean }) {
  const [remaining, setRemaining] = useState(exercise.seconds);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!started || remaining <= 0) return;
    const t = window.setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => window.clearTimeout(t);
  }, [started, remaining]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const done = started && remaining <= 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label={exercise.title}>
      <div className="relative w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label={drill ? "Close the drill" : "Close the warm-up"}
        >
          <X className="h-5 w-5" />
        </button>
        <p className="text-sm font-medium text-blue-600">
          {drill ? "Your drill" : "Warm-up"} · {exercise.seconds} seconds
        </p>
        <h2 className="mt-1 text-xl font-semibold text-slate-900">{exercise.title}</h2>
        <ol className="mt-5 space-y-3">
          {(exercise.steps ?? []).map((step, i) => (
            <li key={i} className="flex gap-3 text-sm text-slate-700">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <div className="mt-6 flex items-center justify-between">
          <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900" aria-live="polite">
            {done ? "Done" : formatTime(remaining)}
          </span>
          {done ? (
            <button type="button" onClick={onClose} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              {drill ? "Done" : "I'm warmed up"}
            </button>
          ) : started ? (
            <button type="button" onClick={onClose} className="text-sm font-medium text-slate-500 hover:text-slate-800">
              Skip
            </button>
          ) : (
            <button type="button" onClick={() => setStarted(true)} className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Start the timer
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
