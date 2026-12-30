import type { Metadata } from "next";
import { ProjectForm } from "@/components/project-form";
import { getViewer } from "@/lib/data";
import { latestRelease } from "@/lib/validation";

export const metadata: Metadata = { title: "Submit a project" };

export default async function SubmitPage() {
  const viewer = await getViewer();
  return (
    <div className="page max-w-5xl pt-6 md:pt-10">
      <h1 className="billing text-5xl">Submit a project</h1>
      {viewer?.suspended ? (
        <p className="mt-4 text-lg text-muted">You can&apos;t submit projects, because you&apos;ve been blocked.</p>
      ) : (
        <>
          <p className="mt-4 mb-10 max-w-[60ch] text-lg text-muted">
            Add a machinima made in Minecraft, whether it&apos;s yours or someone else&apos;s. You don&apos;t need an
            account, and its page goes live as soon as you submit.
          </p>
          <ProjectForm latestRelease={latestRelease()} />
        </>
      )}
    </div>
  );
}
