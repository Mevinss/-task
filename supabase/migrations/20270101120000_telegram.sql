-- Telegram-бот. Сервер бота доказывает себя ключом, который получается из токена бота.
-- В базе лежит только отпечаток ключа. Ключ открывает записи лишь тех, кто сам привязал свой чат.

create table private.tg_bot (
  one      boolean primary key default true check (one),
  hash     bytea   not null,
  -- Этим словом база доказывает сайту, что напоминания просит она.
  tick     text    not null,
  url      text    not null check (url like 'https://%' or url like 'http://localhost%'),
  username text    not null
);
create table private.tg_links (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  chat_id      bigint      unique,
  code_hash    bytea,
  code_until   timestamptz,
  zone         text        not null,
  tasks        boolean     not null default true,
  morning      boolean     not null default true,
  evening      boolean     not null default true,
  morning_at   text        not null default '09:00' check (morning_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  evening_at   text        not null default '21:00' check (evening_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  last_morning date,
  last_evening date
);
create table private.tg_sent (
  user_id uuid        not null references auth.users (id) on delete cascade,
  key     text        not null,
  at      timestamptz not null default now(),
  primary key (user_id, key)
);
alter table private.tg_bot enable row level security;
alter table private.tg_links enable row level security;
alter table private.tg_sent enable row level security;
revoke all on private.tg_bot, private.tg_links, private.tg_sent from public, anon, authenticated;

create function private.tg_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.uid()) = (select id from auth.users order by created_at, id limit 1), false);
$$;
create function private.tg_ok(p_bot text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.tg_bot where hash = sha256(convert_to(coalesce(p_bot, ''), 'UTF8')));
$$;
create function private.tg_user(p_bot text, p_chat bigint) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.user_id from private.tg_links l where l.chat_id = p_chat and private.tg_ok(p_bot);
$$;

-- ===== Для планера: вызывает вошедший человек =====

