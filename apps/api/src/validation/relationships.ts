import { z } from 'zod';

/**
 * Relationship validation schemas
 */

export const createRelationshipSchema = z.object({
  person_a: z.string(),
  person_b: z.string(),
  type: z.string().min(1).max(50),
  note: z.string().max(1000).optional().nullable(),
  marriage_order: z.number().int().optional().nullable(),
  marriage_start_year: z.number().int().optional().nullable(),
  marriage_end_year: z.number().int().optional().nullable(),
});

export type CreateRelationshipRequest = z.infer<typeof createRelationshipSchema>;

export const updateRelationshipSchema = z.object({
  type: z.string().min(1).max(50).optional(),
  note: z.string().max(1000).optional().nullable(),
  marriage_order: z.number().int().optional().nullable(),
  marriage_start_year: z.number().int().optional().nullable(),
  marriage_end_year: z.number().int().optional().nullable(),
});

export type UpdateRelationshipRequest = z.infer<typeof updateRelationshipSchema>;

export const listRelationshipsSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  person_id: z.string().optional(),
  type: z.string().optional(),
  order_direction: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type ListRelationshipsQuery = z.infer<typeof listRelationshipsSchema>;

export const relationshipResponseSchema = z.object({
  id: z.string(),
  person_a: z.string(),
  person_b: z.string(),
  type: z.string(),
  note: z.string().nullable().optional(),
  marriage_order: z.number().nullable().optional(),
  marriage_start_year: z.number().nullable().optional(),
  marriage_end_year: z.number().nullable().optional(),
  created_at: z.date().or(z.string()),
  updated_at: z.date().or(z.string()),
});

export type RelationshipResponse = z.infer<typeof relationshipResponseSchema>;

export const relationshipListResponseSchema = z.object({
  relationships: z.array(relationshipResponseSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
  hasMore: z.boolean(),
});

export type RelationshipListResponse = z.infer<typeof relationshipListResponseSchema>;
