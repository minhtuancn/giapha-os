/**
 * API Client with JWT Authentication
 * Handles JWT token injection, refresh on 401, and error handling
 */

import {
  getAccessToken,
  getRefreshToken,
  getRememberMe,
  setTokens,
  clearTokens,
  isTokenExpired,
} from '@/utils/auth/jwt';

import { clearSelectedFamily } from '@/utils/family/selection';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface ApiErrorResponse {
  error: string;
  message: string;
  code?: string;
  status?: number;
}

interface ApiResponse<T> {
  data?: T;
  error?: ApiErrorResponse;
  status: number;
}

/**
 * Normalize any API error response into ApiErrorResponse
 */
function normalizeError(data: any, status: number): ApiErrorResponse {
  const errData = data?.error || data;
  if (typeof errData === 'string') {
    return { error: errData, message: errData, code: data?.code, status };
  }
  return {
    error: errData?.message || errData?.error || 'Request failed',
    message: errData?.message || errData?.error || 'Request failed',
    code: errData?.code || data?.code,
    status,
  };
}

/** True when the API refused the x-family-id header rather than the token. */
export async function isStaleFamily(response: Response): Promise<boolean> {
  const body = await response.clone().json().catch(() => null);
  return body?.error === 'Not a member of this family';
}

class ApiClient {
  private baseUrl: string;
  private isRefreshing = false;
  private refreshQueue: Array<(token: string) => void> = [];

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Queue requests while token is being refreshed
   */
  private queueRefresh(callback: (token: string) => void): void {
    this.refreshQueue.push(callback);
  }

  /**
   * Process queued requests after token refresh
   */
  private processRefreshQueue(token: string): void {
    this.refreshQueue.forEach(callback => callback(token));
    this.refreshQueue = [];
  }

  /**
   * Refresh the access token using refresh token
   */
  async refreshAccessToken(): Promise<string | null> {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearTokens();
      return null;
    }

    try {
      const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!response.ok) {
        clearTokens();
        return null;
      }

      const data = await response.json();
      const newAccessToken = data.access_token || data.accessToken;
      const newRefreshToken = data.refresh_token || data.refreshToken || refreshToken;

