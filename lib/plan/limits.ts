/** Shown on the pricing page and charged at checkout. */
export const PRO_PRICE_VND = 199000;

export const FREE_LIMITS = {
  maxGenerations: 5,
  maxMembers: 50,
} as const;

export const PRO_FEATURES = [
  "ai_chat",
  "bot_reminders",
  "export_pdf",
  "photo_gallery",
] as const;

export type ProFeature = (typeof PRO_FEATURES)[number];
export type PlanTier = "free" | "pro";
