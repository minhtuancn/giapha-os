import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [t, nav] = await Promise.all([getTranslations("metadata"), getTranslations("nav")]);

  return {
    name: t("applicationName"),
    short_name: t("shortName"),
    description: t("description"),
    id: "/dashboard",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#0d9488",
    orientation: "portrait-primary",
    // Long-press menu of the icon.
    shortcuts: [
      { name: nav("graves"), url: "/dashboard/graves" },
      { name: nav("events"), url: "/dashboard/events" },
      { name: nav("members"), url: "/dashboard/members" },
    ],
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
