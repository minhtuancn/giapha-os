'use client'

import { DU_NIEN } from '@/lib/fengshui/batTrach'
import type { HuongDanhGia } from '@/lib/fengshui/types'
import { get24Sons, timSon24 } from '@/lib/fengshui/laBan'
import { useTranslations } from 'next-intl'

const DIRECTIONS = [
  { key: 'north', value: 'Bắc' },
  { key: 'northEast', value: 'Đông Bắc' },
  { key: 'east', value: 'Đông' },
  { key: 'southEast', value: 'Đông Nam' },
  { key: 'south', value: 'Nam' },
  { key: 'southWest', value: 'Tây Nam' },
  { key: 'west', value: 'Tây' },
  { key: 'northWest', value: 'Tây Bắc' },
] as const

/** The compass with its 24 mountains; the eight sides are coloured by how they suit somebody. */
export default function LaBanSVG({ degree, onDegree, ratings = [] }: { degree: number; onDegree: (degree: number) => void; ratings?: HuongDanhGia[] }) {
  const t = useTranslations('fengShui')
  const son = timSon24(degree)
  const sonList = get24Sons()

  const SVG_SIZE = 400
  const CX = SVG_SIZE / 2
  const CY = SVG_SIZE / 2
  const OUTER_R = 180
  const MID_R = 140
  const INNER_R = 90

  const polarToCartesian = (angle: number, radius: number) => {
    const rad = ((angle - 90) * Math.PI) / 180
    // Rounded: server and browser differ in the last digits.
    const round = (value: number) => Math.round(value * 100) / 100
    return { x: round(CX + radius * Math.cos(rad)), y: round(CY + radius * Math.sin(rad)) }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <svg role="img" aria-label={t('compassSection')} width={SVG_SIZE} height={SVG_SIZE} viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} className="h-auto max-w-full drop-shadow-lg">
        <defs>
          <radialGradient id="compassGrad">
            <stop offset="0%" stopColor="#FFF8E7" />
            <stop offset="100%" stopColor="#F0EBD8" />
          </radialGradient>
        </defs>

        {/* Outer circle */}
        <circle cx={CX} cy={CY} r={OUTER_R} fill="url(#compassGrad)" stroke="#8B4513" strokeWidth={3} />
        {ratings.map(({ huong, degree: middle, sao }) => {
          const [a, b, c, d] = [[middle - 22.5, MID_R], [middle + 22.5, MID_R], [middle + 22.5, INNER_R], [middle - 22.5, INNER_R]].map(([angle, radius]) => polarToCartesian(angle, radius))
          return (
            <path
              key={huong}
              d={`M${a.x} ${a.y}A${MID_R} ${MID_R} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${INNER_R} ${INNER_R} 0 0 0 ${d.x} ${d.y}z`}
              fill={DU_NIEN[sao].tot ? '#a7e3c0' : '#f7c5c5'}
            />
          )
        })}
        <circle cx={CX} cy={CY} r={MID_R} fill="none" stroke="#8B4513" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={INNER_R} fill="none" stroke="#8B4513" strokeWidth={1} />
        <circle cx={CX} cy={CY} r={30} fill="#FAEBD7" stroke="#8B4513" strokeWidth={1.5} />

        {/* 24 Sơn labels (middle ring) */}
        {sonList.map((s, i) => {
          // Each spans 15 degrees; the first crosses north, so its ends cannot be averaged.
          const midAngle = (s.start + 7.5) % 360
          const pos = polarToCartesian(midAngle, (OUTER_R + MID_R) / 2)
          const isActive = son.son === s.ten
          return (
            <text
              key={i}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isActive ? 14 : 10}
              fontWeight={isActive ? 'bold' : 'normal'}
              fill={isActive ? '#C62828' : '#5D4037'}
              style={{ cursor: 'pointer' }}
              onClick={() => onDegree(midAngle)}
            >
              {s.ten}
            </text>
          )
        })}

        {/* Main directions, in the ring inside the 24 mountains */}
        {DIRECTIONS.map(({ key, value }, i) => {
          const angle = i * 45
          const pos = polarToCartesian(angle, (INNER_R + MID_R) / 2)
          return (
            <text
              key={key}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              fontWeight="bold"
              fill={son.huongChinh === value ? '#C62828' : '#3E2723'}
            >
              {t(`directions.${key}`)}
            </text>
          )
        })}

        {/* Bát Quái symbols (inner ring) */}
        {[
          { label: '☰', angle: 315 },
          { label: '☷', angle: 225 },
          { label: '☲', angle: 180 },
          { label: '☵', angle: 0 },
          { label: '☳', angle: 90 },
          { label: '☴', angle: 135 },
          { label: '☶', angle: 45 },
          { label: '☱', angle: 270 },
        ].map(({ label, angle }) => {
          const pos = polarToCartesian(angle, 60)
          return (
            <text key={label} x={pos.x} y={pos.y} textAnchor="middle" dominantBaseline="central" fontSize={18} fill="#5D4037">
              {label}
            </text>
          )
        })}

        {/* Compass needle (rotating) */}
        <g transform={`rotate(${degree}, ${CX}, ${CY})`}>
          {/* North needle (red) */}
          <polygon points={`${CX - 5},${CY - INNER_R + 5} ${CX + 5},${CY - INNER_R + 5} ${CX},${CY - 20}`} fill="#C62828" />
          {/* South needle (gray) */}
          <polygon points={`${CX - 5},${CY + INNER_R - 5} ${CX + 5},${CY + INNER_R - 5} ${CX},${CY + 20}`} fill="#616161" />
          {/* Center dot */}
          <circle cx={CX} cy={CY} r={5} fill="#8B4513" />
        </g>
      </svg>

    </div>
  )
}
