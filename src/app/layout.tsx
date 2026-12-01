import type { Metadata, Viewport } from "next";
import { Mukta_Vaani, Rasa } from "next/font/google";
import { EVENT } from "@/lib/event";
import "./globals.css";

// Rasa (Rosetta Type): Gujarati + Latin serif for headings. Mukta Vaani (Ek Type): Gujarati + Latin sans for text.
const heading = Rasa({ subsets: ["gujarati", "latin"], weight: ["500", "600", "700"], variable: "--font-heading" });
const body = Mukta_Vaani({ subsets: ["gujarati", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: `${EVENT.nameGu} · ${EVENT.nameEn} | Free Registration`,
  description: `${EVENT.nameEn} with ${EVENT.speakerEn}. ${EVENT.dateEn}, ${EVENT.timeEn}, ${EVENT.venueEn}. Free entry, registration required.`,
  openGraph: {
    title: `${EVENT.nameGu} · ${EVENT.dateEn}`,
    description: `${EVENT.speakerEn} · ${EVENT.venueEn} · Free registration`,
    images: ["/brand/poster.jpg"],
  },
  icons: { icon: "/brand/yuva-sanskruti-trust.png" },
};

export const viewport: Viewport = {
  themeColor: "#0D3B42",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="gu" className={`${heading.variable} ${body.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
