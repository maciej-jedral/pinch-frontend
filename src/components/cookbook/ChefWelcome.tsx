/** What the front page says: the hat is the chef, and you can talk to it (spec 0002). */
export default function ChefWelcome({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div className={`fade-in text-center text-balance ${className}`}>
      <p className="text-lg tracking-tight md:text-2xl">
        Not sure what to cook?
      </p>
      <p className="mt-1 text-sm text-neutral-500 md:mt-2 md:text-base">
        Tap the hat and tell the chef.
      </p>
    </div>
  );
}
