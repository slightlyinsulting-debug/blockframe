import { createClient } from "@/lib/supabase/browser";

const MESSAGES: Record<string, string> = {
  anonymous_provider_disabled:
    "Submitting and rating aren't switched on yet. The site's owner needs to allow anonymous sign-ins in Supabase.",
  over_request_rate_limit: "Too many people on your internet connection just did this. Try again in an hour.",
};

/**
 * Runs a server action as this browser's anonymous visitor. The first time
 * someone submits or rates, their browser is given an ID. There's nothing to
 * fill in, and people who only browse never get one.
 */
export async function asVisitor<T extends { needsVisitor?: boolean }>(
  action: () => Promise<T>,
): Promise<{ result: T } | { problem: string }> {
  const { auth } = createClient();
  const { data } = await auth.getSession();

  if (data.session) {
    const result = await action();
    if (!result?.needsVisitor) return { result };
    // The saved ID no longer exists, so forget it and start again below.
    await auth.signOut({ scope: "local" });
  }

  const { error } = await auth.signInAnonymously();
  if (error) {
    return {
      problem: MESSAGES[error.code ?? ""] ?? "That didn't go through. Check your connection and try again.",
    };
  }
  const result = await action();
  if (result?.needsVisitor) {
    return { problem: "Your browser is blocking cookies, which this needs. Allow them and try again." };
  }
  return { result };
}
