import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import Link from "next/link";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { UserMenu } from "@/components/UserMenu";
import "./globals.css";

export const metadata: Metadata = {
  title: "Asset Lens: clean lists from messy IT spreadsheets",
  description: "Upload any asset spreadsheet and review every laptop, desktop and server in one clear table.",
};
export const viewport: Viewport = { themeColor: "#f5f6f4" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <a href="#main" className="button sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
          Skip to content
        </a>
        <Providers>
          <header className="border-b border-line bg-surface">
            <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-5 sm:px-8">
              <Link href="/" className="flex min-h-11 items-center gap-2.5 text-lg font-semibold tracking-tight">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  className="text-accent"
                  aria-hidden="true"
                >
                  <path d="M3 5h11M3 12h6M3 19h4" strokeLinecap="round" />
                  <circle cx="15.5" cy="14.5" r="4.5" />
                  <path d="m19 18 2.5 2.5" strokeLinecap="round" />
                </svg>
                Asset Lens
              </Link>
              <UserMenu />
            </div>
          </header>
          <main id="main" className="mx-auto max-w-[1400px] px-5 sm:px-8">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
