import type { TuoiQuanHe } from './types'

export const TAM_HOP = [[1,5,9] as const, [3,7,11] as const, [4,8,12] as const, [2,6,10] as const] as const
export const LUC_HOP = [[1,2] as const, [3,12] as const, [4,11] as const, [5,10] as const, [6,9] as const, [7,8] as const] as const
export const TU_HANH_XUNG = [[1,7,4,10] as const, [3,9,6,12] as const, [5,11,2,8] as const] as const
export const LUC_XUNG = [[1,7] as const, [2,8] as const, [3,9] as const, [4,10] as const, [5,11] as const, [6,12] as const] as const

const CHI_NAMES: Record<number, string> = {
  1: 'Tý', 2: 'Sửu', 3: 'Dần', 4: 'Mão', 5: 'Thìn', 6: 'Tỵ',
  7: 'Ngọ', 8: 'Mùi', 9: 'Thân', 10: 'Dậu', 11: 'Tuất', 12: 'Hợi',
}

export function tinhQuanHe(chi1: number, chi2: number): TuoiQuanHe[] {
  const result: TuoiQuanHe[] = []

  for (const group of TAM_HOP) {
    if (group.includes(chi1 as never) && group.includes(chi2 as never) && chi1 !== chi2) {
      result.push({ loai: 'Tam hợp', moTa: `Tuổi ${CHI_NAMES[chi1]} và ${CHI_NAMES[chi2]} là Tam hợp, rất tốt` })
    }
  }

  for (const pair of LUC_HOP) {
    const p = pair as readonly number[]
    if ((p[0] === chi1 && p[1] === chi2) || (p[0] === chi2 && p[1] === chi1)) {
      result.push({ loai: 'Lục hợp', moTa: 'Lục hợp, tốt cho hợp tác, hôn nhân' })
    }
  }

  for (const pair of LUC_XUNG) {
    const p = pair as readonly number[]
    if ((p[0] === chi1 && p[1] === chi2) || (p[0] === chi2 && p[1] === chi1)) {
      result.push({ loai: 'Lục xung', moTa: 'Lục xung, xung khắc, tránh hợp tác' })
    }
  }

  for (const group of TU_HANH_XUNG) {
    const g = group as readonly number[]
    if (g.includes(chi1 as never) && g.includes(chi2 as never) && chi1 !== chi2) {
      if (!result.some(r => r.loai === 'Lục xung')) {
        result.push({ loai: 'Tứ hành xung', moTa: 'Tứ hành xung, khắc khẩu, dễ xung đột' })
      }
    }
  }

  return result.length > 0 ? result : [{ loai: 'Bình thường', moTa: 'Không hợp không xung' }]
}

export function getChiName(chi: number): string {
  return CHI_NAMES[chi] || ''
}
