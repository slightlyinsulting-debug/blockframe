/** Shown until the site is connected to a working Supabase project. */
export function SetupNotice({ step }: { step: "keys" | "database" }) {
  return (
    <div className="page max-w-2xl py-20">
      <h1 className="billing text-5xl">Finish setting up Blockframe</h1>
      <p className="mt-5 text-lg text-muted">
        {step === "keys" ? (
          <>
            The site is running, but it isn&apos;t connected to Supabase yet. Add the environment variables listed in{" "}
            <code className="text-ink">.env.example</code>, then redeploy.
          </>
        ) : (
          <>
            Supabase is connected, but the database is empty. Run the file in{" "}
            <code className="text-ink">supabase/migrations</code> in the Supabase SQL Editor, then reload this page.
          </>
        )}
      </p>
      <p className="mt-4 text-lg text-muted">
        The full steps are in <code className="text-ink">docs/SETUP.md</code>.
      </p>
    </div>
  );
}
