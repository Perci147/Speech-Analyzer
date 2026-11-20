"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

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
export default function WarmUp({ onClose }: { onClose: () => void }) {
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
          className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
