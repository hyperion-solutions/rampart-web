import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/app/_components/session-provider";
import { UserMenu } from "@/app/_components/user-menu";
import { site } from "@/shared/config/site";
import { fontVariables } from "@/shared/fonts";
import { SiteFooter } from "@/shared/ui/site-footer";
import { SiteHeader } from "@/shared/ui/site-header";

export const metadata: Metadata = {
  title: "Rampart | 1-45 Defence Irons",
  description: "Rampart is an Old School RuneScape clan for 1-45 Defence ironmen. Stats, members and weekly gains.",
  metadataBase: new URL(site.url),
  openGraph: {
    title: "Rampart | 1-45 Defence Irons",
    description: "An Old School RuneScape clan for 1-45 Defence ironmen. PvM, PvP, raids, bingo. You name it, we do it.",
    url: "/",
    siteName: "Rampart",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="pixel-btn sr-only bg-rune text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
        >
          Skip to content
        </a>
        <SessionProvider>
          <SiteHeader actions={<UserMenu />} />
          <main id="main" tabIndex={-1} className="outline-none mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
          <SiteFooter />
        </SessionProvider>
      </body>
    </html>
  );
}
