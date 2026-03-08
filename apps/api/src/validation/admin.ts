import { z } from 'zod';

// Query schemas
export const listAdminMembersQuerySchema = z.object({
  role: z.enum(['admin', 'editor', 'member']).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const listAuditLogsQuerySchema = z.object({
  action: z.enum(['create', 'update', 'delete']).optional(),
  entity_type: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const dashboardStatsResponseSchema = z.object({
  familyStats: z.object({
    total_members: z.number(),
    total_branches: z.number(),
    total_photos: z.number(),
    total_events: z.number(),
    created_at: z.date(),
    updated_at: z.date(),
  }),
  memberStats: z.object({
    active: z.number(),
    suspended: z.number(),
    deleted: z.number(),
    by_role: z.object({
      admin: z.number(),
      editor: z.number(),
      member: z.number(),
    }),
  }),
  activityStats: z.object({
    events_this_month: z.number(),
    events_this_year: z.number(),
    newest_member: z.date().nullable(),
    last_update: z.date().nullable(),
  }),
});

export const memberInfoResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  full_name: z.string().nullable(),
  role: z.string(),
  account_status: z.string(),
  created_at: z.date(),
  updated_at: z.date(),
});

export const memberListResponseSchema = z.object({
  members: z.array(memberInfoResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

export const auditLogResponseSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  action: z.string(),
  entity_type: z.string(),
  entity_id: z.string(),
  changes: z.string().nullable(),
  created_at: z.date(),
});

export const auditLogListResponseSchema = z.object({
  logs: z.array(auditLogResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

// Types
export type ListAdminMembersQuery = z.infer<typeof listAdminMembersQuerySchema>;
export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
export type DashboardStatsResponse = z.infer<typeof dashboardStatsResponseSchema>;
export type MemberInfoResponse = z.infer<typeof memberInfoResponseSchema>;
export type MemberListResponse = z.infer<typeof memberListResponseSchema>;
export type AuditLogResponse = z.infer<typeof auditLogResponseSchema>;
export type AuditLogListResponse = z.infer<typeof auditLogListResponseSchema>;
