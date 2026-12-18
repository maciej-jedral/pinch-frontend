import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickVoice, useSpeech } from "./useSpeech";

function voice(lang: string, extra: Partial<SpeechSynthesisVoice> = {}) {
  return {
    lang,
    name: lang,
    default: false,
    localService: false,
    voiceURI: lang,
    ...extra,
  } as SpeechSynthesisVoice;
}

class FakeUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  lang = "";
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function fakeSynthesis(voices: SpeechSynthesisVoice[]) {
  const speech = {
    speaking: false,
    getVoices: () => voices,
    speak: vi.fn(),
    cancel: vi.fn(),
  };
  vi.stubGlobal("speechSynthesis", speech);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return speech;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("pickVoice", () => {
  it("takes a voice for the language, the default one first", () => {
    const polish = voice("pl-PL");
    const preferred = voice("pl-PL", { default: true });

    expect(pickVoice([voice("en-US"), polish, preferred], "pl")).toBe(
      preferred,
    );
  });

  it("prefers a voice on this device", () => {
    const local = voice("en-GB", { localService: true });

    expect(pickVoice([voice("en-US"), local], "en")).toBe(local);
  });

  it("reads language tags written with an underscore", () => {
    const polish = voice("pl_PL");

    expect(pickVoice([polish], "pl")).toBe(polish);
  });

  it("has none when no voice speaks the language", () => {
    expect(pickVoice([voice("en-US", { default: true })], "pl")).toBeNull();
  });
});

describe("useSpeech", () => {
  it("speaks with a voice for the language until it ends", () => {
    const polish = voice("pl-PL");
    const speech = fakeSynthesis([voice("en-US"), polish]);
    const { result } = renderHook(() => useSpeech());

    let spoke = false;
    act(() => {
      spoke = result.current.speak("Dwa jajka.", "pl");
    });

    expect(spoke).toBe(true);
    expect(result.current.speaking).toBe(true);
    const utterance = speech.speak.mock.calls[0][0] as FakeUtterance;
    expect(utterance.text).toBe("Dwa jajka.");
    expect(utterance.voice).toBe(polish);
    act(() => utterance.onend?.());
    expect(result.current.speaking).toBe(false);
  });

  it("says it cannot speak without a voice for the language", () => {
    const speech = fakeSynthesis([voice("en-US")]);
    const { result } = renderHook(() => useSpeech());

    expect(result.current.speak("Dwa jajka.", "pl")).toBe(false);
    expect(speech.speak).not.toHaveBeenCalled();
  });

  it("says it cannot speak in a browser without speech", () => {
    const { result } = renderHook(() => useSpeech());

    expect(result.current.speak("Two eggs.", "en")).toBe(false);
  });

  it("stops speaking on stop and when the page goes", () => {
    const speech = fakeSynthesis([voice("en-US")]);
    const { result, unmount } = renderHook(() => useSpeech());
    act(() => {
      result.current.speak("Two eggs.", "en");
    });

    act(() => result.current.stop());
    expect(speech.cancel).toHaveBeenCalled();
    expect(result.current.speaking).toBe(false);

    speech.cancel.mockClear();
    unmount();
    expect(speech.cancel).toHaveBeenCalled();
  });
});
