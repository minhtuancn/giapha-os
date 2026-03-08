import { z } from 'zod';

// Request schemas
export const createPhotoSchema = z.object({
  person_id: z.string().cuid('Invalid person ID'),
  url: z.string().url('Invalid URL format'),
  caption: z.string().optional(),
  year: z.number().int().min(1900).max(new Date().getFullYear()).optional(),
  is_avatar: z.boolean().optional().default(false),
});

export const updatePhotoSchema = z.object({
  caption: z.string().optional(),
  year: z.number().int().min(1900).max(new Date().getFullYear()).optional(),
  is_avatar: z.boolean().optional(),
});

// Query schemas
export const listPhotosQuerySchema = z.object({
  person_id: z.string().cuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  year: z.coerce.number().int().optional(),
  is_avatar: z.enum(['true', 'false']).transform(val => val === 'true').optional(),
});

// Response schemas
export const photoResponseSchema = z.object({
  id: z.string(),
  person_id: z.string(),
  url: z.string(),
  caption: z.string().nullable(),
  year: z.number().nullable(),
  is_avatar: z.boolean(),
  created_at: z.date(),
});

export const photoListResponseSchema = z.object({
  photos: z.array(photoResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

// Types
export type CreatePhotoRequest = z.infer<typeof createPhotoSchema>;
export type UpdatePhotoRequest = z.infer<typeof updatePhotoSchema>;
export type ListPhotosQuery = z.infer<typeof listPhotosQuerySchema>;
export type PhotoResponse = z.infer<typeof photoResponseSchema>;
export type PhotoListResponse = z.infer<typeof photoListResponseSchema>;
