import Link from "next/link";
import { notFound } from "next/navigation";
import { mergeProjects } from "@/actions/admin";
import { AdminSearch } from "@/components/admin-search";
import { ConfirmButton } from "@/components/confirm-button";
import { withParams } from "@/components/nav-tabs";
import { Poster } from "@/components/poster";
import { getProjectById, getViewer, listPossibleDuplicates, listProjects } from "@/lib/data";
import { formatDate, linkHost, plural, releaseYear } from "@/lib/format";
import type { Project } from "@/lib/types";
import { isUuid } from "@/lib/validation";

export default async function MergePage({ searchParams }: PageProps<"/admin/merge">) {
  if ((await getViewer())?.role !== "admin") notFound();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const [first, second] = await Promise.all(
    [params.a, params.b].map((id) => (isUuid(id) ? getProjectById(id) : null)),
  );

  if (first && second && first.id !== second.id) return <Compare first={first} second={second} />;
  if (first) return <PickOther first={first} query={query} />;
  return <Suggestions />;
}

async function Suggestions() {
  const pairs = await listPossibleDuplicates();
  return (
    <div className="max-w-3xl">
      <p className="text-muted">
        Merging moves every rating onto the project you keep and sends old links there. You can also start from any
        project by choosing Merge in the{" "}
        <Link href="/admin" className="link">
          project list
        </Link>
        .
      </p>
      <h2 className="mt-8 mb-2 text-xl font-semibold">Similar titles</h2>
      {pairs.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {pairs.map((pair) => (
            <li key={pair.a_id + pair.b_id} className="flex items-center justify-between gap-4 py-2">
              <span className="min-w-0 break-words">
                {pair.a_title} <span className="text-muted">and</span> {pair.b_title}
              </span>
              <Link href={`/admin/merge?a=${pair.a_id}&b=${pair.b_id}`} className="link flex min-h-11 shrink-0 items-center">
                Compare
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No two projects have similar titles right now.</p>
      )}
    </div>
  );
}

async function PickOther({ first, query }: { first: Project; query: string }) {
  const matches = query ? (await listProjects({ query })).items.filter((project) => project.id !== first.id) : [];
  return (
    <div className="max-w-3xl">
      <h2 className="mb-5 text-xl font-semibold">Which project is the same as “{first.title}”?</h2>
      <AdminSearch action="/admin/merge" label="Find the other project" query={query} keep={{ a: first.id }} />
      {query && !matches.length && <p className="mt-6 text-muted">No other projects match.</p>}
      <ul className="mt-6 divide-y divide-line">
        {matches.map((project) => (
          <li key={project.id}>
            <Link
              href={withParams("/admin/merge", { a: first.id, b: project.id })}
              className="flex items-center gap-4 py-3 hover:bg-panel"
            >
              <Poster path={project.poster_path} alt="" sizes="3rem" className="aspect-2/3 w-12" />
              <span>
                <span className="block font-semibold">{project.title}</span>
                <span className="text-sm text-muted">
                  {releaseYear(project.release_date)}, {plural(project.rating_count, "rating")}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Compare({ first, second }: { first: Project; second: Project }) {
  return (
    <>
      <h2 className="text-xl font-semibold">Which one should stay?</h2>
      <p className="mt-1 mb-6 text-muted">The details of the project you keep are used. Ratings from both are combined.</p>
      <div className="grid gap-1 sm:grid-cols-2">
        {[
          [first, second],
          [second, first],
        ].map(([keep, other]) => (
          <section key={keep.id} className="flex flex-col gap-4 bg-panel p-5">
            <div className="flex gap-4">
              <Poster path={keep.poster_path} alt="" sizes="7rem" className="aspect-2/3 w-28 shrink-0 self-start" />
              <div className="min-w-0">
                <h3 className="billing text-3xl break-words">{keep.title}</h3>
                <p className="mt-2 text-sm text-muted">
                  {formatDate(keep.release_date)}
                  <br />
                  {plural(keep.rating_count, "rating")}
                  <br />
                  <a href={keep.url} target="_blank" rel="noopener noreferrer nofollow" className="link">
                    {linkHost(keep.url)}
                  </a>
                </p>
              </div>
            </div>
            <p className="grow break-words">{keep.description || "No plot description."}</p>
            <ConfirmButton
              label="Keep this one"
              title={`Keep “${keep.title}” and remove the other?`}
              confirmLabel="Merge projects"
              className="btn btn-main"
              action={mergeProjects.bind(null, keep.id, other.id)}
            >
              <p>
                {plural(other.rating_count, "rating")} will move over. If someone rated both, their most recent rating
                is kept. This can&apos;t be undone.
              </p>
            </ConfirmButton>
          </section>
        ))}
      </div>
    </>
  );
}
