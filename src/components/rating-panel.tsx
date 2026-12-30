"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { rateProject } from "@/actions/projects";
import { plural, starLabel, toStars } from "@/lib/format";
import { Star, Stars } from "./stars";

type Props = {
  projectId: string;
  average: number | null;
  count: number;
  myScore: number | null;
  /** Where to log in, for visitors who aren't. */
  loginHref?: string;
};

/** The community average and the interactive stars, kept in step with each other. */
export function RatingPanel({ projectId, average, count, myScore, loginHref }: Props) {
  const [totals, setTotals] = useState({ average, count });
  const [score, setScore] = useState(myScore);
  const [preview, setPreview] = useState<number | null>(null);
  const [message, setMessage] = useState<{ text: string; isError?: boolean }>();

  // Sends one change at a time and skips straight to the latest choice, so quick
  // changes of mind can't be saved out of order.
  const saved = useRef(myScore);
  const wanted = useRef(myScore);
  const saving = useRef(false);

  async function choose(next: number | null) {
    setScore(next);
    setMessage(undefined);
    wanted.current = next;
    if (saving.current) return;
    saving.current = true;
    while (wanted.current !== saved.current) {
      const attempt = wanted.current;
      const result = await rateProject(projectId, attempt).catch(() => ({
        ok: false as const,
        error: "Your rating wasn't saved. Check your connection and try again.",
      }));
      if (!result.ok) {
        wanted.current = saved.current;
        setScore(saved.current);
        setMessage({ text: result.error, isError: true });
        break;
      }
      saved.current = attempt;
      setTotals({ average: result.average, count: result.count });
      setMessage({ text: attempt === null ? "Rating removed" : "Rating saved" });
    }
    saving.current = false;
  }

  const shown = toStars(preview ?? score ?? 0);
  return (
    <div className="grid gap-x-12 gap-y-8 sm:grid-cols-[auto_1fr]">
      <section aria-label="Community rating">
        <h2 className="font-semibold">Community rating</h2>
        {totals.average === null ? (
          <p className="mt-2 max-w-52 text-muted">No ratings yet. Yours could be the first.</p>
        ) : (
          <div className="mt-1 flex items-center gap-4">
            <span className="billing text-6xl">{totals.average.toFixed(1)}</span>
            <span className="flex flex-col gap-1">
              <Stars stars={totals.average} label={`${totals.average.toFixed(1)} out of 5 stars`} size="size-5" />
              <span className="text-sm text-muted">{plural(totals.count, "rating")}</span>
            </span>
          </div>
        )}
      </section>

      {loginHref ? (
        <section aria-label="Your rating">
          <h2 className="font-semibold">Your rating</h2>
          <Link href={loginHref} className="link mt-3 inline-block">
            Log in to rate this project
          </Link>
        </section>
      ) : (
        <fieldset>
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
            {score !== null && (
              <button type="button" onClick={() => choose(null)} className="link min-h-11">
                Remove rating
              </button>
            )}
          </div>
          <p role="status" className={`mt-1 min-h-6 text-sm ${message?.isError ? "text-danger" : "text-muted"}`}>
            {message?.text ?? (score === null ? "Choose from half a star to five stars." : "")}
          </p>
        </fieldset>
      )}
    </div>
  );
}
