export type Gender = "male" | "female" | "other";
export type RelationshipType =
  | "marriage"
  | "biological_child"
  | "adopted_child"
  | "step_parent"
  | "sibling"
  | "half_sibling"
  | "godparent"
  | "parent_child"
  | "spouse";
export type UserRole = "super_admin" | "admin" | "editor" | "member";

// ── Multi-family types ────────────────────────────────────────────────────────

export type FamilyStatus = 'active' | 'archived' | 'deleted'
export type FamilyMemberRole = 'owner' | 'admin' | 'editor' | 'member'

export interface Family {
  id: string
  name: string
  description?: string | null
  slug: string
  status: FamilyStatus
  founder_person_id?: string | null
  created_by: string
  is_public: boolean
  is_template: boolean
  cloned_from?: string | null
  max_members?: number | null
  archived_at?: string | null
  deleted_at?: string | null
  kinship_region?: string | null
  gio_to_lunar_month?: number | null
  gio_to_lunar_day?: number | null
  gio_to_name?: string | null
  created_at: string
  updated_at: string
}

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

export interface FamilyMember {
  id: string
  family_id: string
  user_id: string
  role: FamilyMemberRole
  joined_at: string
  invited_by?: string | null
}

export interface SystemSetting {
  key: string
  value: Record<string, unknown>
  updated_at: string
}

// ── System Settings Config ───────────────────────────────────────────────────
export interface SystemSettingsConfig {
  general: {
    site_name: string
    timezone: string
    theme: 'light' | 'dark' | 'system'
  }
  localization: {
    locale: 'vi' | 'en' | 'zh'
    date_format: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'
    time_format: 'HH:mm' | 'hh:mm A'
    number_format: 'vi' | 'us'
  }
  currency: {
    code: 'VND' | 'USD'
    decimal_places_vnd: number
    decimal_places_default: number
    symbol_position: 'prefix' | 'suffix'
  }
  calendar: {
    default_view: 'solar' | 'lunar' | 'both_primary_solar' | 'both_primary_lunar'
    lunar_enabled: boolean
    lunar_region: 'VN' | 'CN'
  }
  platform: {
    registration_enabled: boolean
    feature_weather: boolean
    feature_notifications: boolean
    feature_favorites: boolean
  }
  social_login?: {
    providers: {
      [key: string]: {
        enabled: boolean
        client_id: string
        client_secret: string
        callback_url: string
        label: string
      }
    }
  }
}

export interface SocialProviderSetting {
  enabled: boolean
  client_id?: string
  client_secret?: string
  callback_url: string
  label: string
}

export interface SocialLoginConfig {
  providers: Record<string, SocialProviderSetting>
}

export interface PublicProviderStatus {
  available: boolean
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsConfig = {
  general: {
    site_name: 'Gia Phả OS',
    timezone: 'Asia/Ho_Chi_Minh',
    theme: 'system',
  },
  localization: {
    locale: 'vi',
    date_format: 'DD/MM/YYYY',
    time_format: 'HH:mm',
    number_format: 'vi',
  },
  currency: {
    code: 'VND',
    decimal_places_vnd: 0,
    decimal_places_default: 2,
    symbol_position: 'suffix',
  },
  calendar: {
    default_view: 'both_primary_solar',
    lunar_enabled: true,
    lunar_region: 'VN',
  },
  platform: {
    registration_enabled: true,
    feature_weather: true,
    feature_notifications: true,
    feature_favorites: true,
  },
}

// ── Administrative Units ─────────────────────────────────────────────────────

export interface Province {
  id:   number;
  name: string;
  code: string;
}

export interface Ward {
  id:          number;
  province_id: number;
  name:        string;
  code:        string;
  type:        'xa' | 'phuong' | 'dac_khu';
}

export type FamilyWithRole = Family & { my_role: FamilyMemberRole }

export type MaritalStatus = "single" | "married" | "divorced" | "widowed" | "unknown";
export type Religion = "buddhist" | "catholic" | "protestant" | "islam" | "cao_dai" | "hoa_hao" | "none" | "other";
export type PrivacyLevel = "public" | "masked" | "private";

export type PrivacyField =
  | "full_name"
  | "gender"
  | "birth_date"
  | "death_date"
  | "avatar"
  | "occupation"
  | "address"
  | "phone"
  | "email";

export const PRIVACY_FIELDS: PrivacyField[] = [
  "full_name", "gender", "birth_date", "death_date",
  "avatar", "occupation", "address", "phone", "email",
];

export const PRIVACY_FIELD_LABELS: Record<PrivacyField, string> = {
  full_name: "Họ và tên",
  gender: "Giới tính",
  birth_date: "Ngày sinh",
  death_date: "Ngày mất",
  avatar: "Ảnh đại diện",
  occupation: "Nghề nghiệp",
  address: "Địa chỉ",
  phone: "Số điện thoại",
  email: "Email",
};

export interface Profile {
  id: string;
  role: UserRole;
  is_active: boolean;
  account_status?: "pending" | "active" | "rejected" | "suspended";
  phone_number?: string | null;
  onboarding_completed?: boolean;
  linked_person_id?: string | null;
  verified_father_id?: string | null;
  verified_mother_id?: string | null;
  verification_score?: number;
  created_at: string;
  updated_at: string;
}

export interface AdminUserData {
  id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  account_status?: string;
  created_at: string;
  linked_person_id?: string | null;
  accounts?: { provider: string; email?: string | null }[];
}

export interface WorkHistoryEntry {
  org: string;
  role: string;
  start_year?: number | null;
  end_year?: number | null;
}

export interface EducationHistoryEntry {
  school: string;
  degree?: string | null;
  year?: number | null;
}

export interface Person {
  id: string;
  full_name: string;
  gender: Gender;
  birth_year: number | null;
  birth_month: number | null;
  birth_day: number | null;
  /** Hour of the clock, 0 to 23. */
  birth_hour?: number | null;
  death_year: number | null;
  death_month: number | null;
  death_day: number | null;

