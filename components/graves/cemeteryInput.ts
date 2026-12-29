import type { CemeteryInput } from "@/app/actions/cemeteries";
import type { CemeterySummary } from "@/lib/graves/overview";

export const NEW_CEMETERY: CemeteryInput = {
  name: "",
  address: "",
  kind: "village",
  region: "north",
  managerName: "",
  managerPhone: "",
  description: "",
  lat: null,
  lng: null,
  area: null,
  boundary: [],
  rows: null,
  columns: null,
};

/** Everything a cemetery has, to be saved again with some of it changed. */
export const inputOf = ({ id: _id, siteId: _siteId, plan, ...rest }: CemeterySummary): CemeteryInput => ({
  ...rest,
  rows: plan?.rows ?? null,
  columns: plan?.columns ?? null,
});
