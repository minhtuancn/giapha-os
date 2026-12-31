import { z } from 'zod'
import { DU_NIEN, tinhBatTrach } from '@/lib/fengshui/batTrach'
import { xepPhong } from '@/lib/fengshui/phong'
import { lapLaSo } from './index'
import { canChiNam, hopTuoi, xemNamXayDung, xemTuoi } from './tuoi'
import { ngheHop, tuoiHop, xemNam, xemNgay } from './xemNgay'
import { DO_SANG } from './yNghia'

const who = z.object({ year: z.int().min(1000).max(2200), gender: z.union([z.literal(1), z.literal(-1)]) })
const date = z.object({ year: z.int().min(1900).max(2100), month: z.int().min(1).max(12), day: z.int().min(1).max(31) })

/** What the assistant may be asked to comment on. `who.year` is a lunar year; `birth` the solar day and the hour, for the chart. */
export const Question = z.discriminatedUnion('topic', [
  z.object({ topic: z.literal('day'), who: who.nullable(), date }),
  z.object({ topic: z.literal('year'), who, at: z.int().min(1000).max(2200) }),
  z.object({ topic: z.literal('chart'), who, birth: date.extend({ year: z.int().min(1000).max(2200), hour: z.int().min(0).max(23) }), at: z.int().min(1000).max(2200).nullable() }),
  z.object({ topic: z.literal('work'), who }),
  z.object({ topic: z.literal('match'), who, other: who }),
  z.object({ topic: z.literal('month'), who, at: z.int().min(1000).max(2200), month: z.int().min(1).max(12) }),
  z.object({ topic: z.literal('spouse'), who, apart: z.int().min(1).max(20), at: z.int().min(1000).max(2200) }),
  z.object({ topic: z.literal('house'), who, direction: z.enum(['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc']), at: z.int().min(1000).max(2200) }),
])
export type Question = z.infer<typeof Question>

const person = ({ year, gender }: z.infer<typeof who>) => {
  const { canChi, conGiap, napAm, hanh, cungPhi, mau } = xemTuoi(year, gender)
  return `${gender === 1 ? 'Nam' : 'Nữ'}, tuổi ${canChi} (${conGiap}), mệnh ${hanh} (${napAm}), cung ${cungPhi.ten} (${cungPhi.nhom}). Màu hợp: ${mau.hop}.`
}
const SAY = { good: 'tốt', neutral: 'bình thường', bad: 'nên cẩn thận' }

