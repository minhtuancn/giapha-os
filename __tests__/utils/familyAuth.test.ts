import {
  hasMinRole,
  checkFamilyLimit,
  resolveFamilyForUser,
  canManageFamilyLineage,
} from '@/utils/familyAuth'
import { decodeSlug, slugify } from '@/utils/slugify'
import { FamilyMemberRole, FamilyWithRole } from '@/types'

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
    expect(slugify('Họ Nguyễn Ninh Bình')).toBe('ho-nguyen-ninh-binh')
  })

  it('collapses multiple spaces/hyphens', () => {
    expect(slugify('Họ   Trần--Nam Định')).toBe('ho-tran-nam-dinh')
  })

  it('trims leading and trailing hyphens', () => {
    expect(slugify('  Họ Lê  ')).toBe('ho-le')
  })

  it('handles đ, punctuation and scripts without Latin letters', () => {
    expect(slugify('Họ Đỗ (chi 2)')).toBe('ho-do-chi-2')
    expect(slugify('阮氏')).toBe('')
  })

  it('finds families whose slug still has diacritics', () => {
    expect(decodeSlug(encodeURIComponent('họ-lê'))).toBe('họ-lê')
    expect(decodeSlug('100%')).toBe('100%')
  })

  it('handles empty string', () => {
    expect(slugify('')).toBe('')
  })
})


// ── resolveFamilyForUser ──────────────────────────────────────────────────────
describe('resolveFamilyForUser', () => {
  const family = (id: string, slug: string): FamilyWithRole =>
    ({ id, slug, name: slug, my_role: 'editor' }) as FamilyWithRole;
  const first = family('family-1', 'first-family');
  const second = family('family-2', 'second-family');

  it('resolves an explicit family only from the user\'s memberships', () => {
    expect(resolveFamilyForUser([first, second], 'second-family')).toBe(second);
    expect(resolveFamilyForUser([first, second], 'family-2')).toBe(second);
    expect(resolveFamilyForUser([first, second], 'family-outside-membership')).toBeNull();
  });

  it('uses the only family when no family was selected', () => {
    expect(resolveFamilyForUser([first])).toBe(first);
    expect(resolveFamilyForUser([])).toBeNull();
  });

  it('requires an explicit choice when the user belongs to multiple families', () => {
    expect(resolveFamilyForUser([first, second])).toBeNull();
  });
});


// ── canManageFamilyLineage ────────────────────────────────────────────────────
describe('canManageFamilyLineage', () => {
  it.each(['owner', 'admin', 'editor'])(
    'allows the %s role in the active family',
    (role) => {
      expect(canManageFamilyLineage('family-1', role, 'member')).toBe(true);
    },
  );

  it('allows a global editor/admin only when a family is active', () => {
    expect(canManageFamilyLineage('family-1', 'member', 'editor')).toBe(true);
    expect(canManageFamilyLineage(undefined, 'member', 'editor')).toBe(false);
  });

  it('does not grant write permission to members', () => {
    expect(canManageFamilyLineage('family-1', 'member', 'member')).toBe(false);
  });
});
