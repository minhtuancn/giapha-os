import GravesListClient from "@/components/GravesListClient";

export default function GravesIndexPage() {
  return (
    <main className="min-h-screen bg-stone-50 dark:bg-stone-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-5xl mx-auto">
        <GravesListClient />
      </div>
    </main>
  );
}
