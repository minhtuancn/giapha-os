import jwt from '@fastify/jwt';
/**
 * Configure JWT authentication middleware for Fastify
 */
export async function configureJwt(fastify) {
    const secret = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
    await fastify.register(jwt, {
        secret,
        sign: {
            expiresIn: '15m', // Access token: 15 minutes
        },
    });
    // Decorate Fastify with auth guard
    fastify.decorate('authenticate', async function (request, reply) {
        try {
            await request.jwtVerify();
        }
        catch (err) {
            reply.status(401).send({
                success: false,
                error: {
                    code: 'UNAUTHORIZED',
                    message: 'Invalid or missing authentication token',
                },
            });
        }
    });
}
//# sourceMappingURL=auth.js.map