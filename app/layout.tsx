import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "StackSmart — Coupon Stacks & Live Register Math",
  description: "Bilingual (EN/ES) coupon stacks, live deal discovery, and register-math shopping lists for CVS, Walgreens, Dollar General, H-E-B, Target, and Walmart.",
  appleWebApp: { capable: true, title: "StackSmart", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/apple-touch-icon.png" },
  openGraph: {
    title: "StackSmart — Coupon Stacks & Live Register Math",
    description: "Find live coupon stacks, clip store offers, and track exact register math in the aisle.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "StackSmart — Coupon Stacks & Live Register Math",
    description: "Find live coupon stacks, clip store offers, and track exact register math in the aisle.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f0d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={archivo.variable}>
      <head>
        {/* apply saved dark mode before paint to avoid a white flash */}
        <script dangerouslySetInnerHTML={{ __html: `if(localStorage.getItem("ss-dark")==="true")document.documentElement.classList.add("dark")` }} />
      </head>
      <body className="bg-shelf font-sans text-ink antialiased selection:bg-tag/50 dark:bg-[#0b0f0d] dark:text-neutral-100">{children}</body>
    </html>
  );
}
