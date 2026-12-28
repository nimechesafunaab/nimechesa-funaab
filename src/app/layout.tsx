import type { Metadata } from "next";
import { Archivo, Poppins } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: "400",
});

// Display face for the site: the width axis gives the wide, machined headline style.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "NiMechESa FUNAAB | Mechanical Engineering Students' Association",
    template: "%s | NiMechESa FUNAAB",
  },
  description:
    "Official website of NiMechESa FUNAAB, the Nigerian Mechanical Engineering Students' Association at the Federal University of Agriculture, Abeokuta. Meet our lecturers and alumni, explore final-year projects, discover departmental activities, and stay connected with the Mechanical Engineering community.",
  applicationName: "NiMechESa FUNAAB",
  icons: {
    icon: "/logo.jpeg",
    shortcut: "/logo.jpeg",
    apple: "/logo.jpeg",
  },
  keywords: [
    "NiMechESa FUNAAB",
    "NiMechESa",
    "Mechanical Engineering FUNAAB",
    "Mechanical Engineering Students Association",
    "FUNAAB Mechanical Engineering",
    "Federal University of Agriculture Abeokuta",
    "FUNAAB engineering students",
    "FUNAAB lecturers",
    "FUNAAB alumni",
    "Mechanical Engineering projects",
  ],
  authors: [
    {
      name: "NiMechESa FUNAAB",
    },
  ],
  creator: "NiMechESa FUNAAB",
  publisher: "NiMechESa FUNAAB",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: "NiMechESa FUNAAB",
    title: "NiMechESa FUNAAB | Mechanical Engineering Students' Association",
    description:
      "Official website of NiMechESa FUNAAB, the Nigerian Mechanical Engineering Students' Association at the Federal University of Agriculture, Abeokuta. Meet our lecturers and alumni, explore final-year projects, discover departmental activities, and stay connected with the Mechanical Engineering community.",
    // "Explore the Mechanical Engineering community at FUNAAB. Meet lecturers and alumni, discover student projects, and stay updated with departmental activities.",
    images: [
      {
        url: "/logo.jpeg",
        width: 1200,
        height: 630,
        alt: "NiMechESa FUNAAB - Mechanical Engineering Students' Association",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NiMechESa FUNAAB | Mechanical Engineering Students' Association",
    description:
      "The home of Mechanical Engineering students at FUNAAB. Explore projects, meet our community, and stay connected.",
    images: ["/logo.jpeg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "education",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${archivo.variable} h-full antialiased`}
      suppressHydrationWarning // the lab sets .dark on <html> before React loads (lib/labTheme.ts)
    >
      <body className="min-h-full flex flex-col">
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
