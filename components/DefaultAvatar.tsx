import { User } from "@phosphor-icons/react/ssr";

const COLORS: Record<string, string> = { male: "text-sky-100", female: "text-rose-100" };

/** Stands in for a missing photo; the frame around it gives the background. */
export default function DefaultAvatar({ gender }: { gender?: string }) {
  return <User weight="fill" aria-hidden className={`size-full p-[14%] ${COLORS[gender ?? ""] ?? "text-stone-200"}`} />;
}
