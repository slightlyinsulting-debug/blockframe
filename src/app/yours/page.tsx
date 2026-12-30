import type { Metadata } from "next";
import Link from "next/link";
import { NavTabs, Pagination, withParams } from "@/components/nav-tabs";
import { PosterWall } from "@/components/poster-wall";
import { getViewer, listRatedProjects, listSubmissions, PAGE_SIZE, parsePage } from "@/lib/data";

export const metadata: Metadata = { title: "Your projects", robots: { index: false } };

const NOTHING = { items: [], total: 0 };

export default async function YoursPage({ searchParams }: PageProps<"/yours">) {
  const search = await searchParams;
  const showSubmissions = search.show === "submitted";
  const sort = search.sort === "highest" ? "highest" : "recent";
  const page = parsePage(search.page);

  const viewer = await getViewer();
  const rated = viewer && !showSubmissions ? await listRatedProjects(viewer.id, { sort, page }) : NOTHING;
  const submitted = viewer && showSubmissions ? await listSubmissions(viewer.id) : [];

  return (
    <div className="page">
      <h1 className="billing pt-6 text-5xl">Your projects</h1>
      <p className="mt-3 max-w-[60ch] text-muted">
        What you&apos;ve rated and submitted from this browser. Only you can see this page. If you clear your cookies or
        switch devices, you&apos;ll start a new list.
      </p>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <NavTabs
          label="Your projects"
          tabs={[
            { href: "/yours", text: "Rated", current: !showSubmissions },
            { href: "/yours?show=submitted", text: "Submitted", current: showSubmissions },
          ]}
        />
        {rated.total > 1 && (
          <NavTabs
            label="Sort ratings"
            tabs={[
              { href: "/yours", text: "Recent", current: sort === "recent" },
              { href: "/yours?sort=highest", text: "Highest", current: sort === "highest" },
            ]}
          />
        )}
      </div>

      {showSubmissions ? (
        submitted.length ? (
          <PosterWall
            projects={submitted}
            action={(project) => (
              <Link
                href={`/project/${project.slug}/edit`}
                className="flex min-h-11 items-center justify-center bg-raised font-semibold hover:bg-line"
              >
                Edit<span className="sr-only"> {project.title}</span>
              </Link>
            )}
          />
        ) : (
          <p className="text-lg text-muted">
            You haven&apos;t submitted anything yet.{" "}
            <Link href="/submit" className="link">
              Submit a project
            </Link>
          </p>
        )
      ) : rated.total ? (
        <>
          <PosterWall projects={rated.items} />
          <Pagination
            page={page}
            total={rated.total}
            size={PAGE_SIZE}
            href={(next) =>
              withParams("/yours", {
                sort: sort === "highest" ? sort : undefined,
                page: next > 1 ? next : undefined,
              })
            }
          />
        </>
      ) : (
        <p className="text-lg text-muted">
          Projects you rate will appear here.{" "}
          <Link href="/" className="link">
            Find something to rate
          </Link>
        </p>
      )}
    </div>
  );
}
