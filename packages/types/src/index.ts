/**
 * Shared TypeScript types for Giapha OS
 * Used across web, api, and mobile apps
 */

// ============================================================================
// User & Authentication
// ============================================================================

export type UserRole = 'super_admin' | 'admin' | 'editor' | 'member';
export type AccountStatus = 'active' | 'suspended' | 'deleted';

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  account_status: AccountStatus;
  created_at: Date;
  updated_at: Date;
}

export interface AuthToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
  user_id: string;
  user_role: UserRole;
}

// ============================================================================
// Family Structure
// ============================================================================

export type OcrProviderName = "google-vision" | "tesseract";

export interface OcrConfig {
  id: string;
  family_id: string;
  provider: OcrProviderName;
  api_key_encrypted: string | null;
  api_key_hint: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Branch {
  id: string;
  family_id: string;
  name: string;
  description: string | null;
  root_person_id: string | null;
  display_order: number;
  color: string | null;
  icon: string | null;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Person {
  id: string;
  branch_id: string;
  full_name: string;
  lunar_birthday_month: number | null;
  lunar_birthday_day: number | null;
  solar_birthday: string | null;
  gender: 'male' | 'female' | 'other' | null;
  is_public: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface Relationship {
  id: string;
  from_id: string;
  to_id: string;
  relationship_type: string;
  branch_id: string;
  created_at: Date;
  updated_at: Date;
}

// ============================================================================
// Events & Timeline
// ============================================================================

export type EventType = 'birthday' | 'death_anniversary' | 'custom_event' | 'weekly_summary';

export interface CustomEvent {
  id: string;
  name: string;
  content?: string | null;
  event_date?: string | null;
  location?: string | null;
  person_id?: string | null;
  branch_id?: string | null;
  created_by?: string | null;
  lunar_month?: number | null;
  lunar_day?: number | null;
  created_at?: string;
  updated_at?: string;
}

// ============================================================================
// API Responses
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    timestamp: string;
    version: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// ============================================================================
// Notifications
// ============================================================================

export type NotificationChannel = 'email' | 'telegram' | 'zalo' | 'push';

export interface NotificationSettings {
  user_id: string;
  notify_on_birthday: boolean;
  notify_on_death_anniversary: boolean;
  notify_on_custom_events: boolean;
  notify_on_family_event: boolean;
  notify_on_member_added: boolean;
  channels: NotificationChannel[];
  created_at: Date;
  updated_at: Date;
}

// ============================================================================
// Errors
// ============================================================================

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ============================================================================
// Utility Types
// ============================================================================

export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;

export interface PageParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface TimeRange {
  start: Date;
  end: Date;
}
