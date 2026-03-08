import { PrismaClient } from '@prisma/client';
import { ApiError, ErrorCodes } from '../../errors';
import { validatePasswordStrength, hashPassword } from '../../utils/password';
import { registerSchema } from '../../utils/validation';
import { generateAccessTokenPayload, generateRefreshTokenPayload } from '../../utils/jwt';
import { rateLimiters } from '../../middleware/rateLimit';
// Initialize Prisma Client
const prisma = new PrismaClient();
/**
 * POST /api/v1/auth/register
 * Register a new user account
 */
export async function register(request, reply) {
    try {
        // Get client IP for rate limiting
        const clientIp = request.ip;
        // Check rate limit (5 attempts per 15 minutes per IP)
        const rateLimitCheck = rateLimiters.register(clientIp);
        if (!rateLimitCheck.allowed) {
            return reply.status(429).send({
                success: false,
                error: {
                    code: ErrorCodes.RATE_LIMIT_EXCEEDED,
                    message: 'Too many registration attempts. Please try again later.',
                },
            });
        }
        // Validate request body
        const validationResult = registerSchema.safeParse(request.body);
        if (!validationResult.success) {
            throw new ApiError(ErrorCodes.VALIDATION_ERROR, 400, 'Invalid registration data', {
                errors: validationResult.error.errors.map((e) => ({
                    path: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        const { email, password, firstName, lastName } = validationResult.data;
        // Validate password strength
        const passwordStrength = validatePasswordStrength(password);
        if (!passwordStrength.valid) {
            throw new ApiError(ErrorCodes.WEAK_PASSWORD, 400, 'Password does not meet strength requirements', { errors: passwordStrength.errors });
        }
        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });
        if (existingUser) {
            throw new ApiError(ErrorCodes.USER_EXISTS, 409, 'A user with this email already exists');
        }
        // Hash password
        const password_hash = await hashPassword(password);
        // Create user
        const user = await prisma.user.create({
            data: {
                email,
                password_hash,
                full_name: lastName ? `${firstName} ${lastName}` : firstName,
                role: 'member',
                account_status: 'active',
            },
        });
        // Generate tokens
        const fastify = request.server;
        const accessTokenPayload = generateAccessTokenPayload(user.id, user.role);
        const accessToken = fastify.jwt.sign(accessTokenPayload, { expiresIn: '15m' });
        // Create refresh token session
        const refreshTokenPayload = generateRefreshTokenPayload(user.id);
        const refreshToken = fastify.jwt.sign(refreshTokenPayload, { expiresIn: '30d' });
        // Store refresh token in database
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
        await prisma.userSession.create({
            data: {
                user_id: user.id,
                refresh_token: refreshToken,
                expires_at: expiresAt,
            },
        });
        // Return response
        return reply.status(201).send({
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
        const err = error;
        if (err instanceof ApiError) {
            return reply.status(err.status).send({
                success: false,
                error: {
                    code: err.code,
                    message: err.message,
                    details: err.details,
                },
            });
        }
        console.error('Registration error:', error);
        return reply.status(500).send({
            success: false,
            error: {
                code: ErrorCodes.INTERNAL_SERVER_ERROR,
                message: 'Registration failed',
            },
        });
    }
}
//# sourceMappingURL=register.js.map