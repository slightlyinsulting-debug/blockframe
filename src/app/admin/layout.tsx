import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminTabs } from "@/components/admin-tabs";
import { getViewer } from "@/lib/data";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const viewer = await getViewer();
  if (viewer?.role !== "admin" || viewer.suspended) notFound();
  return (
    <div className="page">
      <h1 className="billing pt-6 pb-5 text-5xl">Admin</h1>
      <AdminTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
