import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/validation";

/** Where the links in confirmation and password reset emails lead. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const token = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let confirmed = false;
  if (token && type) {
    confirmed = !(await supabase.auth.verifyOtp({ type, token_hash: token })).error;
  } else if (code) {
    confirmed = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  redirect(confirmed ? safePath(params.get("next")) : "/login?notice=link");
}
