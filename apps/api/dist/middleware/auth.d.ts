import { FastifyInstance } from 'fastify';
/**
 * Configure JWT authentication middleware for Fastify
 */
export declare function configureJwt(fastify: FastifyInstance): Promise<void>;
/**
 * Type declaration for Fastify with JWT
 */
declare module 'fastify' {
    interface FastifyInstance {
        authenticate: any;
    }
}
//# sourceMappingURL=auth.d.ts.map