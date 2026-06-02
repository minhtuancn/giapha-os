# Gia Phả OS — Database Schema Reference

**Last updated:** 2026-06-01  
**Source of truth:** `apps/api/prisma/schema.prisma` (Prisma ORM)  
**Deployment:** PostgreSQL 16+ (Supabase or self-hosted)

---

## Overview

The database contains 38 tables across the following domains:

| Domain | Tables | Description |
|--------|--------|-------------|
| **Auth** | `auth_users`, `auth_sessions`, `profiles`, `login_attempts`, `refresh_tokens` | Authentication & user management |
| **Family** | `families`, `family_members`, `branches`, `system_settings`, `user_preferences` | Multi-family tenant structure |
| **Persons** | `persons`, `person_details_private`, `person_photos`, `relationships` | Core family tree data |
| **Events** | `custom_events`, `family_events`, `family_event_photos`, `family_event_attendees` | Events & ceremonies |
| **Graves** | `grave_records`, `grave_events`, `grave_photos` | Cemetery & grave management |
| **Kinship** | `kinship_terms` | Configurable kinship terms per region |
| **Admin Units** | `provinces`, `communes` | Vietnamese administrative units |
| **Notifications** | `notification_settings`, `notification_log`, `notification_tokens` | Multi-channel notifications |
| **Bots** | `branch_bots`, `bot_conversations` | Telegram/Zalo bot integration |
| **AI** | `ai_usage_events` | AI chat usage tracking |
| **Activity** | `activity_feed`, `audit_log`, `sync_logs` | Audit & activity tracking |
| **Other** | `announcements`, `invitations`, `subscriptions`, `reminder_logs`, `family_settings` | Misc features |

---

## Key Tables

### Auth

**`auth_users`** — Local authentication users (self-hosted mode)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID PK | Primary key |
| email | TEXT UNIQUE | User email |
| password_hash | TEXT | bcrypt hashed password |
| created_at | TIMESTAMPTZ | Account creation date |
| updated_at | TIMESTAMPTZ | Last update |

**`profiles`** — Extended user profiles
| Column | Type | Description |
|--------|------|-------------|
| id | UUID PK (FK → auth_users) | User ID |
| full_name | TEXT? | Display name |
| role | TEXT (admin/editor/member) | Authorization role |
| is_active | BOOLEAN | Account active status |
| account_status | TEXT (active/pending/suspended) | Approval workflow status |
| phone_number | TEXT? | Contact phone |
| created_at | TIMESTAMPTZ | Profile creation |

### Family

**`families`** — Family tree groups (multi-tenant)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID PK | Family ID |
| name | TEXT | Family name |
| slug | TEXT UNIQUE | URL-friendly identifier |
| description | TEXT? | Family description |
| kinship_region | TEXT (bac/trung/nam) | Default region for kinship terms |
| status | TEXT (active/suspended/deleted) | Family status |
| is_template | BOOLEAN | Community template flag |
| created_at | TIMESTAMPTZ | Creation date |

### Persons

**`persons`** — Core entity (family members)
| Column | Type | Description |
|--------|------|-------------|
| id | UUID PK | Person ID |
| full_name | TEXT | Full name |
| gender | TEXT (male/female/other) | Gender |
| family_id | UUID FK → families | Belongs to family |
| birth_year/month/day | INT? | Solar birth date |
| death_year/month/day | INT? | Solar death date |
| lunar_birth_year/month/day | INT? | Lunar birth date |
| lunar_death_year/month/day | INT? | Lunar death date |
| lunar_birth/death_is_leap_month | BOOLEAN | Leap month flag |
| birth_province/commune_id | INT? FK | Birth location (admin units) |
| residence_province/commune_id | INT? FK | Residence location |
| generation | INT? | Generation number |
| birth_order | INT? | Birth order among siblings |
| is_deceased | BOOLEAN | Death status |
| is_in_law | BOOLEAN | In-law flag |
| occupation | TEXT? | Primary occupation |
| avatar_url | TEXT? | Avatar image URL |
| note | TEXT? | Personal notes |
| branch_id | UUID? FK → branches | Branch/subsidiary |
| created_at/updated_at | TIMESTAMPTZ | Timestamps |

### Kinship

**`kinship_terms`** — Region-aware kinship naming
| Column | Type | Description |
|--------|------|-------------|
| id | UUID PK | Term ID |
| region | TEXT (bac/trung/nam/default) | Region |
| term_key | TEXT | Term identifier (father, mother, ...) |
| male_term | TEXT | How male refers |
| female_term | TEXT | How female refers |
| UNIQUE(region, term_key) | — | Composite unique |

### Admin Units

**`provinces`** — Vietnamese provinces
| Column | Type | Description |
|--------|------|-------------|
| id | SMALLINT PK | Province code (01-96) |
| name | TEXT | Province name |
| code | TEXT UNIQUE | URL slug |

**`communes`** — Vietnamese communes/wards
| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER PK | Commune code |
| province_id | SMALLINT FK → provinces | Parent province |
| name | TEXT | Commune name |
| code | TEXT | URL slug |
| type | TEXT (xa/phuong/thi-tran) | Administrative type |

---

## Migration History

| File | Date | Description |
|------|------|-------------|
| `v2.2.0-lunar-years.sql` | 2026-03-30 | Lunar year + leap month columns |
| `v2.2.0-kinship-terms.sql` | 2026-03-30 | Kinship terms table + seed data |
| `v2.2.0-admin-units.sql` | 2026-03-30 | Provinces + communes tables |
| `v2.2.0-ai-usage-events.sql` | 2026-03-30 | AI usage tracking + reset_history |
| `v1.9.3_overhaul.sql` | 2026-03-28 | Extended person fields, grave types |
| `v2.0.0-multi-family.sql` | 2026-03-26 | Multi-family support |

---

## Deployment Notes

### Self-hosted (Docker)
- Schema auto-created by Prisma on startup (`prisma db push`)
- Prisma client generated with multi-platform binary targets
- Auth tables managed by `LocalAuthProvider`

### Supabase
- Schema managed via `docs/schema.sql` (includes RLS policies)
- Auth via Supabase Auth (JWT)
- Storage via Supabase Storage

### RLS Policies
In Supabase mode, RLS is enabled on all tables. Key policies:
- Authenticated users can read: persons, relationships, branches, provinces, communes
- Admin CRUD: all tables
- Users can modify: own profile, own family data

In self-hosted mode, RLS is bypassed (service role connection). Authorization is handled at the API layer via JWT.
