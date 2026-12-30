// Bypass unstable_cache for test isolation
jest.mock('next/cache', () => ({
  unstable_cache: jest.fn((fn) => fn),
}))

// Mock db
const mockFrom = jest.fn()
jest.mock('@/lib/db', () => ({ getDb: () => ({ from: mockFrom }) }))

import { resolveKinshipRegion, getKinshipTerms } from '@/lib/kinship/terms'

describe('resolveKinshipRegion', () => {
  test('returns user preference when valid', () => {
    expect(resolveKinshipRegion('nam', 'bac')).toBe('nam')
    expect(resolveKinshipRegion('trung', 'bac')).toBe('trung')
    expect(resolveKinshipRegion('bac', 'nam')).toBe('bac')
  })

  test('returns family default when user preference is null', () => {
    expect(resolveKinshipRegion(null, 'nam')).toBe('nam')
    expect(resolveKinshipRegion(null, 'trung')).toBe('trung')
  })

  test('returns family default when user preference is undefined', () => {
    expect(resolveKinshipRegion(undefined, 'nam')).toBe('nam')
  })

  test('returns family default when user preference is invalid string', () => {
    expect(resolveKinshipRegion('invalid', 'nam')).toBe('nam')
    expect(resolveKinshipRegion('', 'bac')).toBe('bac')
  })

  test('returns "bac" when family default is also invalid', () => {
    expect(resolveKinshipRegion(null, 'unknown')).toBe('bac')
    expect(resolveKinshipRegion(null, '')).toBe('bac')
  })

  test('is case-sensitive — rejects uppercase', () => {
    expect(resolveKinshipRegion('BAC', 'bac')).toBe('bac')
  })

  test('returns family default when user preference is "default" (internal key)', () => {
    expect(resolveKinshipRegion('default', 'nam')).toBe('nam')
    expect(resolveKinshipRegion('default', 'trung')).toBe('trung')
  })
})

describe('getKinshipTerms', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('returns terms for existing region', async () => {
    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          execute: jest.fn().mockResolvedValue({
            data: [
              { term_key: 'father', male_term: 'Cha', female_term: 'Bố' },
              { term_key: 'mother', male_term: 'Mẹ', female_term: 'Mẹ' },
            ],
            error: undefined,
          }),
        }),
      }),
    })

    const terms = await getKinshipTerms('nam')

    expect(terms).toHaveProperty('father')
    expect((terms as any).father.male).toBe('Cha')
    expect((terms as any).mother.female).toBe('Mẹ')
  })

  test('falls back to default region when no rows found', async () => {
    mockFrom
      .mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({
              data: [
                { term_key: 'father', male_term: 'Cha', female_term: 'Bố' },
                { term_key: 'child', male_term: 'Con trai', female_term: 'Con gái' },
              ],
              error: undefined,
            }),
          }),
        }),
      })

    const terms = await getKinshipTerms('nam')

    // The default words, but those the region says differently.
    expect((terms as any).child.female).toBe('Con gái')
    expect((terms as any).father.male).toBe('Ba')
  })

  test('still has the words of the region when the table is empty', async () => {
    mockFrom
      .mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: [], error: undefined }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            execute: jest.fn().mockResolvedValue({ data: null, error: undefined }),
          }),
        }),
      })

    const terms = await getKinshipTerms('trung')

    expect((terms as any).mother.male).toBe('Mạ')
    expect(terms).not.toHaveProperty('child')
  })
})
