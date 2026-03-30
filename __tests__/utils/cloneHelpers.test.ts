// __tests__/utils/cloneHelpers.test.ts
import { generateCloneSlug } from '@/app/families/community/cloneHelpers'

describe('generateCloneSlug', () => {
  it('appends -copy- and a 6-char alphanumeric suffix', () => {
    const result = generateCloneSlug('ho-nguyen')
    expect(result).toMatch(/^ho-nguyen-copy-[a-z0-9]{6}$/)
  })

  it('generates different slugs on each call', () => {
    const s1 = generateCloneSlug('test')
    const s2 = generateCloneSlug('test')
    // Very low probability of collision (1 in 36^6 ≈ 2 billion)
    expect(s1).not.toBe(s2)
  })

  it('truncates long slugs so result fits within 102 chars', () => {
    const longSlug = 'a'.repeat(100)
    const result = generateCloneSlug(longSlug)
    // 90 base chars + '-copy-' (6) + 6 random = 102 max
    expect(result.length).toBeLessThanOrEqual(102)
    expect(result).toMatch(/-copy-[a-z0-9]{6}$/)
  })

  it('handles short slugs without truncation', () => {
    const result = generateCloneSlug('abc')
    expect(result.startsWith('abc-copy-')).toBe(true)
  })
})
