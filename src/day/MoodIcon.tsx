import React, { useId } from 'react';
import type { Mood } from './moods';

const line = (d: string, stroke: string, w: number) => <path key={d} d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" />;

const ART: Record<Mood, [string[], React.ReactNode]> = {
  joy: [['#3F8FD0', '#BFE0F2'], <><circle cx="50" cy="40" r="25" fill="#FFE9A8" fillOpacity=".45" /><circle cx="50" cy="40" r="16" fill="#FFD257" /><path d="M0 78 Q28 62 55 76 T100 70 V100 H0 Z" fill="#4F7F63" /></>],
  calm: [['#A9C6D8', '#F4DCC6'], <><path d="M0 58 L22 44 L38 54 L60 40 L82 53 L100 46 V60 H0 Z" fill="#6F93A8" /><rect y="60" width="100" height="40" fill="#8FB3C4" />{line('M28 72 H72', '#fff', 2.6)}{line('M38 82 H62', '#fff', 2.6)}</>],
  love: [['#6E4A7E', '#E07A7F', '#F6A46B'], <><circle cx="50" cy="66" r="18" fill="#FFD9A0" /><rect y="66" width="100" height="34" fill="#5A3A62" />{line('M36 76 H64', '#F2A98B', 2.6)}{line('M42 85 H58', '#F2A98B', 2.6)}</>],
  inspired: [['#0E2238', '#1D4A5A'], <><path d="M8 60 Q22 14 40 34 T70 24 T98 10 V34 Q82 40 70 50 T40 58 T8 82 Z" fill="#4FD0A5" /><path d="M8 74 Q26 38 44 50 T98 28 V38 Q74 54 44 64 T8 88 Z" fill="#A8F0C8" /><path d="M0 88 L24 74 L46 86 L70 72 L100 86 V100 H0 Z" fill="#0A1826" /></>],
  proud: [['#5E93BE', '#D6E6EF'], <><path d="M4 100 L50 20 L96 100 Z" fill="#3C5A78" /><path d="M50 20 L96 100 H58 L50 64 L56 48 Z" fill="#2A435D" /><path d="M50 20 L66 48 L58 44 L51 53 L43 44 L34 48 Z" fill="#FEFEFE" /></>],
  tired: [['#101C33', '#33466B'], <><path d="M62 24 A25 25 0 1 0 74 62 A21 21 0 0 1 62 24 Z" fill="#EDE6CF" /><circle cx="78" cy="30" r="2.2" fill="#fff" /><circle cx="22" cy="28" r="1.8" fill="#fff" /><circle cx="82" cy="50" r="1.6" fill="#fff" /></>],
  sad: [['#5B7488', '#A3B6C2'], <><path d="M0 0 H100 V26 Q84 40 68 31 Q52 44 36 32 Q18 42 0 28 Z" fill="#3F566A" />{['M24 48 l-5 14', 'M46 54 l-5 14', 'M68 46 l-5 14', 'M34 72 l-5 14', 'M57 76 l-5 14', 'M80 68 l-5 14'].map((d) => line(d, '#E4EEF4', 3))}</>],
  anxious: [['#5F8C8C', '#C4D8D2'], <>{['M10 38 H60 Q76 38 76 27 Q75 18 66 19 Q59 21 61 28', 'M22 54 H84', 'M8 69 H56 Q70 69 70 79 Q69 87 61 86'].map((d) => line(d, '#fff', 4.5))}</>],
  angry: [['#1F2430', '#59566B'], <><path d="M0 0 H100 V34 Q86 48 70 38 Q52 52 34 38 Q16 48 0 36 Z" fill="#12151E" /><path d="M56 34 L36 66 H50 L42 92 L68 56 H53 L64 34 Z" fill="#FFD257" /></>],
  bored: [['#B9C2C8', '#E1E6E9'], <>{line('M-4 26 H78', '#D3DADE', 12)}{line('M22 45 H104', '#EFF2F4', 12)}{line('M-4 64 H78', '#C9D1D6', 12)}{line('M22 82 H104', '#F4F6F7', 10)}</>],
};

/** Настроение показано погодой. Подпись всегда стоит рядом или в aria-label кнопки. */
export const MoodIcon: React.FC<{ mood: Mood; className?: string }> = ({ mood, className = 'size-10' }) => {
  const id = useId().replace(/:/g, '');
  const [sky, art] = ART[mood] ?? ART.bored;
  return (
    <svg viewBox="0 0 100 100" className={`${className} shrink-0 block rounded-full`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{sky.map((c, i) => <stop key={c} offset={i / (sky.length - 1)} stopColor={c} />)}</linearGradient><clipPath id={`${id}c`}><circle cx="50" cy="50" r="50" /></clipPath></defs>
      <g clipPath={`url(#${id}c)`}><rect width="100" height="100" fill={`url(#${id})`} />{art}</g>
    </svg>
  );
};
