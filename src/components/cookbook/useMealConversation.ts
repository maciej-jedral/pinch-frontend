"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Exchange } from "@/lib/chef";

/** A Conversation is dropped this long after its last Exchange: it lasts a cooking session, not a day. */
export const CONVERSATION_TTL_MS = 12 * 60 * 60 * 1000;

type Stored = { exchanges: Exchange[]; at: number };

const listeners = new Set<() => void>();
const NONE: Exchange[] = [];

function keyFor(mealId: string): string {
  return `pinch.chef.meal.${mealId}`;
}

/** The stored Conversation as text (stable for the store's comparison), or null when none or expired. */
function snapshot(mealId: string): string | null {
  try {
    const raw = localStorage.getItem(keyFor(mealId));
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
  try {
    if (exchanges === null) localStorage.removeItem(keyFor(mealId));
    else {
      const stored: Stored = { exchanges, at: Date.now() };
      localStorage.setItem(keyFor(mealId), JSON.stringify(stored));
    }
  } catch {
    // Storage blocked: the Conversation lasts only while it is on screen.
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
