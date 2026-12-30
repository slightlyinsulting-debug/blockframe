import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NavTabs, Pagination, withParams } from "@/components/nav-tabs";
import { PosterWall } from "@/components/poster-wall";
import { getProfile, getViewer, listRatedProjects, listSubmissions, PAGE_SIZE, parsePage } from "@/lib/data";
import { plural } from "@/lib/format";

type Props = PageProps<"/u/[username]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfile((await params).username);
  return { title: profile ? `${profile.username}'s ratings` : "Profile not found" };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  const profile = await getProfile((await params).username);
  if (!profile) notFound();

  const search = await searchParams;
  const viewer = await getViewer();
  const isMine = viewer?.id === profile.id;
  const showSubmissions = isMine && search.show === "submitted";
  const sort = search.sort === "highest" ? "highest" : "recent";
  const page = parsePage(search.page);
  const base = `/u/${profile.username}`;

  const [rated, submitted] = await Promise.all([
    listRatedProjects(profile.id, { sort, page }),
    isMine ? listSubmissions(profile.id) : [],
  ]);

  return (
    <div className="page">
      <h1 className="billing pt-6 text-6xl break-words md:text-7xl">{profile.username}</h1>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        {isMine ? (
          <NavTabs
            label="Your projects"
            tabs={[
              { href: base, text: "Rated", current: !showSubmissions },
              { href: withParams(base, { show: "submitted" }), text: "Submitted", current: showSubmissions },
            ]}
          />
        ) : (
          <p className="text-muted">{rated.total > 0 && `${plural(rated.total, "project")} rated`}</p>
        )}
        {!showSubmissions && rated.total > 1 && (
          <NavTabs
            label="Sort ratings"
            tabs={[
              { href: base, text: "Recent", current: sort === "recent" },
              { href: withParams(base, { sort: "highest" }), text: "Highest", current: sort === "highest" },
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
            href={(next) => withParams(base, { sort: sort === "highest" ? sort : undefined, page: next > 1 ? next : undefined })}
          />
        </>
      ) : (
        <p className="text-lg text-muted">
          {isMine ? (
            <>
              Projects you rate will appear here.{" "}
              <Link href="/" className="link">
                Find something to rate
              </Link>
            </>
          ) : (
            `${profile.username} hasn't rated anything yet.`
          )}
        </p>
      )}
    </div>
  );
}
