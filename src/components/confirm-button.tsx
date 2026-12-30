"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { ActionResult } from "@/lib/types";

/** A button that asks before doing something that can't easily be undone. */
export function ConfirmButton({
  label,
  title,
  confirmLabel,
  danger = false,
  className = "link min-h-11",
  action,
  children,
}: {
  label: string;
  title: string;
  confirmLabel: string;
  danger?: boolean;
  className?: string;
  action: (form: FormData) => Promise<ActionResult | void>;
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    start(async () => {
      const result = await action(form);
      if (result?.error) setError(result.error);
      else dialog.current?.close();
    });
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setError(undefined);
          dialog.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog ref={dialog} className="m-auto w-[min(28rem,calc(100vw-2rem))] bg-panel p-6 text-left text-base whitespace-normal text-ink">
        <form onSubmit={submit}>
          <h2 className="text-xl leading-snug font-semibold text-balance">{title}</h2>
          <div className="mt-3 space-y-3 text-muted">{children}</div>
          {error && (
            <p role="alert" className="mt-4 text-danger">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button disabled={busy} className={`btn ${danger ? "btn-danger" : "btn-main"}`}>
              {busy ? "Working…" : confirmLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
