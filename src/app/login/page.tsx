import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogInForm } from "@/components/auth-forms";
import { FormPage } from "@/components/form-parts";
import { getViewer } from "@/lib/data";
import { safePath } from "@/lib/validation";

export const metadata: Metadata = { title: "Admin log in", robots: { index: false } };

export default async function LogInPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safePath(params.next, "/admin");
  if ((await getViewer())?.role === "admin") redirect(next);
  return (
    <FormPage
      title="Admin log in"
      intro={
        params.notice === "link" &&
        "That link has expired or was opened in a different browser. Ask for a new one."
      }
    >
      <LogInForm next={next} />
    </FormPage>
  );
}
