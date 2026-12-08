import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, Outfit } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import { Suspense } from "react";
import { HeaderBar, SiteHeader } from "@/components/SiteHeader";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Three families, each with one job: a light geometric sans for headings and controls, a
// plain grotesk for reading, a mono for clock times and the few small labels.
const display = Outfit({ variable: "--font-display", subsets: ["latin"] });
const text = Hanken_Grotesk({ variable: "--font-text", subsets: ["latin"] });
const mono = IBM_Plex_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: your seven nights`, template: `%s · ${BRAND.name}` },
  description: `A work sample: a quiz that turns one customer's answers into a personal 7-night plan. ${BRAND.footer}`,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body>
        {/* The header reads the address, which a page with an id in it only knows at request
            time: until then the plain bar stands in. */}
        <Suspense fallback={<HeaderBar />}>
          <SiteHeader />
        </Suspense>
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
