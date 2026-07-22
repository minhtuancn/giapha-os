export const VITE_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export function getAuthToken(): string | null {
  return localStorage.getItem('zalo_auth_token');
}

export function getFamilyId(): string | null {
  return localStorage.getItem('zalo_family_id');
}

export function setAuthData(token: string, familyId: string) {
  localStorage.setItem('zalo_auth_token', token);
  localStorage.setItem('zalo_family_id', familyId);
}

export function clearAuthData() {
  localStorage.removeItem('zalo_auth_token');
  localStorage.removeItem('zalo_family_id');
}

export async function apiFetch(endpoint: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const familyId = getFamilyId();

  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  
  if (familyId) {
    headers.set('X-Family-ID', familyId);
  }

  const url = `${VITE_API_URL}${endpoint}`;
  
  return fetch(url, {
    ...options,
    headers,
  });
}
