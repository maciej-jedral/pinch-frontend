/**
 * The chef at work on a Meal Draft (spec 0008 R10): the pot of the logo with its spoon stirring, over the
 * whole screen. The spoon is violet, as the chef at work is; with reduced motion it stands still.
 */
export default function PotSpinner({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`overflow-visible ${className}`}
    >
      <path
        d="M14.85 14 L21.14 3.93 A1.4 1.4 0 0 1 23.52 5.41 L18.15 14"
        className="pot-stir text-brand"
      />
      <path d="M4.5 14 H27.5" />
      <path d="M6.5 14 V21.5 A4.5 4.5 0 0 0 11 26 H21 A4.5 4.5 0 0 0 25.5 21.5 V14" />
      <path d="M3.5 17.5 H6.5 M25.5 17.5 H28.5" />
    </svg>
  );
}
