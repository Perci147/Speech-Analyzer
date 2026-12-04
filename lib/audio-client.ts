// Browser-side audio helpers shared by the Practice Studio and drill practice.

/** The best recording format this browser supports (Opus in WebM first). */
export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t));
}

/** Audio goes to the server as Base64 inside JSON (never FormData). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") return reject(new Error("Failed to read audio."));
      // readAsDataURL returns "data:<mime>;base64,<payload>"; send only the payload.
      const idx = result.indexOf(",");
      resolve(idx === -1 ? result : result.slice(idx + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read audio."));
    reader.readAsDataURL(blob);
  });
}

/** A friendly message for a failed getUserMedia call. */
export function microphoneErrorMessage(err: unknown): string {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "Microphone access is off. Allow it in your browser and try again.";
  if (name === "NotFoundError") return "No microphone was found. Connect one and try again.";
  return "We couldn't start the microphone. Please try again.";
}
