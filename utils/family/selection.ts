// The family picked in the switcher. API calls read it from localStorage
// (x-family-id header); server pages read the cookie. Always change both.

const KEY = "current_family_id";
const ONE_YEAR = 60 * 60 * 24 * 365;

export function selectFamily(familyId: string): void {
  try {
    window.localStorage.setItem(KEY, familyId);
  } catch {
    // Storage unavailable: the cookie still drives server pages.
  }
  document.cookie = `${KEY}=${encodeURIComponent(familyId)}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
}

export function selectedFamily(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearSelectedFamily(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable.
  }
  document.cookie = `${KEY}=; path=/; max-age=0; SameSite=Lax`;
}
