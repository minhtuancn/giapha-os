/**
 * What the app tells its users about, in the groups they choose from. The words
 * stand in `notifications.told` of the messages and are put together when they
 * are read, so everybody gets them in their own language.
 */
export const NOTICE_GROUPS = {
  days: ["event_day"],
  posts: ["mention", "comment", "comment_other", "reaction"],
  records: ["proposal_edit", "proposal_self", "proposal_approved", "proposal_rejected"],
  people: ["invitation_used", "group_joined"],
  care: ["care_accepted", "care_declined", "care_reported"],
  payments: ["payment_sent", "payment_received", "payment_missing"],
  cemeteries: ["cemetery_waiting", "cemetery_approved", "cemetery_rejected"],
} as const;

export type NoticeGroup = keyof typeof NOTICE_GROUPS;
export type NoticeKind = (typeof NOTICE_GROUPS)[NoticeGroup][number];
export const GROUP_NAMES = Object.keys(NOTICE_GROUPS) as NoticeGroup[];

export const groupOf = (kind: string): NoticeGroup | null => GROUP_NAMES.find((group) => (NOTICE_GROUPS[group] as readonly string[]).includes(kind)) ?? null;

export type NoticeParams = Record<string, string | number>;

export interface Notice {
  id: string;
  title: string;
  body?: string | null;
  type: string;
  link?: string | null;
  params?: NoticeParams | null;
  is_read: boolean;
  created_at: string;
}

/** A translator of `notifications`. */
type Words = (key: string, params?: NoticeParams) => string;

/** Those written before the words were put together by the reader are shown as they were stored. */
export function noticeText(t: Words, { type, title, body, params }: Pick<Notice, "type" | "title" | "body" | "params">): { title: string; body: string } {
  if (!params || !groupOf(type)) return { title, body: body ?? "" };
  const values = { ...params, name: params.name || t("someone"), note: params.note ?? "" };
  return { title: t(`told.${type}.title`, values), body: t(`told.${type}.body`, values).trim() };
}
