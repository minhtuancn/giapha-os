import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from "../../lib/prisma.js";
import { ApiError } from '../../errors.js';


export async function getTelegramBot(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      throw new ApiError('UNAUTHORIZED', 401, 'User not authenticated');
    }

    const query = request.query as { branch_id?: string };

    // Build where clause
    const where: any = { platform: 'telegram' };

    if (query.branch_id) {
      where.branch_id = query.branch_id;
    }

    // Fetch telegram bots
    const bots = await prisma.branchBot.findMany({
      where,
      orderBy: { created_at: 'desc' },
    });

    reply.send({
      bots: bots.map(bot => ({
        id: bot.id,
        branch_id: bot.branch_id,
        platform: bot.platform,
        bot_username: bot.bot_username,
        chat_id: bot.chat_id,
        webhook_registered: bot.webhook_registered,
        is_active: bot.is_active,
        ai_enabled: bot.ai_enabled,
        ai_provider: bot.ai_provider,
        ai_model: bot.ai_model,
        created_by: bot.created_by,
        created_at: bot.created_at,
        updated_at: bot.updated_at,
      })),
      total: bots.length,
    });
  } catch (error: any) {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        error: error.code,
        message: error.message,
      });
    }
    console.error('Error listing telegram bots:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to list telegram bot configurations',
    });
  }
}
