import { z } from 'zod';

// Request schemas
export const createGraveSchema = z.object({
  person_id: z.string().cuid('Invalid person ID'),
  cemetery_name: z.string().max(255).optional(),
  tomb_number: z.string().max(100).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  notes: z.string().max(1000).optional(),
  panorama_url: z.string().url('Invalid URL format').optional(),
});

export const updateGraveSchema = z.object({
  cemetery_name: z.string().max(255).optional(),
  tomb_number: z.string().max(100).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  notes: z.string().max(1000).optional(),
  panorama_url: z.string().url('Invalid URL format').optional(),
});

// Query schemas
export const listGravesQuerySchema = z.object({
  person_id: z.string().cuid().optional(),
  cemetery_name: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const graveResponseSchema = z.object({
  id: z.string(),
  person_id: z.string(),
  cemetery_name: z.string().nullable(),
  tomb_number: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  notes: z.string().nullable(),
  panorama_url: z.string().nullable(),
  created_at: z.date(),
  updated_at: z.date(),
});

export const graveListResponseSchema = z.object({
  graves: z.array(graveResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

// Types
export type CreateGraveRequest = z.infer<typeof createGraveSchema>;
export type UpdateGraveRequest = z.infer<typeof updateGraveSchema>;
export type ListGravesQuery = z.infer<typeof listGravesQuerySchema>;
export type GraveResponse = z.infer<typeof graveResponseSchema>;
export type GraveListResponse = z.infer<typeof graveListResponseSchema>;
