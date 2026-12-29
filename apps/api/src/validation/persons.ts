import { z } from 'zod';

/**
 * Person validation schemas
 */

export const createPersonSchema = z.object({
  full_name: z.string().min(1).max(255),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  birth_year: z.number().int().optional().nullable(),
  birth_month: z.number().int().min(1).max(12).optional().nullable(),
  birth_day: z.number().int().min(1).max(31).optional().nullable(),
  birth_hour: z.number().int().min(0).max(23).optional().nullable(),
  death_year: z.number().int().optional().nullable(),
  death_month: z.number().int().min(1).max(12).optional().nullable(),
  death_day: z.number().int().min(1).max(31).optional().nullable(),
  lunar_birth_month: z.number().int().min(1).max(12).optional().nullable(),
  lunar_birth_day: z.number().int().min(1).max(30).optional().nullable(),
  is_deceased: z.boolean().optional(),
  is_in_law: z.boolean().optional(),
  birth_order: z.number().int().optional().nullable(),
  generation: z.number().int().optional().nullable(),
  other_names: z.string().max(500).optional().nullable(),
  place_of_birth: z.string().max(500).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
  religion: z.string().optional().nullable(),
  marital_status: z.enum(['single', 'married', 'divorced', 'widowed', 'unknown']).optional().nullable(),
  privacy_level: z.enum(['public', 'masked', 'private']).optional().nullable(),
  branch_id: z.string().guid().optional().nullable(),
});

export type CreatePersonRequest = z.infer<typeof createPersonSchema>;

export const updatePersonSchema = createPersonSchema.partial();
export type UpdatePersonRequest = z.infer<typeof updatePersonSchema>;

export const listPersonsSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  search: z.string().optional(),
  branch_id: z.string().optional(),
  order_by: z.enum(['full_name', 'created_at']).optional().default('full_name'),
  order_direction: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type ListPersonsQuery = z.infer<typeof listPersonsSchema>;

export const personResponseSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  gender: z.string().nullable(),
  birth_year: z.number().nullable().optional(),
  birth_month: z.number().nullable().optional(),
  birth_day: z.number().nullable().optional(),
  death_year: z.number().nullable().optional(),
  death_month: z.number().nullable().optional(),
  death_day: z.number().nullable().optional(),
  lunar_birth_month: z.number().nullable().optional(),
  lunar_birth_day: z.number().nullable().optional(),
  is_deceased: z.boolean(),
  is_in_law: z.boolean(),
  birth_order: z.number().nullable().optional(),
  generation: z.number().nullable().optional(),
  other_names: z.string().nullable().optional(),
  place_of_birth: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
  religion: z.string().nullable().optional(),
  marital_status: z.string().nullable().optional(),
  privacy_level: z.string().nullable().optional(),
  branch_id: z.string().nullable().optional(),
  created_at: z.date().or(z.string()),
  updated_at: z.date().or(z.string()),
});

export type PersonResponse = z.infer<typeof personResponseSchema>;

export const personListResponseSchema = z.object({
  persons: z.array(personResponseSchema),
  total: z.number().int(),
  page: z.number().int(),
  limit: z.number().int(),
  hasMore: z.boolean(),
});

export type PersonListResponse = z.infer<typeof personListResponseSchema>;
