import type { TombData } from "@/components/graves/scene/Tomb";

/** How a grave with this status looks in 3D. */
export function tombKind(status: string): TombData["kind"] {
  if (status === "cremated_urn") return "urn";
  return status === "no_grave" || status === "unknown" ? "mound" : "stone";
}
