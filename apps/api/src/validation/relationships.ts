import { z } from 'zod';

/**
 * Relationship validation schemas
 */

export const relationshipTypes = [
  'parent',
  'child',
  'spouse',
  'sibling',
  'grandparent',
  'grandchild',
  'aunt',
  'uncle',
  'cousin',
  'niece',
  'nephew',
  'in-law',
  'step-sibling',
  'step-parent',
  'step-child',
] as const;

/**
 * POST /api/v1/relationships - Create relationship
 */
export const createRelationshipSchema = z.object({
  from_person_id: z.number().int().positive(),
  to_person_id: z.number().int().positive(),
  relationship_type: z.enum(relationshipTypes),
}).refine(
  (data) => data.from_person_id !== data.to_person_id,
  { message: "from_person_id and to_person_id must be different", path: ["to_person_id"] }
);

export type CreateRelationshipRequest = z.infer<typeof createRelationshipSchema>;

/**
 * PATCH /api/v1/relationships/:id - Update relationship
 * Only type can be changed
 */
export const updateRelationshipSchema = z.object({
  relationship_type: z.enum(relationshipTypes),
});

export type UpdateRelationshipRequest = z.infer<typeof updateRelationshipSchema>;

/**
 * GET /api/v1/relationships - List relationships query
 */
export const listRelationshipsSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  person_id: z.string().regex(/^\d+$/).optional().transform(Number),
  type: z.enum(relationshipTypes).optional(),
  direction: z.enum(['outgoing', 'incoming', 'all']).optional().default('all'),
});

export type ListRelationshipsQuery = z.infer<typeof listRelationshipsSchema>;

/**
 * Response schemas
 */

export const relationshipResponseSchema = z.object({
  id: z.number().int(),
  from_person_id: z.number().int(),
  to_person_id: z.number().int(),
  relationship_type: z.enum(relationshipTypes),
  created_at: z.string(),
  updated_at: z.string(),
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
