"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { PASSWORD_MIN, USERNAME_PATTERN } from "@/lib/validation";
import { Field, FormError } from "./form-parts";

// These run in the browser, not on the server, so that Supabase's own login
// limits apply to each visitor and not to the website as a whole.

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Check both and try again.",
  email_not_confirmed: "Confirm your email first. The link is in the message we sent you.",
  email_address_invalid: "Enter a valid email address.",
  email_address_not_authorized: "This site can't send email to that address yet.",
  weak_password: "Choose a stronger password.",
  same_password: "Choose a password you haven't used here before.",
  signup_disabled: "Sign-ups are closed right now.",
  user_already_exists: "There's already an account with that email. Try logging in.",
  user_banned: "This account has been suspended.",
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
      <p className="flex flex-wrap justify-between gap-3">
        <Link href="/forgot-password" className="link">
          Forgot your password?
        </Link>
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="link">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [sentTo, setSentTo] = useState<string>();
  const { error, busy, onSubmit } = useSubmit(async (form) => {
    const email = text(form, "email");
    // People never see this field, so only a simple bot would fill it in.
    if (text(form, "website")) return setSentTo(email);

    const username = text(form, "username");
    if (!USERNAME_PATTERN.test(username)) {
      return "Use 3 to 20 letters, numbers or underscores for your username.";
    }
    const supabase = createClient();
    const { data: available, error: lookupError } = await supabase.rpc("username_available", {
      p_username: username,
    });
    if (lookupError) return explain({});
    if (!available) return "That username is taken. Try another.";

    const { data, error } = await supabase.auth.signUp({
      email,
      password: String(form.get("password")),
      options: { data: { username }, emailRedirectTo: confirmUrl(next) },
    });
    if (error) return explain(error);
    if (data.session) goTo(next);
    else setSentTo(email);
  });

  if (sentTo) {
    return (
      <div role="status" className="space-y-3">
        <h2 className="text-xl font-semibold">Check your email</h2>
        <p className="text-muted">
          We sent a link to <span className="break-words text-ink">{sentTo}</span>. Open it to finish creating your
          account. If it isn&apos;t there in a few minutes, look in your spam folder.
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field id="username" label="Username" hint="Shown on your public profile. Letters, numbers and underscores.">
        <input
          id="username"
          name="username"
          required
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9_]+"
          title="Letters, numbers and underscores only"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby="username-note"
          className="field"
        />
      </Field>
      <EmailField />
      <PasswordField isNew />
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <FormError>{error}</FormError>
      <button disabled={busy} className="btn btn-main w-full">
        {busy ? "Creating your account…" : "Create account"}
      </button>
      <p className="text-muted">
        Your ratings are public. Your email is only visible to the site&apos;s administrators.
      </p>
      <p>
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="link">
          Log in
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
