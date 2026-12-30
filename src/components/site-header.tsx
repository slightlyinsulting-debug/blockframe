import Link from "next/link";
import type { Viewer } from "@/lib/types";
import { AdminMenu } from "./account-menu";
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
      <nav aria-label="Main" className="ml-auto flex items-center gap-1 md:ml-0 md:gap-2">
        <Link href="/yours" className="btn px-2.5 hover:text-lilac-bright">
          <span className="max-sm:hidden">Your projects</span>
          <span className="sm:hidden">Yours</span>
        </Link>
        <Link href="/submit" className="btn btn-main px-3.5 md:px-4.5">
          Submit
        </Link>
        {viewer?.role === "admin" && <AdminMenu />}
      </nav>
    </header>
  );
}
