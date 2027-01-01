-- Повторяющиеся дела для бота. То же правило в приложении: src/day/repeat.ts, менять их надо вместе.

-- Приходится ли повтор на этот день. Ошибка в записи значит «нет», чтобы она не остановила остальных.
create function private.repeats_on(t jsonb, d text) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  s date;
  x date;
begin
  if coalesce(t ->> 'repeatRule', '') not in ('daily', 'weekly', 'monthly') or t ->> 'date' is null
    or d < t ->> 'date' or d > coalesce(t ->> 'repeatUntil', '9999') or coalesce(t -> 'skip', '[]') ? d then return false; end if;
  s := to_date(t ->> 'date', 'YYYY-MM-DD');
  x := to_date(d, 'YYYY-MM-DD');
  return case t ->> 'repeatRule' when 'daily' then true when 'weekly' then (x - s) % 7 = 0
    -- 31-го числа в коротком месяце нет, тогда последний день.
    else extract(day from x) = least(extract(day from s), extract(day from date_trunc('month', x::timestamp) + interval '1 month - 1 day')) end;
exception when others then return false;
end $$;

-- Ещё не тронутые повторы этого дня. Отмеченные и перенесённые лежат отдельными записями «правило@дата».
create function private.tg_repeats(uid uuid, d text) returns setof jsonb
language sql stable set search_path = '' as $$
  select (r.data - 'repeatUntil' - 'skip') || jsonb_build_object('id', r.id || '@' || d, 'date', d, 'repeatRule', 'none',
    'status', case when r.data ->> 'date' = d and r.data ->> 'status' = 'done' then 'done' else 'todo' end,
    'reminderAt', case when r.data ->> 'reminderAt' <> '' then d || ' ' || coalesce(nullif(split_part(r.data ->> 'reminderAt', ' ', 2), ''), '12:00') end)
  from public.records r
  where r.user_id = uid and r.collection = 'tasks' and r.data is not null and private.repeats_on(r.data, d)
    and not exists (select 1 from public.records o where o.user_id = uid and o.collection = 'tasks' and o.id = r.id || '@' || d and o.data is not null);
