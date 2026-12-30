import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import WorkerDesk from "@/components/care/WorkerDesk";
import { openJob } from "@/lib/care/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("care");
  // The address is the key: it must not be found, nor passed on to the maps it links to.
  return { title: t("deskTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** What a worker sees who was sent the link. No account is needed. */
export default async function WorkerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const job = await openJob(token);
  if (!job) notFound();
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <WorkerDesk token={token} job={job} />
    </main>
  );
}
