import { z } from 'zod';

/**
 * Settings validation schemas
 */

export const timezones = [
  'UTC',
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Singapore',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Australia/Sydney',
] as const;

export const languages = [
  'en',
  'vi',
  'zh',
] as const;

/**
 * PATCH /api/v1/settings - Update family settings
 */
export const updateSettingsSchema = z.object({
  family_name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional().nullable(),
  timezone: z.enum(timezones).optional(),
  language: z.enum(languages).optional(),
  color_scheme: z.enum(['light', 'dark', 'auto']).optional(),
  notification_email: z.string().email().optional().nullable(),
  notify_on_family_event: z.boolean().optional(),
  notify_on_member_added: z.boolean().optional(),
  notify_on_birthday: z.boolean().optional(),
}).partial();

export type UpdateSettingsRequest = z.infer<typeof updateSettingsSchema>;

/**
 * Response schemas
 */

export const settingsResponseSchema = z.object({
  id: z.number().int(),
  family_name: z.string(),
  description: z.string().nullable(),
  timezone: z.enum(timezones),
  language: z.enum(languages),
  color_scheme: z.enum(['light', 'dark', 'auto']),
  notification_email: z.string().nullable(),
  notify_on_family_event: z.boolean(),
  notify_on_member_added: z.boolean(),
  notify_on_birthday: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type SettingsResponse = z.infer<typeof settingsResponseSchema>;

/**
 * Statistics response schema
 */

export const statsResponseSchema = z.object({
  total_members: z.number().int(),
  total_relationships: z.number().int(),
  total_branches: z.number().int(),
  total_events: z.number().int(),
  members_by_gender: z.record(z.string(), z.number().int()),
  members_by_generation: z.record(z.string(), z.number().int()),
  members_by_branch: z.record(z.string(), z.number().int()),
  average_family_size: z.number(),
  tree_depth: z.number().int(),
  oldest_member: z.string().nullable(),
  youngest_member: z.string().nullable(),
  last_update: z.string(),
});

export type StatsResponse = z.infer<typeof statsResponseSchema>;
