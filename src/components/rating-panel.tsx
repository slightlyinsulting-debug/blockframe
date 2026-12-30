"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { rateProject, removeMyRating } from "@/actions/projects";
import { plural, starLabel, toStars } from "@/lib/format";
import type { MyRating } from "@/lib/types";
import { checkRating, LIMITS } from "@/lib/validation";
import { ConfirmButton } from "./confirm-button";
import { Field, FormError } from "./form-parts";
import { Star, Stars } from "./stars";

type Props = {
  projectId: string;
  average: number | null;
  count: number;
  mine: MyRating | null;
  /** The name this visitor used last time, if any. */
  lastName: string;
};

/** The community average, and the stars, name and review that a visitor can post. */
export function RatingPanel({ projectId, average, count, mine, lastName }: Props) {
  const [score, setScore] = useState(mine?.score ?? null);
  const [preview, setPreview] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [review, setReview] = useState(mine?.review ?? "");
  const [errors, setErrors] = useState<{ name?: string; review?: string; form?: string }>({});
  const [status, setStatus] = useState("");
  const [busy, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  function choose(next: number) {
    setScore(next);
    setEditing(true);
    setStatus("");
  }

  function reset(to: MyRating | null) {
    setScore(to?.score ?? null);
    setReview(to?.review ?? "");
    setEditing(false);
    setErrors({});
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (score === null) return;
    const name = String(new FormData(event.currentTarget).get("name") ?? "");
    const problems = checkRating(name, review);
    setErrors(problems);
    if (problems.name || problems.review) {
      form.current?.querySelector<HTMLElement>(problems.name ? "#rating-name" : "#rating-review")?.focus();
      return;
    }
    start(async () => {
      try {
        // Loaded on demand, because most people read this page without rating.
        const { asVisitor } = await import("@/lib/visitor");
        const outcome = await asVisitor(() => rateProject(projectId, { score, name, review }));
        const problem = "problem" in outcome ? outcome.problem : outcome.result.error;
        if (problem) return setErrors({ form: problem });
        setEditing(false);
        setStatus(review.trim() ? "Review posted" : "Rating posted");
      } catch {
        setErrors({ form: "Your rating wasn't saved. Check your connection and try again." });
      }
    });
  }

  const shown = toStars(preview ?? score ?? 0);
  return (
    <div className="grid gap-x-12 gap-y-8 sm:grid-cols-[auto_1fr]">
      <section aria-label="Community rating">
        <h2 className="font-semibold">Community rating</h2>
        {average === null ? (
          <p className="mt-2 max-w-52 text-muted">No ratings yet. Yours could be the first.</p>
        ) : (
          <div className="mt-1 flex items-center gap-4">
            <span className="billing text-6xl">{average.toFixed(1)}</span>
            <span className="flex flex-col gap-1">
              <Stars stars={average} label={`${average.toFixed(1)} out of 5 stars`} size="size-5" />
              <span className="text-sm text-muted">{plural(count, "rating")}</span>
            </span>
          </div>
        )}
      </section>

      <div className="min-w-0">
        <fieldset disabled={busy}>
          <legend className="font-semibold">Your rating</legend>
          <div className="mt-1 flex flex-wrap items-center gap-x-4" onPointerLeave={() => setPreview(null)}>
            <div className="-ml-1 flex has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lilac-bright">
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star} className="relative">
                  <Star fill={shown - (star - 1)} className="size-12 p-1" />
                  {[star * 2 - 1, star * 2].map((value) => (
                    <label
                      key={value}
                      onPointerEnter={(event) => event.pointerType === "mouse" && setPreview(value)}
                      className={`absolute inset-y-0 w-1/2 cursor-pointer ${value % 2 ? "left-0" : "right-0"}`}
                    >
                      <input
                        type="radio"
                        name="score"
                        value={value}
                        checked={score === value}
                        onChange={() => choose(value)}
                        className="sr-only"
                      />
                      <span className="sr-only">{starLabel(toStars(value))}</span>
                    </label>
                  ))}
                </span>
              ))}
            </div>
            <span className="min-w-8 text-lg font-semibold" aria-hidden="true">
              {shown > 0 && shown.toFixed(1)}
            </span>
          </div>
        </fieldset>

        {editing ? (
          <form ref={form} onSubmit={submit} noValidate className="mt-4 max-w-xl space-y-5">
            <Field id="rating-name" label="Your name" error={errors.name} hint="Shown with your rating.">
              <input
                id="rating-name"
                name="name"
                defaultValue={mine?.name ?? lastName}
                maxLength={LIMITS.name}
                autoComplete="nickname"
                aria-invalid={Boolean(errors.name)}
                aria-describedby="rating-name-note"
                className="field max-w-80"
              />
            </Field>
            <Field
              id="rating-review"
              label="Review (optional)"
              error={errors.review}
              hint={`${review.length.toLocaleString("en-US")} of ${LIMITS.review.toLocaleString("en-US")} characters`}
            >
              <textarea
                id="rating-review"
                value={review}
                onChange={(event) => setReview(event.target.value)}
                maxLength={LIMITS.review}
                rows={5}
                aria-invalid={Boolean(errors.review)}
                aria-describedby="rating-review-note"
                className="field"
              />
            </Field>
            <FormError>{errors.form}</FormError>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} className="btn btn-main">
                {busy ? "Posting…" : mine ? "Save changes" : review.trim() ? "Post review" : "Post rating"}
              </button>
              <button type="button" disabled={busy} onClick={() => reset(mine)} className="btn btn-quiet">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            {mine ? (
              <div className="flex flex-wrap items-center gap-x-5">
                <button type="button" onClick={() => setEditing(true)} className="link min-h-11">
                  {mine.review ? "Edit your review" : "Add a review"}
                </button>
                <ConfirmButton
                  label="Remove"
                  title={mine.review ? "Remove your rating and review?" : "Remove your rating?"}
                  confirmLabel="Remove"
                  danger
                  action={async () => {
                    const result = await removeMyRating(projectId);
                    if (!result.error) {
                      reset(null);
                      setStatus("Rating removed");
                    }
                    return result;
                  }}
                />
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted">Choose from half a star to five stars. You can add a review too.</p>
            )}
          </>
        )}
        <p role="status" className="min-h-6 text-sm text-muted">
          {status}
        </p>
      </div>
    </div>
  );
}
