import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Letters from "@/components/letters/Letters";
import PageFrame, { PageSection } from "@/components/PageFrame";
import { myWordFor } from "@/lib/kinship/myWord";
import { lettersTo } from "@/lib/letters/letters";
import { getFamilyPermissions, getScopedDb } from "@/utils/auth/family-access";
import { getUser } from "@/utils/auth/queries";

const REMEMBERED = 3;

/** A quiet place to write to somebody who has died, beside what the family remembers of them. */
export default async function LettersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [db, user] = await Promise.all([getScopedDb(), getUser()]);
  const { data: person } = await db.from("persons").select("id, family_id, full_name, avatar_url, birth_year, death_year, is_deceased").eq("id", id).maybeSingle();
  if (!person || !user || !(await getFamilyPermissions(person.family_id)).canView) notFound();
  if (!person.is_deceased) redirect(`/dashboard/members/${id}`);
  const [t, word, letters, { data: stories }] = await Promise.all([
    getTranslations("letters"),
    myWordFor(person.family_id, user.id, id),
    lettersTo(person.family_id, id, user.id),
    db.from("stories").select("id, title, content").eq("person_id", id).order("created_at", { ascending: false }).limit(REMEMBERED).execute(),
  ]);
  const who = word ?? person.full_name;
  const years = person.birth_year || person.death_year ? `${person.birth_year ?? "?"} – ${person.death_year ?? "?"}` : "";

  return (
    <PageFrame
      width="reading"
      title={t("title", { who })}
      description={t("hint")}
      actions={
        <Link href={`/dashboard/members/${id}`} className="btn min-h-11">
          {t("profile")}
        </Link>
      }
    >
      <section className="card-base p-4 sm:p-6">
        <div className="flex items-center gap-4">
          {person.avatar_url && <Image src={person.avatar_url} alt="" width={96} height={96} unoptimized className="size-24 shrink-0 rounded-2xl object-cover" />}
          <div className="min-w-0">
            <p className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">{person.full_name}</p>
            {years && <p className="text-base text-stone-600 dark:text-stone-300">{years}</p>}
          </div>
        </div>
      </section>
      <Letters personId={id} who={who} letters={letters} />
      {(stories ?? []).length > 0 && (
        <PageSection title={t("remembered")}>
          <ul className="space-y-4">
            {(stories as Array<{ id: string; title: string | null; content: string }>).map((story) => (
              <li key={story.id}>
                {story.title && <h3 className="text-base font-semibold text-stone-800 dark:text-stone-100">{story.title}</h3>}
                <p className="line-clamp-6 text-base whitespace-pre-line text-stone-700 dark:text-stone-200">{story.content}</p>
              </li>
            ))}
          </ul>
        </PageSection>
      )}
    </PageFrame>
  );
}
