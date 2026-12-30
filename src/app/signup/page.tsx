import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth-forms";
import { FormPage } from "@/components/form-parts";
import { getViewer } from "@/lib/data";
import { safePath } from "@/lib/validation";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const next = safePath((await searchParams).next);
  if (await getViewer()) redirect(next);
  return (
    <FormPage title="Create your account" intro="Rate what you watch and submit projects of your own.">
      <SignUpForm next={next} />
    </FormPage>
  );
}
