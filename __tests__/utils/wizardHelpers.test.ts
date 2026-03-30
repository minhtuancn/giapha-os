import { getDefaultFamilyName, validateStep } from '@/app/families/new/wizardHelpers'

describe('getDefaultFamilyName', () => {
  it('returns suggested name for noi type', () => {
    expect(getDefaultFamilyName('noi', 'Nguyễn Văn A')).toBe('Họ nội - Nguyễn Văn A')
  })

  it('returns suggested name for ngoai type', () => {
    expect(getDefaultFamilyName('ngoai', 'Trần Thị B')).toBe('Họ ngoại - Trần Thị B')
  })

  it('returns suggested name for vo_chong type', () => {
    expect(getDefaultFamilyName('vo_chong', 'Nguyễn Văn A')).toBe('Gia phả - Nguyễn Văn A')
  })

  it('returns empty string for custom type', () => {
    expect(getDefaultFamilyName('custom', 'Nguyễn Văn A')).toBe('')
  })

  it('returns empty string when no user name', () => {
    expect(getDefaultFamilyName('noi', '')).toBe('')
  })
})

describe('validateStep', () => {
  it('step 1 fails when no type selected', () => {
    expect(validateStep(1, { type: '', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Vui lòng chọn loại gia phả')
  })

  it('step 1 passes when type is selected', () => {
    expect(validateStep(1, { type: 'noi', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 2 fails when name is empty', () => {
    expect(validateStep(2, { type: 'noi', name: '', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Tên gia phả không được để trống')
  })

  it('step 2 fails when name is too short', () => {
    expect(validateStep(2, { type: 'noi', name: 'AB', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBe('Tên gia phả phải có ít nhất 3 ký tự')
  })

  it('step 2 passes with valid name', () => {
    expect(validateStep(2, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 3 passes when founder name is empty (optional)', () => {
    expect(validateStep(3, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })

  it('step 4 always passes (invite is optional)', () => {
    expect(validateStep(4, { type: 'noi', name: 'Họ Nguyễn', slug: '', description: '', hometown: '', founderName: '', founderGender: '', founderBirthYear: '', founderDeathYear: '', inviteEmails: '' })).toBeNull()
  })
})
