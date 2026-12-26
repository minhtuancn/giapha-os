'use client';

/**
 * The browser's side of the session: is there one, and how to end it.
 * Renewing tokens is the API client's job, so only one renewal runs at a time.
 */

import { useCallback } from 'react';
import { useHydrated } from '@/hooks/useClientValue';
import { apiClient } from '@/utils/api/client';
import { clearTokens, getRefreshToken, isAccessTokenValid } from '@/utils/auth/jwt';

interface UseJWTReturn {
  /** True until the browser's storage can be read. */
  isLoading: boolean;
  logout: () => Promise<void>;
  /** A usable access token, or the means to renew it. */
  hasSession: () => boolean;
}

export function useJWT(): UseJWTReturn {
  const isLoading = !useHydrated();

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiClient.post('/api/v1/auth/logout');
    } catch (err) {
      console.error('Logout API error:', err);
    } finally {
      clearTokens();
    }
  }, []);

  const hasSession = useCallback(
    () => isAccessTokenValid() || getRefreshToken() !== null,
    [],
  );

  return { isLoading, logout, hasSession };
}
