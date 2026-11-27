import type { Metadata, Viewport } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const site = process.env.NEXT_PUBLIC_SITE_URL || "https://gigorbust.github.io";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/dog-density";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Dog Density",
    template: "%s · Dog Density",
  },
  description:
    "See how many dogs and kids are at a park right now. Counts stay neutral; you pick what a good park looks like.",
  applicationName: "Dog Density",
  manifest: `${basePath}/manifest.webmanifest`,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Dog Density",
  },
  openGraph: {
    title: "Dog Density",
    description: "Live dog and kid counts at parks, ranked for what you want.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dog Density",
    description: "Live dog and kid counts at parks, ranked for what you want.",
  },
};

export const viewport: Viewport = {
  themeColor: "#12100c",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable}`}>
      <body>
        <RegisterSW />
        <main className="shell">{children}</main>
      </body>
    </html>
  );
}
