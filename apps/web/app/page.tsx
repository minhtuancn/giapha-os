import Footer from "@/components/Footer";
import MarketingHomepage from "@/components/MarketingHomepage";
import PublicHeader from "@/components/PublicHeader";
import { getTranslations } from "next-intl/server";
import config from "./config";

export default async function HomePage() {
  const t = await getTranslations("landing");
  const tp = await getTranslations("pricing");

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col">
      <PublicHeader siteName={config.siteName} />
      <main className="flex-1">
        <MarketingHomepage t={(key) => t(key)} tp={(key) => tp(key)} />
      </main>
      <Footer />
    </div>
  );
}
