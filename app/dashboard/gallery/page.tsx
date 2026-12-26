import { cookies } from "next/headers";
import GalleryPageClient from "@/components/gallery/GalleryPageClient";

export default async function GalleryPage() {
  const cookieStore = await cookies();
  const familyId = cookieStore.get("current_family_id")?.value ?? "";

  return <GalleryPageClient familyId={familyId} />;
}
