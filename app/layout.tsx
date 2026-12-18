import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });

export const metadata: Metadata = {
  title: "StackSmart",
  description: "Coupon stacks and a live register-math shopping list for the aisle.",
  appleWebApp: { capable: true, title: "StackSmart", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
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
