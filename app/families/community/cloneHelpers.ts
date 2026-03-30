// app/families/community/cloneHelpers.ts
// Root copy for Jest @/ alias resolution — keep in sync with apps/web/app/families/community/cloneHelpers.ts

/**
 * Generates a unique slug for a cloned family.
 * Appends '-copy-' followed by 6 random alphanumeric chars.
 * Truncates the original slug to 90 chars to keep total ≤ 102.
 */
export function generateCloneSlug(originalSlug: string): string {
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0')
  const base = originalSlug.slice(0, 90)
  return `${base}-copy-${suffix}`
}
