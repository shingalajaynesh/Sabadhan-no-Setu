import type { Metadata, Viewport } from "next";
import { Anek_Gujarati, Noto_Serif_Gujarati } from "next/font/google";
import { EVENT } from "@/lib/event";
import "./globals.css";

// Noto Serif Gujarati: a print-style Gujarati serif for headings, like a newspaper or a printed invitation.
// Anek Gujarati (Ek Type): the Gujarati of modern signage, for text and UI.
// Headings use one weight (700) so only one small file per script downloads.
const heading = Noto_Serif_Gujarati({ subsets: ["gujarati", "latin"], weight: "700", variable: "--font-heading" });
const body = Anek_Gujarati({ subsets: ["gujarati", "latin"], variable: "--font-body" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: `${EVENT.nameGu} · ૧૭ ડીસેમ્બર, ઇન્ડોર સ્ટેડિયમ સુરત`,
  description: `${EVENT.nameEn} with ${EVENT.speakerEn}. ${EVENT.dateEn}, ${EVENT.timeEn}, ${EVENT.venueEn}. Free entry, registration required.`,
  openGraph: {
    title: `${EVENT.nameGu} · ૧૭ ડીસેમ્બર, ઇન્ડોર સ્ટેડિયમ સુરત`,
    description: `${EVENT.speakerEn}. ${EVENT.timeEn}, ${EVENT.venueEn}. Free entry, registration required.`,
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
