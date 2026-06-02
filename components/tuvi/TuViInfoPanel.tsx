'use client'

import type { ThongTinCaNhan } from '@/lib/tuvi'

export default function TuViInfoPanel({ info }: { info: ThongTinCaNhan }) {
  return (
    <div className="col-span-2 bg-gray-50 rounded-lg border p-3 text-sm space-y-1">
      <div className="font-bold text-lg mb-2">{info.hoTen}</div>
      <div className="grid grid-cols-2 gap-1">
        <div><span className="text-gray-500">Sinh:</span> {info.ngaySinhDuong} (DL)</div>
        <div><span className="text-gray-500">Âm lịch:</span> {info.ngaySinhAm}</div>
        <div><span className="text-gray-500">Giờ:</span> {info.gioSinh} ({info.amDuongMenh})</div>
        <div><span className="text-gray-500">Mệnh:</span> {info.menhCuc}</div>
        <div><span className="text-gray-500">Mệnh chủ:</span> {info.menhChu}</div>
        <div><span className="text-gray-500">Thân chủ:</span> {info.thanChu}</div>
        <div className="col-span-2"><span className="text-gray-500">Bản mệnh:</span> {info.banMenh} | {info.sinhKhac}</div>
      </div>
    </div>
  )
}
