import ChefHat from "./ChefHat";

/** "Tap [hat] and tell the chef.": the hat drawn in the line, sitting on its baseline. */
function TapTheHat() {
  return (
    <>
      Tap{" "}
      <ChefHat className="-mx-0.5 inline-block size-[1.5em] align-[-0.3em]" />
      <span className="sr-only">the hat</span> and tell the chef.
    </>
  );
}

/**
 * What the front page says: the hat is the chef, and you can talk to it (spec 0002). Two centred lines
 * in the detail pane; `inline` is one grey line under the search field, for phones.
 */
export default function ChefWelcome({
  inline = false,
  className = "",
}: {
  inline?: boolean;
  className?: string;
}) {
  if (inline) {
    return (
      <p className={`fade-in text-sm text-neutral-500 ${className}`}>
        Not sure what to cook? <TapTheHat />
      </p>
    );
  }
  return (
    <div className={`fade-in text-center text-balance ${className}`}>
      <p className="text-2xl tracking-tight">Not sure what to cook?</p>
      <p className="mt-2 text-base text-neutral-500">
        <TapTheHat />
      </p>
    </div>
  );
}
