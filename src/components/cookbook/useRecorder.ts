"use client";

import { useEffect, useRef, useState } from "react";

/** A recording stops by itself after this long and is sent, unless `maxMs` says otherwise. */
export const MAX_RECORDING_MS = 15_000;

type Session = {
  stream?: MediaStream;
  recorder?: MediaRecorder;
  context?: AudioContext;
  timer?: ReturnType<typeof setTimeout>;
  /** Stopped before the microphone was granted: release it as soon as it is. */
  ended: boolean;
};

function release(session: Session) {
  session.stream?.getTracks().forEach((track) => track.stop());
  void session.context?.close();
}

/** WebM where the browser records it (Chrome, Firefox), else MP4 (Safari). */
function recordingType(): string {
  return MediaRecorder.isTypeSupported("audio/webm")
    ? "audio/webm"
    : "audio/mp4";
}

/**
 * Records the microphone for the chef. `start` asks for the microphone; `stop` ends the recording and
 * hands it to `onRecorded`; `cancel` throws it away. `onRefused` runs when the microphone is refused or
 * the browser cannot record. `analyser` reads the voice level of the same stream while listening.
 */
export function useRecorder({
  onRecorded,
  onRefused,
  maxMs = MAX_RECORDING_MS,
}: {
  onRecorded: (audio: Blob) => void;
  onRefused: () => void;
  /** How long a recording may last before it is sent by itself. */
  maxMs?: number;
}) {
  const [listening, setListening] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const session = useRef<Session | null>(null);
  const handlers = useRef({ onRecorded, onRefused });
  useEffect(() => {
    handlers.current = { onRecorded, onRefused };
  });

  function end(send: boolean) {
    const current = session.current;
    if (current === null) return;
    session.current = null;
    current.ended = true;
    clearTimeout(current.timer);
    setListening(false);
    setAnalyser(null);
    if (current.recorder === undefined) return;
    if (!send) current.recorder.ondataavailable = null;
    current.recorder.stop();
  }

  async function start() {
    if (session.current !== null) return;
    const current: Session = { ended: false };
    session.current = current;
    setListening(true);

    let stream: MediaStream;
    try {
      if (
        typeof MediaRecorder === "undefined" ||
        navigator.mediaDevices === undefined
      ) {
        throw new Error("This browser cannot record.");
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      if (session.current === current) {
        session.current = null;
        setListening(false);
        handlers.current.onRefused();
      }
      return;
    }
    current.stream = stream;
    if (current.ended) {
      release(current);
      return;
    }

    const type = recordingType();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType: type });
    } catch {
      // The browser cannot record this stream after all.
      release(current);
      session.current = null;
      setListening(false);
      handlers.current.onRefused();
      return;
    }
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = () => {
      release(current);
      if (chunks.length > 0) {
        handlers.current.onRecorded(
          new Blob(chunks, { type: recorder.mimeType || type }),
        );
      }
    };
    current.recorder = recorder;

    try {
      const context = new AudioContext();
      current.context = context;
      void context.resume();
      const node = context.createAnalyser();
      node.fftSize = 256;
      node.smoothingTimeConstant = 0.75;
      context.createMediaStreamSource(stream).connect(node);
      setAnalyser(node);
    } catch {
      // No level to show: the dots run their quiet wave instead.
    }

    recorder.start();
    current.timer = setTimeout(() => end(true), maxMs);
  }

  // Leaving the page throws the recording away.
  useEffect(
    () => () => {
      const current = session.current;
      if (current === null) return;
      session.current = null;
      current.ended = true;
      clearTimeout(current.timer);
      if (current.recorder !== undefined) {
        current.recorder.ondataavailable = null;
        current.recorder.stop();
      }
    },
    [],
  );

  return {
    listening,
    analyser,
    start,
    stop: () => end(true),
    cancel: () => end(false),
  };
}

/**
 * How loud the voice is, 0–1 for each of `count` dots. The middle dots follow the low voice frequencies,
 * the outer ones the higher, so the row moves from the centre out.
 */
export function voiceLevels(
  analyser: AnalyserNode,
  data: Uint8Array<ArrayBuffer>,
  count: number,
): number[] {
  analyser.getByteFrequencyData(data);
  const middle = (count - 1) / 2;
  const bands = Math.ceil(count / 2);
  // ~190 Hz a bin at 48 kHz: bins 1–16 cover the voice (≈ 100 Hz – 3 kHz).
  const band = (b: number) => {
    const from = 1 + Math.floor((b * 16) / bands);
    const to = 1 + Math.floor(((b + 1) * 16) / bands);
    let peak = 0;
    for (let k = from; k < to; k++) peak = Math.max(peak, data[k]);
    return Math.min(1, Math.max(0, (peak - 100) / 110));
  };
  return Array.from({ length: count }, (_, i) =>
    band(Math.round(Math.abs(i - middle))),
  );
}
