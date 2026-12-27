"use client";

import { CircleNotch } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { selectFamily } from "@/utils/family/selection";

/** Pages under /dashboard show the picked family, so pick it before going there. */
export default function OpenFamilySection({ familyId, href }: { familyId: string; href: string }) {
  const router = useRouter();
  useEffect(() => {
    selectFamily(familyId);
    router.replace(href);
    router.refresh();
  }, [familyId, href, router]);

  return (
    <div className="flex min-h-[50dvh] items-center justify-center">
      <CircleNotch className="size-8 animate-spin text-teal-600 dark:text-teal-400" aria-hidden="true" />
    </div>
  );
}
