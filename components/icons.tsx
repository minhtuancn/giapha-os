/** Icons that stand for data, in one place. From "/ssr", so that server components can use them too. */
import {
  Broom,
  CalendarDots,
  Clover,
  Diamond,
  Fire,
  Flower,
  FlowerLotus,
  FlowerTulip,
  GenderFemale,
  GenderMale,
  Grains,
  Hammer,
  Handshake,
  HandsPraying,
  Heart,
  Jar,
  Leaf,
  Link as LinkIcon,
  MoonStars,
  Mountains,
  Plant,
  PushPin,
  Question,
  Shovel,
  Star,
  Sun,
  Tree,
  TreeEvergreen,
  Wall,
  Waves,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";
import type { FamilyEventType, GraveEventType } from "@/types";

/** Branches and shortcuts store one of these characters; the page draws it in the style of the other icons. */
const STORED: Record<string, Icon> = {
  "🌿": Plant,
  "🌳": Tree,
  "🌲": TreeEvergreen,
  "🍃": Leaf,
  "🌺": FlowerTulip,
  "🌸": Flower,
  "🌻": Clover,
  "🌾": Grains,
  "⭐": Star,
  "🌙": MoonStars,
  "☀": Sun,
  "🪷": FlowerLotus,
  "🏔": Mountains,
  "🌊": Waves,
  "🔥": Fire,
  "💎": Diamond,
  "🔗": LinkIcon,
};

export function StoredIcon({ icon, className = "size-4" }: { icon: string; className?: string }) {
  const Drawn = STORED[icon.replace(/\uFE0F/g, "").trim()];
  return Drawn ? <Drawn weight="duotone" className={className} aria-hidden /> : <span className="leading-none">{icon}</span>;
}

export function GenderSign({ gender, title, className = "size-4" }: { gender: string | null; title?: string; className?: string }) {
  const Sign = gender === "male" ? GenderMale : gender === "female" ? GenderFemale : Question;
  return <Sign weight="bold" className={className} aria-label={title} aria-hidden={!title} />;
}

export const GRAVE_EVENT_ICONS: Record<GraveEventType, Icon> = {
  burial: Shovel,
  exhumation: HandsPraying,
  grave_construction: Wall,
  grave_renovation: Hammer,
  cremation: Fire,
  urn_placement: Jar,
  cleaning: Broom,
  other: PushPin,
};

export const FAMILY_EVENT_ICONS: Record<FamilyEventType, Icon> = {
  gio_ho: Fire,
  wedding: Heart,
  funeral: FlowerLotus,
  reunion: Handshake,
  ceremony: HandsPraying,
  other: CalendarDots,
};
