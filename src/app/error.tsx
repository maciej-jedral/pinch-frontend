"use client";

import { Gutter, Wordmark } from "@/components/cookbook/Wordmark";

/**
 * Shown when the backend can't be reached and there is no good page to serve. At the root because an
 * error in (cookbook)/layout.tsx only reaches a parent's boundary; Next never caches it.
 */
export default function Unavailable() {
  return (
    <main
      className={`mx-auto w-full max-w-6xl ${Gutter} pt-[calc(2.5rem+env(safe-area-inset-top))] sm:pt-16`}
    >
      <Wordmark />
      <p className="mt-10 text-base text-neutral-500">
        Meals are unavailable right now
      </p>
    </main>
  );
}
