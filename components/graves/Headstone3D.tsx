'use client';

import { useTranslations } from 'next-intl';

interface Headstone3DProps {
  name: string;
  birthYear?: number | null;
  deathYear?: number | null;
  epitaph?: string | null;
  headstoneText?: string | null;
  gender?: string;
  isPrepared?: boolean;
}

// Mô phỏng 3D bia mộ bằng CSS 3D transforms — nhẹ, không cần WebGL.
// Mặt trước ghép thông tin thật: tên, năm sinh–mất, chữ bia, hàng rào + nền.
export default function Headstone3D({
  name,
  birthYear,
  deathYear,
  epitaph,
  headstoneText,
  gender,
  isPrepared,
}: Headstone3DProps) {
  const t = useTranslations('graveTributes');
  const stoneColor = gender === 'female' ? 'linear-gradient(180deg,#f4d7d0,#d9a8a0)' : 'linear-gradient(180deg,#e8e2d8,#b8b0a2)';
  const textColor = gender === 'female' ? '#7a2e24' : '#3f3a30';
  const years = [birthYear, deathYear].filter(Boolean).join(' – ');

  return (
    <div className="perspective-[1000px]">
      <div className="relative w-full max-w-[220px] mx-auto preserve-3d rotate-x-[2deg] transition-transform duration-500">
        {/* Bia (headstone) */}
        <div
          className="relative rounded-t-[42%] rounded-b-md border-2 shadow-[0_18px_40px_rgba(0,0,0,0.28)] overflow-hidden"
          style={{
            background: stoneColor,
            borderColor: textColor + '55',
            height: 210,
            transform: 'translateZ(24px)',
          }}
        >
          {/* Hoa văn viền */}
          <div className="absolute inset-2 rounded-t-[38%] border-2 opacity-30" style={{ borderColor: textColor }} />
          {/* Nội dung bia */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center" style={{ color: textColor }}>
            {isPrepared && (
              <span className="text-[10px] font-bold tracking-widest bg-white/60 rounded-full px-2 py-0.5">
                {t('preparedTomb')}
              </span>
            )}
            <p className="font-serif font-bold text-lg leading-tight">{name}</p>
            {years && <p className="text-xs font-medium">{years}</p>}
            {(headstoneText || epitaph) && (
              <p className="text-[10px] italic leading-snug line-clamp-3">{headstoneText || epitaph}</p>
            )}
          </div>
        </div>

        {/* Đế mộ (base) */}
        <div
          className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-lg border"
          style={{
            background: 'linear-gradient(180deg,#9aa0a6,#6b7075)',
            width: '120%',
            height: 18,
            transform: 'translateZ(6px) rotateX(70deg)',
            transformOrigin: 'center top',
            boxShadow: '0 10px 20px rgba(0,0,0,0.25)',
          }}
        />

        {/* Nền đất */}
        <div
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full"
          style={{
            background: 'linear-gradient(180deg,#7a8a5a,#5a6b42)',
            width: '140%',
            height: 26,
            transform: 'translateZ(0) rotateX(75deg)',
            transformOrigin: 'center top',
            boxShadow: '0 12px 24px rgba(0,0,0,0.2)',
          }}
        />
      </div>
    </div>
  );
}
