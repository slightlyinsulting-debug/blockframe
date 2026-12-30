import type { ReactNode } from "react";

/** A labelled form field with an optional hint and error message. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-note`} className="mt-1.5 text-sm text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return (
    <div role="alert">
      {children && <p className="border-l-4 border-danger bg-panel px-4 py-3">{children}</p>}
    </div>
  );
}

/** The narrow layout shared by the log in, sign up and password pages. */
export function FormPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 md:py-16">
      <h1 className="billing text-5xl">{title}</h1>
      {intro && <p className="mt-4 text-muted">{intro}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}
