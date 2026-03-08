import { z } from 'zod';

// Request schemas
export const createTelegramBotSchema = z.object({
  bot_token: z.string().min(10, 'Invalid Telegram bot token'),
  chat_id: z.string().min(1, 'Chat ID is required'),
});

export const updateTelegramBotSchema = z.object({
  is_active: z.boolean().optional(),
  chat_id: z.string().optional(),
});

// Response schemas
export const telegramBotResponseSchema = z.object({
  id: z.string(),
  family_id: z.string(),
  user_id: z.string(),
  chat_id: z.string(),
  is_active: z.boolean(),
  created_at: z.date(),
  updated_at: z.date(),
  bot_token: z.string().optional(), // Masked in response
});

// Types
export type CreateTelegramBotRequest = z.infer<typeof createTelegramBotSchema>;
export type UpdateTelegramBotRequest = z.infer<typeof updateTelegramBotSchema>;
export type TelegramBotResponse = z.infer<typeof telegramBotResponseSchema>;
