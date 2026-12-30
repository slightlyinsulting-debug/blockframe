"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { saveProject, type SaveResult } from "@/actions/projects";
import type { Project } from "@/lib/types";
import { EARLIEST_RELEASE, LIMITS, POSTER_TYPES, validateProject } from "@/lib/validation";
import { Field, FormError } from "./form-parts";
import { posterUrl } from "./poster";

/** Shrinks large photos before sending them, so a big original still uploads. */
async function shrinkImage(file: File): Promise<File> {
  if (file.size <= 2.5 * 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("Could not resize the image");
  return new File([blob], "poster.jpg", { type: "image/jpeg" });
}

export function ProjectForm({ project, latestRelease }: { project?: Project; latestRelease: string }) {
  const [result, setResult] = useState<SaveResult>({});
  const [poster, setPoster] = useState<{ file: File; preview: string }>();
  const [length, setLength] = useState(project?.description.length ?? 0);
  const [busy, startSaving] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const errors = result.errors ?? {};

  useEffect(() => () => {
    if (poster) URL.revokeObjectURL(poster.preview);
  }, [poster]);

  function showErrors(next: SaveResult) {
    setResult(next);
    const first = ["poster", "title", "release_date", "description", "url"].find(
      (name) => next.errors?.[name as keyof typeof next.errors],
    );
    if (first) form.current?.querySelector<HTMLElement>(`#${first}`)?.focus();
  }

  function choosePoster(file: File | undefined) {
    if (!file) return;
    if (!POSTER_TYPES.includes(file.type)) {
      setResult({ ...result, errors: { ...errors, poster: "Choose a JPG, PNG or WebP image." } });
      return;
    }
    setPoster({ file, preview: URL.createObjectURL(file) });
    setResult({ ...result, errors: { ...errors, poster: undefined } });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.delete("poster");
    const { errors: found } = validateProject(data);
    if (!poster && !project) found.poster = "Choose a poster image.";
    if (Object.keys(found).length) return showErrors({ errors: found });

    startSaving(async () => {
      try {
        if (poster) data.set("poster", await shrinkImage(poster.file));
      } catch {
        return showErrors({ errors: { poster: "That file couldn't be read as an image. Try a different one." } });
      }
      try {
        // Only comes back if something needs fixing. Otherwise it opens the project's page.
        const { asVisitor } = await import("@/lib/visitor");
        const outcome = await asVisitor(() => saveProject(data));
        if ("problem" in outcome) showErrors({ error: outcome.problem });
        else if (outcome.result) showErrors(outcome.result);
      } catch (error) {
        // Next.js uses a special error to change pages, which must be passed along.
        if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) throw error;
        showErrors({ error: "The project couldn't be sent. Check your connection and try again." });
      }
    });
  }

  const preview = poster?.preview ?? (project && posterUrl(project.poster_path));
  const invalid = (name: keyof typeof errors) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": `${name}-note`,
  });

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-x-12 gap-y-8 md:grid-cols-[17rem_1fr]">
      {project && <input type="hidden" name="id" value={project.id} />}

      <div>
        <Field id="poster" label="Movie poster" error={errors.poster} hint="Portrait images work best. Others are cropped to fit.">
          <label
            htmlFor="poster"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              choosePoster(event.dataTransfer.files[0]);
            }}
            className={`relative flex aspect-2/3 w-full max-w-68 cursor-pointer items-center justify-center overflow-hidden border-2 bg-panel text-center hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-lilac-bright ${
              errors.poster ? "border-danger" : preview ? "border-transparent" : "border-[#756888]"
            }`}
          >
            {preview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Poster preview" className="absolute inset-0 size-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-stage/90 py-2.5 font-semibold">Change poster</span>
              </>
            ) : (
              <span className="px-6">
                <span className="block text-lg font-semibold">Add a poster</span>
                <span className="mt-1 block text-sm text-muted">JPG, PNG or WebP</span>
              </span>
            )}
            <input
              id="poster"
              name="poster"
              type="file"
              accept={POSTER_TYPES.join(",")}
              onChange={(event) => choosePoster(event.target.files?.[0])}
              className="sr-only"
              {...invalid("poster")}
            />
          </label>
        </Field>
      </div>

      <div className="max-w-xl space-y-6">
        <Field id="title" label="Project title" error={errors.title}>
          <input
            id="title"
            name="title"
            defaultValue={project?.title}
            maxLength={LIMITS.title}
            autoComplete="off"
            className="field"
            {...invalid("title")}
          />
        </Field>
        <Field id="release_date" label="Release date" error={errors.release_date}>
          <input
            id="release_date"
            name="release_date"
            type="date"
            defaultValue={project?.release_date}
            min={EARLIEST_RELEASE}
            max={latestRelease}
            className="field max-w-52"
            {...invalid("release_date")}
          />
        </Field>
        <Field
          id="description"
          label="Plot description (optional)"
          error={errors.description}
          hint={`${length} of ${LIMITS.description} characters`}
        >
          <textarea
            id="description"
            name="description"
            defaultValue={project?.description}
            onChange={(event) => setLength(event.target.value.length)}
            maxLength={LIMITS.description}
            rows={5}
            className="field"
            {...invalid("description")}
          />
        </Field>
        <Field id="url" label="Link to the project" error={errors.url} hint="Where people can watch it, such as YouTube.">
          <input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            defaultValue={project?.url}
            maxLength={LIMITS.url}
            autoComplete="off"
            placeholder="https://"
            className="field"
            {...invalid("url")}
          />
        </Field>

        <div className="hidden" aria-hidden="true">
          <label htmlFor="nickname">Leave this empty</label>
          <input id="nickname" name="nickname" tabIndex={-1} autoComplete="off" />
        </div>

        <FormError>
          {result.error && (
            <>
              {result.error}{" "}
              {result.duplicate && (
                <Link href={result.duplicate} className="link">
                  See the existing project
                </Link>
              )}
            </>
          )}
        </FormError>
        <button disabled={busy} className="btn btn-main w-full sm:w-auto">
          {project ? (busy ? "Saving…" : "Save changes") : busy ? "Submitting…" : "Submit project"}
        </button>
      </div>
    </form>
  );
}
