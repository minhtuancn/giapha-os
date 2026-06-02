import type { Son24Result } from './types'

const SON24 = [
  { ten: 'Nhâm', start: 337.5, end: 352.5, huong: 'Bắc', batQuai: 'Khảm' },
  { ten: 'Tý', start: 352.5, end: 7.5, huong: 'Bắc', batQuai: 'Khảm' },
  { ten: 'Quý', start: 7.5, end: 22.5, huong: 'Bắc', batQuai: 'Khảm' },
  { ten: 'Sửu', start: 22.5, end: 37.5, huong: 'Đông Bắc', batQuai: 'Cấn' },
  { ten: 'Cấn', start: 37.5, end: 52.5, huong: 'Đông Bắc', batQuai: 'Cấn' },
  { ten: 'Dần', start: 52.5, end: 67.5, huong: 'Đông Bắc', batQuai: 'Cấn' },
  { ten: 'Giáp', start: 67.5, end: 82.5, huong: 'Đông', batQuai: 'Chấn' },
  { ten: 'Mão', start: 82.5, end: 97.5, huong: 'Đông', batQuai: 'Chấn' },
  { ten: 'Ất', start: 97.5, end: 112.5, huong: 'Đông', batQuai: 'Chấn' },
  { ten: 'Thìn', start: 112.5, end: 127.5, huong: 'Đông Nam', batQuai: 'Tốn' },
  { ten: 'Tốn', start: 127.5, end: 142.5, huong: 'Đông Nam', batQuai: 'Tốn' },
  { ten: 'Tỵ', start: 142.5, end: 157.5, huong: 'Đông Nam', batQuai: 'Tốn' },
  { ten: 'Bính', start: 157.5, end: 172.5, huong: 'Nam', batQuai: 'Ly' },
  { ten: 'Ngọ', start: 172.5, end: 187.5, huong: 'Nam', batQuai: 'Ly' },
  { ten: 'Đinh', start: 187.5, end: 202.5, huong: 'Nam', batQuai: 'Ly' },
  { ten: 'Mùi', start: 202.5, end: 217.5, huong: 'Tây Nam', batQuai: 'Khôn' },
  { ten: 'Khôn', start: 217.5, end: 232.5, huong: 'Tây Nam', batQuai: 'Khôn' },
  { ten: 'Thân', start: 232.5, end: 247.5, huong: 'Tây Nam', batQuai: 'Khôn' },
  { ten: 'Canh', start: 247.5, end: 262.5, huong: 'Tây', batQuai: 'Đoài' },
  { ten: 'Dậu', start: 262.5, end: 277.5, huong: 'Tây', batQuai: 'Đoài' },
  { ten: 'Tân', start: 277.5, end: 292.5, huong: 'Tây', batQuai: 'Đoài' },
  { ten: 'Tuất', start: 292.5, end: 307.5, huong: 'Tây Bắc', batQuai: 'Càn' },
  { ten: 'Càn', start: 307.5, end: 322.5, huong: 'Tây Bắc', batQuai: 'Càn' },
  { ten: 'Hợi', start: 322.5, end: 337.5, huong: 'Tây Bắc', batQuai: 'Càn' },
]

export function timSon24(degree: number): Son24Result {
  const d = ((degree % 360) + 360) % 360
  const son = SON24.find(s => {
    if (s.start < s.end) return d >= s.start && d < s.end
    return d >= s.start || d < s.end
  })
  return {
    degree: d,
    son: son?.ten || '',
    huongChinh: son?.huong || '',
    batQuai: son?.batQuai || '',
  }
}

export function get24Sons(): typeof SON24 {
  return [...SON24]
}

export function degreeToDirection(degree: number): string {
  return timSon24(degree).huongChinh
}
