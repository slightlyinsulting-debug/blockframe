import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SetupNotice } from "@/components/setup-notice";
import { SiteHeader } from "@/components/site-header";
import { getViewer } from "@/lib/data";
import { isConfigured, siteUrl } from "@/lib/env";
import "./globals.css";

const description = "Discover, watch and rate Minecraft machinima.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Blockframe: Discover. Watch. Rate.", template: "%s | Blockframe" },
  description,
  openGraph: { siteName: "Blockframe", type: "website", description },
};

export const viewport: Viewport = { themeColor: "#15111c", colorScheme: "dark" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const viewer = await getViewer();
  return (
    <html lang="en">
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <a href="#main" className="btn btn-main sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2">
          Skip to content
        </a>
        {isConfigured && <SiteHeader viewer={viewer} />}
        <main id="main" className="grow">
          {isConfigured ? children : <SetupNotice step="keys" />}
        </main>
        <footer className="page mt-20 pb-10 text-sm text-muted">
          <p className="max-w-xl">
            Blockframe is made by fans. It isn&apos;t an official Minecraft product, and it isn&apos;t approved by or
            associated with Mojang or Microsoft.
          </p>
          <p className="mt-3">
            <Link href="/login" className="link">
              Admin
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
