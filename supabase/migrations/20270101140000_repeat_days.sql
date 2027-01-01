-- Повтор по дням недели для бота. То же правило в приложении: src/day/repeat.ts, менять их надо вместе.
-- Права на функцию остаются прежними: create or replace их не меняет.
create or replace function private.repeats_on(t jsonb, d text) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  s date;
  x date;
begin
  if coalesce(t ->> 'repeatRule', '') not in ('daily', 'weekly', 'monthly') or t ->> 'date' is null
    or d < t ->> 'date' or d > coalesce(t ->> 'repeatUntil', '9999') or coalesce(t -> 'skip', '[]') ? d then return false; end if;
  s := to_date(t ->> 'date', 'YYYY-MM-DD');
  x := to_date(d, 'YYYY-MM-DD');
  return case t ->> 'repeatRule' when 'daily' then true when 'weekly' then
      -- repeatDays: 1 – понедельник, 7 – воскресенье. Нет списка – день недели первой даты.
      case when coalesce(t -> 'repeatDays', '[]') not in ('[]', 'null') then t -> 'repeatDays' @> to_jsonb(extract(isodow from x)::int) else (x - s) % 7 = 0 end
    -- 31-го числа в коротком месяце нет, тогда последний день.
    else extract(day from x) = least(extract(day from s), extract(day from date_trunc('month', x::timestamp) + interval '1 month - 1 day')) end;
exception when others then return false;
end $$;
