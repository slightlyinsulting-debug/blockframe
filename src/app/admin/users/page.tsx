import { notFound } from "next/navigation";
import { blockVisitor, removeVisitor } from "@/actions/admin";
import { ConfirmButton } from "@/components/confirm-button";
import { LocalDate } from "@/components/local-date";
import { Pagination, withParams } from "@/components/nav-tabs";
import { getViewer, listVisitors, parsePage } from "@/lib/data";
import { plural } from "@/lib/format";
import type { Visitor } from "@/lib/types";

export default async function AdminVisitorsPage({ searchParams }: PageProps<"/admin/users">) {
  if ((await getViewer())?.role !== "admin") notFound();
  const page = parsePage((await searchParams).page);
  const { items, total } = await listVisitors(page);

  return (
    <>
      <p className="max-w-[65ch] text-muted">
        Everyone who has submitted or rated something. Visitors are anonymous, so each one is really a browser. Blocking
        one also blocks their internet connection for 30 days.
      </p>
      <p className="mt-6 mb-2 text-sm text-muted">{total ? `${plural(total, "visitor")}, newest first` : "No visitors yet."}</p>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((visitor) => (
          <li key={visitor.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-semibold">
                {visitor.name}
                {visitor.blocked && <span className="ml-2 bg-danger px-1.5 text-sm text-stage">Blocked</span>}
              </p>
              <p className="text-sm text-muted">
                First seen <LocalDate value={visitor.first_seen} />. {plural(visitor.project_count, "submission")},{" "}
                {plural(visitor.rating_count, "rating")}.
                {visitor.same_network > 0 && ` Shares a connection with ${plural(visitor.same_network, "other visitor")}.`}
              </p>
            </div>
            <VisitorActions visitor={visitor} />
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        total={total}
        size={50}
        href={(next) => withParams("/admin/users", { page: next > 1 ? next : undefined })}
      />
    </>
  );
}

function VisitorActions({ visitor }: { visitor: Visitor }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5">
      <ConfirmButton
        label={visitor.blocked ? "Unblock" : "Block"}
        title={`${visitor.blocked ? "Unblock" : "Block"} ${visitor.name}?`}
        confirmLabel={visitor.blocked ? "Unblock" : "Block"}
        action={blockVisitor.bind(null, visitor.id, !visitor.blocked)}
      >
        <p>
          {visitor.blocked
            ? "They'll be able to submit and rate again."
            : "They won't be able to submit, edit or rate. What they've already added stays."}
        </p>
      </ConfirmButton>
      <ConfirmButton
        label="Block and remove everything"
        title={`Remove everything from ${visitor.name}?`}
        confirmLabel="Remove everything"
        danger
        action={removeVisitor.bind(null, visitor.id)}
      >
        <p>
          This deletes their {plural(visitor.project_count, "project")} and {plural(visitor.rating_count, "rating")} and
          blocks their internet connection for 30 days. It can&apos;t be undone.
        </p>
      </ConfirmButton>
    </div>
  );
}
