import { hasMinRole, checkFamilyLimit, slugify } from '@/utils/familyAuth'
import { FamilyMemberRole } from '@/types'

// ── hasMinRole ────────────────────────────────────────────────────────────────

describe('hasMinRole', () => {
  const cases: [FamilyMemberRole, FamilyMemberRole, boolean][] = [
    ['owner',  'owner',  true],
    ['owner',  'admin',  true],
    ['owner',  'editor', true],
    ['owner',  'member', true],
    ['admin',  'owner',  false],
    ['admin',  'admin',  true],
    ['admin',  'editor', true],
    ['admin',  'member', true],
    ['editor', 'owner',  false],
    ['editor', 'admin',  false],
    ['editor', 'editor', true],
    ['editor', 'member', true],
    ['member', 'owner',  false],
    ['member', 'admin',  false],
    ['member', 'editor', false],
    ['member', 'member', true],
  ]

  it.each(cases)(
    '%s vs minRole %s → %s',
    (userRole, minRole, expected) => {
      expect(hasMinRole(userRole, minRole)).toBe(expected)
    }
  )
})

// ── checkFamilyLimit ──────────────────────────────────────────────────────────

describe('checkFamilyLimit', () => {
  it('allows creation when under limit', () => {
    expect(checkFamilyLimit(1, 2)).toBe(true)
  })

  it('blocks creation when at limit', () => {
    expect(checkFamilyLimit(2, 2)).toBe(false)
  })

  it('blocks creation when over limit', () => {
    expect(checkFamilyLimit(5, 2)).toBe(false)
  })

  it('null limit means unlimited', () => {
    expect(checkFamilyLimit(100, null)).toBe(true)
  })

  it('allows first family when limit is 1', () => {
    expect(checkFamilyLimit(0, 1)).toBe(true)
  })
})

// ── slugify ───────────────────────────────────────────────────────────────────

describe('slugify', () => {
  it('lowercases and replaces spaces with hyphens', () => {
    expect(slugify('Họ Nguyễn Ninh Bình')).toBe('họ-nguyễn-ninh-bình')
  })

  it('collapses multiple spaces/hyphens', () => {
    expect(slugify('Họ   Trần--Nam Định')).toBe('họ-trần-nam-định')
  })

  it('trims leading and trailing hyphens', () => {
    expect(slugify('  Họ Lê  ')).toBe('họ-lê')
  })

  it('handles empty string', () => {
    expect(slugify('')).toBe('')
  })
})
