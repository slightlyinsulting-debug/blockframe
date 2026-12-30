"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";

export function SearchBox() {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = pathname === "/" ? (params.get("q") ?? "") : "";
  return (
    <Form action="/" role="search" className="relative w-full">
      <label htmlFor="site-search" className="sr-only">
        Search projects by title
      </label>
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true">
        <path d="M13.5 13.5L18 18M15 8.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
      {/* The key resets the box when the search in the address changes. */}
      <input
        key={query}
        id="site-search"
        name="q"
        type="search"
        defaultValue={query}
        maxLength={120}
        placeholder="Search by title"
        autoComplete="off"
        className="field pl-10"
      />
    </Form>
  );
}
