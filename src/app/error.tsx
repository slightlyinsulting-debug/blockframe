"use client";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="page py-16">
      <h1 className="billing text-6xl">This page didn&apos;t load</h1>
      <p className="mt-4 text-lg text-muted">The connection to the database failed. It usually comes back in a moment.</p>
      <button onClick={() => retry()} className="btn btn-main mt-8">
        Try again
      </button>
    </div>
  );
}
