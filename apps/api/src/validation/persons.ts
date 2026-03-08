import { z } from 'zod';

/**
 * Person validation schemas
 * Handles: GET /persons, POST /persons, GET /persons/:id, PATCH /persons/:id
 */

// Base person schema with all possible fields
const basePerson = {
  name: z.string().min(1).max(255),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  birth_date: z.string().date().optional().nullable(),
  death_date: z.string().date().optional().nullable(),
  gender: z.enum(['M', 'F', 'Other']).optional(),
  religion: z.enum(['Buddhist', 'Catholic', 'Christian', 'Muslim', 'Hindu', 'Other', 'None']).optional().nullable(),
  marital_status: z.enum(['Single', 'Married', 'Divorced', 'Widowed']).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  relationship_notes: z.string().max(500).optional().nullable(),
  avatar_url: z.string().url().optional().nullable(),
  branch_id: z.number().int().positive().optional(),
  generation: z.number().int().min(0).optional(),
};

/**
 * POST /api/v1/persons - Create person
 * Required: name, branch_id
 */
export const createPersonSchema = z.object({
  name: basePerson.name,
  email: basePerson.email,
  phone: basePerson.phone,
  birth_date: basePerson.birth_date,
  death_date: basePerson.death_date,
  gender: basePerson.gender,
  religion: basePerson.religion,
  marital_status: basePerson.marital_status,
  notes: basePerson.notes,
  relationship_notes: basePerson.relationship_notes,
  branch_id: basePerson.branch_id,
  generation: basePerson.generation,
});

export type CreatePersonRequest = z.infer<typeof createPersonSchema>;

/**
 * PATCH /api/v1/persons/:id - Update person
 * All fields optional
 */
export const updatePersonSchema = createPersonSchema.partial();

export type UpdatePersonRequest = z.infer<typeof updatePersonSchema>;

/**
 * GET /api/v1/persons - List persons query
 * Supports pagination, search, filtering
 */
export const listPersonsSchema = z.object({
  page: z.string().regex(/^\d+$/).optional().default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).optional().default('20').transform(Number),
  search: z.string().optional(),
  branch_id: z.string().regex(/^\d+$/).optional().transform(Number),
  generation: z.string().regex(/^\d+$/).optional().transform(Number),
  order_by: z.enum(['name', 'birth_date', 'created_at']).optional().default('name'),
  order_direction: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type ListPersonsQuery = z.infer<typeof listPersonsSchema>;

/**
 * Private details schema (notes, religion, marital_status)
 */
export const updatePersonDetailsSchema = z.object({
  notes: basePerson.notes,
  religion: basePerson.religion,
  marital_status: basePerson.marital_status,
  relationship_notes: basePerson.relationship_notes,
}).partial();

export type UpdatePersonDetailsRequest = z.infer<typeof updatePersonDetailsSchema>;

/**
 * Response schemas
 */

export const personResponseSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  birth_date: z.string().nullable(),
  death_date: z.string().nullable(),
  gender: z.string().nullable(),
  avatar_url: z.string().nullable(),
  branch_id: z.number().int(),
  generation: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable(),
  // Private fields (role-based):
  religion: z.string().nullable().optional(),
  marital_status: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  relationship_notes: z.string().nullable().optional(),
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

export const personDetailsResponseSchema = z.object({
  notes: z.string().nullable(),
  religion: z.string().nullable(),
  marital_status: z.string().nullable(),
  relationship_notes: z.string().nullable(),
});

export type PersonDetailsResponse = z.infer<typeof personDetailsResponseSchema>;
