"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Headphones, MessageSquareQuote, Pause, Play, Trash2 } from "lucide-react";
import { deleteRecording } from "@/lib/recordings";
import { stopSpeaking } from "@/lib/speak";
import { activeSegmentIndex, alignSegments, clockTime, hasTimes, mapSpeech, markFillers } from "@/lib/transcript";
import type { StructureSuggestion, TranscriptSegment } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ListenBackHandle {
  /** Scrolls to the player and plays from the start of a transcript line. */
  playLine: (index: number) => void;
}

const SPEEDS = [1, 1.25, 0.75];
// Start a moment early so the first word is never clipped.
const LEAD_IN = 0.2;

/** "[pause]" and "[block]" markers in the transcript, shown quietly rather than as brackets. */
const MARKER = /(\[(?:pause|long pause|block)\])/gi;
const IS_MARKER = /^\[(?:pause|long pause|block)\]$/i;

function LineText({ text, fillers }: { text: string; fillers: string[] }) {
  return (
    <>
      {text.split(MARKER).map((piece, i) =>
        IS_MARKER.test(piece) ? (
          <span key={i} className="mx-0.5 text-xs italic text-slate-500">
            ({piece.slice(1, -1)})
          </span>
        ) : (
          markFillers(piece, fillers).map((p, j) =>
            p.filler ? (
              <span key={`${i}-${j}`} className="underline decoration-amber-500 decoration-2 underline-offset-4">
                {p.text}
              </span>
            ) : (
              <span key={`${i}-${j}`}>{p.text}</span>
            )
          )
        )
      )}
    </>
  );
}

/**
 * Listen back to a practice with its transcript: tap a line to hear that moment, and the line
 * being spoken is highlighted as it plays. Line times are measured from the recording itself.
 */
const ListenBack = forwardRef<
  ListenBackHandle,
  {
    sessionId: string;
    recording: { url: string; blob: Blob };
    segments: TranscriptSegment[];
    transcript: string;
    durationHint: number;
    /** Filler words to underline ([] when the person skips filler feedback). */
    fillers: string[];
    /** Coach notes by transcript line. */
    notes: Map<number, StructureSuggestion>;
    children?: React.ReactNode;
  }