-- Включить бота может только владелец планера, то есть самый первый аккаунт.
create function public.tg_setup(p_hash text, p_tick text, p_url text, p_username text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.tg_owner() then return false; end if;
  insert into private.tg_bot as b (hash, tick, url, username) values (decode(p_hash, 'hex'), p_tick, p_url, p_username)
  on conflict (one) do update set hash = excluded.hash, tick = excluded.tick, url = excluded.url, username = excluded.username;
  return true;
end $$;

create function public.tg_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('owner', private.tg_owner(), 'bot', (select username from private.tg_bot), 'linked', coalesce(l.chat_id is not null, false),
    'tasks', l.tasks, 'morning', l.morning, 'evening', l.evening, 'morning_at', l.morning_at, 'evening_at', l.evening_at)
  from (select 1) x left join private.tg_links l on l.user_id = (select auth.uid());
$$;

-- Одноразовый код на 15 минут. Он уходит в Telegram по ссылке, в базе остаётся отпечаток.
create function public.tg_connect(p_zone text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  code text := replace(gen_random_uuid()::text, '-', '');
begin
  if uid is null then raise exception 'Нужен вход' using errcode = '42501'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then p_zone := 'Asia/Almaty'; end if;
  insert into private.tg_links as l (user_id, code_hash, code_until, zone)
  values (uid, sha256(convert_to(code, 'UTF8')), now() + interval '15 minutes', p_zone)
  on conflict (user_id) do update set code_hash = excluded.code_hash, code_until = excluded.code_until, zone = excluded.zone;
  return code;
end $$;

create function public.tg_settings(p_tasks boolean, p_morning boolean, p_evening boolean, p_morning_at text, p_evening_at text) returns void
language sql security definer set search_path = '' as $$
  update private.tg_links l set tasks = p_tasks, morning = p_morning, evening = p_evening, morning_at = p_morning_at, evening_at = p_evening_at,
    -- Если новое время сегодня уже прошло, начинаем с завтрашнего дня.
    last_morning = case when to_char(now() at time zone l.zone, 'HH24:MI') > p_morning_at then (now() at time zone l.zone)::date else l.last_morning end,
    last_evening = case when to_char(now() at time zone l.zone, 'HH24:MI') > p_evening_at then (now() at time zone l.zone)::date else l.last_evening end
  where l.user_id = (select auth.uid());
$$;

create function public.tg_disconnect() returns void
language sql security definer set search_path = '' as $$
  delete from private.tg_links where user_id = (select auth.uid());
$$;

-- ===== Для сервера бота: без ключа ничего не делают =====

create function public.tg_link(p_bot text, p_code text, p_chat bigint) returns boolean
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
    last_evening = case when to_char(now() at time zone l.zone, 'HH24:MI') >= l.evening_at then (now() at time zone l.zone)::date end
  where l.user_id = uid;
  return true;
end $$;

create function public.tg_unlink(p_bot text, p_chat bigint) returns void
language sql security definer set search_path = '' as $$
  delete from private.tg_links where user_id = private.tg_user(p_bot, p_chat);
$$;

-- Всё, что нужно боту для ответа. null: чат не привязан.
create function public.tg_read(p_bot text, p_chat bigint, p_note text default '') returns jsonb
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
      'tasks', (select coalesce(jsonb_agg(data order by data ->> 'startTime' nulls last, data ->> 'createdAt'), '[]') from r where c = 'tasks' and data ->> 'date' = d),
      'late', (select count(*) from r where c = 'tasks' and data ->> 'date' < d and data ->> 'status' <> 'done'),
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

create function public.tg_one(p_bot text, p_chat bigint, p_collection text, p_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('rev', r.rev, 'data', r.data) from public.records r
  where r.user_id = private.tg_user(p_bot, p_chat) and r.collection = p_collection and r.id = p_id and r.data is not null
    and p_collection in ('tasks', 'fOperations');
$$;

-- p_rev = 0: новая запись. Иначе меняем только ту версию, которую бот видел. Удалить бот может лишь свою же запись.
create function public.tg_put(p_bot text, p_chat bigint, p_collection text, p_id text, p_data jsonb, p_rev bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.tg_user(p_bot, p_chat);
begin
  if uid is null or p_collection not in ('tasks', 'fOperations') then return false; end if;
  if jsonb_typeof(p_data) = 'null' then p_data := null; end if;
  if p_data is null and p_id not like 'tg-%' then return false; end if;
  if p_rev = 0 then
    insert into public.records (user_id, collection, id, data) values (uid, p_collection, p_id, p_data) on conflict do nothing;
  else
    update public.records set data = p_data where user_id = uid and collection = p_collection and id = p_id and rev = p_rev;
  end if;
  return found;
end $$;

-- Настроение дня. Остальное в записи дневника не трогаем.
create function public.tg_mood(p_bot text, p_chat bigint, p_date text, p_mood text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.tg_user(p_bot, p_chat);
  v_id text := 'tg-' || gen_random_uuid();
begin
  if uid is null or p_date !~ '^\d{4}-\d{2}-\d{2}$' or p_mood !~ '^[a-z]{1,20}$' then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  update public.records set data = data || jsonb_build_object('mood', p_mood)
  where user_id = uid and collection = 'diaryEntries' and id = (
    select r.id from public.records r where r.user_id = uid and r.collection = 'diaryEntries' and r.data ->> 'date' = p_date order by r.id limit 1);
  if not found then
    insert into public.records (user_id, collection, id, data)
    values (uid, 'diaryEntries', v_id, jsonb_build_object('id', v_id, 'date', p_date, 'answers', '{}'::jsonb, 'mood', p_mood));
  end if;
  return true;
end $$;

create function public.tg_habit(p_bot text, p_chat bigint, p_habit text, p_date text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.tg_user(p_bot, p_chat);
  v_id text := 'hl_' || p_habit || '_' || p_date;
begin
  if uid is null or p_date !~ '^\d{4}-\d{2}-\d{2}$'
    or not exists (select 1 from public.records where user_id = uid and collection = 'habits' and id = p_habit and data is not null) then return false; end if;
  insert into public.records as r (user_id, collection, id, data)
  values (uid, 'habitLogs', v_id, jsonb_build_object('id', v_id, 'habitId', p_habit, 'date', p_date, 'done', true))
  on conflict (user_id, collection, id) do update set data = excluded.data;
  return true;
end $$;

-- ===== Напоминания =====

-- Кому и что пора отправить. Время дел сравниваем как текст: случайная ошибка в записи не остановит остальных.
create function private.tg_waiting() returns table (user_id uuid, chat_id bigint, kind text, key text, data jsonb)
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
    from l join public.records r on r.user_id = l.user_id and r.collection = 'tasks' and r.data is not null and r.data ->> 'status' <> 'done'
    where l.tasks
  ) t
  where ((t.remind <> '' and t.remind between to_char(t.loc - interval '10 minutes', 'YYYY-MM-DD HH24:MI') and to_char(t.loc, 'YYYY-MM-DD HH24:MI'))
      or (t.remind = '' and t.start between to_char(t.loc, 'YYYY-MM-DD HH24:MI') and to_char(t.loc + interval '15 minutes', 'YYYY-MM-DD HH24:MI')))
    and not exists (select 1 from private.tg_sent s where s.user_id = t.user_id and s.key = t.key);
$$;

-- Отдаёт напоминания серверу бота и сразу отмечает их, чтобы не прислать дважды.
create function public.tg_due(p_bot text) returns jsonb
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
    else insert into private.tg_sent (user_id, key) values (w.user_id, w.key) on conflict do nothing;
    end if;
    jobs := jobs || jsonb_build_object('chat', w.chat_id, 'kind', w.kind, 'data', w.data);
  end loop;
  return jobs;
end $$;

-- Раз в минуту. Сайт зовём, только когда есть что отправить.
create function private.tg_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare
  b private.tg_bot;
begin
  select * into b from private.tg_bot;
  if found and exists (select 1 from private.tg_waiting()) then
    perform net.http_post(url := b.url, body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'X-Planner-Tick', b.tick), timeout_milliseconds := 30000);
  end if;
end $$;

revoke execute on function private.tg_owner(), private.tg_ok(text), private.tg_user(text, bigint), private.tg_waiting(), private.tg_tick() from public, anon, authenticated;
revoke execute on function public.tg_setup(text, text, text, text), public.tg_status(), public.tg_connect(text), public.tg_settings(boolean, boolean, boolean, text, text), public.tg_disconnect() from public, anon;
grant execute on function public.tg_setup(text, text, text, text), public.tg_status(), public.tg_connect(text), public.tg_settings(boolean, boolean, boolean, text, text), public.tg_disconnect() to authenticated;
revoke execute on function public.tg_link(text, text, bigint), public.tg_unlink(text, bigint), public.tg_read(text, bigint, text), public.tg_one(text, bigint, text, text),
  public.tg_put(text, bigint, text, text, jsonb, bigint), public.tg_mood(text, bigint, text, text), public.tg_habit(text, bigint, text, text), public.tg_due(text) from public, authenticated;
grant execute on function public.tg_link(text, text, bigint), public.tg_unlink(text, bigint), public.tg_read(text, bigint, text), public.tg_one(text, bigint, text, text),
  public.tg_put(text, bigint, text, text, jsonb, bigint), public.tg_mood(text, bigint, text, text), public.tg_habit(text, bigint, text, text), public.tg_due(text) to anon;
