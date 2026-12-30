import type { Known } from './base';
import { split, stable, type Change, type Data, type Records } from './records';

export interface Remote { key: string; data: Data | null; rev: number }
export interface Outgoing extends Change { key: string; rev: number }

const isObject = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v);
const LONG_TEXT = ['notes', 'diaryEntries'];

/** Текст, который писали на двух устройствах сразу, не теряем: оставляем обе версии. */
function bothTexts(a: string, b: string) {
  if (a.includes(b)) return a;
  if (b.includes(a)) return b;
  return `${a}\n\nС другого устройства:\n${b}`;
}

/** Изменения разных полей складываются. Если одно поле меняли оба, остаётся значение этого устройства. */
export function mergeData(collection: string, base: Data | null, mine: Data, theirs: Data): Data {
  // Поля траты и задачи связаны между собой, поэтому их нельзя собирать из двух половин.
  if (collection === 'fOperations' || collection === 'tasks') return stable(mine) === stable(base) ? theirs : mine;
  if (collection === 'listOrder') {
    const first: string[] = stable(mine) === stable(base) ? theirs.ids : mine.ids;
    const rest = [...theirs.ids, ...mine.ids].filter((id: string) => !first.includes(id));
    return { ids: [...first, ...new Set(rest)] };
  }
  const out: Data = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const [b, m, t] = [base?.[k], mine[k], theirs[k]];
    let v = m;
    if (stable(m) === stable(b)) v = t;
    else if (stable(t) === stable(b) || stable(t) === stable(m)) v = m;
    else if (isObject(m) && isObject(t)) v = mergeData(collection, isObject(b) ? b : null, m, t);
    else if (LONG_TEXT.includes(collection) && typeof m === 'string' && typeof t === 'string' && k !== 'updatedAt' && k !== 'date' && k !== 'id' && k !== 'title' && k !== 'mood') v = bothTexts(m, t);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const REFS: [string, string][] = [['fOperations', 'categoryId'], ['fOperations', 'accountId'], ['fOperations', 'toAccountId'], ['fSubscriptions', 'categoryId'], ['fSubscriptions', 'accountId']];

/**
 * Сводит записи устройства с изменениями сервера.
 * known — последняя общая версия, local — что на устройстве сейчас, remote — что пришло.
 */
export function plan(known: Record<string, Known>, local: Records, remote: Remote[]) {
  const nextKnown = { ...known };
  const result: Records = new Map(local);

  for (const { key, data, rev } of remote) {
    const was = known[key];
    if (was?.r === rev) continue; // наше же изменение вернулось
    const mine = local.get(key) ?? null;
    const before = (was?.d ?? null) as Data | null;
    nextKnown[key] = { d: data, r: rev };
    const untouched = stable(mine) === stable(before);
    if (untouched || stable(mine) === stable(data)) { if (data) result.set(key, data); else result.delete(key); continue; }
    if (mine && data) result.set(key, mergeData(split(key)[0], before, mine, data));
    // Одно устройство удалило, другое изменило: сохраняем изменённое.
    else if (data) result.set(key, data);
  }

  // Две записи дневника за один день, созданные на разных устройствах, становятся одной.
  const days = new Map<string, string>();
  for (const key of [...result.keys()].filter((k) => k.startsWith('diaryEntries/')).sort()) {
    const d = result.get(key)!;
    const first = days.get(d.date);
    if (!first) { days.set(d.date, key); continue; }
    result.set(first, mergeData('diaryEntries', null, result.get(first)!, { ...d, id: result.get(first)!.id }));
    result.delete(key);
  }

  // Категорию или счёт удалили, а на другом устройстве туда успели записать трату: возвращаем.
  for (const [name, field] of REFS) {
    const target = field === 'categoryId' ? 'fCategories' : 'fAccounts';
    for (const [key, d] of result) {
      const ref = d[field] && `${target}/${d[field]}`;
      if (!key.startsWith(`${name}/`) || !ref || result.has(ref)) continue;
      const old = (local.get(ref) ?? known[ref]?.d) as Data | null | undefined;
      result.set(ref, old ?? (target === 'fCategories'
        ? { id: d[field], name: 'Без названия', kind: d.kind === 'income' ? 'income' : 'expense', icon: 'other' }
        : { id: d[field], name: 'Счёт без названия', icon: 'card', savings: false }));
    }
  }

  return { known: nextKnown, result };
}

/** Что поменять на устройстве, чтобы было как в result. */
export function difference(local: Records, result: Records): Change[] {
  const changes: Change[] = [];
  for (const key of new Set([...local.keys(), ...result.keys()])) {
    const now = result.get(key) ?? null;
    if (stable(local.get(key) ?? null) === stable(now)) continue;
    const [collection, id] = split(key);
    changes.push({ collection, id, data: now });
  }
  // Новые записи добавляются в порядке создания, а не в порядке получения.
  return changes.sort((a, b) => String(a.data?.createdAt ?? a.id).localeCompare(String(b.data?.createdAt ?? b.id)));
}

/**
 * Первое объединение устройства с облаком. Примеры не переносим, а заводские категории и цели
 * не считаем своими: если в облаке их уже настроили или убрали, побеждает облако.
 */
export function join(local: Records, remote: Remote[], samples: string[], factory: Records) {
  const mine: Records = new Map(local);
  samples.forEach((k) => mine.delete(k));
  const inCloud = new Set(remote.map((r) => r.key));
  const known: Record<string, Known> = {};
  for (const [key, d] of factory) {
    if (!mine.has(key)) continue;
    if (remote.length && !inCloud.has(key) && stable(mine.get(key)) === stable(d)) mine.delete(key);
    else known[key] = { d, r: 0 };
  }
  const merged = plan(known, mine, remote);
  // Заводские записи, которых в облаке нет, туда ещё нужно отправить.
  const real = Object.fromEntries(Object.entries(merged.known).filter(([k]) => inCloud.has(k)));
  return { known: real, result: merged.result };
}

/** Что изменилось на устройстве после последней общей версии. */
export function outgoing(known: Record<string, Known>, local: Records): Outgoing[] {
  const out: Outgoing[] = [];
  for (const key of new Set([...Object.keys(known), ...local.keys()])) {
    const now = local.get(key) ?? null;
    const was = known[key];
    if (stable(now) === stable(was?.d ?? null)) continue;
    const [collection, id] = split(key);
    out.push({ key, collection, id, data: now, rev: was?.r ?? 0 });
  }
  return out;
}
