/** A plate seen from above, fork on the left, knife on the right; same line as the logo. */
export default function PlateIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* plate and its well */}
      <circle cx="16" cy="16" r="9" />
      <circle cx="16" cy="16" r="5.5" />
      {/* fork: tines joined at the neck, then the handle */}
      <path d="M2 6.5 V10.5 A1.5 1.5 0 0 0 5 10.5 V6.5 M3.5 6.5 V25.5" />
      {/* knife: blade on the left of the spine */}
      <path d="M29 25.5 V6.5 C27 8 26.5 11 26.5 14 H29" />
    </svg>
  );
}
