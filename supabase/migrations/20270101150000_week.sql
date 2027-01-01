-- Итоги недели от бота: по воскресеньям и по команде /week.
alter table private.tg_links
  add column weekly    boolean not null default true,
  add column weekly_at text    not null default '20:00' check (weekly_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column last_week date;

create or replace function public.tg_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('owner', private.tg_owner(), 'bot', (select username from private.tg_bot), 'linked', coalesce(l.chat_id is not null, false),
    'tasks', l.tasks, 'morning', l.morning, 'evening', l.evening, 'morning_at', l.morning_at, 'evening_at', l.evening_at,
    'weekly', l.weekly, 'weekly_at', l.weekly_at)
  from (select 1) x left join private.tg_links l on l.user_id = (select auth.uid());
$$;

create function public.tg_weekly(p_on boolean, p_at text) returns void
language sql security definer set search_path = '' as $$
  update private.tg_links l set weekly = p_on, weekly_at = p_at,
    -- Если новое время сегодня уже прошло, ждём следующего воскресенья.
    last_week = case when to_char(now() at time zone l.zone, 'HH24:MI') > p_at then (now() at time zone l.zone)::date else l.last_week end
  where l.user_id = (select auth.uid());
$$;

-- Записи одной недели, считает их бот. p_monday = null: текущая неделя. Траты берём с прошлой недели, для сравнения.
create function public.tg_week(p_bot text, p_chat bigint, p_monday text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := private.tg_user(p_bot, p_chat);
  today date;
  mon date;
  a text;
  b text;
  w text;
begin
  if uid is null then return null; end if;
  select (now() at time zone zone)::date into today from private.tg_links where user_id = uid;
  mon := least(date_trunc('week', coalesce(to_date(p_monday, 'YYYY-MM-DD'), today)::timestamp), date_trunc('week', today::timestamp))::date;
  a := to_char(mon, 'YYYY-MM-DD'); b := to_char(mon + 6, 'YYYY-MM-DD'); w := to_char(mon - 7, 'YYYY-MM-DD');
  return (
    with r as materialized (select x.collection c, x.id, x.data from public.records x where x.user_id = uid and x.data is not null
      and x.collection in ('tasks', 'habits', 'habitLogs', 'diaryEntries', 'fOperations', 'fCategories'))
    select jsonb_build_object(
      'today', to_char(today, 'YYYY-MM-DD'), 'monday', a,
      'tasks', (select coalesce(jsonb_agg(jsonb_build_object('title', t -> 'title', 'date', t -> 'date', 'status', t -> 'status') order by t ->> 'date', t ->> 'startTime' nulls last), '[]') from (
        select data t from r where c = 'tasks' and data ->> 'date' between a and b and not private.is_rule(data)
        union all
        select x from generate_series(0, 6) n, private.tg_repeats(uid, to_char(mon + n, 'YYYY-MM-DD')) x) q),
      'habits', (select coalesce(jsonb_agg(jsonb_build_object('title', h.data -> 'title', 'frequency', h.data -> 'frequency', 'first', l.first, 'days', l.days) order by h.id), '[]')
        from r h join lateral (select min(x.data ->> 'date') as first, coalesce(jsonb_agg(distinct x.data ->> 'date') filter (where x.data ->> 'date' between a and b), '[]') as days
          from r x where x.c = 'habitLogs' and x.data ->> 'habitId' = h.id and x.data ->> 'done' = 'true') l on l.first <= b
        where h.c = 'habits'),
      'moods', (select coalesce(jsonb_agg(data ->> 'mood'), '[]') from r where c = 'diaryEntries' and data ->> 'date' between a and b and data ->> 'mood' <> ''),
      'operations', (select coalesce(jsonb_agg(jsonb_build_object('kind', data -> 'kind', 'amount', data -> 'amount', 'date', data -> 'date', 'categoryId', data -> 'categoryId')), '[]')
        from r where c = 'fOperations' and data ->> 'date' between w and b and data ->> 'kind' in ('expense', 'refund') and coalesce(data ->> 'demo', '') <> 'true'),
      -- Сравниваем с прошлой неделей, только если траты велись уже к её началу.
      'covered', (select exists (select 1 from r where c = 'fOperations' and data ->> 'date' <= w and data ->> 'kind' in ('expense', 'refund') and coalesce(data ->> 'demo', '') <> 'true')),
      'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', data -> 'name')), '[]') from r where c = 'fCategories')
    ));
