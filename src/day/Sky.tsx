import React, { useId } from 'react';
import { sky, type Weather } from './weather';

/** Опорные точки хребтов: между ними небольшая рябь, чтобы склоны не были прямыми. */
const ridge = (pts: number[][], rough: number) => {
  let d = `M0 420 L${pts[0].join(' ')}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    for (let k = 1; k <= 14; k++) {
      const x = ax + ((bx - ax) * k) / 14, t = k / 14;
      const jag = k === 14 ? 0 : (Math.sin(x * 1.9) + Math.sin(x * 0.73 + i)) * rough;
      d += ` L${x.toFixed(1)} ${(ay + (by - ay) * t + jag).toFixed(1)}`;
    }
  }
  return `${d} L390 420 Z`;
};
const FAR = ridge([[0, 250], [30, 211], [60, 205], [80, 230], [120, 236], [152, 195], [185, 168], [215, 186], [240, 214], [275, 203], [310, 178], [345, 201], [370, 206], [390, 226]], 1.6);
const MID = ridge([[0, 300], [30, 292], [70, 262], [105, 274], [140, 292], [180, 276], [215, 250], [258, 257], [300, 288], [345, 270], [390, 262]], 1);
const NEAR = ridge([[0, 352], [45, 342], [90, 326], [130, 338], [185, 346], [235, 331], [290, 322], [340, 340], [390, 346]], 0.7);

const SKIES = {
  day: { sky: ['#265378', '#4A7AA1', '#EAD9C8'], far: '#7F9DB4', mid: '#547590', near: '#213A50', haze: '#D3C3AC' },
  dull: { sky: ['#34495C', '#5A7286', '#B9AE9F'], far: '#6B8296', mid: '#4B6277', near: '#213547', haze: '#C9B79F' },
  night: { sky: ['#0B1826', '#203A54', '#5E4C58'], far: '#33506A', mid: '#223B52', near: '#101F2E', haze: '#6B6259' },
};
const STARS = [[40, 40], [92, 118], [150, 30], [212, 92], [262, 36], [300, 130], [352, 74], [330, 22], [180, 140]];
const DROPS = Array.from({ length: 34 }, (_, i) => [(i * 71) % 390, 60 + ((i * 97) % 250)]);

/** Горы под настоящим небом: время суток, осадки и дымка зависят от погоды и воздуха. */
export const Sky: React.FC<{ weather: Weather | null }> = ({ weather }) => {
  const id = useId().replace(/:/g, '');
  const kind = weather ? sky(weather.code).kind : 'cloud';
  const c = SKIES[weather && !weather.day ? 'night' : kind === 'clear' ? 'day' : 'dull'];
  const aqi = weather?.air?.aqi ?? 0;
  const haze = Math.max(kind === 'fog' ? 0.7 : 0, aqi > 150 ? 0.85 : aqi > 100 ? 0.6 : aqi > 50 ? 0.3 : 0);
  return (
    <svg viewBox="0 0 390 420" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">{c.sky.map((v, i) => <stop key={v} offset={[0, 0.55, 1][i]} stopColor={v} />)}</linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.haze} stopOpacity="0" /><stop offset=".6" stopColor={c.haze} stopOpacity=".7" /><stop offset="1" stopColor={c.haze} /></linearGradient>
      </defs>
      <rect width="390" height="420" fill={`url(#${id}s)`} />
      {weather && !weather.day && kind === 'clear' && STARS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="1" fill="#fff" fillOpacity=".8" />)}
      <path d={FAR} fill={c.far} />
      <path d={MID} fill={c.mid} />
      {haze > 0 && <rect y="200" width="390" height="220" fill={`url(#${id}h)`} opacity={haze} />}
      <path d={NEAR} fill={c.near} />
      {(kind === 'rain' || kind === 'storm') && DROPS.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y} l-3 12`} stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />)}
      {kind === 'snow' && DROPS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="#fff" fillOpacity=".7" />)}
    </svg>
  );
};
