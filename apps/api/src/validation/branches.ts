import { z } from 'zod';

/**
 * Branch validation schemas
 */

/**
 * POST /api/v1/branches - Create branch
 */
export const createBranchSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional().nullable(),
  family_id: z.string().uuid().optional(),
});

export type CreateBranchRequest = z.infer<typeof createBranchSchema>;

/**
 * PATCH /api/v1/branches/:id - Update branch
 */
export const updateBranchSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional().nullable(),
  display_order: z.number().int().optional(),
});

export type UpdateBranchRequest = z.infer<typeof updateBranchSchema>;

/**
 * GET /api/v1/branches - List branches query
 */
export const listBranchesSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  search: z.string().optional(),
  order_by: z.enum(['name', 'display_order', 'created_at']).optional().default('display_order'),
  order_direction: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type ListBranchesQuery = z.infer<typeof listBranchesSchema>;

/**
 * Response schemas
 */

export const branchResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  display_order: z.number().int(),
  created_by: z.string(),
  family_id: z.string(),
  created_at: z.date().or(z.string()),
  updated_at: z.date().or(z.string()),
});

export type BranchResponse = z.infer<typeof branchResponseSchema>;

export const branchListResponseSchema = z.object({
  branches: z.array(branchResponseSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
  hasMore: z.boolean(),
});

export type BranchListResponse = z.infer<typeof branchListResponseSchema>;
