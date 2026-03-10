import { z } from 'zod';

// Request schemas
export const createPhotoSchema = z.object({
  person_id: z.string().cuid('Invalid person ID'),
  storage_path: z.string().min(1, 'Storage path is required'),
  caption: z.string().optional(),
});

export const updatePhotoSchema = z.object({
  caption: z.string().optional(),
});

// Query schemas
export const listPhotosQuerySchema = z.object({
  person_id: z.string().cuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const photoResponseSchema = z.object({
  id: z.string(),
  person_id: z.string(),
  storage_path: z.string(),
  caption: z.string().nullable(),
  uploaded_by: z.string().nullable().optional(),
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
