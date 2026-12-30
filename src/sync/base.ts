/** Что устройство знает о сервере: последняя общая версия каждой записи. По ней видно, что изменилось здесь. */
export interface Known { d: unknown; r: number } // d = null: удалено
export interface Base {
  userId: string;
  email: string;
  /** Номер последнего полученного изменения. */
  cursor: number;
  /** false: устройство ещё не объединило свои записи с облаком. */
  joined: boolean;
  known: Record<string, Known>;
}

const KEY = 'zenith_planner_sync_v1';

export function readBase(): Base | null {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return b && typeof b.userId === 'string' && b.known ? b : null;
  } catch {
    return null;
  }
}
export const writeBase = (b: Base) => localStorage.setItem(KEY, JSON.stringify(b));

export const forgetBase = () => localStorage.removeItem(KEY);

/** Записи устройства пропали или повреждены: в следующий раз заново объединяем, а не удаляем из облака. */
export function rejoin() {
  const b = readBase();
  if (b) writeBase({ ...b, cursor: 0, joined: false, known: {} });
}
