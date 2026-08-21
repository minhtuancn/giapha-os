import { redirect } from "next/navigation";
import Footer from "@/components/Footer";
import LandingPage from "@/components/LandingPage";
import { getUser } from "@/utils/auth/queries";

export default async function HomePage() {
  // Session-aware homepage: logged-in users go straight to their personal
  // dashboard (no marketing/pricing content); guests see the landing page.
  const user = await getUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-stone-900 flex flex-col overflow-x-hidden">
      <main className="flex-1">
        <LandingPage />
      </main>
      <Footer />
    </div>
  );
}
