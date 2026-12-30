import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProjectForm } from "@/components/project-form";
import { getProject, getViewer } from "@/lib/data";
import { latestRelease } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit project", robots: { index: false } };

export default async function EditProjectPage({ params }: PageProps<"/project/[slug]/edit">) {
  const { slug } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=/project/${slug}/edit`);
  const project = await getProject(slug);
  if (!project || (project.submitted_by !== viewer.id && viewer.role !== "admin")) notFound();

  return (
    <div className="page max-w-5xl pt-6 md:pt-10">
      <h1 className="billing mb-8 text-5xl">Edit project</h1>
      <ProjectForm project={project} latestRelease={latestRelease()} />
    </div>
  );
}
