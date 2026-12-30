"use client";

import Link from "next/link";
import { useRef } from "react";
import { logOut } from "@/actions/auth";

export function AdminMenu() {
  const menu = useRef<HTMLDivElement>(null);
  const item = "flex min-h-11 w-full items-center px-4 text-left hover:bg-line";
  const close = () => menu.current?.hidePopover();
  return (
    <>
      <button type="button" popoverTarget="account-menu" className="btn btn-quiet px-3.5">
        Admin
        <svg viewBox="0 0 10 6" className="w-2.5 shrink-0" aria-hidden="true">
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      <div
        ref={menu}
        id="account-menu"
        popover="auto"
        className="fixed inset-auto top-16 right-4 m-0 w-56 bg-raised py-1 text-ink shadow-2xl shadow-black/60 md:right-[max(2rem,calc((100vw-84rem)/2+2rem))]"
      >
        <Link href="/admin" onClick={close} className={item}>
          Admin dashboard
        </Link>
        <Link href="/account/password" onClick={close} className={item}>
          Change password
        </Link>
        <form action={logOut}>
          <button className={item}>Log out</button>
        </form>
      </div>
    </>
  );
}
