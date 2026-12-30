"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { PASSWORD_MIN } from "@/lib/validation";
import { Field, FormError } from "./form-parts";

// Only the administrator logs in. These run in the browser, not on the server,
// so that Supabase's limits on wrong passwords apply to each person guessing and
// not to the website as a whole.

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Check both and try again.",
  email_not_confirmed: "Confirm your email first. The link is in the message we sent you.",
  email_address_invalid: "Enter a valid email address.",
  email_address_not_authorized: "This site can't send email to that address yet.",
  weak_password: "Choose a stronger password.",
  same_password: "Choose a password you haven't used here before.",
  over_email_send_rate_limit: "Too many emails have been sent. Try again in an hour.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes, then try again.",
  session_not_found: "Your session ended. Ask for a new reset link.",
};
const explain = (error: { code?: string }) =>
  MESSAGES[error.code ?? ""] ?? "Something went wrong. Check your connection and try again.";

/** Handles the waiting and error states every form here needs. */
function useSubmit(run: (form: FormData) => Promise<string | void>) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(undefined);
    try {
      const problem = await run(form);
      if (problem) setError(problem);
    } catch {
      setError(explain({}));
    }
    setBusy(false);
  }
  return { error, busy, onSubmit };
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const confirmUrl = (next: string) =>
  `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
// A full page load, so every part of the page knows who is logged in.
const goTo = (path: string) => window.location.assign(path);

function EmailField() {
  return (
    <Field id="email" label="Email">
      <input id="email" name="email" type="email" required autoComplete="email" className="field" />
    </Field>
  );
}

function PasswordField({ isNew, label = "Password" }: { isNew: boolean; label?: string }) {
  return (
    <Field id="password" label={label} hint={isNew && `At least ${PASSWORD_MIN} characters.`}>
      <input
        id="password"
        name="password"
        type="password"
        required
        minLength={isNew ? PASSWORD_MIN : undefined}
        maxLength={72}
        autoComplete={isNew ? "new-password" : "current-password"}
        aria-describedby={isNew ? "password-note" : undefined}
        className="field"
      />
    </Field>
  );
}

export function LogInForm({ next }: { next: string }) {
  const { error, busy, onSubmit } = useSubmit(async (form) => {
    const { error } = await createClient().auth.signInWithPassword({
      email: text(form, "email"),
      password: String(form.get("password")),
    });
    if (error) return explain(error);
    goTo(next);
  });
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <EmailField />
      <PasswordField isNew={false} />
      <FormError>{error}</FormError>
      <button disabled={busy} className="btn btn-main w-full">
        {busy ? "Logging in…" : "Log in"}
      </button>
      <p>
        <Link href="/forgot-password" className="link">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const { error, busy, onSubmit } = useSubmit(async (form) => {
    const { error } = await createClient().auth.resetPasswordForEmail(text(form, "email"), {
      redirectTo: confirmUrl("/account/password"),
    });
    if (error) return explain(error);
    setSent(true);
  });
  if (sent) {
    return (
      <p role="status" className="text-lg">
        If that email has an account, a reset link is on its way. Open it in this same browser.
      </p>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <EmailField />
      <FormError>{error}</FormError>
      <button disabled={busy} className="btn btn-main w-full">
        {busy ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function NewPasswordForm() {
  const [saved, setSaved] = useState(false);
  const { error, busy, onSubmit } = useSubmit(async (form) => {
    const { error } = await createClient().auth.updateUser({ password: String(form.get("password")) });
    if (error) return explain(error);
    setSaved(true);
  });
  if (saved) {
    return (
      <p role="status" className="text-lg">
        Password saved.{" "}
        <Link href="/" className="link">
          Browse projects
        </Link>
      </p>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <PasswordField isNew label="New password" />
      <FormError>{error}</FormError>
      <button disabled={busy} className="btn btn-main w-full">
        {busy ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
