// Graves whose place on the map lies in a cemetery that their record does not say.

import { placeAround } from "./drawing";
import type { CemeterySummary, GraveSummary } from "./overview";
import type { Corner } from "./plan";

interface SharedCemetery {
  id: string;
  name: string;
  boundary: Corner[];
}

export interface FoundPlace {
  /** An own cemetery takes the graves in; a shared one first gives the family an area. */
  into: "cemetery" | "site" | "link";
  /** Of the own cemetery, or of the shared one. */
  id: string;
  name: string;
  /** The own area that lies in the shared cemetery, when that is to be linked. */
  area: { id: string; name: string } | null;
  graves: Array<{ id: string; name: string; written: string | null }>;
}

export function findPlaces(graves: GraveSummary[], cemeteries: CemeterySummary[], sites: SharedCemetery[]): FoundPlace[] {
  const found = new Map<string, FoundPlace>();
  for (const cemetery of cemeteries) {
    if (cemetery.siteId || cemetery.lat === null || cemetery.lng === null) continue;
    const site = placeAround([cemetery.lat, cemetery.lng], sites);
    if (site) found.set(`link-${cemetery.id}`, { into: "link", id: site.id, name: site.name, area: { id: cemetery.id, name: cemetery.name }, graves: [] });
  }
  for (const grave of graves) {
    if (grave.cemeteryId || grave.lat === null || grave.lng === null) continue;
    const at: Corner = [grave.lat, grave.lng];
    const own = placeAround(at, cemeteries);
    const site = own ? null : placeAround(at, sites);
    // The area the family has there already is where the grave belongs.
    const area = own ?? (site && cemeteries.find(({ siteId }) => siteId === site.id));
    const place = area ?? site;
    if (!place) continue;
    const into = area ? "cemetery" : "site";
    const entry = found.get(`${into}-${place.id}`) ?? { into, id: place.id, name: place.name, area: null, graves: [] };
    entry.graves.push({ id: grave.id, name: grave.name, written: grave.cemetery });
    found.set(`${into}-${place.id}`, entry as FoundPlace);
  }
  return [...found.values()];
}
