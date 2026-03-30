// apps/web/app/families/new/wizardHelpers.ts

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

const TYPE_PREFIXES: Record<string, string> = {
  noi: 'Họ nội',
  ngoai: 'Họ ngoại',
  vo_chong: 'Gia phả',
}

/**
 * Generate a suggested family name based on type + user's display name.
 * Returns '' for 'custom' type or when userName is empty.
 */
export function getDefaultFamilyName(type: string, userName: string): string {
  if (!userName || type === 'custom') return ''
  const prefix = TYPE_PREFIXES[type]
  if (!prefix) return ''
  return `${prefix} - ${userName}`
}

/**
 * Validate wizard step data. Returns error message string or null if valid.
 */
export function validateStep(step: number, data: WizardData): string | null {
  if (step === 1) {
    if (!data.type) return 'Vui lòng chọn loại gia phả'
    return null
  }
  if (step === 2) {
    if (!data.name.trim()) return 'Tên gia phả không được để trống'
    if (data.name.trim().length < 3) return 'Tên gia phả phải có ít nhất 3 ký tự'
    return null
  }
  // Steps 3 and 4 are fully optional
  return null
}
