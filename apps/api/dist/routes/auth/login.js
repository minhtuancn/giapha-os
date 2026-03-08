import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { comparePassword } from '../../utils/password';
import { loginSchema } from '../../utils/validation';
import { generateAccessTokenPayload, generateRefreshTokenPayload } from '../../utils/jwt';
import { rateLimiters } from '../../middleware/rateLimit';
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/login
 * Authenticate user and issue tokens
 */
export async function login(request, reply) {
    try {
        const clientIp = request.ip;
        // Check rate limit (3 failed attempts per 5 minutes per IP)
        const rateLimitCheck = rateLimiters.login(clientIp);
        if (!rateLimitCheck.allowed) {
            return reply.status(429).send({
                success: false,
                error: {
                    code: ErrorCodes.RATE_LIMIT_EXCEEDED,
                    message: 'Too many login attempts. Please try again later.',
                },
            });
        }
        // Validate request body
        const validationResult = loginSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid login data', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { email, password } = validationResult.data;
        // Find user by email
        const user = await prisma.user.findUnique({
            where: { email },
        });
        if (!user) {
            throw new ApiError(ErrorCodes.INVALID_CREDENTIALS, 401, 'Invalid email or password');
        }
        // Verify password
        const passwordMatch = await comparePassword(password, user.password_hash);
        if (!passwordMatch) {
            throw new ApiError(ErrorCodes.INVALID_CREDENTIALS, 401, 'Invalid email or password');
        }
        // Check account status
        if (user.account_status === 'suspended') {
            throw new ApiError(ErrorCodes.FORBIDDEN, 403, 'Account is suspended');
        }
        if (user.account_status === 'deleted') {
            throw new ApiError(ErrorCodes.FORBIDDEN, 403, 'Account no longer exists');
        }
        // Generate tokens
        const fastify = request.server;
        const accessTokenPayload = generateAccessTokenPayload(user.id, user.role);
        const accessToken = fastify.jwt.sign(accessTokenPayload, { expiresIn: '15m' });
        const refreshTokenPayload = generateRefreshTokenPayload(user.id);
        const refreshToken = fastify.jwt.sign(refreshTokenPayload, { expiresIn: '30d' });
        // Store refresh token session
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await prisma.userSession.create({
            data: {
                user_id: user.id,
                refresh_token: refreshToken,
                expires_at: expiresAt,
            },
        });
        return reply.send({
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    firstName: user.full_name?.split(' ')[0] || '',
                    lastName: user.full_name?.split(' ').slice(1).join(' ') || null,
                    role: user.role,
                    createdAt: user.created_at.toISOString(),
                },
                accessToken,
                refreshToken,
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
        console.error('Login error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Login failed',
            },
        });
    }
}
//# sourceMappingURL=login.js.map