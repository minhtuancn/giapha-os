import { z } from 'zod';

// Notification channels enum
export const notificationChannelEnum = z.enum(['email', 'telegram', 'zalo', 'push']);

// Request schemas
export const updateNotificationSettingsSchema = z.object({
  notify_on_birthday: z.boolean().optional(),
  notify_on_death_anniversary: z.boolean().optional(),
  notify_on_custom_events: z.boolean().optional(),
  notify_on_family_event: z.boolean().optional(),
  notify_on_member_added: z.boolean().optional(),
  notification_channels: z.array(notificationChannelEnum).optional(),
});

// Query schemas
export const listReminderLogsQuerySchema = z.object({
  status: z.enum(['pending', 'sent', 'failed']).optional(),
  reminder_type: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const notificationSettingsResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  notify_on_birthday: z.boolean(),
  notify_on_death_anniversary: z.boolean(),
  notify_on_custom_events: z.boolean(),
  notify_on_family_event: z.boolean(),
  notify_on_member_added: z.boolean(),
  notification_channels: z.array(z.string()),
  created_at: z.date(),
  updated_at: z.date(),
});

export const reminderLogResponseSchema = z.object({
  id: z.string(),
  branch_bot_id: z.string(),
  reminder_type: z.string(),
  subject_id: z.string(),
  days_before: z.number(),
  scheduled_date: z.date(),
  status: z.string(),
  error_message: z.string().nullable(),
  created_at: z.date(),
  updated_at: z.date(),
});

export const reminderLogListResponseSchema = z.object({
  logs: z.array(reminderLogResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

export const channelsResponseSchema = z.object({
  channels: z.array(z.string()),
});

// Types
export type UpdateNotificationSettingsRequest = z.infer<typeof updateNotificationSettingsSchema>;
export type ListReminderLogsQuery = z.infer<typeof listReminderLogsQuerySchema>;
export type NotificationSettingsResponse = z.infer<typeof notificationSettingsResponseSchema>;
export type ReminderLogResponse = z.infer<typeof reminderLogResponseSchema>;
export type ReminderLogListResponse = z.infer<typeof reminderLogListResponseSchema>;
export type ChannelsResponse = z.infer<typeof channelsResponseSchema>;
export type NotificationChannel = z.infer<typeof notificationChannelEnum>;
