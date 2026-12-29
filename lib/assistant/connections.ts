/** What a key for an outside AI app may do. Reading is always all there is. */
export const READ = "read";
/** Also tells the names and dates of living people. */
export const LIVING = "read_living";

export const MAX_KEYS = 10;
export const USES_A_DAY = 1000;

/** A key as the family admin sees it. The key itself is shown once and not stored. */
export interface Connection {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  quota_used: number;
  quota_limit: number;
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}
export const CONNECTION_COLUMNS = "id, name, key_prefix, permissions, quota_used, quota_limit, is_active, last_used_at, created_at";
