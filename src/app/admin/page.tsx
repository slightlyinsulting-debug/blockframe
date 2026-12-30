import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminSearch } from "@/components/admin-search";
import { Pagination, withParams } from "@/components/nav-tabs";
import { Poster } from "@/components/poster";
import { RemoveProject } from "@/components/remove-project";
import { getViewer, listProjects, PAGE_SIZE, parsePage } from "@/lib/data";
import { plural, releaseYear } from "@/lib/format";

export default async function AdminProjectsPage({ searchParams }: PageProps<"/admin">) {
  if ((await getViewer())?.role !== "admin") notFound();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const page = parsePage(params.page);
  const { items, total } = await listProjects({ query, page, sort: "submitted" });

  return (
    <>
      <AdminSearch action="/admin" label="Find a project" query={query} />
      <p className="mt-6 mb-2 text-sm text-muted">
        {total ? `${plural(total, "project")}, latest submissions first` : "No projects found."}
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((project) => (
          <li key={project.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3">
            <Poster path={project.poster_path} alt="" sizes="3rem" className="aspect-2/3 w-12" />
            <div className="min-w-0 flex-1 basis-48">
              <Link href={`/project/${project.slug}`} className="font-semibold break-words hover:text-lilac-bright">
                {project.title}
              </Link>
              <p className="text-sm text-muted">
                {releaseYear(project.release_date)}, {plural(project.rating_count, "rating")}
              </p>
            </div>
            <div className="flex items-center gap-5">
              <Link href={`/project/${project.slug}/edit`} className="link flex min-h-11 items-center">
                Edit<span className="sr-only"> {project.title}</span>
              </Link>
              <Link href={`/admin/merge?a=${project.id}`} className="link flex min-h-11 items-center">
                Merge<span className="sr-only"> {project.title}</span>
              </Link>
              <RemoveProject project={project} label="Remove" />
            </div>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        total={total}
        size={PAGE_SIZE}
        href={(next) => withParams("/admin", { q: query, page: next > 1 ? next : undefined })}
      />
    </>
  );
}
