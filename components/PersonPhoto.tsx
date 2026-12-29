import Image from "next/image";
import DefaultAvatar from "@/components/DefaultAvatar";

const GROUND: Record<string, string> = {
  male: "bg-linear-to-br from-sky-400 to-sky-700",
  female: "bg-linear-to-br from-rose-400 to-rose-700",
};

/** The small photo beside a name, or a figure when there is none. The name is written next to it, so it stays silent. */
export default function PersonPhoto({ src, gender, className = "size-10" }: { src?: string | null; gender?: string | null; className?: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-xl ${GROUND[gender ?? ""] ?? "bg-linear-to-br from-stone-400 to-stone-600"} ${className}`}>
      {src ? (
        <Image unoptimized src={src} alt="" width={96} height={96} className="size-full object-cover" />
      ) : (
        <DefaultAvatar gender={gender ?? undefined} />
      )}
    </span>
  );
}
