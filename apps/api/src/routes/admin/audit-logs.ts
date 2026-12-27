import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';
import { listAuditLogsQuerySchema } from '../../validation/admin.js';


export async function listAuditLogs(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    // Check authorization (admin only)
    if (user.role !== 'admin') {
      throw new ApiError('FORBIDDEN', 403, 'Only admins can view audit logs');
    }

    // Parse and validate query params
    const query = listAuditLogsQuerySchema.parse(request.query);
    const skip = (query.page - 1) * query.limit;

    // Build where clause
    // AuditLog fields changed: user_id -> changed_by, entity_type/entity_id -> person_id/person_name/field_changed
    // changes -> old_value/new_value, ip_address/user_agent -> changed_by_email
    const where: any = {};

    if (query.action) {
      where.action = query.action;
    }

    // entity_type filter no longer applies directly; could filter by person_id instead
    if (query.entity_type) {
      // Best effort: if entity_type was 'person', we can't filter the same way
      // Just skip this filter as the field no longer exists
    }

    // Fetch audit logs
    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: query.limit,
        select: {
          id: true,
          changed_by: true,
          changed_by_email: true,
          action: true,
          person_id: true,
          person_name: true,
          field_changed: true,
          old_value: true,
          new_value: true,
          changed_at: true,
        },
        orderBy: { changed_at: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);

    reply.send({
      logs: logs.map(log => ({
        id: log.id,
        changed_by: log.changed_by,
        changed_by_email: log.changed_by_email,
        action: log.action,
        person_id: log.person_id,
        person_name: log.person_name,
        field_changed: log.field_changed,
        old_value: log.old_value,
        new_value: log.new_value,
        changed_at: log.changed_at,
      })),
      total,
      page: query.page,
      pageSize: query.limit,
      hasMore: query.page * query.limit < total,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing audit logs:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list audit logs',
    });
  }
}
