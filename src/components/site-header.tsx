import Link from "next/link";
import type { Viewer } from "@/lib/types";
import { AccountMenu } from "./account-menu";
import { LogoMark } from "./logo";
import { SearchBox } from "./search-box";

export function SiteHeader({ viewer }: { viewer: Viewer | null }) {
  return (
    <header className="page relative z-10 flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <Link href="/" className="flex min-h-11 items-center gap-2.5 text-2xl">
        <LogoMark className="h-7" />
        <span className="billing">Blockframe</span>
      </Link>
      <div className="order-last w-full md:order-none md:mx-auto md:w-full md:max-w-md md:flex-1">
        <SearchBox />
      </div>
      <nav aria-label="Main" className="ml-auto flex items-center gap-2 md:ml-0">
        {viewer ? (
          <>
            <Link href="/submit" className="btn btn-main">
              Submit
            </Link>
            <AccountMenu username={viewer.username} isAdmin={viewer.role === "admin"} />
          </>
        ) : (
          <>
            <Link href="/login" className="btn px-3 hover:text-lilac-bright">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-main">
              Sign up
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
