import GioHoangDao from '@/components/calendar/GioHoangDao'
import NgayTotCalendar from '@/components/calendar/NgayTotCalendar'
import TuoiHopPanel from '@/components/calendar/TuoiHopPanel'
import NguHanhPanel from '@/components/calendar/NguHanhPanel'

export default function CalendarPage() {
  return (
    <div className="max-w-5xl mx-auto py-6 space-y-8">
      <h1 className="text-2xl font-bold">Chọn Ngày Tốt</h1>

      <section>
        <h2 className="text-lg font-semibold mb-3">🕐 Giờ Hoàng Đạo</h2>
        <GioHoangDao />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">📅 Đánh giá ngày</h2>
        <NgayTotCalendar />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">🤝 Tuổi hợp / xung</h2>
        <TuoiHopPanel />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">🌿 Ngũ Hành tương sinh / tương khắc</h2>
        <NguHanhPanel />
      </section>
    </div>
  )
}
