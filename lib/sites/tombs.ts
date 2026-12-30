import type { WorldTomb } from "@/lib/graves/world";
import { isForTwo, type Region, tombSize } from "@/lib/graves/tomb";
import type { CemeteryKind } from "@/lib/graves/overview";
import type { PublicGrave } from "./values";

/** How tombs look in this part of the country: north of the Gianh, down to Khánh Hòa, and beyond. */
export const regionAt = (lat: number): Region => (lat > 17.7 ? "north" : lat > 11.8 ? "central" : "south");

const years = ({ birthYear, deathYear }: PublicGrave) => (birthYear || deathYear ? `${birthYear ?? "?"} – ${deathYear ?? "?"}` : "");

/** The graves with a place, as tombs to build; people in one tomb come together. */
export function publicTombs(graves: PublicGrave[], kind: CemeteryKind, colorOf: (grave: PublicGrave) => string, prepared: string): WorldTomb[] {
  const beside = new Map(graves.flatMap((grave) => (grave.liesWith ? [[grave.liesWith, grave]] : [])));
  return graves.flatMap((grave): WorldTomb[] => {
    if (grave.liesWith) return [];
    const partner = beside.get(grave.id);
    // A couple lies in one place, whichever of them it was written down for.
    const { lat, lng } = grave.lat !== null && grave.lng !== null ? grave : (partner ?? grave);
    if (lat === null || lng === null) return [];
    const { style, options } = kind === "martyrs" && !isForTwo(grave.stone.style) ? { style: "martyr" as const, options: null } : grave.stone;
    const shape = { style, roof: false, options: options ?? undefined };
    const { width, length } = tombSize(shape);
    // The living are not named, on the stone neither.
    const carved = (one: PublicGrave) => ({ name: one.name ?? "", prepared: one.name === null, lines: ["", years(one)] });
    return [
      {
        id: grave.id,
        at: [lat, lng],
        facing: grave.tomb?.facing ?? null,
        width: grave.tomb?.width ?? width,
        length: grave.tomb?.length ?? length,
        color: colorOf(grave),
        label: [grave, ...(partner ? [partner] : [])].map(({ name }) => name ?? prepared).join(" · "),
        about: [years(grave), grave.family?.name].filter(Boolean).join(" · "),
        href: grave.memorial && `/memorial/${grave.memorial}`,
        people: partner ? [grave.id, partner.id] : [grave.id],
        tomb: { id: grave.id, ...shape, ...carved(grave), partner: partner ? carved(partner) : null, partnerOnLeft: grave.stone.partnerOnLeft },
      },
    ];
  });
}
