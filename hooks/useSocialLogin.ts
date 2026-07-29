"use client";

/**
 * useSocialLogin — detects OAuth redirect (social_login cookie) and saves tokens to localStorage.
 * Call this once at the app root or login page.
 */

import { useEffect } from "react";
import { setTokens } from "@/utils/auth/jwt";
import { useRouter } from "next/navigation";

export function useSocialLogin() {
  const router = useRouter();

  useEffect(() => {
    // Check if we just came back from a social login redirect
    const socialLoginCookie = document.cookie
      .split("; ")
      .find((row) => row.startsWith("social_login="));

    if (socialLoginCookie) {
      // Read tokens from cookies and persist to localStorage
      const accessToken = document.cookie
        .split("; ")
        .find((row) => row.startsWith("access_token="))
        ?.split("=")[1];

      const refreshToken = document.cookie
        .split("; ")
        .find((row) => row.startsWith("refresh_token="))
        ?.split("=")[1];

      if (accessToken && refreshToken) {
        setTokens(accessToken, refreshToken, true);
      }

      // Clear the social_login cookie
      document.cookie = "social_login=; path=/; max-age=0";
    }
  }, [router]);
}
