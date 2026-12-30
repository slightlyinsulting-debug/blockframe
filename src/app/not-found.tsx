import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page py-16">
      <h1 className="billing text-6xl">This page doesn&apos;t exist</h1>
      <p className="mt-4 text-lg text-muted">The link may be wrong, or the project may have been removed.</p>
      <Link href="/" className="btn btn-main mt-8">
        Browse projects
      </Link>
    </div>
  );
}
