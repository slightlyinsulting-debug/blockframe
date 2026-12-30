import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteUser, updateUser } from "@/actions/admin";
import { AdminSearch } from "@/components/admin-search";
import { ConfirmButton } from "@/components/confirm-button";
import { Pagination, withParams } from "@/components/nav-tabs";
import { getViewer, listUsers, parsePage } from "@/lib/data";
import { formatDate, plural } from "@/lib/format";
import type { AdminUser } from "@/lib/types";

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") notFound();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const page = parsePage(params.page);
  const { items, total } = await listUsers(query, page);

  return (
    <>
      <AdminSearch action="/admin/users" label="Find an account by username or email" query={query} />
      <p className="mt-6 mb-2 text-sm text-muted">
        {total ? `${plural(total, "account")}, newest first` : "No accounts found."}
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-semibold">
                <Link href={`/u/${user.username}`} className="hover:text-lilac-bright">
                  {user.username}
                </Link>
                {user.role === "admin" && <span className="ml-2 bg-lilac px-1.5 text-sm text-stage">Admin</span>}
                {user.suspended && <span className="ml-2 bg-danger px-1.5 text-sm text-stage">Suspended</span>}
              </p>
              <p className="text-sm break-words text-muted">
                {user.email}
                <br />
                Joined {formatDate(user.created_at)}. {plural(user.project_count, "submission")},{" "}
                {plural(user.rating_count, "rating")}.
              </p>
            </div>
            {user.id === viewer.id ? <p className="text-sm text-muted">This is you</p> : <UserActions user={user} />}
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        total={total}
        size={50}
        href={(next) => withParams("/admin/users", { q: query, page: next > 1 ? next : undefined })}
      />
    </>
  );
}

function UserActions({ user }: { user: AdminUser }) {
  const isAdmin = user.role === "admin";
  return (
    <div className="flex flex-wrap items-center gap-x-5">
      <ConfirmButton
        label={isAdmin ? "Remove admin" : "Make admin"}
        title={isAdmin ? `Remove admin access from ${user.username}?` : `Make ${user.username} an admin?`}
        confirmLabel={isAdmin ? "Remove admin" : "Make admin"}
        action={updateUser.bind(null, user.id, { role: isAdmin ? "member" : "admin" })}
      >
        <p>
          {isAdmin
            ? "They'll go back to being a regular member."
            : "They'll be able to edit and remove any project, and manage every account, including yours."}
        </p>
      </ConfirmButton>
      <ConfirmButton
        label={user.suspended ? "Unsuspend" : "Suspend"}
        title={`${user.suspended ? "Unsuspend" : "Suspend"} ${user.username}?`}
        confirmLabel={user.suspended ? "Unsuspend" : "Suspend"}
        action={updateUser.bind(null, user.id, { suspended: !user.suspended })}
      >
        <p>
          {user.suspended
            ? "They'll be able to submit and rate again."
            : "They won't be able to submit, edit or rate. Their existing projects and ratings stay."}
        </p>
      </ConfirmButton>
      <ConfirmButton
        label="Delete"
        title={`Delete ${user.username}'s account?`}
        confirmLabel="Delete account"
        danger
        action={deleteUser.bind(null, user.id)}
      >
        <p>Their {plural(user.rating_count, "rating")} will be deleted too. This can&apos;t be undone.</p>
        {user.project_count > 0 && (
          <label className="flex min-h-11 items-center gap-3 text-ink">
            <input type="checkbox" name="projects" className="size-5 accent-lilac" />
            Also remove the {plural(user.project_count, "project")} they submitted
          </label>
        )}
      </ConfirmButton>
    </div>
  );
}
