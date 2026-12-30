import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { byDay, dateLabel, money, shiftMonth } from './calc';
import type { Operation } from './types';

const BAND = 36;

/** Высота пика равна сумме за день, дальний хребет — прошлый месяц. */
export const Mountains: React.FC<{ operations: Operation[]; month: string; monthName: string; prevName: string; onDay: (date: string) => void }> = ({ operations, month, monthName, prevName, onDay }) => {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(390);
  const [H, setH] = useState(440);
  const [hover, setHover] = useState<number | null>(null);
  const id = useId().replace(/:/g, '');

  useEffect(() => {
    const el = box.current!;
    const o = new ResizeObserver(() => { setW(el.clientWidth); setH(el.clientHeight); });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const g = useMemo(() => {
    const now = byDay(operations, month).map((v) => Math.max(0, v));
    const before = byDay(operations, shiftMonth(month, -1)).map((v) => Math.max(0, v));
    const base = H - BAND;
    const room = Math.max(60, base - (W > 600 ? 276 : 250));
    const top = Math.max(...now, ...before, 1);
    const dx = W / now.length;
    const x = (i: number) => (i + 0.5) * dx;
    const y = (v: number) => base - 10 - (v / top) * room;
    const half = Math.max(24, dx * 2.1);
    const wave = (px: number, a: number, s: number) => a * (1.2 + Math.sin(px / 23 + s) * 0.5 + Math.sin(px / 9 + s * 2) * 0.25);
    const ridge = (arr: number[], w: number, a: number, s: number) => {
      const pts: [number, number][] = [];
      for (let px = 0; px <= W + 4; px += 4) pts.push([px, px]);
      arr.forEach((_, i) => pts.push([x(i), x(i)]));
      return `M0 ${H} ` + pts.sort((p, q) => p[0] - q[0]).map(([px]) => {
        let h = wave(px, a, s);
        arr.forEach((v, i) => {
          const t = 1 - Math.abs(px - x(i)) / w;
          if (v && t > 0) h = Math.max(h, (base - y(v)) * Math.pow(t, 1.1) * (1 - 0.04 * (t < 0.97 ? 1 + Math.sin(px * 1.7) : 0)));
        });
        return `L${px.toFixed(1)} ${(base - h).toFixed(1)}`;
      }).join(' ') + ` L${W} ${H} Z`;
    };
    const order = now.map((v, i) => ({ v, i })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v);
    const big = order.filter((p, n) => base - y(p.v) > room * 0.35 && !order.slice(0, n).some((q) => Math.abs(x(q.i) - x(p.i)) < half)).slice(0, 3);
    const labels = big.slice(0, 1).concat(big.slice(1).filter((p) => Math.abs(x(p.i) - x(big[0].i)) > 130).slice(0, 1));
    return { now, base, dx, x, y, half, big, labels, front: ridge(now, half, 11, 1), back: ridge(before, half * 1.15, 20, 4) };
  }, [operations, month, W, H]);

  const label = (i: number) => {
    const left = Math.min(W - 124, Math.max(16, g.x(i) - 54));
    return (
      <div key={i} className="absolute w-27 text-center text-[13px] leading-snug pointer-events-none" style={{ left, top: g.y(g.now[i]) - 44 }}>
        {dateLabel(`${month}-${String(i + 1).padStart(2, '0')}`)}<br /><strong className="text-[15px] font-semibold whitespace-nowrap">{money(g.now[i])}</strong>
      </div>
    );
  };
  const shown = hover !== null && g.now[hover] > 0 ? [hover] : g.labels.map((p) => p.i);
  const best = g.big[0];

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden" onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} className="block" role="img" aria-label={best ? `Траты по дням, ${monthName}. Самый дорогой день: ${dateLabel(`${month}-${String(best.i + 1).padStart(2, '0')}`)}, ${money(best.v)}` : `Траты по дням, ${monthName}: пока пусто`}>
        <defs>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--sky-1)" /><stop offset=".6" stopColor="var(--sky-2)" /><stop offset="1" stopColor="var(--sky-3)" /></linearGradient>
          <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3F668A" /><stop offset="1" stopColor="#24435F" /></linearGradient>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" /><stop offset=".55" stopColor="#6F74B0" /><stop offset="1" stopColor="#3A5573" /></linearGradient>
          <clipPath id={`${id}c`}><path d={g.front} /></clipPath>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}s)`} />
        <path d={g.back} fill="var(--far)" />
        <path d={g.front} fill={`url(#${id}m)`} />
        <g clipPath={`url(#${id}c)`}>
          {[...g.big].sort((a, b) => a.v - b.v).map(({ i, v }) => {
            const X = g.x(i), Y = g.y(v), h = g.base - Y, w = g.half, k = w / 90;
            return (
              <g key={i}>
                {i === best.i && <path d={`M${X} ${Y - 3} L${X + 14 * k} ${Y + h * 0.3} L${X - 6 * k} ${Y + h * 0.52} L${X + 12 * k} ${Y + h * 0.74} L${X} ${g.base} H${X - w} Z`} fill={`url(#${id}a)`} />}
                <path d={`M${X} ${Y - 3} L${X + w} ${g.base} H${X - 4 * k} L${X + 14 * k} ${Y + h * 0.74} L${X - 7 * k} ${Y + h * 0.52} L${X + 13 * k} ${Y + h * 0.3} Z`} fill="#1B3550" />
                <path d={`M${X} ${Y - 3} L${X + 60 * k} ${Y + h * 0.26} L${X + 24 * k} ${Y + h * 0.2} L${X + 8 * k} ${Y + h * 0.3} L${X - 12 * k} ${Y + h * 0.19} L${X - 34 * k} ${Y + h * 0.27} L${X - 60 * k} ${Y + h * 0.18} Z`} fill="#F4F7F9" />
              </g>
            );
          })}
        </g>
        <rect y={g.base - 1} width={W} height={BAND + 1} fill="#24435F" />
        {g.now.map((v, i) => (v > 0 ? <rect key={i} x={i * g.dx} y={g.y(v) - 8} width={g.dx} height={g.base - g.y(v) + 8} fill="transparent" className="cursor-pointer" onMouseEnter={() => setHover(i)} onClick={() => onDay(`${month}-${String(i + 1).padStart(2, '0')}`)} /> : null))}
      </svg>
      {shown.map(label)}
      <div className="absolute inset-x-5 md:inset-x-10 bottom-0 h-9 flex items-center justify-between text-[13px] text-white pointer-events-none">
        <span>1</span><span>на дальнем плане {prevName}</span><span>{g.now.length}</span>
      </div>
    </div>
  );
};
