import { readBase, writeBase, type Base } from './base';
import { difference, join, outgoing, plan, type Outgoing, type Remote } from './merge';
import { backup, factory, patchSnapshot, readSnapshot, samples, toRecords, writeSnapshot, type Change } from './records';

export interface Transport {
  pull(after: number): Promise<Remote[]>;
  /** rev = null: на сервере уже другая версия. */
  push(items: Outgoing[]): Promise<{ key: string; rev: number | null }[]>;
  /** Сколько в облаке неудалённых записей. */
  count(): Promise<number>;
}
export class OtherAccount extends Error {
  constructor(public email: string) { super('На устройстве записи другого аккаунта'); }
}
export interface Joined { uploaded: number; received: number; skipped: number; cloud: number; device: number }

const GUARDED = ['tasks', 'notes', 'diaryEntries', 'fOperations'];
/** Целый раздел исчез за один раз: скорее потеря данных в браузере, чем удаление. Берём его из облака. */
function lost(base: Base, keys: Iterable<string>) {
  const count = (it: Iterable<string>, name: string) => { let n = 0; for (const k of it) if (k.startsWith(`${name}/`)) n++; return n; };
  const here = [...keys];
  const known = Object.keys(base.known).filter((k) => base.known[k].d);
  return GUARDED.some((n) => count(known, n) > 5 && count(here, n) === 0);
}

const live = (b: Base) => Object.values(b.known).filter((k) => k.d).length;

/** Один проход: получить, свести, записать на устройство, отправить своё. */
export async function syncOnce(server: Transport, user: { id: string; email: string }, show: (changes: Change[]) => void): Promise<Joined | null> {
  let base = readBase() ?? { userId: user.id, email: user.email, cursor: 0, joined: false, known: {} };
  if (base.userId !== user.id) throw new OtherAccount(base.email);
  let joined: Joined | null = null;

  for (let turn = 0; turn < 5; turn++) {
    const before = readSnapshot();
    if (base.joined && before && lost(base, toRecords(before).keys())) base = { ...base, cursor: 0, joined: false, known: {} };

    const remote = await server.pull(base.cursor);

    // Отсюда и до записи на устройство нет ожиданий, поэтому изменения из интерфейса не теряются.
    const snapshot = readSnapshot();
    if (!snapshot) throw new Error('Записи на этом устройстве не читаются. Обнови страницу и попробуй ещё раз.');
    const local = toRecords(snapshot);
    let next;
    if (base.joined) next = plan(base.known, local, remote);
    else {
      const now = new Date();
      const skip = samples(snapshot, now);
      localStorage.setItem(`zenith_planner_backup_${now.toISOString().slice(0, 10)}`, backup());
      next = join(local, remote, skip, factory(now));
      joined = { uploaded: 0, received: remote.filter((r) => r.data).length, skipped: skip.length, cloud: 0, device: 0 };
    }
    const changes = difference(local, next.result);
    if (changes.length) { writeSnapshot(snapshot, patchSnapshot(snapshot, changes)); show(changes); }
    // Только после записей: если прервёмся раньше, просто получим их ещё раз.
    base = { ...base, email: user.email, joined: true, known: next.known, cursor: remote.reduce((m, r) => Math.max(m, r.rev), base.cursor) };
    writeBase(base);

    const out = outgoing(base.known, next.result);
    let conflict = false;
    for (let i = 0; i < out.length; i += 200) {
      const part = out.slice(i, i + 200);
      const revs = new Map((await server.push(part)).map((r) => [r.key, r.rev]));
      const known = { ...base.known };
      for (const o of part) {
        const rev = revs.get(o.key);
        if (rev) known[o.key] = { d: o.data, r: rev }; else conflict = true;
      }
      if (joined) joined.uploaded += part.filter((o) => o.data && revs.get(o.key)).length;
      base = { ...base, known };
      writeBase(base);
    }
    if (!conflict) {
      if (joined) { joined.cloud = await server.count(); joined.device = live(base); }
      return joined;
    }
  }
  throw new Error('Записи меняются на другом устройстве. Попробую ещё раз чуть позже.');
}