/** What was reckoned, in lines a model can comment on. No name and no date of birth leave the server. */
export function facts(question: Question): string[] {
  switch (question.topic) {
    case 'day': {
      const day = xemNgay(question.date, question.who?.year ?? null)
      return [
        ...(question.who ? [person(question.who)] : []),
        `Ngày ${day.day}/${day.month}/${day.year}, âm lịch ${day.amLich}, ngày ${day.canChi}, trực ${day.truc}, ${day.hoangDao ? 'hoàng đạo' : 'hắc đạo'}${day.kieng ? `, ngày ${day.kieng}` : ''}.`,
        ...(day.voiTuoi ? [`Với tuổi: ${day.voiTuoi.note}.`] : []),
        `Đánh giá chung: ${SAY[day.rate]}. Nên: ${day.nen.join(', ')}. Tránh: ${day.tranh.join(', ')}. Giờ hoàng đạo: ${day.gioTot.join(', ')}.`,
      ]
    }
    case 'year': {
      const year = xemNam(question.who.year, question.who.gender, question.at)
      const months = (rate: 'good' | 'bad') => year.thang.filter((month) => month.rate === rate).map(({ thang }) => thang).join(', ') || 'không có'
      return [
        person(question.who),
        `Năm ${year.nam} ${year.canChi}, ${year.tuoi} tuổi mụ. Sao ${year.sao.ten}: ${year.sao.note}`,
        `Với tuổi: ${year.voiTuoi.note}. Tam tai: ${year.tamTai ? 'có' : 'không'}. Kim lâu: ${year.kimLau ?? 'không'}. Hoang ốc: ${year.hoangOc.ten}.`,
        `Tháng âm lịch thuận: ${months('good')}. Tháng nên cẩn thận: ${months('bad')}.`,
      ]
    }
    case 'month': {
      const year = xemNam(question.who.year, question.who.gender, question.at)
      const month = year.thang[question.month - 1]
      return [
        person(question.who),
        `Năm ${year.nam} ${year.canChi}, ${year.tuoi} tuổi mụ. Sao ${year.sao.ten}: ${year.sao.note}`,
        `Tháng ${month.thang} âm lịch (tháng ${month.chi}): ${month.note} (${SAY[month.rate]}).`,
        `Cả năm, tháng thuận: ${year.thang.filter(({ rate }) => rate === 'good').map(({ thang }) => thang).join(', ') || 'không có'}.`,
      ]
    }
    case 'spouse': {
      const found = tuoiHop(question.who.year, question.who.gender, question.who.year - question.apart, Math.min(question.who.year + question.apart, question.at - 18)).slice(0, 5)
      return [
        person(question.who),
        // Told as older or younger, not as years: the year of birth does not leave the server.
        found.length ? `Tuổi bạn đời hợp nhất, trong khoảng hơn kém ${question.apart} tuổi: ${found.map(({ nam, canChi, points }) => `${canChi}, ${nam === question.who.year ? 'cùng tuổi' : nam < question.who.year ? `hơn ${question.who.year - nam} tuổi` : `kém ${nam - question.who.year} tuổi`} (${points}/8 điểm)`).join('; ')}.` : 'Chưa có tuổi nào hợp trong khoảng đã chọn.',
      ]
    }
    case 'chart': {
      const { birth, at } = question
      const { info, palaces } = lapLaSo({ hoTen: '', ngay: birth.day, thang: birth.month, nam: birth.year, gio: birth.hour, gioiTinh: question.who.gender })
      const age = at ? at - question.who.year + 1 : null
      const now = age ? palaces.find(({ daiHan }) => { const [from, to] = daiHan.split('-').map(Number); return age >= from && age <= to }) : null
      return [
        person(question.who),
        `Cục: ${info.menhCuc}. ${info.amDuongMenh}. ${info.sinhKhac}.`,
        ...palaces.map(({ ten, chi, sao, laThan, coTuan, coTriet }) => `Cung ${ten} tại ${chi}${laThan ? ', Thân cư' : ''}${coTuan ? ', Tuần' : ''}${coTriet ? ', Triệt' : ''}: ${sao.filter(({ id }) => id <= 14 || id >= 300).map((star) => (star.trangThai ? `${star.ten} (${DO_SANG[star.trangThai]})` : star.ten)).join(', ') || 'vô chính diệu'}.`),
        ...(age && now ? [`Hiện ${age} tuổi mụ, đại hạn ở cung ${now.ten}. Năm xem: ${canChiNam(at!)}.`] : []),
      ]
    }
    case 'work': {
      const { hanh, chinh, duocSinh } = ngheHop(question.who.year)
      return [person(question.who), `Nghề thuộc mệnh ${hanh}: ${chinh.join('; ')}.`, `Nghề thuộc ${duocSinh.hanh} (sinh ${hanh}): ${duocSinh.nghe.join('; ')}.`]
    }
    case 'match': {
      const { criteria, points } = hopTuoi({ nam: question.who.year, gioiTinh: question.who.gender }, { nam: question.other.year, gioiTinh: question.other.gender })
      return [`Người thứ nhất: ${person(question.who)}`, `Người thứ hai: ${person(question.other)}`, ...criteria.map(({ rate, note }) => `${note} (${SAY[rate]}).`), `Tổng ${points}/8 điểm.`]
    }
    case 'house': {
      const mansions = tinhBatTrach(question.who.year, question.who.gender === 1 ? 'nam' : 'nữ')
      const { sao } = [...mansions.huongTot, ...mansions.huongXau].find(({ huong }) => huong === question.direction)!
      const years = Array.from({ length: 5 }, (_, step) => xemNamXayDung(question.who.year, question.at + step)).filter(({ tot }) => tot).map(({ nam }) => nam)
      return [
        person(question.who),
        `Nhà hướng ${question.direction}: ${sao}, ${DU_NIEN[sao].yNghia.toLowerCase()}.`,
        `Hướng tốt: ${mansions.huongTot.map((good) => `${good.huong} (${good.sao})`).join(', ')}.`,
        ...xepPhong(mansions).map(({ ten, huong }) => `${ten}: hợp ${huong.map((one) => one.huong).join(', ')}.`),
        `Năm hợp làm nhà trong 5 năm tới: ${years.join(', ') || 'không có'}.`,
      ]
    }
  }
}

const ASK: Record<Question['topic'], string> = {
  day: 'Khuyên ngày này nên làm gì, tránh gì, giờ nào thuận.',
  year: 'Nhận xét năm này và khuyên cách sắp xếp việc trong năm theo các tháng.',
  chart: 'Nhận xét nét chính của lá số: tính cách, công việc, tiền bạc, gia đình, và giai đoạn hiện tại nếu có.',
  work: 'Gợi ý hướng công việc và cách phát huy điểm mạnh.',
  month: 'Khuyên tháng này nên làm gì, nên tránh gì, việc lớn nên làm vào lúc nào.',
  spouse: 'Khuyên người chưa có vợ hoặc chồng nên tìm bạn đời thế nào: tuổi nào hợp theo sách xưa, và điều quan trọng hơn tuổi là tính nết, sự tôn trọng nhau; không khuyên ép duyên hay bỏ người đang thương vì tuổi.',
  match: 'Nhận xét hai người hợp nhau ở đâu, cần nhường nhịn ở đâu và cách sống hòa thuận.',
  house: 'Khuyên cách chọn hướng, bố trí nhà và thời điểm xây sửa; nếu hướng nhà chưa hợp thì cách bù bằng cửa, bếp, bàn thờ.',
}

export function luanGiai(question: Question, language: string): { system: string; user: string } {
  return {
    system: `Bạn giải thích tử vi, phong thủy theo sách xưa cho người trong một gia phả. Viết bằng ${language}, thân thiện, dễ hiểu, 120 đến 220 từ, chia vài đoạn ngắn, không dùng bảng hay ký hiệu markdown. Chỉ dựa vào các dữ kiện được cho, không tự tính thêm. Không đoán bệnh tật, cái chết, ly hôn, trúng thưởng hay lời lỗ; không khuyên bỏ người yêu, bỏ việc, cúng tốn kém. Điều xấu thì nói nhẹ nhàng kèm việc có thể làm. Câu cuối nhắc rằng đây là để tham khảo.`,
    user: [...facts(question), '', ASK[question.topic]].join('\n'),
  }
}
