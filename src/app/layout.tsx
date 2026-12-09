import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import Logo from "@/components/Logo";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://iblox-untangle.vercel.app";
const TITLE = "Untangle: see how any codebase fits together";
const DESC = "Paste a GitHub, GitLab or Bitbucket link, a package name, or drop a zip, and get an interactive map of every file and import in seconds. Find the files everything depends on, dead code and circular imports. Free, no sign-up.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Untangle" },
  description: DESC,
  applicationName: "Untangle",
  authors: [{ name: "Abiola Oluyole (IBlox)" }],
  creator: "IBlox",
  keywords: ["codebase map", "dependency graph", "code visualization", "import graph", "dead code finder", "circular dependency", "GitHub repo visualizer", "developer tools", "onboarding", "code architecture"],
  openGraph: { type: "website", siteName: "Untangle", url: SITE, title: TITLE, description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-screen flex flex-col">
        <header className="sticky top-3 z-40 px-3 sm:px-5">
          <div className="mx-auto max-w-5xl flex items-center justify-between gap-3 rounded-full bg-[linear-gradient(120deg,#16202a_0%,#05080b_60%)] text-white pl-4 sm:pl-5 pr-2 h-14 shadow-[0_18px_36px_-18px_rgba(5,8,11,.7)] border border-white/10">
            <Link href="/" aria-label="Untangle home"><Logo /></Link>
            <nav className="flex items-center gap-1 text-sm font-semibold">
              <Link href="/#features" className="hidden md:inline rounded-full px-4 py-2 text-white/70 hover:text-white hover:bg-white/10">What it shows</Link>
              <Link href="/#report" className="hidden md:inline rounded-full px-4 py-2 text-white/70 hover:text-white hover:bg-white/10">Report</Link>
              <Link href="/#how" className="hidden md:inline rounded-full px-4 py-2 text-white/70 hover:text-white hover:bg-white/10">How it works</Link>
              <Link href="/#examples" className="hidden sm:inline rounded-full px-4 py-2 text-white/70 hover:text-white hover:bg-white/10">Examples</Link>
              <Link href="/" className="btn btn-sm bg-white text-ink hover:bg-cyan ml-1">Map a repo</Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-line/80">
          <div className="mx-auto max-w-7xl px-5 lg:px-8 py-10 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
            <Logo />
            <p className="label !normal-case !tracking-normal !text-[13px]">Built by Abiola Oluyole · IBlox</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
