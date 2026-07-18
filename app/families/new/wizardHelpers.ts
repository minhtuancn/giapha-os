// app/families/new/wizardHelpers.ts

export interface WizardData {
  type: 'noi' | 'ngoai' | 'vo_chong' | 'custom' | ''
  name: string
  slug: string
  description: string
  founderName: string
  founderGender: 'male' | 'female' | ''
  founderBirthYear: string
  founderDeathYear: string
  inviteEmails: string
}

export const WIZARD_DRAFT_KEY = 'giapha_wizard_draft'

/** Convert a display name to a URL-safe slug. */
export function slugify(name: string): string {
  return name.trim().toLowerCase().replace(/[\s-]+/g, '-').replace(/^-+|-+$/g, '')
}

/**
 * Generate a suggested family name based on type + user's display name.
 * Returns '' for 'custom' type or when userName is empty.
 */
export function getDefaultFamilyName(
  type: WizardData['type'],
  userName: string,
  prefixes: Partial<Record<WizardData['type'], string>>,
): string {
  if (!userName || type === 'custom') return ''
  const prefix = prefixes[type]
  if (!prefix) return ''
  return `${prefix} - ${userName}`
}

/**
 * Validate wizard step data. Returns a locale-independent error code or null.
 */
export function validateStep(step: number, data: WizardData): 'typeRequired' | 'nameRequired' | 'nameTooShort' | null {
  if (step === 1) {
    if (!data.type) return 'typeRequired'
    return null
  }
  if (step === 2) {
    if (!data.name.trim()) return 'nameRequired'
    if (data.name.trim().length < 3) return 'nameTooShort'
    return null
  }
  // Steps 3 and 4 are fully optional
  return null
}
