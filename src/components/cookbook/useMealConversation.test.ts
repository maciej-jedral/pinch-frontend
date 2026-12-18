import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CONVERSATION_TTL_MS,
  useMealConversation,
} from "./useMealConversation";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-18T18:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const eggs = { heard: "how many eggs?", message: "Two." };
const pasta = { heard: "and the pasta?", message: "Ten minutes." };

describe("useMealConversation", () => {
  it("starts empty and keeps each Exchange in order", () => {
    const { result } = renderHook(() => useMealConversation("3"));
    expect(result.current.exchanges).toEqual([]);

    act(() => result.current.add(eggs));
    act(() => result.current.add(pasta));

    expect(result.current.exchanges).toEqual([eggs, pasta]);
  });

  it("is still there after leaving the Meal and coming back", () => {
    const first = renderHook(() => useMealConversation("3"));
    act(() => first.result.current.add(eggs));
    first.unmount();

    const again = renderHook(() => useMealConversation("3"));

    expect(again.result.current.exchanges).toEqual([eggs]);
  });

  it("keeps each Meal's Conversation apart", () => {
    const carbonara = renderHook(() => useMealConversation("3"));
    act(() => carbonara.result.current.add(eggs));

    const oats = renderHook(() => useMealConversation("1"));

    expect(oats.result.current.exchanges).toEqual([]);
  });

  it("is gone 12 hours after its last Exchange", () => {
    const first = renderHook(() => useMealConversation("3"));
    act(() => first.result.current.add(eggs));
    first.unmount();

    vi.setSystemTime(Date.now() + CONVERSATION_TTL_MS - 1000);
    expect(
      renderHook(() => useMealConversation("3")).result.current.exchanges,
    ).toEqual([eggs]);

    vi.setSystemTime(Date.now() + 2000);
    const later = renderHook(() => useMealConversation("3"));
    expect(later.result.current.exchanges).toEqual([]);

    act(() => later.result.current.add(pasta));
    expect(later.result.current.exchanges).toEqual([pasta]);
  });

  it("clears on request", () => {
    const { result } = renderHook(() => useMealConversation("3"));
    act(() => result.current.add(eggs));

    act(() => result.current.clear());

    expect(result.current.exchanges).toEqual([]);
    expect(localStorage.getItem("pinch.chef.meal.3")).toBeNull();
  });

  it("keeps the Conversation in memory when this browser blocks storage", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Blocked", "QuotaExceededError");
      });
    const { result } = renderHook(() => useMealConversation("7"));

    act(() => result.current.add(eggs));
    act(() => result.current.add(pasta));

    expect(result.current.exchanges).toEqual([eggs, pasta]);
    act(() => result.current.clear());
    expect(result.current.exchanges).toEqual([]);
    setItem.mockRestore();
  });
});
