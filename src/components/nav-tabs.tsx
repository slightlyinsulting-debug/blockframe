import Link from "next/link";

export function NavTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; text: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.current ? "page" : undefined}
              className="flex min-h-11 items-center px-3.5 font-semibold text-muted hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:text-ink"
            >
              {tab.text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Builds a link such as /?q=ender&page=2, leaving out anything empty. */
export function withParams(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, String(value));
  return search.size ? `${path}?${search}` : path;
}

export function Pagination({
  page,
  total,
  size,
  href,
}: {
  page: number;
  total: number;
  size: number;
  href: (page: number) => string;
}) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link href={href(page - 1)} className="btn btn-quiet">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="btn btn-quiet">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
