"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { askChef, type Exchange } from "@/lib/chef";
import ChefHat, { type HatState } from "./ChefHat";
import CrossIcon from "./CrossIcon";
import { useMealConversation } from "./useMealConversation";
import { useRecorder } from "./useRecorder";
import { useSpeech } from "./useSpeech";
import VoiceDots from "./VoiceDots";

function ExchangeView({ exchange }: { exchange: Exchange }) {
  return (
    <div className="fade-in bg-chef-tint space-y-1 px-4 py-3">
      <p className="text-sm text-neutral-500">“{exchange.heard}”</p>
      <p className="text-base leading-relaxed">{exchange.message}</p>
    </div>
  );
}

/**
 * Talk to the chef about this Meal (spec 0006): by voice only. The answer shows and is read aloud;
 * only the latest Exchange shows, earlier ones on request. The Conversation is kept per Meal for the day.
 */
export default function MealChef({ mealId }: { mealId: string }) {
  const conversation = useMealConversation(mealId);
  const speech = useSpeech();
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const hatRef = useRef<HTMLButtonElement>(null);
  // Counts requests, so an answer that arrives after the Conversation was cleared is dropped.
  const latest = useRef(0);
  // Left the Meal while the chef was thinking: keep the answer, but don't say it on another page.
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  async function ask(audio: Blob) {
    const id = ++latest.current;
    setThinking(true);
    const result = await askChef(audio, {
      mealId,
      history: conversation.exchanges,
    });
    if (id !== latest.current) return;
    if (gone.current) {
      if (
        result.kind === "reply" &&
        result.reply.heard !== "" &&
        result.reply.message !== null
      ) {
        conversation.add({
          heard: result.reply.heard,
          message: result.reply.message,
        });
      }
      return;
    }
    setThinking(false);
    if (result.kind === "resting") {
      setNote("The chef is resting, try again later");
      return;
    }
    const { heard, message, language } =
      result.kind === "reply"
        ? result.reply
        : { heard: null, message: null, language: null };
    if (heard === "") {
      setNote("I didn’t catch that");
      return;
    }
    if (heard === null || message === null) {
      setNote("The chef is off today");
      return;
    }
    conversation.add({ heard, message });
    if (language !== null) speech.speak(message, language);
  }

  const recorder = useRecorder({
    onRecorded: (audio) => void ask(audio),
    onRefused: () => setNote("Microphone access is off"),
  });

  const hat: HatState = recorder.listening
    ? "listening"
    : thinking
      ? "thinking"
      : "rest";

  function tapHat() {
    if (recorder.listening) {
      recorder.stop();
      return;
    }
    if (thinking) return;
    speech.stop();
    speech.prime();
    setNote(null);
    void recorder.start();
  }

  function clear() {
    latest.current++;
    recorder.cancel();
    speech.stop();
    setThinking(false);
    setNote(null);
    setShowEarlier(false);
    conversation.clear();
  }

  // As in search: while listening, a click anywhere else sends what was said and does nothing else;
  // Esc throws it away.
  const sendRecording = useEffectEvent(() => recorder.stop());
  const cancelRecording = useEffectEvent(() => recorder.cancel());
  useEffect(() => {
    if (!recorder.listening) return;
    function onClick(event: MouseEvent) {
      if (hatRef.current?.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      sendRecording();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") cancelRecording();
    }
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [recorder.listening]);

  const { exchanges } = conversation;
  const last = exchanges.at(-1);
  const earlier = exchanges.slice(0, -1);

  return (
    <section
      aria-label="The chef"
      className="mt-12 max-w-prose space-y-4 border-t border-neutral-200 pt-6"
    >
      {earlier.length > 0 && (
        <button
          type="button"
          onClick={() => setShowEarlier(!showEarlier)}
          aria-expanded={showEarlier}
          className="text-sm text-neutral-500 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
        >
          {showEarlier ? "Hide" : `Earlier (${earlier.length})`}
        </button>
      )}
      {showEarlier &&
        earlier.map((exchange, i) => (
          <ExchangeView key={i} exchange={exchange} />
        ))}
      {last !== undefined && <ExchangeView exchange={last} />}

      <div className="flex items-center gap-3">
        <button
          ref={hatRef}
          type="button"
          onClick={tapHat}
          aria-label={
            speech.speaking
              ? "Stop the chef and ask again"
              : "Ask the chef about this meal"
          }
          aria-pressed={hat === "listening"}
          className={`-ml-1 shrink-0 p-1 focus-visible:outline-none ${
            hat === "listening"
              ? "text-brand"
              : hat === "thinking"
                ? "text-neutral-500"
                : "text-neutral-400 hover:text-brand focus-visible:text-brand"
          }`}
        >
          <ChefHat state={hat} className="size-9" />
        </button>
        <div
          role="status"
          className="relative min-h-6 flex-1 text-sm text-neutral-500"
        >
          {hat === "listening" ? (
            <>
              <VoiceDots analyser={recorder.analyser} />
              <span className="sr-only">Listening…</span>
            </>
          ) : note !== null ? (
            note
          ) : last === undefined ? (
            // The hat is the control for the keyboard and screen readers; the words are a bigger target.
            <button
              type="button"
              tabIndex={-1}
              onClick={tapHat}
              className="text-left hover:text-neutral-900"
            >
              Missing an ingredient? Unsure of a step? Ask the chef.
            </button>
          ) : null}
        </div>
        {exchanges.length > 0 && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear the conversation"
            className="shrink-0 p-1 text-neutral-400 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none"
          >
            <CrossIcon />
          </button>
        )}
      </div>
    </section>
  );
}
