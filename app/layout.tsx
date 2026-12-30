import type { Metadata } from "next";
import { Inter, Playfair_Display, JetBrains_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import config from "./config";
import ThemeProvider from "@/components/ThemeProvider";
import AppShell from "@/components/AppShell";
import DisplayProvider from "@/components/DisplayProvider";
import { getDisplay } from "@/lib/display";
// Here and not in the maps: a stylesheet that arrives late makes React hold back what is typed meanwhile.
import "leaflet/dist/leaflet.css";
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
    manifest: "/manifest.webmanifest",
    icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/logo.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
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
  const t = await getTranslations("common");
  return (
    <html lang={locale} suppressHydrationWarning>
        <head>
          <meta name="theme-color" content="#0d9488" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}var z=localStorage.getItem('largeText');if(z==='1'){document.documentElement.classList.add('large-text')}else if(z==='2'){document.documentElement.classList.add('larger-text')}}catch(e){}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js');})}window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.installPrompt=e;window.dispatchEvent(new Event('installpromptchange'))});`,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${playfair.variable} ${jetbrainsMono.variable} font-sans antialiased relative dark:bg-stone-900 dark:text-stone-100`}
      >
        {/* Shown by plain old JavaScript, which runs where the rest of the page cannot. */}
        <p
          id="old-browser"
          role="alert"
          hidden
          suppressHydrationWarning
          style={{ margin: 0, padding: "12px 16px", background: "#fef3c7", color: "#451a03", textAlign: "center" }}
        >
          {t("oldBrowser")}
        </p>
        <script
          dangerouslySetInnerHTML={{
            __html: `if(!(window.CSSPropertyRule&&window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in oklab, red, blue)')))document.getElementById('old-browser').hidden=false`,
          }}
        />
        <ThemeProvider>
            <NextIntlClientProvider locale={locale} messages={messages}>
              <DisplayProvider value={await getDisplay()}>
                <AppShell>{children}</AppShell>
              </DisplayProvider>
            </NextIntlClientProvider>
          </ThemeProvider>
      </body>
    </html>
  );
}
