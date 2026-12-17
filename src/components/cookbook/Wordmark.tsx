import Logo from "./Logo";

/** Side padding that also clears a phone's rounded corners and notch in landscape. */
export const Gutter =
  "pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(2.5rem,env(safe-area-inset-left))] sm:pr-[max(2.5rem,env(safe-area-inset-right))]";

/** The pot logo and the app's name, in the brand violet. */
export function Wordmark() {
  return (
    <h1 className="text-brand flex items-center gap-2.5 text-lg font-medium tracking-tight">
      <Logo className="size-10" />
      Pinch
    </h1>
  );
}