  // Lunar date components (âm lịch)
  lunar_birth_month: number | null;
  lunar_birth_day: number | null;
  lunar_birth_year: number | null;
  lunar_birth_is_leap_month: boolean;
  lunar_death_month: number | null;
  lunar_death_day: number | null;
  lunar_death_year: number | null;
  lunar_death_is_leap_month: boolean;

  avatar_url: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;

  // Private fields (optional, as they might not be returned for members)
  phone_number?: string | null;
  occupation?: string | null;
  current_residence?: string | null;

  // Core fields
  is_deceased: boolean;
  is_in_law: boolean;
  birth_order: number | null;
  generation: number | null;
  other_names: string | null;
  place_of_birth: string | null;

  // Phase 6: Extended profile
  birth_name?: string | null;
  common_name?: string | null;
  saint_name?: string | null;
  religion?: Religion | null;
  religious_title?: string | null;
  civil_title?: string | null;
  career_description?: string | null;
  work_history?: WorkHistoryEntry[] | null;
  education_history?: EducationHistoryEntry[] | null;
  awards?: string | null;
  marital_status?: MaritalStatus | null;

  // Phase 6: Privacy
  privacy_level?: PrivacyLevel | null;

  // Phase 6: Branch
  branch_id?: string | null;

  // Phase 7: CCCD / National ID
  national_id?: string | null;
  national_id_verified?: boolean;

  // Extended fields (v1.9.3)
  occupation_detail?: string | null;
  company?: string | null;
  position?: string | null;
  education_level?: string | null;
  school_name?: string | null;
  achievements?: string[] | null;
  hobbies?: string | null;
  last_words?: string | null;
  social_links?: { facebook?: string; zalo?: string; tiktok?: string } | null;
  address?: string | null;
  email?: string | null;
}

export interface Relationship {
  id: string;
  type: RelationshipType;
  person_a: string;
  person_b: string;
  note?: string | null;
  marriage_order?: number | null;
  marriage_start_year?: number | null;
  marriage_end_year?: number | null;
  created_at: string;
  updated_at: string;
}

// Helper types for UI
export interface PersonWithDetails extends Person {
  spouses?: Person[];
  children?: Person[];
  parents?: Person[];
}

// ==========================================
// BRANCH / CHI TYPES (v1.1)
// ==========================================

export interface Branch {
  id: string;
  name: string;
  description?: string | null;
  root_person_id?: string | null;
  display_order: number;
  color?: string | null;
  icon?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  default_root_person_id?: string | null;
  default_branch_id?: string | null;
  tree_view_mode: string;
  updated_at: string;
}

// ==========================================
// INVITATION TYPES (v1.1)
// ==========================================

export interface Invitation {
  id: string;
  token: string;
  family_id?: string | null;
  branch_id?: string | null;
  invited_by?: string | null;
  role: "member" | "editor";
  email?: string | null;
  max_uses: number;
  uses_count: number;
  expires_at?: string | null;
  created_at: string;
}

// ==========================================
// FAMILY EVENT TYPES (v1.1)
// ==========================================

export type FamilyEventType = "gio_ho" | "wedding" | "funeral" | "reunion" | "ceremony" | "other";

export interface FamilyEvent {
  id: string;
  title: string;
  event_type: FamilyEventType;
  event_date: string;
  location?: string | null;
  description?: string | null;
  organizer_person_id?: string | null;
  branch_id?: string | null;
  is_public: boolean;
  created_by?: string | null;
  created_at: string;
}

export interface FamilyEventPhoto {
  id: string;
  event_id: string;
  storage_path: string;
  caption?: string | null;
  uploaded_by?: string | null;
  created_at: string;
}

// ==========================================
// ACTIVITY FEED TYPES (v1.1)
// ==========================================

export interface ActivityFeedItem {
  id: string;
  activity_type: string;
  actor_user_id?: string | null;
  subject_person_id?: string | null;
  related_id?: string | null;
  related_type?: string | null;
  message: string;
  meta?: Record<string, unknown> | null;
  is_public: boolean;
  created_at: string;
}

// ==========================================
// GRAVE MODULE TYPES (v1.1)
// ==========================================

export type BurialType =
  | "burial"
  | "cremation"
  | "cremation_urn"
  | "sea_burial"
  | "other";

export type GraveStatus =
  | "no_grave"
  | "has_grave"
  | "grave_moved"
  | "cremated_urn"
  | "unknown";

export type RemainsStatus =
  | "in_ground"
  | "exhumed"
  | "cremated_ashes"
  | "urn_home"
  | "unknown";

export type GraveEventType =
  | "burial"
  | "exhumation"
  | "grave_construction"
  | "grave_renovation"
  | "cremation"
  | "urn_placement"
  | "cleaning"
  | "other";

export interface GraveRecord {
  id: string;
  person_id: string;

