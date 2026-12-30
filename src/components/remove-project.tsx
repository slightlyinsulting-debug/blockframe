import { removeProject } from "@/actions/admin";
import { plural } from "@/lib/format";
import type { ProjectCard } from "@/lib/types";
import { ConfirmButton } from "./confirm-button";

/** For the administrator only. */
export function RemoveProject({ project, label }: { project: ProjectCard; label: string }) {
  return (
    <ConfirmButton
      label={label}
      title={`Remove “${project.title}”?`}
      confirmLabel="Remove project"
      danger
      action={removeProject.bind(null, project.id)}
    >
      <p>This deletes the page and its {plural(project.rating_count, "rating")}. It can&apos;t be undone.</p>
      <label className="flex min-h-11 items-center gap-3 text-ink">
        <input type="checkbox" name="block" className="size-5 shrink-0 accent-lilac" />
        Also block whoever submitted it
      </label>
    </ConfirmButton>
  );
}
