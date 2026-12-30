import React from 'react';
import { ArrowUp } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { Button, Chip, Sheet } from '../finance/ui';
import { ALLERGENS, DEFAULT_METRICS, METRICS, POLLEN_SOURCE } from './weather';

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export const MetricsSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { settings, updateSettings } = usePlanner();
  const metrics = settings.metrics ?? DEFAULT_METRICS;
  const allergens = settings.allergens ?? [];
  const up = (i: number) => { const l = [...metrics]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; updateSettings({ metrics: l }); };
  return (
    <Sheet title="Важно для тебя" onClose={onClose} footer={<Button tone="accent" onClick={onClose}>Готово</Button>}>
      <section>
        <h3 className="font-semibold pb-2">Показатели</h3>
        <div className="flex flex-wrap gap-2">{Object.entries(METRICS).map(([id, name]) => <Chip key={id} on={metrics.includes(id)} onClick={() => updateSettings({ metrics: flip(metrics, id) })}>{name}</Chip>)}</div>
      </section>
      {metrics.length > 1 && (
        <section>
          <h3 className="font-semibold pb-1">Порядок</h3>
          <ol>{metrics.map((id, i) => <li key={id} className="min-h-11 flex items-center border-b border-line"><span className="flex-1">{METRICS[id]}</span>{i > 0 && <button type="button" onClick={() => up(i)} aria-label={`Поднять: ${METRICS[id]}`} className="size-11 grid place-items-center"><ArrowUp className="size-5" /></button>}</li>)}</ol>
        </section>
      )}
      <section>
        <h3 className="font-semibold pb-2">На что у тебя аллергия?</h3>
        <div className="flex flex-wrap gap-2">{Object.entries(ALLERGENS).map(([id, a]) => <Chip key={id} on={allergens.includes(id)} onClick={() => updateSettings({ allergens: flip(allergens, id) })}>{a.name}</Chip>)}</div>
        <p className="pt-3 text-[13px] text-mut">Количества пыльцы для Казахстана в сервисе нет. Сезон полыни и амброзии взят из <a href={POLLEN_SOURCE} target="_blank" rel="noreferrer" className="underline">наблюдений в Алматы, 2025</a>. Это не медицинский совет.</p>
      </section>
    </Sheet>
  );
};
