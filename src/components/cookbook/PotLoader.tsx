"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import PotSpinner from "./PotSpinner";

/** The pot stays at least this long, so a fast reply doesn't flash it. */
export const MIN_POT_MS = 2_000;

/**
 * The chef at work over the whole screen: the logo's pot, all violet, its spoon stirring. Shown while the
 * chef writes a Meal Draft and while a Meal is saved. The page behind it is inert meanwhile, so neither the
 * pointer nor the keyboard reaches it.
 */
export default function PotLoader({ label }: { label: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = ref.current;
    if (overlay === null) return;
    const made = Array.from(document.body.children).filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement && element !== overlay && !element.inert,
    );
    for (const element of made) element.inert = true;
    return () => {
      for (const element of made) element.inert = false;
    };
  }, []);

  return createPortal(
    <div
      ref={ref}
      role="status"
      className="fade-in bg-background/80 text-brand fixed inset-0 z-50 flex items-center justify-center"
    >
      <PotSpinner className="size-20" />
      <span className="sr-only">{label}</span>
    </div>,
    document.body,
  );
}
