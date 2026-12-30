import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogInForm } from "@/components/auth-forms";
import { FormPage } from "@/components/form-parts";
import { getViewer } from "@/lib/data";
import { safePath } from "@/lib/validation";

export const metadata: Metadata = { title: "Log in" };

export default async function LogInPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safePath(params.next);
  if (await getViewer()) redirect(next);
  return (
    <FormPage
      title="Log in"
      intro={
        params.notice === "link" &&
        "That link has expired or was opened in a different browser. If you were confirming your email, try logging in now. If you were resetting your password, ask for a new link."
      }
    >
      <LogInForm next={next} />
    </FormPage>
  );
}
