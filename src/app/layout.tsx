import type { Metadata } from "next";
import { headers } from "next/headers";
import localFont from "next/font/local";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./globals.css";
import { AppProviders } from "@/components/providers";

const vazirmatn = localFont({
  src: "../assets/fonts/Vazirmatn-Variable.woff2",
  variable: "--font-vazirmatn",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "دانش‌یار | دستیار هوشمند مطالعه",
  description: "داشبورد هوشمند برنامه‌ریزی، مطالعه و پیگیری پیشرفت تحصیلی",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hdrs = await headers();
  const nonce = hdrs.get("x-nonce") ?? undefined;
  return (
    <html
      lang="fa"
      dir="rtl"
      className={vazirmatn.variable}
      data-nonce={nonce}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-primary selection:text-primary-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
