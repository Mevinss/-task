/** Кусок строки, отделённый от соседей заметным промежутком: обычно ячейка таблицы. */
export interface Cell { x: number; right: number; text: string }
export interface Line { page: number; y: number; cells: Cell[]; text: string }
export interface Piece { text: string; x: number; y: number; width: number; height: number }

/** PDF хранит разрозненные куски текста с координатами. Собираем из них строки и ячейки. */
export function toLines(pieces: Piece[], page: number): Line[] {
  const rows: { y: number; h: number; items: Piece[] }[] = [];
  for (const p of [...pieces].filter((i) => i.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.y - p.y) <= Math.max(1.5, Math.min(row.h, p.height) * 0.4)) row.items.push(p);
    else rows.push({ y: p.y, h: p.height, items: [p] });
  }
  return rows.map(({ y, items }) => {
    const cells: Cell[] = [];
    for (const p of items.sort((a, b) => a.x - b.x)) {
      const last = cells[cells.length - 1];
      const gap = last ? p.x - last.right : Infinity;
      const h = p.height || 10;
      if (last && gap < h * 0.9) { last.text += (gap > h * 0.15 ? ' ' : '') + p.text; last.right = p.x + p.width; } else cells.push({ x: p.x, right: p.x + p.width, text: p.text });
    }
    cells.forEach((c) => { c.text = c.text.replace(/\s+/g, ' ').trim(); });
    return { page, y, cells, text: cells.map((c) => c.text).join(' ') };
  });
}
