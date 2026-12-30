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

async function setBlocked(id: string, blocked: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_blocked", { p_user_id: id, p_blocked: blocked });
  return error;
}

/** Removes a project and, if the box is ticked, blocks whoever submitted it. */
export async function removeProject(id: string, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That project doesn't exist." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .select("poster_path, submitted_by");
  if (error) return failed("The project couldn't be removed.", error);
  await deletePosters(data.map((row) => row.poster_path));

  const submitter = data[0]?.submitted_by;
  if (form.get("block") === "on" && submitter) {
    const blockError = await setBlocked(submitter, true);
    if (blockError) {
      revalidatePath("/", "layout");
      return failed("The project was removed, but the visitor couldn't be blocked.", blockError);
    }
  }
  return done();
}

/** Removes one rating and its review and, if the box is ticked, blocks whoever wrote it. */
export async function removeRating(id: string, form: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That rating doesn't exist." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_remove_rating", {
    p_rating_id: id,
    p_block: form.get("block") === "on",
  });
  return error ? failed("The rating couldn't be removed.", error) : done();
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

export async function blockVisitor(id: string, blocked: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That visitor doesn't exist." };
  const error = await setBlocked(id, blocked);
  return error ? failed("The visitor couldn't be changed.", error) : done();
}

/** Blocks a visitor and removes everything they submitted and rated. */
export async function removeVisitor(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "That visitor doesn't exist." };
  // Blocking comes first, so they can't add more while this runs.
  const blockError = await setBlocked(id, true);
  if (blockError) return failed("The visitor couldn't be blocked.", blockError);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("submitted_by", id)
    .select("poster_path");
  if (error) return failed("Their projects couldn't be removed.", error);
  await deletePosters(data.map((row) => row.poster_path));

  // Their ratings go with the visitor record. The block on their network stays.
  const { error: deleteError } = await createAdminClient().auth.admin.deleteUser(id);
  return deleteError ? failed("Their ratings couldn't be removed.", deleteError) : done();
}
