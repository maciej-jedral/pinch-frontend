"use client";

import { useEffect, useState } from "react";
import type { ChefLanguage } from "@/lib/chef";

function synthesis(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window
    ? window.speechSynthesis
    : null;
}

/**
 * A voice for this language: the browser's default one if it speaks it, else one on this device
 * (no network), else any.
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  language: ChefLanguage,
): SpeechSynthesisVoice | null {
  const speaks = voices.filter((voice) =>
    voice.lang.toLowerCase().replace("_", "-").startsWith(language),
  );
  return (
    speaks.find((voice) => voice.default) ??
    speaks.find((voice) => voice.localService) ??
    speaks[0] ??
    null
  );
}

/**
 * Reads the chef's answers aloud with the browser's own voices (free, nothing sent anywhere).
 * `speak` says whether it could; `stop` ends it; leaving the page stops it too.
 */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => synthesis()?.cancel(), []);

  /**
   * Called from a tap: iPhones only let a page speak after a user gesture, and the answer arrives
   * later, so an empty utterance unlocks speech while the tap still counts.
   */
  function prime() {
    const speech = synthesis();
    if (speech === null || speech.speaking) return;
    speech.speak(new SpeechSynthesisUtterance(""));
  }

  function speak(text: string, language: ChefLanguage): boolean {
    const speech = synthesis();
    const voice =
      speech === null ? null : pickVoice(speech.getVoices(), language);
    if (speech === null || voice === null) return false;
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    speech.speak(utterance);
    return true;
  }

  function stop() {
    synthesis()?.cancel();
    setSpeaking(false);
  }

  return { speaking, prime, speak, stop };
}
