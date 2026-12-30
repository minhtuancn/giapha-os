/** What the news feed is made of; shared by the server and the page. */

export const REACTIONS = ["like", "love", "laugh", "sad", "prayer"] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface FeedAuthor {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  gender: string | null;
}

/** What others did with a post; asked for again while the page is open. */
export interface PostPulse {
  reactions: Partial<Record<Reaction, number>>;
  my_reaction: Reaction | null;
  comment_count: number;
}

export interface FeedPost extends PostPulse {
  kind: "post";
  id: string;
  family_id: string;
  group_id: string | null;
  group: { id: string; name: string } | null;
  content: string;
  image_url: string | null;
  is_hidden: boolean;
  /** Kept at the top by an admin. */
  pinned: boolean;
  created_at: string;
  edited: boolean;
  author: FeedAuthor;
  can_edit: boolean;
  can_moderate: boolean;
}

export interface FeedComment {
  id: string;
  content: string;
  created_at: string;
  author: FeedAuthor;
  can_delete: boolean;
}

/** Things done in the family that nobody has to write a post about. */
export type ActivityKind = "added" | "updated" | "photos" | "graves" | "visits" | "story" | "event" | "news" | "joined";

export interface FeedActivity {
  kind: "activity";
  id: string;
  what: ActivityKind;
  family_id: string;
  created_at: string;
  /** Who did it, where that is known. */
  actor: FeedAuthor | null;
  count: number;
  people: { id: string; full_name: string; avatar_url: string | null; gender: string | null }[];
  images: string[];
  title: string | null;
  text: string | null;
  href: string;
}

export type FeedItem = FeedPost | FeedActivity;

export interface FeedPage {
  items: FeedItem[];
  /** Pass it back as `before` for older items; null at the end. */
  nextBefore: string | null;
  /** The clock of the server, from which news are counted. */
  now: string;
}

export interface FeedPulse {
  /** Something newer than what the page shows. */
  fresh: boolean;
  posts: Record<string, PostPulse>;
}
