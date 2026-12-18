"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Exchange } from "@/lib/chef";

/** A Conversation is dropped this long after its last Exchange: it lasts a cooking session, not a day. */
export const CONVERSATION_TTL_MS = 12 * 60 * 60 * 1000;

type Stored = { exchanges: Exchange[]; at: number };

const listeners = new Set<() => void>();
/** Where Conversations go when this browser blocks storage (e.g. private mode): gone on reload. */
const memory = new Map<string, string>();
const NONE: Exchange[] = [];

function keyFor(mealId: string): string {
  return `pinch.chef.meal.${mealId}`;
}

/** The stored Conversation as text (stable for the store's comparison), or null when none or expired. */
function snapshot(mealId: string): string | null {
  try {
    const raw = stored(keyFor(mealId));
    if (raw === null) return null;
    const { at } = JSON.parse(raw) as Partial<Stored>;
    if (typeof at !== "number" || Date.now() - at > CONVERSATION_TTL_MS) {
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

function stored(key: string): string | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    // Storage blocked: only memory.
  }
  return raw ?? memory.get(key) ?? null;
}

function parse(raw: string | null): Exchange[] {
  if (raw === null) return NONE;
  try {
    const { exchanges } = JSON.parse(raw) as Partial<Stored>;
    return Array.isArray(exchanges)
      ? exchanges.filter(
          (e): e is Exchange =>
            typeof e?.heard === "string" && typeof e?.message === "string",
        )
      : NONE;
  } catch {
    return NONE;
  }
}

function write(mealId: string, exchanges: Exchange[] | null) {
  const key = keyFor(mealId);
  const value: Stored | null =
    exchanges === null ? null : { exchanges, at: Date.now() };
  memory.delete(key);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: keep it in memory, so it lasts until the page reloads.
    if (value !== null) memory.set(key, JSON.stringify(value));
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The Conversation with the chef about one Meal, kept in this browser (spec 0006 R11): it survives
 * moving between Meals and reloading, and is gone 12 hours after its last Exchange.
 */
export function useMealConversation(mealId: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => snapshot(mealId),
    () => null,
  );
  const exchanges = useMemo(() => parse(raw), [raw]);

  return {
    exchanges,
    add: (exchange: Exchange) =>
      write(mealId, [...parse(snapshot(mealId)), exchange]),
    clear: () => write(mealId, null),
  };
}
