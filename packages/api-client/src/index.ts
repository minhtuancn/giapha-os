import axios, { AxiosInstance } from 'axios';
import {
  User,
  AuthToken,
  ApiResponse,
  Person,
  Branch,
  Relationship,
  CustomEvent,
  ApiError,
} from '@giapha-os/types';

/**
 * Giapha OS API Client
 * Shared client used by web and mobile applications
 */
export class GiaphaOSApiClient {
  private client: AxiosInstance;
  private baseURL: string;

  constructor(baseURL: string = 'http://localhost:3000/api/v1') {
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
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.handleUnauthorized();
        }
        throw this.transformError(error);
      }
    );
  }

  // =========================================================================
  // Authentication Endpoints
  // =========================================================================

  async login(email: string, password: string): Promise<AuthToken> {
    const response = await this.client.post<ApiResponse<AuthToken>>('/auth/login', {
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

  async refreshToken(): Promise<AuthToken> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError('NO_REFRESH_TOKEN', 401, 'No refresh token available');
    }

    const response = await this.client.post<ApiResponse<AuthToken>>('/auth/refresh', {
      refresh_token: refreshToken,
    });

    if (!response.data.success || !response.data.data) {
      throw new ApiError('REFRESH_FAILED', 400, 'Token refresh failed');
    }

    const token = response.data.data;
    this.setTokens(token);
    return token;
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      await this.client.post('/auth/logout', { refresh_token: refreshToken });
    }
    this.clearTokens();
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.client.get<ApiResponse<User>>('/auth/me');

    if (!response.data.success || !response.data.data) {
      throw new ApiError('GET_USER_FAILED', 400, 'Failed to fetch current user');
    }

    return response.data.data;
  }

  // =========================================================================
  // Sync Endpoint
  // =========================================================================

  async sync(since?: string): Promise<{
    persons: Person[];
    relationships: Relationship[];
    custom_events: CustomEvent[];
    branches: Branch[];
  }> {
    const params = since ? { since } : {};
    type SyncData = { persons: Person[]; relationships: Relationship[]; custom_events: CustomEvent[]; branches: Branch[] };
    const response = await this.client.get<ApiResponse<SyncData>>('/sync', { params });

    if (!response.data.success || !response.data.data) {
      throw new ApiError('SYNC_FAILED', 400, 'Sync failed');
    }

    return response.data.data;
  }

  // =========================================================================
  // Token Management
  // =========================================================================

  private setTokens(token: AuthToken): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('access_token', token.access_token);
      localStorage.setItem('refresh_token', token.refresh_token);
      localStorage.setItem('token_expires_at', (Date.now() + token.expires_in * 1000).toString());
    }
  }

  private getAccessToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem('access_token');
  }

  private getRefreshToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem('refresh_token');
  }

  private clearTokens(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('token_expires_at');
    }
  }

  // =========================================================================
  // Error Handling
  // =========================================================================

  private handleUnauthorized(): void {
    this.clearTokens();
    // Trigger redirect to login (implementation depends on app)
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  }

  private transformError(error: unknown): ApiError {
    type AxiosLike = {
      response?: { data?: { error?: { code?: string; message?: string; details?: Record<string, unknown> } }; status?: number };
      message?: string;
    };
    const e = error as AxiosLike;
    if (e.response?.data?.error) {
      const err = e.response.data.error;
      return new ApiError(
        err.code || 'UNKNOWN_ERROR',
        e.response.status ?? 500,
        err.message || 'An error occurred',
        err.details
      );
    }

    if (e.message === 'Network Error') {
      return new ApiError(
        'NETWORK_ERROR',
        0,
        'Network connection failed'
      );
    }

    return new ApiError(
      'UNKNOWN_ERROR',
      e.response?.status || 500,
      e.message || 'An unknown error occurred'
    );
  }
}

// Export singleton instance
export const apiClient = new GiaphaOSApiClient();
