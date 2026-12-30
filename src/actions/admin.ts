"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/data";
import { deletePosters } from "@/lib/posters";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { isUuid } from "@/lib/validation";

// Hiding the dashboard isn't protection, because anyone can call a server
// action directly. So each one checks first, and the database checks again.
async function requireAdmin() {
  const viewer = await getViewer();
  if (viewer?.role !== "admin" || viewer.suspended) throw new Error("Administrator access is required.");
  return viewer;
}

function failed(what: string, error: { code?: string; message: string }): ActionResult {
  if (error.code === "P0001") return { error: error.message };
  console.error(what, error);
  return { error: `${what} Try again in a moment.` };
}

const done = (): ActionResult => {
  revalidatePath("/", "layout");
  return {};
};

export async function removeProject(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That project doesn't exist." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").delete().eq("id", id).select("poster_path");
  if (error) return failed("The project couldn't be removed.", error);
  await deletePosters(data.map((row) => row.poster_path));
  return done();
}

export async function mergeProjects(keepId: string, duplicateId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(keepId) || !isUuid(duplicateId)) return { error: "Choose two projects to merge." };
  const supabase = await createClient();
  const { data: poster, error } = await supabase.rpc("admin_merge_projects", {
    p_keep: keepId,
    p_duplicate: duplicateId,
  });
  if (error) return failed("The projects couldn't be merged.", error);
  if (poster) await deletePosters([poster]);
  const { data } = await supabase.from("projects").select("slug").eq("id", keepId).single();
  revalidatePath("/", "layout");
  redirect(data ? `/project/${data.slug}` : "/admin");
}

export async function updateUser(
  id: string,
  change: { role?: "member" | "admin"; suspended?: boolean },
): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That account doesn't exist." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_user", {
    p_user_id: id,
    p_role: change.role ?? null,
    p_suspended: change.suspended ?? null,
  });
  return error ? failed("The account couldn't be changed.", error) : done();
}

/** Deletes an account and its ratings. Its projects stay unless the box is ticked. */
export async function deleteUser(id: string, form: FormData): Promise<ActionResult> {
  const viewer = await requireAdmin();
  if (!isUuid(id)) return { error: "That account doesn't exist." };
  if (id === viewer.id) return { error: "You can't delete your own account here." };

  if (form.get("projects") === "on") {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("submitted_by", id)
      .select("poster_path");
    if (error) return failed("Their projects couldn't be removed.", error);
    await deletePosters(data.map((row) => row.poster_path));
  }
  const { error } = await createAdminClient().auth.admin.deleteUser(id);
  return error ? failed("The account couldn't be deleted.", error) : done();
}
