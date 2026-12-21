"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  draftMeal,
  MAX_CHANGE_LENGTH,
  MAX_RECIPE_LENGTH,
  type DraftReply,
  type DraftRequest,
} from "@/lib/chef";
import { atLeast } from "@/lib/atLeast";
import ChefHat from "./ChefHat";
import PotSpinner from "./PotSpinner";
import { useRecorder } from "./useRecorder";
import VoiceDots from "./VoiceDots";

/** Reading out a recipe takes longer than a search (spec 0008). */
export const MAX_DRAFT_RECORDING_MS = 60_000;

/** The pot stirs at least this long, so a fast reply doesn't flash it. */
export const MIN_DRAFT_WORK_MS = 1_000;

const quiet =
  "text-sm text-neutral-500 underline decoration-neutral-300 underline-offset-4 hover:text-neutral-900 focus-visible:text-neutral-900 focus-visible:outline-none";

/**
 * The chef on the add-a-Meal form (spec 0008 R9–R11, R15): one line with the hat and a growing text
 * field. An empty form takes a whole recipe, typed, pasted or spoken; a filled one takes short changes.
 * The chef's reply replaces the form (the parent's job); its sentence shows here with Undo.
 */
export default function DraftChef({
  blank,
  request,
  busy,
  onBusy,
  onDrafted,
  canUndo,
  onUndo,
  onStartOver,
}: {
  /** Nothing filled in yet: the chef takes a whole recipe. */
  blank: boolean;
  /** The form as the chef reads it, at the moment of asking. */
  request: () => DraftRequest;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onDrafted: (draft: DraftReply) => void;
  /** The form is still as the last reply left it. */
  canUndo: boolean;
  onUndo: () => void;
  onStartOver: () => void;
}) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const hatRef = useRef<HTMLButtonElement>(null);
  // A reply that lands after the visitor has left must not fill the stored form behind their back.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const tooLong = !blank && text.trim().length > MAX_CHANGE_LENGTH;

  async function ask(words: string | Blob) {
    onBusy(true);
    setNote(null);
    const result = await atLeast(
      draftMeal(words, request()),
      MIN_DRAFT_WORK_MS,
    );
    if (!mounted.current) return;
    onBusy(false);
    if (result.kind === "drafted") {
      onDrafted(result.draft);
      setMessage(result.message);
      if (typeof words === "string") setText("");
      return;
    }
    setNote(
      result.kind === "nothingHeard"
        ? "I didn’t catch that"
        : result.kind === "tooMany"
          ? "The chef is resting, try again later"
          : "The chef is off today",
    );
  }

  const recorder = useRecorder({
    onRecorded: (audio) => void ask(audio),
    onRefused: () => setNote("Microphone access is off"),
    maxMs: MAX_DRAFT_RECORDING_MS,
  });

  function tapHat() {
    if (recorder.listening) {
      recorder.stop();
      return;
    }
    if (busy) return;
    setNote(null);
    void recorder.start();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return;
    }
    event.preventDefault();
    send();
  }

  function send() {
    const words = text.trim();
    if (words === "" || tooLong || busy) return;
    void ask(words);
  }

  /** The text stays: a recipe pasted onto a filled form can be sent once it is cleared. */
  function startOver() {
    setMessage(null);
    setNote(null);
    onStartOver();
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

  const said = tooLong ? "Start over to paste another recipe" : note;

  return (
    <section
      aria-label="The chef"
      aria-busy={busy}
      // From md up, its line sits level with the search field's in the list column.
      className="space-y-1 md:mt-1"
    >
      {/* Built like the search field: the line, and the hat at its right end. */}
      <div className="relative">
        {recorder.listening ? (
          <div
            role="status"
            className="flex h-10 items-center border-b border-neutral-900 pr-12"
          >
            <VoiceDots analyser={recorder.analyser} />
            <span className="sr-only">Listening…</span>
          </div>
        ) : (
          <textarea
            rows={1}
            value={text}
            disabled={busy}
            maxLength={blank ? MAX_RECIPE_LENGTH : undefined}
            placeholder={
              blank
                ? "Paste a recipe, tell the chef, or fill in below"
                : "Tell the chef what to change"
            }
            onChange={(event) => {
              setText(event.target.value);
              setNote(null);
            }}
            onKeyDown={onKeyDown}
            aria-label="Tell the chef"
            aria-invalid={tooLong}
            className="field-sizing-content block max-h-60 [scrollbar-width:thin] min-h-10 w-full resize-none border-b border-neutral-300 bg-transparent py-2 pr-12 text-base leading-6 outline-none placeholder:text-neutral-400 focus:border-neutral-900 disabled:text-neutral-500"
          />
        )}
        {busy ? (
          <span className="absolute -top-0.5 right-0 p-1 text-neutral-500">
            <ChefHat state="thinking" className="size-9" />
          </span>
        ) : (
          <button
            ref={hatRef}
            type="button"
            onClick={tapHat}
            aria-label="Tell the chef"
            aria-pressed={recorder.listening}
            className={`absolute -top-0.5 right-0 p-1 focus-visible:outline-none ${
              recorder.listening
                ? "text-brand"
                : "text-neutral-400 hover:text-brand focus-visible:text-brand"
            }`}
          >
            <ChefHat
              state={recorder.listening ? "listening" : "rest"}
              className="size-9"
            />
          </button>
        )}
      </div>
      <div
        role="status"
        className="flex min-h-6 items-baseline gap-3 text-sm text-neutral-500"
      >
        <p className="min-w-0 flex-1">
          {said === null && text.trim() !== "" && !busy ? (
            // Enter sends too; this is the way for a pasted recipe and for touch.
            <button type="button" onClick={send} className={quiet}>
              {blank ? "Fill the form" : "Send"}
            </button>
          ) : (
            (said ?? message)
          )}
          {said === null &&
            text.trim() === "" &&
            message !== null &&
            canUndo && (
              <>
                {" "}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMessage(null);
                    onUndo();
                  }}
                  className={quiet}
                >
                  Undo
                </button>
              </>
            )}
        </p>
        {!blank && (
          <button
            type="button"
            disabled={busy}
            onClick={startOver}
            className={`${quiet} shrink-0`}
          >
            Start over
          </button>
        )}
      </div>
      {busy && (
        // The chef at work covers the whole screen: the pot of the logo, its spoon stirring.
        <div className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-background/80 text-neutral-500">
          <PotSpinner className="size-20" />
          <span className="sr-only">The chef is writing…</span>
        </div>
      )}
    </section>
  );
}
