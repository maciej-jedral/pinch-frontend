"use client";

import { useEffect, useState } from "react";
import { voiceLevels } from "./useRecorder";

const DOTS = 7;

/**
 * Small violet dots in the search field, in place of its text while the chef listens. They rise with
 * the voice read by `analyser`; without one (the microphone not granted yet) they run a quiet wave.
 */
export default function VoiceDots({
  analyser,
}: {
  analyser: AnalyserNode | null;
}) {
  const [levels, setLevels] = useState<number[] | null>(null);

  useEffect(() => {
    if (analyser === null) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const tick = () => {
      setLevels(voiceLevels(analyser, data, DOTS));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  const shown = analyser === null ? null : levels;
  return (
    <span
      aria-hidden="true"
      className="text-brand pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5"
    >
      {Array.from({ length: DOTS }, (_, i) => {
        const level = shown?.[i];
        return (
          <span
            key={i}
            className={`size-1.5 rounded-full bg-current ${level === undefined ? "voice-wave" : "voice-level transition-transform duration-75 ease-out"}`}
            style={
              level === undefined
                ? { animationDelay: `${i * 120}ms` }
                : {
                    transform: `translateY(${-level * 7}px)`,
                    opacity: 0.4 + level * 0.6,
                  }
            }
          />
        );
      })}
    </span>
  );
}
