import Footer from "@/components/Footer";
import LandingPage from "@/components/LandingPage";
import PublicHeader from "@/components/PublicHeader";
import config from "./config";

export default async function HomePage() {
  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col overflow-x-hidden">
      <PublicHeader siteName={config.siteName} />
      <main className="flex-1">
        <LandingPage />
      </main>
      <Footer />
    </div>
  );
}
