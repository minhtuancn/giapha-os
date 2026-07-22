import { getDefaultFamilyName, validateStep } from '@/app/families/new/wizardHelpers'

const prefixes = { noi: 'Họ nội', ngoai: 'Họ ngoại', vo_chong: 'Gia phả', custom: '' };

describe('getDefaultFamilyName', () => {
  it('returns suggested name for noi type', () => {
    expect(getDefaultFamilyName('noi', 'Nguyễn Văn A', prefixes)).toBe('Họ nội - Nguyễn Văn A')
  })

  it('returns suggested name for ngoai type', () => {
    expect(getDefaultFamilyName('ngoai', 'Trần Thị B', prefixes)).toBe('Họ ngoại - Trần Thị B')
  })

  it('returns suggested name for vo_chong type', () => {
    expect(getDefaultFamilyName('vo_chong', 'Nguyễn Văn A', prefixes)).toBe('Gia phả - Nguyễn Văn A')
  })

  it('returns empty string for custom type', () => {
    expect(getDefaultFamilyName('custom', 'Nguyễn Văn A', prefixes)).toBe('')
  })

  it('returns empty string when no user name', () => {
    expect(getDefaultFamilyName('noi', '', prefixes)).toBe('')
  })
})

describe('validateStep', () => {
  it('step 1 fails when no type selected', () => {
    expect(validateStep(1, { type: '', name: '', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('typeRequired')
  })

  it('step 1 passes when type is selected', () => {
    expect(validateStep(1, { type: 'noi', name: '', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 2 fails when name is empty', () => {
    expect(validateStep(2, { type: 'noi', name: '', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('nameRequired')
  })

  it('step 2 fails when name is too short', () => {
    expect(validateStep(2, { type: 'noi', name: 'AB', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('nameTooShort')
  })

  it('step 2 passes with valid name', () => {
    expect(validateStep(2, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 3 passes when founder name is empty (optional)', () => {
    expect(validateStep(3, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 4 always passes (invite is optional)', () => {
    expect(validateStep(4, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })
})
