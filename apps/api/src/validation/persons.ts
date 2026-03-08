import { z } from 'zod';

/**
 * Person validation schemas
 */

export const createPersonSchema = z.object({
  full_name: z.string().min(1).max(255),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  solar_birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  lunar_birthday_month: z.number().int().min(1).max(12).optional().nullable(),
  lunar_birthday_day: z.number().int().min(1).max(30).optional().nullable(),
  death_year: z.number().int().optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  religion: z.enum(['Buddhist', 'Catholic', 'Christian', 'Muslim', 'Hindu', 'Other', 'None']).optional().nullable(),
  marital_status: z.enum(['single', 'married', 'divorced', 'widowed']).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  cccd_id: z.string().max(20).optional().nullable(),
  branch_id: z.string(),
});

export type CreatePersonRequest = z.infer<typeof createPersonSchema>;

export const updatePersonSchema = createPersonSchema.partial();
export type UpdatePersonRequest = z.infer<typeof updatePersonSchema>;

export const listPersonsSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  search: z.string().optional(),
  branch_id: z.string().optional(),
  order_by: z.enum(['full_name', 'created_at', 'solar_birthday']).optional().default('full_name'),
  order_direction: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type ListPersonsQuery = z.infer<typeof listPersonsSchema>;

export const personResponseSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  solar_birthday: z.string().nullable(),
  lunar_birthday_month: z.number().nullable(),
  lunar_birthday_day: z.number().nullable(),
  death_year: z.number().nullable(),
  gender: z.string().nullable(),
  address: z.string().nullable(),
  cccd_id: z.string().nullable(),
  is_public: z.boolean(),
  is_deleted: z.boolean(),
  branch_id: z.string(),
  family_id: z.string().nullable(),
  created_by: z.string(),
  created_at: z.date().or(z.string()),
  updated_at: z.date().or(z.string()),
  religion: z.string().nullable().optional(),
  marital_status: z.string().nullable().optional(),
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
