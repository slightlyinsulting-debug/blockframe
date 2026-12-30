import type { ReactNode } from "react";
import { removeRating } from "@/actions/admin";
import { starLabel, toStars } from "@/lib/format";
import type { AdminRating, Rating } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";
import { LocalDate } from "./local-date";
import { Stars } from "./stars";

/** Ratings one under another, each with its review if there is one. */
export function ReviewList<T extends Rating | AdminRating>({
  ratings,
  canRemove,
  extra,
}: {
  ratings: T[];
  canRemove: boolean;
  /** Anything to show above the name, such as the project's title. */
  extra?: (rating: T) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-ink/15 border-y border-ink/15">
      {ratings.map((rating) => (
        <li key={rating.id} className="py-4">
          {extra?.(rating)}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold break-words">{rating.name}</span>
            {rating.by_admin && <span className="bg-lilac px-1.5 text-sm font-semibold text-stage">Admin</span>}
            {"is_mine" in rating && rating.is_mine && <span className="text-sm text-muted">(you)</span>}
            <Stars stars={toStars(rating.score)} label={starLabel(toStars(rating.score))} />
            <span className="text-sm text-muted">
              <LocalDate value={rating.rated_at} />
            </span>
          </div>
          {rating.review && (
            <p className="mt-2 max-w-[65ch] break-words whitespace-pre-line">{rating.review}</p>
          )}
          {canRemove && (
            <ConfirmButton
              label="Remove"
              className="link min-h-11 text-sm"
              title={`Remove ${rating.name}'s ${rating.review ? "review" : "rating"}?`}
              confirmLabel="Remove"
              danger
              action={removeRating.bind(null, rating.id)}
            >
              <p>This deletes their stars{rating.review && " and review"}. It can&apos;t be undone.</p>
              {!rating.by_admin && (
                <label className="flex min-h-11 items-center gap-3 text-ink">
                  <input type="checkbox" name="block" className="size-5 shrink-0 accent-lilac" />
                  Also block whoever wrote it
                </label>
              )}
            </ConfirmButton>
          )}
        </li>
      ))}
    </ul>
  );
}
