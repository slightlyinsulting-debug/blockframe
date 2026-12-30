import type { Metadata } from "next";
import Link from "next/link";
import { NavTabs, Pagination, withParams } from "@/components/nav-tabs";
import { PosterWall } from "@/components/poster-wall";
import { SetupNotice } from "@/components/setup-notice";
import { DatabaseError, getViewer, listProjects, PAGE_SIZE, parsePage, parseSort, SORTS, type Sort } from "@/lib/data";
import { plural } from "@/lib/format";

const readQuery = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 120) : "");

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const query = readQuery((await searchParams).q);
  return query ? { title: `Search: ${query}`, robots: { index: false } } : { alternates: { canonical: "/" } };
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const query = readQuery(params.q);
  const sort = parseSort(params.sort);
  const page = parsePage(params.page);

  let projects;
  try {
    projects = await listProjects({ query, sort, page });
  } catch (error) {
    // The code Supabase gives when the tables haven't been created yet.
    if (error instanceof DatabaseError && error.code === "PGRST205") return <SetupNotice step="database" />;
    throw error;
  }

  const viewer = await getViewer();
  const isFrontPage = !query && page === 1;
  const link = (next: { sort?: Sort; page?: number }) => {
    const nextSort = next.sort ?? sort;
    return withParams("/", {
      q: query,
      sort: nextSort === "popular" ? undefined : nextSort,
      page: next.page && next.page > 1 ? next.page : undefined,
    });
  };

  return (
    <div className="page">
      {isFrontPage && !viewer ? (
        <div className="pt-8 pb-12 md:pt-14 md:pb-16">
          <h1 className="billing text-[clamp(3.5rem,11.5vw,9.5rem)]">Discover. Watch. Rate.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Blockframe is a home for Minecraft machinima. Find something to watch, rate what you&apos;ve seen, and add
            the projects that are missing.
          </p>
        </div>
      ) : (
        <h1 className="billing pt-6 pb-5 text-5xl break-words">
          {query ? `Results for “${query}”` : "All projects"}
        </h1>
      )}

      {projects.total > 0 ? (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <NavTabs
              label="Sort projects"
              tabs={Object.entries(SORTS).map(([key, text]) => ({
                text,
                href: link({ sort: key as Sort }),
                current: key === sort,
              }))}
            />
            <p className="text-sm text-muted">{plural(projects.total, "project")}</p>
          </div>
          <PosterWall projects={projects.items} feature={isFrontPage} />
          <Pagination page={page} total={projects.total} size={PAGE_SIZE} href={(next) => link({ page: next })} />
        </>
      ) : (
        <Empty query={query} page={page} signedIn={Boolean(viewer)} />
      )}
    </div>
  );
}

function Empty({ query, page, signedIn }: { query: string; page: number; signedIn: boolean }) {
  if (page > 1) {
    return (
      <p className="text-lg text-muted">
        There&apos;s nothing on this page.{" "}
        <Link href="/" className="link">
          Go to the first page
        </Link>
      </p>
    );
  }
  if (query) {
    return (
      <p className="text-lg text-muted">
        No titles match. Check the spelling, or{" "}
        <Link href="/submit" className="link">
          submit the project
        </Link>{" "}
        if it&apos;s missing.
      </p>
    );
  }
  return (
    <div className="flex max-w-3xl flex-col gap-8 bg-panel p-6 sm:flex-row sm:items-center sm:p-10">
      <div aria-hidden="true" className="flex aspect-2/3 w-36 shrink-0 items-end border-4 border-ink p-4 sm:w-44">
        <div className="h-2/5 w-full bg-lilac" />
      </div>
      <div>
        <h2 className="billing text-4xl">The first poster goes here</h2>
        <p className="mt-3 text-muted">
          Nothing has been submitted yet. Add a machinima you made or love, and it will appear right away.
        </p>
        <Link href={signedIn ? "/submit" : "/signup?next=/submit"} className="btn btn-main mt-6">
          {signedIn ? "Submit a project" : "Sign up to submit"}
        </Link>
      </div>
    </div>
  );
}
