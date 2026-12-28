export const LIGHTS = ["day", "dusk", "night"] as const;
/** The time of day a scene shows. */
export type Light = (typeof LIGHTS)[number];
