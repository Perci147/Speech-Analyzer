"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RECORDING_BITS_PER_SECOND } from "./audio-limits";
import { microphoneErrorMessage, pickMimeType } from "./audio-client";

/**
 * Short recordings for drills, follow-up answers, and Topic Spin.
 * Stops on its own at `maxSeconds`, ignores takes under `minSeconds`, and always releases the microphone.
 */
export function useRecorder({
  maxSeconds,
  minSeconds = 2,
  onComplete,
}: {
  maxSeconds: number;
  minSeconds?: number;
  onComplete: (blob: Blob, seconds: number) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  // Release the microphone when leaving the page.
  useEffect(() => {
    return () => {
      stopTimer();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        cancelledRef.current = true;
        recorder.stop();
      }
      recorder?.stream.getTracks().forEach((t) => t.stop());
    };
  }, [stopTimer]);

  const start = useCallback(async () => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Your browser doesn't support the microphone here.");
      return false;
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
        setRecording(false);
        stopTimer();
        const seconds = Math.round((Date.now() - startedAtRef.current) / 1000);
        if (cancelledRef.current) return;
        if (seconds < minSeconds) {
          setError("That was very short. Record at least a few seconds.");
          return;
        }
        onCompleteRef.current(new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || "audio/webm" }), seconds);
      };
      recorderRef.current = recorder;
      setStream(mediaStream);
      setElapsed(0);
      setRecording(true);
      recorder.start(250);
      startedAtRef.current = Date.now();
      stopTimer();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsed(secs);
        if (secs >= maxSeconds && recorder.state === "recording") recorder.stop();
      }, 250);
      return true;
    } catch (err) {
      setError(microphoneErrorMessage(err));
      setRecording(false);
      return false;
    }
  }, [maxSeconds, minSeconds, stopTimer]);

  /** Stop recording. `cancel` throws the take away instead of handing it to onComplete. */
  const stop = useCallback((cancel = false) => {
    cancelledRef.current = cancel;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  return { recording, stream, elapsed, error, setError, start, stop };
}

/** "1:05" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
