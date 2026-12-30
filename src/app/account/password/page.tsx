import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/auth-forms";
import { FormPage } from "@/components/form-parts";
import { getViewer } from "@/lib/data";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function PasswordPage() {
  if ((await getViewer())?.role !== "admin") redirect("/login?next=/account/password");
  return (
    <FormPage title="Choose a new password">
      <NewPasswordForm />
    </FormPage>
  );
}
