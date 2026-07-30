import type { Metadata } from "next";
import { Inter, Playfair_Display, JetBrains_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import Script from "next/script";
import config from "./config";
import ThemeProvider from "@/components/ThemeProvider";
import AppShell from "@/components/AppShell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});
const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  variable: "--font-mono",
  weight: ["400", "500", "600", "700"],
});
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");

  return {
    title: {
      default: config.siteName,
      template: `%s | ${config.siteName}`,
    },
    description: t("description"),
    applicationName: t("applicationName"),
    manifest: "/site.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: t("applicationName"),
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale} suppressHydrationWarning>
        <head>
          {process.env.NODE_ENV === "development" ? (
            <>
              <Script
                src="https://unpkg.com/react-scan@0.5.7/dist/auto.global.js"
                strategy="beforeInteractive"
                crossOrigin="anonymous"
              />
              <Script
                src="https://unpkg.com/react-grab@0.1.48/dist/index.global.js"
                strategy="beforeInteractive"
                crossOrigin="anonymous"
              />
            </>
          ) : null}
          <meta name="theme-color" content="#d97706" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js');})}`,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${playfair.variable} ${jetbrainsMono.variable} font-sans antialiased relative dark:bg-stone-900 dark:text-stone-100`}
      >
        <ThemeProvider>
            <NextIntlClientProvider locale={locale} messages={messages}>
              <AppShell>{children}</AppShell>
            </NextIntlClientProvider>
          </ThemeProvider>
      </body>
    </html>
  );
}
