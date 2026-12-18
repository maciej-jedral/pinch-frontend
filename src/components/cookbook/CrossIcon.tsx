/** The thin × that clears what the chef said, drawn in the same line as the hat. */
export default function CrossIcon({
  className = "size-4",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 4 L12 12 M12 4 L4 12" />
    </svg>
  );
}
