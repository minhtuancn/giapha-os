import axios from 'axios';
import { ApiError, } from '@giapha-os/types';
/**
 * Giapha OS API Client
 * Shared client used by web and mobile applications
 */
export class GiaphaOSApiClient {
    constructor(baseURL = 'http://localhost:3000/api/v1') {
        this.baseURL = baseURL;
        this.client = axios.create({
            baseURL,
            timeout: 10000,
            headers: {
                'Content-Type': 'application/json',
            },
        });
        // Add request interceptor for authentication
        this.client.interceptors.request.use((config) => {
            const token = this.getAccessToken();
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
            return config;
        });
        // Add response interceptor for error handling
        this.client.interceptors.response.use((response) => response, (error) => {
            var _a;
            if (((_a = error.response) === null || _a === void 0 ? void 0 : _a.status) === 401) {
                this.handleUnauthorized();
            }
            throw this.transformError(error);
        });
    }
    // =========================================================================
    // Authentication Endpoints
    // =========================================================================
    async login(email, password) {
        const response = await this.client.post('/auth/login', {
            email,
            password,
        });
        if (!response.data.success || !response.data.data) {
            throw new ApiError('LOGIN_FAILED', 400, 'Login failed');
        }
        const token = response.data.data;
        this.setTokens(token);
        return token;
    }
    async refreshToken() {
        const refreshToken = this.getRefreshToken();
        if (!refreshToken) {
            throw new ApiError('NO_REFRESH_TOKEN', 401, 'No refresh token available');
        }
        const response = await this.client.post('/auth/refresh', {
            refresh_token: refreshToken,
        });
        if (!response.data.success || !response.data.data) {
            throw new ApiError('REFRESH_FAILED', 400, 'Token refresh failed');
        }
        const token = response.data.data;
        this.setTokens(token);
        return token;
    }
    async logout() {
        await this.client.post('/auth/logout');
        this.clearTokens();
    }
    async getCurrentUser() {
        const response = await this.client.get('/auth/me');
        if (!response.data.success || !response.data.data) {
            throw new ApiError('GET_USER_FAILED', 400, 'Failed to fetch current user');
        }
        return response.data.data;
    }
    // =========================================================================
    // Sync Endpoint
    // =========================================================================
    async sync(since) {
        const params = since ? { since } : {};
        const response = await this.client.get('/sync', { params });
        if (!response.data.success || !response.data.data) {
            throw new ApiError('SYNC_FAILED', 400, 'Sync failed');
        }
        return response.data.data;
    }
    // =========================================================================
    // Token Management
    // =========================================================================
    setTokens(token) {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('access_token', token.access_token);
            localStorage.setItem('refresh_token', token.refresh_token);
            localStorage.setItem('token_expires_at', (Date.now() + token.expires_in * 1000).toString());
        }
    }
    getAccessToken() {
        if (typeof localStorage === 'undefined')
            return null;
        return localStorage.getItem('access_token');
    }
    getRefreshToken() {
        if (typeof localStorage === 'undefined')
            return null;
        return localStorage.getItem('refresh_token');
    }
    clearTokens() {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('token_expires_at');
        }
    }
    // =========================================================================
    // Error Handling
    // =========================================================================
    handleUnauthorized() {
        this.clearTokens();
        // Trigger redirect to login (implementation depends on app)
        if (typeof window !== 'undefined') {
            window.location.href = '/login';
        }
    }
    transformError(error) {
        var _a, _b, _c;
        if ((_b = (_a = error.response) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.error) {
            const err = error.response.data.error;
            return new ApiError(err.code || 'UNKNOWN_ERROR', error.response.status, err.message || 'An error occurred', err.details);
        }
        if (error.message === 'Network Error') {
            return new ApiError('NETWORK_ERROR', 0, 'Network connection failed');
        }
        return new ApiError('UNKNOWN_ERROR', ((_c = error.response) === null || _c === void 0 ? void 0 : _c.status) || 500, error.message || 'An unknown error occurred');
    }
}
// Export singleton instance
export const apiClient = new GiaphaOSApiClient();
//# sourceMappingURL=index.js.map