import Link from "next/link";
import type { ReactNode } from "react";
import { releaseYear, starLabel, toStars } from "@/lib/format";
import type { ProjectCard } from "@/lib/types";
import { Poster } from "./poster";
import { Star, Stars } from "./stars";

type WallProject = ProjectCard & { score?: number };

function CommunityRating({ project }: { project: WallProject }) {
  if (project.average_rating === null) return <span>Not rated</span>;
  const average = project.average_rating.toFixed(1);
  return (
    <span className="inline-flex items-center gap-1 text-ink">
      <Star fill={1} className="size-3.5" />
      <span aria-hidden="true">{average}</span>
      <span className="sr-only">Average rating {average} out of 5</span>
    </span>
  );
}

/**
 * The poster grid. `feature` doubles the size of the first poster, once there
 * are enough projects for that to look deliberate.
 */
export function PosterWall({
  projects,
  feature = false,
  action,
}: {
  projects: WallProject[];
  feature?: boolean;
  action?: (project: WallProject) => ReactNode;
}) {
  const hasFeature = feature && projects.length >= 7;
  return (
    <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {projects.map((project, index) => {
        const big = hasFeature && index === 0;
        return (
          <li key={project.id} className={`flex flex-col bg-panel ${big ? "col-span-2 row-span-2" : ""}`}>
            <Link
              href={`/project/${project.slug}`}
              className="group flex grow flex-col focus-visible:z-10 focus-visible:outline-offset-0"
            >
              <span className={`relative block overflow-hidden ${big ? "aspect-2/3 grow sm:aspect-auto" : "aspect-2/3"}`}>
                <Poster
                  path={project.poster_path}
                  alt=""
                  priority={index < 6}
                  sizes={
                    big
                      ? "(min-width: 80rem) 28rem, (min-width: 64rem) 40vw, (min-width: 40rem) 60vw, 100vw"
                      : "(min-width: 80rem) 14rem, (min-width: 64rem) 20vw, (min-width: 40rem) 33vw, 50vw"
                  }
                  className="absolute inset-0 size-full"
                />
              </span>
              <span className="flex min-h-19 flex-col justify-between gap-1 px-3 py-2.5 group-hover:bg-raised">
                <span className={big ? "billing text-3xl" : "line-clamp-2 leading-tight font-semibold"}>
                  {project.title}
                </span>
                <span className="flex items-center justify-between gap-2 text-sm text-muted">
                  <span>{releaseYear(project.release_date)}</span>
                  {project.score === undefined ? (
                    <CommunityRating project={project} />
                  ) : (
                    <Stars
                      stars={toStars(project.score)}
                      label={`Rated ${starLabel(toStars(project.score))}`}
                      size="size-3.5"
                    />
                  )}
                </span>
              </span>
            </Link>
            {action?.(project)}
          </li>
        );
      })}
    </ul>
  );
}
