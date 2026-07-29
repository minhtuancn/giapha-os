import { getAccessToken } from "@/utils/auth/jwt";

export async function customFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const familyId = typeof window !== 'undefined' ? localStorage.getItem('current_family_id') : null;

  // Convert init to a new object to safely mutate
  const options = { ...init };

  const urlStr = typeof input === 'string' ? input : (input instanceof URL ? input.toString() : input.url);
  if (urlStr.includes('/api/v1/')) {
    const headers = new Headers(options.headers);

    // Add JWT token for authenticated API calls
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    // Add family context header
    if (familyId) {
      headers.set('x-family-id', familyId);
    }

    options.headers = headers;
  }

  return fetch(input, options);
}
