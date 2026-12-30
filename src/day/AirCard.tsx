import React, { useState } from 'react';
import { LEVELS, levelOf, scaleAt, trend, type Air } from './weather';

const W = 350, H = 92;
const AirChart: React.FC<{ hours: Air['hours'] }> = ({ hours }) => {
  const [pick, setPick] = useState<number | null>(null);
  const n = hours.length - 1;
  const values = hours.map((h) => h.aqi);
  const top = Math.max(...values, 1);
  const x = (i: number) => (i / n) * 100;
  const y = (v: number) => H - 12 - (v / top) * (H - 26);
  const line = hours.map((h, i) => `${i ? 'L' : 'M'}${((i / n) * W).toFixed(1)} ${y(h.aqi).toFixed(1)}`).join(' ');
  const worst = values.indexOf(Math.max(...values));
  const at = pick ?? worst;
  const move = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setPick(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n)))); };
  return (
    <div>
      <div role="img" aria-label={`Прогноз индекса воздуха на сутки: сейчас ${values[0]}, максимум ${values[worst]} в ${hours[worst].time.slice(11)}, минимум ${Math.min(...values)}`} className="relative mt-6 touch-pan-y" style={{ height: H }} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setPick(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="size-full" aria-hidden><path d={`${line} L${W} ${H} L0 ${H} Z`} fill="var(--mist)" /><path d={line} fill="none" stroke="var(--brand)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
        <span className="absolute size-3 -m-1.5 rounded-full bg-accent ring-2 ring-page" style={{ left: `${x(at)}%`, top: y(values[at]) }} />
        <span className="absolute pb-2 text-sm whitespace-nowrap" style={{ left: `${x(at)}%`, top: y(values[at]), transform: `translate(${-x(at)}%, -100%)` }}><strong className="font-semibold">{values[at]}</strong> <span className="text-mut">{at === 0 ? 'сейчас' : `в ${hours[at].time.slice(11)}`}</span></span>
      </div>
      <div className="flex justify-between pt-1.5 text-[13px] text-mut" aria-hidden>{[0, 1, 2, 3, 4].map((k) => <span key={k}>{k ? hours[Math.round((n * k) / 4)].time.slice(11) : 'сейчас'}</span>)}</div>
    </div>
  );
};

export const AirCard: React.FC<{ air: Air | null }> = ({ air }) => {
  if (!air) return <section><h2 className="text-lg font-semibold">Воздух</h2><p className="pt-1 text-mut">Данные о воздухе сейчас не пришли. Погода показана без них.</p></section>;
  const level = LEVELS[levelOf(air.aqi)];
  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{level.title}</h2>{air.pm25 !== null && <p className="text-sm text-mut">PM2.5: {Math.round(air.pm25)} мкг/м³</p>}</div>
        <p className="text-[42px] leading-none font-semibold tracking-tight"><span className="sr-only">Индекс воздуха US AQI </span>{air.aqi}</p>
      </div>
      <div className="relative mt-4 flex gap-0.5" aria-hidden>
        {LEVELS.map((l, i) => <span key={l.to} className={`h-2 flex-1 ${i === 0 ? 'rounded-l-full' : i === LEVELS.length - 1 ? 'rounded-r-full' : ''}`} style={{ background: l.color }} />)}
        <span className="absolute -top-1 h-4 w-1 -ml-0.5 rounded-full bg-ink ring-2 ring-page" style={{ left: `${scaleAt(air.aqi) * 100}%` }} />
      </div>
      <p className="pt-3 text-[15px]">{level.advice}</p>
      {air.hours.length > 2 && (
        <div className="pt-6">
          <div className="flex items-baseline justify-between gap-3"><h3 className="text-lg font-semibold">Ближайшие сутки</h3><span className="text-sm text-mut">{trend(air.hours)}</span></div>
          <AirChart hours={air.hours} />
        </div>
      )}
    </section>
  );
};
