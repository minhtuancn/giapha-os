import { FastifyRequest, FastifyReply } from 'fastify';

export async function getNotificationChannels(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Authentication
    const user = request.user as any;
    if (!user?.userId) {
      return reply.status(401).send({
        error: 'UNAUTHORIZED',
        message: 'User not authenticated',
      });
    }

    // Return available channels
    reply.send({
      channels: ['email', 'telegram', 'zalo', 'push'],
    });
  } catch (error: any) {
    console.error('Error getting notification channels:', error);
    reply.status(500).send({
      error: 'INTERNAL_ERROR',
      message: 'Failed to get notification channels',
    });
  }
}
