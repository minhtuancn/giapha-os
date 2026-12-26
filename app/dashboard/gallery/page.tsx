import GalleryPageClient from "@/components/gallery/GalleryPageClient";
import { getActiveFamilyId } from "@/utils/auth/family-access";

export default async function GalleryPage() {
  const familyId = (await getActiveFamilyId()) ?? "";

  return <GalleryPageClient key={familyId} familyId={familyId} />;
}
