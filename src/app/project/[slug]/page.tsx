import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { RemoveProject } from "@/components/remove-project";
import { ReviewList } from "@/components/review-list";
import { Pagination, withParams } from "@/components/nav-tabs";
import { Poster, posterUrl } from "@/components/poster";
import { RatingPanel } from "@/components/rating-panel";
import {
  getLastName,
  getMyRating,
  getProject,
  getRedirectSlug,
  getViewer,
  listRatings,
  parsePage,
  RATINGS_PAGE_SIZE,
} from "@/lib/data";
import { formatDate, linkHost, releaseYear } from "@/lib/format";

type Props = PageProps<"/project/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getProject((await params).slug);
  if (!project) return { title: "Project not found" };
  const title = `${project.title} (${releaseYear(project.release_date)})`;
  const description =
    project.description.replace(/\s+/g, " ").slice(0, 200) || `Watch, rate and review ${project.title} on Blockframe.`;
  return {
    title,
    description,
    alternates: { canonical: `/project/${project.slug}` },
    openGraph: { title, description, images: [{ url: posterUrl(project.poster_path), alt: `Poster for ${project.title}` }] },
  };
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) {
    const movedTo = await getRedirectSlug(slug);
    if (movedTo) permanentRedirect(`/project/${movedTo}`);
    notFound();
  }

  const viewer = await getViewer();
  const page = parsePage((await searchParams).page);
  const [mine, lastName, ratings] = await Promise.all([
    viewer ? getMyRating(project.id, viewer.id) : null,
    viewer ? getLastName(viewer.id) : "",
    listRatings(project.id, page),
  ]);
  const isAdmin = viewer?.role === "admin";
  const canEdit = isAdmin || (viewer !== null && !viewer.suspended && viewer.id === project.submitted_by);

  return (
    <article className="relative isolate">
      {/* The poster's own colors, thrown across the page like light from a screen. */}
      <div aria-hidden="true" className="absolute inset-x-0 -top-40 -z-10 h-[48rem] overflow-hidden mask-b-from-20%">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl(project.poster_path, true)}
          alt=""
          className="size-full scale-125 object-cover opacity-45 blur-[90px] saturate-125"
        />
        <div className="absolute inset-0 bg-stage/45" />
      </div>

      <div className="page grid items-start gap-8 pt-4 md:grid-cols-[minmax(15rem,24rem)_1fr] md:gap-14 md:pt-10">
        <Poster
          path={project.poster_path}
          alt={`Poster for ${project.title}`}
          priority
          sizes="(min-width: 48rem) 24rem, 70vw"
          className="aspect-2/3 w-[70%] max-w-96 shadow-2xl shadow-black/50 md:w-full"
        />
        <div className="min-w-0">
          <h1 className="billing text-[clamp(3rem,6.5vw,6rem)] break-words">{project.title}</h1>
          <p className="mt-4 text-xl">
            <span className="font-semibold">{releaseYear(project.release_date)}</span>
          </p>
          {project.description && (
            <p className="mt-6 max-w-[62ch] text-lg break-words whitespace-pre-line">{project.description}</p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="btn btn-main min-h-13 px-7 text-lg"
            >
              Watch Now
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <span className="text-sm text-ink/80">
              On {linkHost(project.url)}
              <br />
              Released {formatDate(project.release_date)}
            </span>
          </div>

          <div className="mt-10 border-t border-ink/20 pt-8">
            {/* The key starts the stars afresh when someone moves to another project. */}
            <RatingPanel
              key={project.id}
              projectId={project.id}
              average={project.average_rating}
              count={project.rating_count}
              mine={mine}
              lastName={lastName}
            />
          </div>

          {canEdit && (
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link href={`/project/${project.slug}/edit`} className="link flex min-h-11 items-center">
                Edit project
              </Link>
              {isAdmin && (
                <>
                  <Link href={`/admin/merge?a=${project.id}`} className="link flex min-h-11 items-center">
                    Merge duplicate
                  </Link>
                  <RemoveProject project={project} label="Remove project" />
                </>
              )}
            </div>
          )}

          {ratings.items.length > 0 && (
            <section aria-labelledby="reviews" className="mt-10">
              <h2 id="reviews" className="billing mb-4 scroll-mt-6 text-3xl">
                Ratings and reviews
              </h2>
              <ReviewList ratings={ratings.items} canRemove={isAdmin} />
              <Pagination
                page={page}
                total={ratings.total}
                size={RATINGS_PAGE_SIZE}
                href={(next) =>
                  `${withParams(`/project/${project.slug}`, { page: next > 1 ? next : undefined })}#reviews`
                }
              />
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
