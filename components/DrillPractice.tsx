"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Mic, Square, TrendingUp, VolumeX } from "lucide-react";
import SupportResources from "@/components/SupportResources";
import Waveform from "@/components/Waveform";
import { MAX_DRILL_SECONDS, RECORDING_BITS_PER_SECOND } from "@/lib/audio-limits";
import { blobToBase64, microphoneErrorMessage, pickMimeType } from "@/lib/audio-client";
import type { CoachPreferences } from "@/lib/preferences";
import type { CoachingExercise, DrillCheck, SpeakingIntent } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Attempt {
  number: number;
  check: DrillCheck;
  audioUrl: string;
  seconds: number;
}

type Status = "idle" | "recording" | "checking";

const MIN_SECONDS = 2;

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function Badge({ check }: { check: DrillCheck }) {
  if (check.noSpeech) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
        <VolumeX className="h-3.5 w-3.5" /> Couldn&apos;t hear you
      </span>
    );
  }
  return check.landed ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
      <CheckCircle2 className="h-3.5 w-3.5" /> You did it
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      <TrendingUp className="h-3.5 w-3.5" /> Getting there
    </span>
  );
}

/**
 * "Try it out loud": record a short try at the report's drill and get quick feedback on just
 * that skill. Tries live on this page only; nothing is saved.
 */
export default function DrillPractice({
  drill,
  scenario,
  question,
  intent,
  prefs,
}: {
  drill: CoachingExercise;
  scenario: string;
  question?: string;
  intent?: SpeakingIntent;
  prefs: CoachPreferences;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);
  const attemptsRef = useRef<Attempt[]>([]);
  attemptsRef.current = attempts;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  // Release the microphone and recordings when leaving the page.
  useEffect(() => {
    return () => {
      stopTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        cancelledRef.current = true;
        recorder.stop();
      }
      recorder?.stream.getTracks().forEach((t) => t.stop());
      attemptsRef.current.forEach((a) => URL.revokeObjectURL(a.audioUrl));
    };
  }, [stopTimer]);

  const check = useCallback(
    async (blob: Blob, seconds: number) => {
      setStatus("checking");
      const audioUrl = URL.createObjectURL(blob);
      try {
        const previous = attemptsRef.current[0];
        const res = await fetch("/api/drill-check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audio: await blobToBase64(blob),
            mimeType: blob.type || "audio/webm",
            drill,
            scenario,
            question,
            intent,
            preferences: prefs,
            attempt: attemptsRef.current.length + 1,
            previousTip: previous && !previous.check.noSpeech ? previous.check.nextTry : undefined,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json) {
          URL.revokeObjectURL(audioUrl);
          setError(json?.error ?? "Your coach couldn't check that try. Please try again.");
          return;
        }
        setAttempts((list) => [{ number: list.length + 1, check: json as DrillCheck, audioUrl, seconds }, ...list]);
      } catch {
        URL.revokeObjectURL(audioUrl);
        setError("We couldn't reach your coach. Check your connection and try again.");
      } finally {
        setStatus("idle");
      }
    },
    [drill, scenario, question, intent, prefs]
  );

  const start = useCallback(async () => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Your browser doesn't support the microphone here.");
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(mediaStream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: RECORDING_BITS_PER_SECOND,
      });
      chunksRef.current = [];
      cancelledRef.current = false;
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        mediaStream.getTracks().forEach((t) => t.stop());
        setStream(null);
        stopTimer();
        const seconds = Math.round((Date.now() - startedAtRef.current) / 1000);
        if (cancelledRef.current) {
          setStatus("idle");
          return;
        }
        if (seconds < MIN_SECONDS) {
          setError("That try was very short. Record a few seconds, following the steps above.");
          setStatus("idle");
          return;
        }
        void check(new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" }), seconds);
      };
      recorderRef.current = recorder;
      setStream(mediaStream);
      setElapsed(0);
      setStatus("recording");
      recorder.start(250);
      startedAtRef.current = Date.now();
      stopTimer();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsed(secs);
        if (secs >= MAX_DRILL_SECONDS && recorder.state === "recording") recorder.stop();
      }, 250);
    } catch (err) {
      setError(microphoneErrorMessage(err));
      setStatus("idle");
    }
  }, [check, stopTimer]);

  const stop = useCallback((cancel: boolean) => {
    cancelledRef.current = cancel;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  return (
    <div className="mt-6 border-t border-slate-200 pt-6">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900">
        <Mic className="h-4 w-4 text-blue-600" /> Try it out loud
      </h3>
      <p className="mt-1 text-sm text-slate-600">
        Record one try (up to {MAX_DRILL_SECONDS} seconds). Your coach will tell you how it went, just for this drill.
      </p>

      {status === "recording" ? (
        <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 font-medium text-blue-800">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" aria-hidden /> Recording
            </span>
            <span className="font-mono tabular-nums text-slate-700" aria-live="off">
              {clock(elapsed)} / {clock(MAX_DRILL_SECONDS)}
            </span>
          </div>
          <Waveform stream={stream} active className="mt-3 h-14 w-full" />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => stop(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <Square className="h-4 w-4" /> Stop and check
            </button>
            <button type="button" onClick={() => stop(true)} className="text-sm font-medium text-slate-600 hover:text-slate-900">
              Cancel
            </button>
          </div>
        </div>
      ) : status === "checking" ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-600" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> Listening to your try…
        </p>
      ) : (
        <button
          type="button"
          onClick={start}
          className={cn(
            "mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm",
            attempts.length
              ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              : "bg-blue-600 text-white hover:bg-blue-700"
          )}
        >
          <Mic className="h-4 w-4" /> {attempts.length ? "Record another try" : "Record your try"}
        </button>
      )}

      {error && (
        <p className="mt-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}

      {attempts.length > 0 && (
        <ol className="mt-5 space-y-3" aria-live="polite">
          {attempts.map((a) => (
            <li key={a.number} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Try {a.number} <span className="font-normal text-slate-500">· {clock(a.seconds)}</span>
                </p>
                {!a.check.safety.concern && <Badge check={a.check} />}
              </div>
              {a.check.safety.concern ? (
                <div className="mt-3">
                  <SupportResources message={a.check.safety.message} />
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm text-slate-700">{a.check.heard}</p>
                  {a.check.nextTry && (
                    <p className="mt-2 text-sm text-slate-700">
                      <span className="font-medium text-blue-700">Next try: </span>
                      {a.check.nextTry}
                    </p>
                  )}
                </>
              )}
              <audio controls src={a.audioUrl} className="mt-3 h-9 w-full" aria-label={`Listen to try ${a.number}`} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
