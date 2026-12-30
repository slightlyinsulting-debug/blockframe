const STAR = "M12 1.8l3.1 6.7 7.3.9-5.4 5 1.4 7.2L12 18l-6.4 3.6L7 14.4l-5.4-5 7.3-.9z";

/** One star, filled from the left by a fraction between 0 and 1. */
export function Star({ fill, className }: { fill: number; className?: string }) {
  const amount = Math.min(Math.max(fill, 0), 1);
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d={STAR} className="fill-line" />
      {amount > 0 && (
        <path d={STAR} className="fill-lilac" style={{ clipPath: `inset(0 ${(1 - amount) * 100}% 0 0)` }} />
      )}
    </svg>
  );
}

/** A row of five stars for showing a rating. */
export function Stars({ stars, label, size = "size-4" }: { stars: number; label: string; size?: string }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5">
      {[0, 1, 2, 3, 4].map((index) => (
        <Star key={index} fill={stars - index} className={size} />
      ))}
    </span>
  );
}
