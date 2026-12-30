"use client";

import { usePathname } from "next/navigation";
import { NavTabs } from "./nav-tabs";

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <NavTabs
      label="Admin sections"
      tabs={[
        { href: "/admin", text: "Projects", current: pathname === "/admin" },
        { href: "/admin/reviews", text: "Reviews", current: pathname === "/admin/reviews" },
        { href: "/admin/merge", text: "Merge duplicates", current: pathname === "/admin/merge" },
        { href: "/admin/users", text: "Visitors", current: pathname === "/admin/users" },
      ]}
    />
  );
}
