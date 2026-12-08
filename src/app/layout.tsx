import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import Logo from "@/components/Logo";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://iblox-repoatlas.vercel.app";
const TITLE = "RepoAtlas: see how any codebase fits together";
const DESC = "Paste a GitHub link or drop a zip and get an interactive map of every file and import in seconds. Find the files everything depends on, dead code and circular imports. Free, no sign-up.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · RepoAtlas" },
  description: DESC,
  applicationName: "RepoAtlas",
  authors: [{ name: "Abiola Oluyole (IBlox)" }],
  creator: "IBlox",
  keywords: ["codebase map", "dependency graph", "code visualization", "import graph", "dead code finder", "circular dependency", "GitHub repo visualizer", "developer tools", "onboarding", "code architecture"],
  openGraph: { type: "website", siteName: "RepoAtlas", url: SITE, title: TITLE, description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#05070a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col dots">
        <header className="sticky top-0 z-40 border-b border-[#121821] bg-[#05070a]/80 backdrop-blur-xl">
          <div className="mx-auto max-w-7xl px-5 lg:px-8 h-16 flex items-center justify-between">
            <Link href="/" aria-label="RepoAtlas home"><Logo /></Link>
            <nav className="flex items-center gap-1 sm:gap-6 text-sm font-medium text-muted">
              <Link href="/#how" className="hidden sm:inline hover:text-text">How it works</Link>
              <Link href="/#examples" className="hidden sm:inline hover:text-text">Examples</Link>
              <Link href="/" className="btn btn-ghost btn-sm">Map a repo</Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[#121821] mt-10">
          <div className="mx-auto max-w-7xl px-5 lg:px-8 py-10 flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-sm text-muted">
            <div className="flex items-center gap-3"><Logo /></div>
            <p>Built by Abiola Oluyole · IBlox · Next.js, Supabase, React Flow</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
