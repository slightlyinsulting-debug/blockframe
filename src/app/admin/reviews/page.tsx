import Link from "next/link";
import { notFound } from "next/navigation";
import { Pagination, withParams } from "@/components/nav-tabs";
import { ReviewList } from "@/components/review-list";
import { getViewer, listLatestRatings, parsePage } from "@/lib/data";
import { plural } from "@/lib/format";

export default async function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  if ((await getViewer())?.role !== "admin") notFound();
  const page = parsePage((await searchParams).page);
  const { items, total } = await listLatestRatings(page);

  return (
    <div className="max-w-3xl">
      <p className="mb-2 text-sm text-muted">
        {total ? `${plural(total, "rating")}, latest first` : "Nobody has rated anything yet."}
      </p>
      {items.length > 0 && (
        <ReviewList
          ratings={items}
          canRemove
          extra={(rating) => (
            <p className="mb-1 text-sm">
              <Link href={`/project/${rating.project_slug}`} className="link">
                {rating.project_title}
              </Link>
            </p>
          )}
        />
      )}
      <Pagination
        page={page}
        total={total}
        size={50}
        href={(next) => withParams("/admin/reviews", { page: next > 1 ? next : undefined })}
      />
    </div>
  );
}