>(function ListenBack({ sessionId, recording, segments, transcript, durationHint, fillers, notes, children }, ref) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const initial = useMemo<TranscriptSegment[]>(
    () => (segments.length ? segments : transcript.trim() ? [{ start: 0, text: transcript.trim() }] : []),
    [segments, transcript]
  );
  const [lines, setLines] = useState(initial);
  const [timed, setTimed] = useState(hasTimes(initial));
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [duration, setDuration] = useState(durationHint);
  const [speed, setSpeed] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [failed, setFailed] = useState(false);

  // Measure the recording: where the speaker talks and pauses, to time each line.
  useEffect(() => {
    let cancelled = false;
    setLines(initial);
    (async () => {
      const Offline =
        window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
      if (!Offline) return;
      const decoded = await new Offline(1, 1, 16000).decodeAudioData(await recording.blob.arrayBuffer());
      if (cancelled) return;
      setDuration(decoded.duration);
      if (initial.length > 1) {
        setLines(alignSegments(initial, mapSpeech(decoded.getChannelData(0), decoded.sampleRate)));
        setTimed(true);
      }
    })().catch((err) => console.warn("Could not measure the recording; using the coach's times.", err));
    return () => {
      cancelled = true;
    };
  }, [recording.blob, initial]);

  const active = timed && (playing || now > 0) ? activeSegmentIndex(lines, now) : -1;

  const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const playFrom = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      stopSpeaking();
      audio.currentTime = Math.max(0, seconds);
      setNow(audio.currentTime);
      audio.play().catch(() => setFailed(true));
    },
    []
  );

  const playLine = useCallback(
    (index: number) => {
      const line = lines[index];
      if (!line) return;
      playFrom(timed ? line.start - LEAD_IN : 0);
    },
    [lines, timed, playFrom]
  );

  useImperativeHandle(
    ref,
    () => ({
      playLine: (index: number) => {
        sectionRef.current?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
        playLine(index);
      },
    }),
    [playLine]
  );

  // Keep the line being spoken in view inside the transcript box (without moving the page).
  useEffect(() => {
    if (!playing || active < 0) return;
    const list = listRef.current;
    const el = list?.children[active] as HTMLElement | undefined;
    if (!list || !el) return;
    const top = el.offsetTop;
    if (top < list.scrollTop || top + el.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: Math.max(0, top - 48), behavior: reducedMotion() ? "auto" : "smooth" });
    }
  }, [active, playing]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      stopSpeaking();
      audio.play().catch(() => setFailed(true));
    } else audio.pause();
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const remove = async () => {
    audioRef.current?.pause();
    await deleteRecording(sessionId);
  };

  const total = Number.isFinite(duration) && duration > 0 ? duration : durationHint;

  return (
    <section
      ref={sectionRef}
      id="listen-back"
      className="scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      aria-labelledby="listen-back-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-blue-700">
            <Headphones className="h-4 w-4" /> Listen back
          </p>
          <h2 id="listen-back-title" className="mt-2 text-lg font-semibold text-slate-900">
            Hear your practice
          </h2>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            {timed ? "Tap any line to hear that moment." : "Play your practice and follow along."}
            {fillers.length > 0 && " Filler words are underlined."}
            {notes.size > 0 && " Lines your coach commented on are marked."}
          </p>
        </div>
        {confirmDelete ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-700">Delete this recording?</span>
            <button type="button" onClick={remove} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700">
              Delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="text-xs font-medium text-slate-600 hover:text-slate-900">
              Keep it
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete recording
          </button>
        )}
      </div>

      <audio
        ref={audioRef}
        src={recording.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration((cur) => (Number.isFinite(cur) && cur > 0 ? cur : d));
        }}
        className="hidden"
      />

      {/* Player */}
      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play your practice"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm hover:bg-blue-700"
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={Math.max(1, total)}
            step={0.1}
            value={Math.min(now, total || now)}
            onChange={(e) => {
              const audio = audioRef.current;
              if (!audio) return;
              audio.currentTime = Number(e.target.value);
              setNow(audio.currentTime);
            }}
            aria-label="Position in your recording"
            className="block w-full accent-blue-600"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-mono text-xs tabular-nums text-slate-600">
              {clockTime(now)} / {clockTime(total)}
            </span>
            <button
              type="button"
              onClick={changeSpeed}
              aria-label={`Playback speed ${speed}x. Change speed`}
              className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {speed}×
            </button>
          </div>
        </div>
      </div>
      {failed && <p className="mt-2 text-sm text-rose-700">This browser couldn&apos;t play the recording.</p>}

      {/* Transcript */}
      {lines.length > 0 ? (
        <ol ref={listRef} className="relative mt-4 max-h-[26rem] space-y-1 overflow-y-auto pr-1">
          {lines.map((line, i) => {
            const note = notes.get(i);
            const isActive = i === active;
            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => playLine(i)}
                  disabled={!timed && i > 0}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "flex w-full gap-3 rounded-xl px-3 py-2 text-left transition",
                    isActive ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-slate-50",
                    !timed && i > 0 && "cursor-default hover:bg-transparent"
                  )}
                >
                  <span className="mt-0.5 w-9 shrink-0 font-mono text-xs tabular-nums text-slate-500">
                    {timed ? clockTime(line.start) : ""}
                  </span>
                  <span className="min-w-0 flex-1 text-sm leading-6 text-slate-800">
                    <LineText text={line.text} fillers={fillers} />
                    {note && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 align-middle text-xs font-medium text-violet-800">
                        <MessageSquareQuote className="h-3 w-3" /> Coach note
                      </span>
                    )}
                  </span>
                </button>
                {note && isActive && (
                  <div className="mb-1 ml-12 mt-1 rounded-xl bg-violet-50 px-3 py-2 text-sm text-slate-700">
                    {note.suggestion}
                    {note.revised && (
                      <span className="mt-1 block">
                        <span className="font-medium text-violet-800">Try: </span>&ldquo;{note.revised}&rdquo;
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No transcript was generated. The recording may have been silent.</p>
      )}

      {children && <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>}
      <p className="mt-3 text-xs text-slate-500">
        Your recording is kept only in this browser, never uploaded for storage.{" "}
        <Link href="/settings#recordings" className="font-medium text-blue-700 hover:underline">
          Recording settings
        </Link>
      </p>
    </section>
  );
});

export default ListenBack;
