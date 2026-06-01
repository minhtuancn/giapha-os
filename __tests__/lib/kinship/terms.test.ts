import { resolveKinshipRegion } from '@/lib/kinship/terms'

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