$$;
create function private.is_rule(t jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(t ->> 'repeatRule' in ('daily', 'weekly', 'monthly') and t ->> 'date' is not null, false);
$$;
revoke execute on function private.repeats_on(jsonb, text), private.tg_repeats(uuid, text), private.is_rule(jsonb) from public, anon, authenticated;

create or replace function public.tg_read(p_bot text, p_chat bigint, p_note text default '') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := private.tg_user(p_bot, p_chat);
  loc timestamp;
  d text;
begin
  if uid is null then return null; end if;
  select now() at time zone zone into loc from private.tg_links where user_id = uid;
  d := to_char(loc, 'YYYY-MM-DD');
  return (
    with r as materialized (select x.collection c, x.id, x.data, x.updated_at u from public.records x where x.user_id = uid and x.data is not null
      and x.collection in ('tasks', 'habits', 'habitLogs', 'diaryEntries', 'contacts', 'fOperations', 'fCategories', 'fAccounts', 'fSubscriptions', 'fSettings', 'listOrder'))
    select jsonb_build_object(
      'today', d, 'now', to_char(loc, 'HH24:MI'),
      'tasks', (select coalesce(jsonb_agg(data order by data ->> 'startTime' nulls last, data ->> 'createdAt'), '[]')
        from (select data from r where c = 'tasks' and data ->> 'date' = d and not private.is_rule(data) union all select * from private.tg_repeats(uid, d)) x(data)),
      'late', (select count(*) from r where c = 'tasks' and data ->> 'date' < d and data ->> 'status' <> 'done' and not private.is_rule(data)),
      'habits', (select coalesce(jsonb_agg(data || jsonb_build_object('done', exists (select 1 from r h where h.c = 'habitLogs' and h.data ->> 'habitId' = r.id and h.data ->> 'date' = d and h.data ->> 'done' = 'true')) order by id), '[]') from r where c = 'habits'),
      'mood', (select data ->> 'mood' from r where c = 'diaryEntries' and data ->> 'date' = d limit 1),
      'birthdays', (select coalesce(jsonb_agg(data ->> 'name'), '[]') from r where c = 'contacts' and right(data ->> 'birthday', 5) = right(d, 5)),
      'payments', (select coalesce(jsonb_agg(data), '[]') from r where c = 'fSubscriptions' and data ->> 'nextDate' = d),
      'operations', (select coalesce(jsonb_agg(jsonb_build_object('kind', data -> 'kind', 'amount', data -> 'amount', 'date', data -> 'date', 'categoryId', data -> 'categoryId')), '[]')
        from r where c = 'fOperations' and data ->> 'date' between left(d, 7) || '-01' and d and data ->> 'kind' in ('expense', 'refund', 'income')),
      'limit', (select data -> 'monthLimit' from r where c = 'fSettings' limit 1),
      'categories', (select coalesce(jsonb_agg(data order by o.n nulls last, r.id), '[]') from r
        left join lateral (select n from r l, jsonb_array_elements_text(l.data -> 'ids') with ordinality e(v, n) where l.c = 'listOrder' and l.id = 'fCategories' and e.v = r.id limit 1) o on true where c = 'fCategories'),
      'accounts', (select coalesce(jsonb_agg(data order by (data ->> 'savings' = 'true'), id), '[]') from r where c = 'fAccounts'),
      -- Счёт и категория как в прошлый раз.
      'lastAccount', (select data ->> 'accountId' from r where c = 'fOperations' and data ->> 'kind' in ('expense', 'income') and data ->> 'via' in ('manual', 'telegram') order by u desc limit 1),
      'noteCategory', (select data ->> 'categoryId' from r where p_note <> '' and c = 'fOperations' and data ->> 'kind' in ('expense', 'income') and lower(btrim(data ->> 'note')) = lower(btrim(p_note)) and data ->> 'categoryId' is not null order by u desc limit 1)
    ));
end $$;

-- Повтор, которого ещё нет отдельной записью, отдаём с rev = 0: tg_put его создаст.
create or replace function public.tg_one(p_bot text, p_chat bigint, p_collection text, p_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with u as (select private.tg_user(p_bot, p_chat) as id)
  select jsonb_build_object('rev', r.rev, 'data', r.data) from u join public.records r on r.user_id = u.id
  where r.collection = p_collection and r.id = p_id and r.data is not null and p_collection in ('tasks', 'fOperations')
  union all
  select jsonb_build_object('rev', 0, 'data', t) from u, private.tg_repeats(u.id, right(p_id, 10)) t
  where p_collection = 'tasks' and p_id ~ '@\d{4}-\d{2}-\d{2}$' and t ->> 'id' = p_id
  limit 1;
$$;

create or replace function private.tg_waiting() returns table (user_id uuid, chat_id bigint, kind text, key text, data jsonb)
language sql stable security definer set search_path = '' as $$
  with l as (select k.*, now() at time zone k.zone as loc from private.tg_links k where k.chat_id is not null)
  select l.user_id, l.chat_id, 'morning', 'morning', null::jsonb from l
    where l.morning and l.last_morning is distinct from l.loc::date and l.loc between l.loc::date + l.morning_at::time and l.loc::date + l.morning_at::time + interval '3 hours'
  union all
  select l.user_id, l.chat_id, 'evening', 'evening', null::jsonb from l
    where l.evening and l.last_evening is distinct from l.loc::date and l.loc between l.loc::date + l.evening_at::time and l.loc::date + l.evening_at::time + interval '3 hours'
  union all
  select t.user_id, t.chat_id, 'task', t.key, t.data from (
    select l.user_id, l.chat_id, r.data, l.loc,
      r.id || '|' || coalesce(r.data ->> 'reminderAt', (r.data ->> 'date') || ' ' || (r.data ->> 'startTime')) as key,
      coalesce(r.data ->> 'reminderAt', '') as remind, (r.data ->> 'date') || ' ' || (r.data ->> 'startTime') as start
    from l cross join lateral (
      select x.id, x.data from public.records x where x.user_id = l.user_id and x.collection = 'tasks' and x.data is not null and not private.is_rule(x.data)
      union all
      -- Соседние дни нужны около полуночи.
      select t ->> 'id', t from generate_series(-1, 1) n, private.tg_repeats(l.user_id, to_char(l.loc + n * interval '1 day', 'YYYY-MM-DD')) t
    ) r
    where l.tasks and r.data ->> 'status' <> 'done'
  ) t
  where ((t.remind <> '' and t.remind between to_char(t.loc - interval '10 minutes', 'YYYY-MM-DD HH24:MI') and to_char(t.loc, 'YYYY-MM-DD HH24:MI'))
      or (t.remind = '' and t.start between to_char(t.loc, 'YYYY-MM-DD HH24:MI') and to_char(t.loc + interval '15 minutes', 'YYYY-MM-DD HH24:MI')))
    and not exists (select 1 from private.tg_sent s where s.user_id = t.user_id and s.key = t.key);
$$;