      setTokens(newAccessToken, newRefreshToken, getRememberMe());
      return newAccessToken;
    } catch (error) {
      console.error('Token refresh failed:', error);
      clearTokens();
      return null;
    }
  }

  /**
   * The access token, refreshed first when it has expired
   */
  async getValidToken(): Promise<string | null> {
    let token = getAccessToken();

    if (token && isTokenExpired(token)) {
      if (!this.isRefreshing) {
        this.isRefreshing = true;
        token = await this.refreshAccessToken();
        this.isRefreshing = false;
        this.processRefreshQueue(token || '');
      } else {
        // Wait for refresh to complete
        await new Promise(resolve => this.queueRefresh(() => resolve(null)));
        token = getAccessToken();
      }
    }

    return token;
  }

  /**
   * Add JWT token to request headers
   */
  private async getHeaders(
    options?: RequestInit
  ): Promise<Record<string, string>> {
    // When body is FormData, let the browser set Content-Type with the
    // correct multipart boundary. Forcing application/json would break uploads.
    const isFormData =
      typeof FormData !== 'undefined' && options?.body instanceof FormData;
    const headers: Record<string, string> = isFormData
      ? { ...((options?.headers as Record<string, string>) || {}) }
      : {
          'Content-Type': 'application/json',
          ...((options?.headers as Record<string, string>) || {}),
        };

    const token = await this.getValidToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (typeof window !== 'undefined') {
      const familyId = localStorage.getItem("current_family_id");
      if (familyId) {
        headers['x-family-id'] = familyId;
      }
    }

    return headers;
  }

  /**
   * Generic fetch wrapper with error handling
   */
  private async fetchWithAuth(
    endpoint: string,
    options?: RequestInit
  ): Promise<Response> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = await this.getHeaders(options);

    const response = await fetch(url, {
      ...options,
      headers,
    });

    // The remembered family is one the user has left: forget it, keep the session
    if (response.status === 401 && headers['x-family-id'] && (await isStaleFamily(response))) {
      clearSelectedFamily();
      if (options?.method !== 'GET') return response;
      const { 'x-family-id': _stale, ...rest } = headers;
      return fetch(url, { ...options, headers: rest });
    }

    // Handle 401 - token might need refresh
    if (response.status === 401) {
      const accessToken = await this.refreshAccessToken();
      if (accessToken) {
        // Retry request with new token
        const retryHeaders = { ...headers };
        retryHeaders['Authorization'] = `Bearer ${accessToken}`;
        return fetch(url, {
          ...options,
          headers: retryHeaders,
        });
      } else {
        // Refresh failed, redirect to login
        clearTokens();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }

    return response;
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
    try {
      const response = await this.fetchWithAuth(endpoint, {
        ...options,
        method: 'GET',
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: normalizeError(data, response.status),
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('GET request failed:', error);
      return {
        error: {
          error: 'NETWORK_ERROR',
          message: 'Failed to fetch data',
        },
        status: 0,
      };
    }
  }

  /**
   * POST whose answer is read as it comes; the caller reads the body (and its error, when not ok).
   */
  async postStream(endpoint: string, body: unknown): Promise<Response> {
    return this.fetchWithAuth(endpoint, { method: 'POST', body: JSON.stringify(body) });
  }

  /**
   * POST request
   */
  async post<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestInit
  ): Promise<ApiResponse<T>> {
    try {
      // Pass FormData through verbatim (for multipart uploads); JSON.stringify everything else.
      const isFormData =
        typeof FormData !== 'undefined' && body instanceof FormData;
      const finalBody = body
        ? isFormData
          ? body
          : JSON.stringify(body)
        : undefined;

      const response = await this.fetchWithAuth(endpoint, {
        ...options,
        method: 'POST',
        body: finalBody,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: normalizeError(data, response.status),
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('POST request failed:', error);
      return {
        error: {
          error: 'NETWORK_ERROR',
          message: 'Failed to post data',
        },
        status: 0,
      };
    }
  }

  /**
   * PATCH request
   */
  async patch<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestInit
  ): Promise<ApiResponse<T>> {
    try {
      const isFormData =
        typeof FormData !== 'undefined' && body instanceof FormData;
      const finalBody = body
        ? isFormData
          ? body
          : JSON.stringify(body)
        : undefined;
      const response = await this.fetchWithAuth(endpoint, {
        ...options,
        method: 'PATCH',
        body: finalBody,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: normalizeError(data, response.status),
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('PATCH request failed:', error);
      return {
        error: {
          error: 'NETWORK_ERROR',
          message: 'Failed to patch data',
        },
        status: 0,
      };
    }
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, options?: RequestInit): Promise<ApiResponse<T>> {
    try {
      const response = await this.fetchWithAuth(endpoint, {
        ...options,
        method: 'DELETE',
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: normalizeError(data, response.status),
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('DELETE request failed:', error);
      return {
        error: {
          error: 'NETWORK_ERROR',
          message: 'Failed to delete data',
        },
        status: 0,
      };
    }
  }

  /**
   * PUT request
   */
  async put<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestInit
  ): Promise<ApiResponse<T>> {
    try {
      const isFormData =
        typeof FormData !== 'undefined' && body instanceof FormData;
      const finalBody = body
        ? isFormData
          ? body
          : JSON.stringify(body)
        : undefined;
      const response = await this.fetchWithAuth(endpoint, {
        ...options,
        method: 'PUT',
        body: finalBody,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          error: normalizeError(data, response.status),
          status: response.status,
        };
      }

      return {
        data,
        status: response.status,
      };
    } catch (error) {
      console.error('PUT request failed:', error);
      return {
        error: {
          error: 'NETWORK_ERROR',
          message: 'Failed to put data',
        },
        status: 0,
      };
    }
  }
}

// Export singleton instance
export const apiClient = new ApiClient();
export default apiClient;
