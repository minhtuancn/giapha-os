import { z } from 'zod';

// Role types
export const roleEnum = z.enum(['member', 'editor', 'admin']);

// Request schemas
export const createInvitationSchema = z.object({
  email: z.string().email('Invalid email format'),
  role: roleEnum.default('member'),
  branch_id: z.string().uuid('Invalid branch ID'),
});

export const acceptInvitationSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

// Query schemas
export const listInvitationsQuerySchema = z.object({
  status: z.enum(['pending', 'accepted']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const invitationResponseSchema = z.object({
  id: z.string(),
  family_id: z.string(),
  email: z.string(),
  role: z.string(),
  token: z.string(),
  is_accepted: z.boolean(),
  accepted_by: z.string().nullable(),
  created_at: z.date(),
  expires_at: z.date(),
});

export const invitationListResponseSchema = z.object({
  invitations: z.array(invitationResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

export const acceptInvitationResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  user_id: z.string().optional(),
});

// Types
export type CreateInvitationRequest = z.infer<typeof createInvitationSchema>;
export type AcceptInvitationRequest = z.infer<typeof acceptInvitationSchema>;
export type ListInvitationsQuery = z.infer<typeof listInvitationsQuerySchema>;
export type InvitationResponse = z.infer<typeof invitationResponseSchema>;
export type InvitationListResponse = z.infer<typeof invitationListResponseSchema>;
export type AcceptInvitationResponse = z.infer<typeof acceptInvitationResponseSchema>;
export type Role = z.infer<typeof roleEnum>;