end $$;

create or replace function public.tg_link(p_bot text, p_code text, p_chat bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid;
begin
  if not private.tg_ok(p_bot) then return false; end if;
  select l.user_id into uid from private.tg_links l where l.code_hash = sha256(convert_to(coalesce(p_code, ''), 'UTF8')) and l.code_until > now() for update;
  if uid is null then return false; end if;
  -- Чат отвечает только за один аккаунт.
  update private.tg_links set chat_id = null where chat_id = p_chat and user_id <> uid;
  update private.tg_links l set chat_id = p_chat, code_hash = null, code_until = null,
    last_morning = case when to_char(now() at time zone l.zone, 'HH24:MI') >= l.morning_at then (now() at time zone l.zone)::date end,
    last_evening = case when to_char(now() at time zone l.zone, 'HH24:MI') >= l.evening_at then (now() at time zone l.zone)::date end,
    last_week = case when to_char(now() at time zone l.zone, 'HH24:MI') >= l.weekly_at then (now() at time zone l.zone)::date end
  where l.user_id = uid;
  return true;
end $$;

create or replace function private.tg_waiting() returns table (user_id uuid, chat_id bigint, kind text, key text, data jsonb)
language sql stable security definer set search_path = '' as $$
  with l as (select k.*, now() at time zone k.zone as loc from private.tg_links k where k.chat_id is not null)
  select l.user_id, l.chat_id, 'morning', 'morning', null::jsonb from l
    where l.morning and l.last_morning is distinct from l.loc::date and l.loc between l.loc::date + l.morning_at::time and l.loc::date + l.morning_at::time + interval '3 hours'
  union all
  select l.user_id, l.chat_id, 'evening', 'evening', null::jsonb from l
    where l.evening and l.last_evening is distinct from l.loc::date and l.loc between l.loc::date + l.evening_at::time and l.loc::date + l.evening_at::time + interval '3 hours'
  union all
  select l.user_id, l.chat_id, 'week', 'week', null::jsonb from l
    where l.weekly and extract(isodow from l.loc) = 7 and l.last_week is distinct from l.loc::date and l.loc between l.loc::date + l.weekly_at::time and l.loc::date + l.weekly_at::time + interval '3 hours'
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

create or replace function public.tg_due(p_bot text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  w record;
  jobs jsonb := '[]';
begin
  if not private.tg_ok(p_bot) then return null; end if;
  perform pg_advisory_xact_lock(7203481);
  delete from private.tg_sent where at < now() - interval '3 days';
  for w in select * from private.tg_waiting() limit 50 loop
    if w.kind = 'morning' then update private.tg_links l set last_morning = (now() at time zone l.zone)::date where l.user_id = w.user_id;
    elsif w.kind = 'evening' then update private.tg_links l set last_evening = (now() at time zone l.zone)::date where l.user_id = w.user_id;
    elsif w.kind = 'week' then update private.tg_links l set last_week = (now() at time zone l.zone)::date where l.user_id = w.user_id;
    else insert into private.tg_sent (user_id, key) values (w.user_id, w.key) on conflict do nothing;
    end if;
    jobs := jobs || jsonb_build_object('chat', w.chat_id, 'kind', w.kind, 'data', w.data);
  end loop;
  return jobs;
end $$;

revoke execute on function public.tg_weekly(boolean, text) from public, anon;
grant execute on function public.tg_weekly(boolean, text) to authenticated;
revoke execute on function public.tg_week(text, bigint, text) from public, authenticated;
grant execute on function public.tg_week(text, bigint, text) to anon;
