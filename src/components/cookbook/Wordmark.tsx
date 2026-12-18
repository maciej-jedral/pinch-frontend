import Link from "next/link";
import Logo from "./Logo";

/** Side padding that also clears a phone's rounded corners and notch in landscape. */
export const Gutter =
  "pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(2.5rem,env(safe-area-inset-left))] sm:pr-[max(2.5rem,env(safe-area-inset-right))]";

/** The pot logo and the app's name, in the brand violet; a link to the front page. */
export function Wordmark() {
  return (
    <h1 className="text-brand text-lg font-medium tracking-tight">
      <Link
        href="/"
        className="inline-flex items-center gap-2.5 decoration-1 underline-offset-4 focus-visible:underline focus-visible:outline-none"
      >
        <Logo className="size-10" />
        Pinch
      </Link>
    </h1>
  );
}
