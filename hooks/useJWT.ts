'use client';

/**
 * useJWT Hook
 * Manages JWT tokens, refresh, and logout
 */

import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  isAccessTokenValid,
  shouldRefreshToken,
  getCurrentUser,
} from '@/utils/auth/jwt';
import { useCallback, useState, useEffect } from 'react';
import { apiClient } from '@/utils/api/client';

interface UseJWTReturn {
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  error: string | null;
  logout: () => Promise<void>;
  refresh: () => Promise<boolean>;
  hasValidToken: () => boolean;
  getCurrentUser: () => unknown;
}

export function useJWT(): UseJWTReturn {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize tokens from localStorage
  useEffect(() => {
    const access = getAccessToken();
    const refresh = getRefreshToken();

    setAccessToken(access);
    setRefreshToken(refresh);
    setIsLoading(false);

    // Set up auto-refresh interval
    if (access && !shouldRefreshToken()) {
      const _timeUntilRefresh = 5 * 60 * 1000; // 5 minutes before expiry
      const interval = setInterval(() => {
        if (shouldRefreshToken()) {
          refresh_internal();
        }
      }, 60000); // Check every minute

      return () => clearInterval(interval);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Internal refresh function
  const refresh_internal = useCallback(async (): Promise<boolean> => {
    const refresh = getRefreshToken();
    if (!refresh) {
      setError('No refresh token available');
      return false;
    }

    try {
      const response = await apiClient.post('/api/v1/auth/refresh', {
        refresh_token: refresh,
      });

      if (response.error || !response.data) {
        setError('Failed to refresh token');
        clearTokens();
        setAccessToken(null);
        setRefreshToken(null);
        return false;
      }

      const data = response.data as Record<string, unknown>;
      const newAccess = (data.access_token || data.accessToken) as string;
      const newRefresh = (data.refresh_token || data.refreshToken || refresh) as string;
      setTokens(newAccess, newRefresh);
      setAccessToken(newAccess);
      setRefreshToken(newRefresh);
      setError(null);
      return true;
    } catch (err) {
      console.error('Token refresh error:', err);
      setError('Token refresh failed');
      clearTokens();
      setAccessToken(null);
      setRefreshToken(null);
      return false;
    }
  }, []);

  // Public refresh method
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const refresh = useCallback(refresh_internal, []);

  // Logout
  const logout = useCallback(async (): Promise<void> => {
    try {
      // Call logout endpoint if it exists
      await apiClient.post('/api/v1/auth/logout');
    } catch (err) {
      console.error('Logout API error:', err);
    } finally {
      clearTokens();
      setAccessToken(null);
      setRefreshToken(null);
      setError(null);
    }
  }, []);

  // Check if token is valid
  const hasValidToken = useCallback((): boolean => {
    return isAccessTokenValid();
  }, []);

  // Get current user from token
  const getCurrentUserData = useCallback(() => {
    return getCurrentUser();
  }, []);

  return {
    accessToken,
    refreshToken,
    isLoading,
    error,
    logout,
    refresh,
    hasValidToken,
    getCurrentUser: getCurrentUserData,
  };
}