  burial_type: BurialType | null;
  grave_status: GraveStatus;
  remains_status: RemainsStatus;

  grave_type: string | null;
  cemetery_name: string | null;
  cemetery_address: string | null;
  gps_lat: number | null;
  gps_lng: number | null;

  cause_of_death: string | null;
  epitaph: string | null;
  caretaker_person_id: string | null;
  branch_head_person_id: string | null;

  panorama_url: string | null;
  public_memorial: boolean;
  is_prepared?: boolean;
  tomb_style?: string | null;
  tomb_faith?: string | null;
  tomb_portrait?: boolean;
  partner_person_id?: string | null;
  cemetery_id?: string | null;
  plot_row?: number | null;
  plot_column?: number | null;

  created_at: string;
  updated_at: string;
}

export interface GraveEvent {
  id: string;
  grave_id: string;
  event_type: GraveEventType;
  event_date: string | null;         // ISO date string
  event_lunar_day: number | null;
  event_lunar_month: number | null;
  event_lunar_year: number | null;
  event_lunar_is_leap: boolean;
  notes: string | null;
  conducted_by: string | null;
  created_at: string;
}

export interface GravePhoto {
  id: string;
  grave_id: string;
  storage_path: string;
  caption: string | null;
  photo_tag: string | null;
  is_panorama: boolean;
  uploaded_by: string | null;
  created_at: string;
}

export interface GraveRecordWithDetails extends GraveRecord {
  events?: GraveEvent[];
  photos?: GravePhoto[];
  caretaker?: Person | null;
  branch_head?: Person | null;
}

// ============================================================
// Phase 7: Public Dashboard + Announcements
// ============================================================
export interface Announcement {
  id: string;
  title: string;
  content: string | null;
  is_pinned: boolean;
  expires_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicFamilyStats {
  totalMembers: number;
  totalGenerations: number;
  totalBranches: number;
  totalDeceased: number;
  totalLiving: number;
}

// ============================================================
// Person Details Private
// ============================================================
export interface PersonDetailsPrivate {
  person_id: string;
  phone_number?: string | null;
  occupation?: string | null;
  current_residence?: string | null;
  national_id?: string | null;
  national_id_verified?: boolean | null;
  national_id_verified_at?: string | null;
  national_id_verified_by?: string | null;
  biography?: string | null;
  work_history?: unknown[] | null;
  education_history?: unknown[] | null;
  awards?: string | null;
  career_description?: string | null;
  created_at?: string;
  updated_at?: string;
}

// ============================================================
// Custom Events
// ============================================================
export interface CustomEvent {
  id: string;
  name: string;
  content?: string | null;
  event_date?: string | null;
  location?: string | null;
  family_id?: string | null;
  person_id?: string | null;
  branch_id?: string | null;
  created_by?: string | null;
  lunar_month?: number | null;
  lunar_day?: number | null;
  created_at?: string;
  updated_at?: string;
}

// ============================================================
// Notification Tokens
// ============================================================
export type NotificationPlatform = "ios" | "android" | "web";

export interface NotificationToken {
  id: string;
  user_id: string;
  token: string;
  platform: NotificationPlatform;
  device_name?: string | null;
  is_active: boolean;
  last_used_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

// ── Kinship terms types ───────────────────────────────────────────────────────

export type KinshipRegion = 'bac' | 'trung' | 'nam' | 'default'
export type KinshipTermsMap = Record<string, { male: string; female: string }>

// ── Lunar / Solar calendar types ─────────────────────────────────────────────

export interface LunarDate {
  year: number
  month: number
  day: number
  isLeapMonth: boolean
  ganZhiYear: string
  ganZhiMonth: string
  ganZhiDay: string
}

export interface SolarDate {
  year: number
  month: number
  day: number
}

// ============================================================
// Stories and Comments (v2.0.0)
// ============================================================

export interface Story {
  id: string;
  person_id: string;
  title: string | null;
  content: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoryComment {
  id: string;
  story_id: string;
  content: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================
// Information Verification (v2.0.0)
// ============================================================

export interface PersonVerification {
  id: string;
  person_id: string;
  verifier_id: string;
  created_at: string;
}
