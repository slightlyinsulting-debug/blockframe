"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProjectById, getViewer } from "@/lib/data";
import { deletePosters, PosterError, savePoster } from "@/lib/posters";
import { createClient } from "@/lib/supabase/server";
import { isUuid, validateProject, type ProjectField } from "@/lib/validation";

export type SaveResult = {
  /** The browser has no visitor ID yet, or its old one was removed. */
  needsVisitor?: boolean;
  error?: string;
  errors?: Partial<Record<ProjectField, string>>;
  /** The page of the project that already exists, if this one is a duplicate. */
  duplicate?: string;
};

type Failure = { code?: string; message: string; details?: string | null };

// The database writes its own messages for problems people can fix.
function explain(error: Failure): SaveResult {
  if (error.code === "P0001") {
    const slug = error.details?.match(/^duplicate:(.+)$/)?.[1];
    return { error: error.message, duplicate: slug && `/project/${slug}` };
  }
  if (error.code === "23505") return { error: "This project is already on Blockframe." };
  console.error("Could not save project:", error);
  return { error: "The project couldn't be saved. Try again in a moment." };
}

/** Submits a new project, or saves changes if the form includes an id. */
export async function saveProject(form: FormData): Promise<SaveResult> {
  const viewer = await getViewer();
  if (!viewer) return { needsVisitor: true };
  // People never see this field, so only a simple bot would fill it in.
  if (form.get("nickname")) return { error: "The project couldn't be saved." };

  const id = form.get("id");
  const existing = isUuid(id) ? await getProjectById(id) : null;
  if (id && !existing) return { error: "This project no longer exists." };
  if (existing && existing.submitted_by !== viewer.id && viewer.role !== "admin") {
    return { error: "You can only edit projects you submitted from this browser." };
  }

  const { values, errors } = validateProject(form);
  const upload = form.get("poster");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  if (!file && !existing) errors.poster = "Choose a poster image.";
  if (Object.keys(errors).length) return { errors };

  const supabase = await createClient();
  const { error: refused } = await supabase.rpc("check_submission", {
    p_title: values.title,
    p_url: values.url,
    p_release_date: values.release_date,
    p_project_id: existing?.id ?? null,
  });
  if (refused) return explain(refused);

  let newPoster: string | undefined;
  if (file) {
    try {
      newPoster = await savePoster(file, viewer.id);
    } catch (error) {
      if (error instanceof PosterError) return { errors: { poster: error.message } };
      console.error(error);
      return { errors: { poster: "The poster couldn't be uploaded. Try again in a moment." } };
    }
  }

  const row = newPoster ? { ...values, poster_path: newPoster } : values;
  const { data, error } = existing
    ? await supabase.from("projects").update(row).eq("id", existing.id).select("slug").maybeSingle()
    : await supabase.from("projects").insert(row).select("slug").maybeSingle();

  if (error || !data) {
    if (newPoster) await deletePosters([newPoster]);
    return error ? explain(error) : { error: "You can only edit projects you submitted from this browser." };
  }
  if (existing && newPoster) await deletePosters([existing.poster_path]);

  revalidatePath("/", "layout");
  redirect(`/project/${data.slug}`);
}

export type RateResult =
  | { ok: true; average: number | null; count: number; needsVisitor?: undefined }
  | { ok: false; error: string; needsVisitor?: boolean };

/** Saves a score from 1 (half a star) to 10 (five stars). Null removes it. */
export async function rateProject(projectId: string, score: number | null): Promise<RateResult> {
  const valid = score === null || (Number.isInteger(score) && score >= 1 && score <= 10);
  if (!isUuid(projectId) || !valid) return { ok: false, error: "That rating isn't valid." };
  if (!(await getViewer())) return { ok: false, needsVisitor: true, error: "Your rating wasn't saved. Try again." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("rate_project", { p_project_id: projectId, p_score: score })
    .maybeSingle<{ average_rating: number | null; rating_count: number }>();
  if (error || !data) {
    if (error && error.code !== "P0001") console.error("Could not save rating:", error);
    return {
      ok: false,
      error: error?.code === "P0001" ? error.message : "Your rating wasn't saved. Try again.",
    };
  }
  return { ok: true, average: data.average_rating, count: data.rating_count };
}
