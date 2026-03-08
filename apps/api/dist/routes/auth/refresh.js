import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { refreshSchema } from '../../utils/validation';
import { generateAccessTokenPayload } from '../../utils/jwt';
import { isTokenValid } from '../../utils/jwt';
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/refresh
 * Refresh access token using refresh token
 */
export async function refresh(request, reply) {
    try {
        // Validate request body
        const validationResult = refreshSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid refresh request', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { refreshToken } = validationResult.data;
        // Verify refresh token signature and get payload
        const fastify = request.server;
        let decoded;
        try {
            decoded = fastify.jwt.verify(refreshToken);
        }
        catch (err) {
            throw new ApiError(ErrorCodes.TOKEN_INVALID, 401, 'Invalid refresh token');
        }
        // Check if token is not expired
        if (!isTokenValid(new Date(decoded.exp * 1000))) {
            throw new ApiError(ErrorCodes.TOKEN_EXPIRED, 401, 'Refresh token has expired');
        }
        // Check if token is not revoked
        const session = await prisma.userSession.findUnique({
            where: { refresh_token: refreshToken },
        });
        if (!session) {
            throw new ApiError(ErrorCodes.TOKEN_REVOKED, 401, 'Refresh token has been revoked');
        }
        // Check session expiry
        if (session.expires_at < new Date()) {
            throw new ApiError(ErrorCodes.TOKEN_EXPIRED, 401, 'Session has expired');
        }
        // Get user
        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
        });
        if (!user) {
            throw new ApiError(ErrorCodes.USER_NOT_FOUND, 404, 'User not found');
        }
        // Generate new access token
        const accessTokenPayload = generateAccessTokenPayload(user.id, user.role);
        const accessToken = fastify.jwt.sign(accessTokenPayload, { expiresIn: '15m' });
        return reply.send({
            success: true,
            data: {
                accessToken,
            },
        });
    }
    catch (error) {
        if (error instanceof ApiError) {
            return reply.status(error.status).send({
                success: false,
                error: {
                    code: error.code,
                    message: error.message,
                    details: error.details,
                },
            });
        }
        console.error('Refresh error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Token refresh failed',
            },
        });
    }
}
//# sourceMappingURL=refresh.js.map