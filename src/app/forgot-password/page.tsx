import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { FormPage } from "@/components/form-parts";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <FormPage title="Reset your password" intro="Enter your email and we'll send you a link to choose a new one.">
      <ForgotPasswordForm />
    </FormPage>
  );
}
