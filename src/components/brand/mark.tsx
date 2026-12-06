/** The Reeta R monogram (v2 vector), colored with currentColor. */
export function Mark({ className = "" }: { variant?: string; className?: string }) {
  return <span aria-hidden="true" className={`mark ${className}`} />;
}

/** The script wordmark (v2 vector), colored with currentColor. */
export function Logo({ className = "" }: { className?: string }) {
  return <span role="img" aria-label="Reeta" className={`wordmark w-28 text-plum ${className}`} />;
}
