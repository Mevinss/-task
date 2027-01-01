-- Оплаты с iPhone. «Команды» присылают сумму, магазин и карту вместе с личным ключом.
-- Ключ умеет только добавлять оплату своему владельцу: прочитать или изменить записи им нельзя.

create table private.wallet_keys (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  hash        bytea       not null unique,
  account_id  text        not null check (length(account_id) between 1 and 200),
  zone        text        not null,
  created_at  timestamptz not null default now(),
  last_at     timestamptz,
  last_result text
);
alter table private.wallet_keys enable row level security;
revoke all on private.wallet_keys from public, anon, authenticated;

-- Возвращает ключ один раз, в базе остаётся только его отпечаток. Прежний ключ перестаёт работать.
create function public.wallet_connect(p_account text, p_zone text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if uid is null then raise exception 'Нужен вход' using errcode = '42501'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then p_zone := 'Asia/Almaty'; end if;
  insert into private.wallet_keys as k (user_id, hash, account_id, zone)
  values (uid, sha256(convert_to(token, 'UTF8')), p_account, p_zone)
  on conflict (user_id) do update
    set hash = excluded.hash, account_id = excluded.account_id, zone = excluded.zone, created_at = now(), last_at = null, last_result = null;
  return token;
end $$;

create function public.wallet_status()
returns table (account_id text, created_at timestamptz, last_at timestamptz, last_result text)
language sql stable security definer set search_path = '' as $$
  select k.account_id, k.created_at, k.last_at, k.last_result from private.wallet_keys k where k.user_id = (select auth.uid());
$$;

create function public.wallet_disconnect() returns void
language sql security definer set search_path = '' as $$
  delete from private.wallet_keys where user_id = (select auth.uid());
$$;

-- Ответ: saved, check (нужно уточнить), repeat, test (пустой сигнал), limit, key (ключ не подходит).
-- p_amount = 0: сумма не пришла или не в тенге. Такая оплата не теряется, а ждёт уточнения.
create function public.wallet_add(p_key text, p_amount bigint, p_merchant text, p_card text, p_category text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  k private.wallet_keys;
  v_amount bigint := greatest(0, least(coalesce(p_amount, 0), 1000000000000));
  v_note text := left(btrim(coalesce(p_merchant, '')), 120);
  v_card text := left(btrim(coalesce(p_card, '')), 60);
  v_account text;
  v_category text;
  v_id text := 'ap-' || gen_random_uuid();
  v_result text;
  stamp constant text := 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';
begin
  select * into k from private.wallet_keys where hash = sha256(convert_to(coalesce(p_key, ''), 'UTF8'));
  if not found then return 'key'; end if;
  perform pg_advisory_xact_lock(hashtextextended(k.user_id::text, 0));

  if v_amount = 0 and v_note = '' and v_card = '' then
    v_result := 'test';
  elsif exists (
    select 1 from public.records r
    where r.user_id = k.user_id and r.collection = 'fOperations' and r.id like 'ap-%'
      and r.data ->> 'createdAt' > to_char((now() - interval '1 minute') at time zone 'UTC', stamp)
      and (r.data ->> 'amount')::bigint = v_amount and r.data ->> 'note' = v_note and coalesce(r.data ->> 'card', '') = v_card
  ) then
    v_result := 'repeat';
  elsif (
    select count(*) from public.records r
    where r.user_id = k.user_id and r.collection = 'fOperations' and r.id like 'ap-%'
      and r.data ->> 'createdAt' > to_char((now() - interval '1 hour') at time zone 'UTC', stamp)
  ) >= 30 then
    v_result := 'limit';
  else
    -- Счёт: как у последней оплаты этой картой, если его потом исправили в планере. Иначе выбранный при подключении.
    select r.data ->> 'accountId' into v_account from public.records r
    where v_card <> '' and r.user_id = k.user_id and r.collection = 'fOperations' and r.id like 'ap-%' and r.data ->> 'card' = v_card
      and exists (select 1 from public.records a where a.user_id = k.user_id and a.collection = 'fAccounts' and a.id = r.data ->> 'accountId' and a.data is not null)
    order by r.updated_at desc limit 1;
    -- Категория: как у прошлой траты в этом же магазине, иначе догадка по названию.
    select c.id into v_category from public.records r
    join public.records c on c.user_id = r.user_id and c.collection = 'fCategories' and c.id = r.data ->> 'categoryId' and c.data ->> 'kind' = 'expense'
    where v_note <> '' and r.user_id = k.user_id and r.collection = 'fOperations' and r.data ->> 'kind' = 'expense'
      and lower(btrim(r.data ->> 'note')) = lower(v_note)
    order by r.updated_at desc limit 1;
    if v_category is null then
      select c.id into v_category from public.records c
      where c.user_id = k.user_id and c.collection = 'fCategories' and c.id = p_category and c.data ->> 'kind' = 'expense';
    end if;

    insert into public.records (user_id, collection, id, data)
    values (k.user_id, 'fOperations', v_id, jsonb_strip_nulls(jsonb_build_object(
      'id', v_id, 'kind', 'expense', 'amount', v_amount, 'date', to_char(now() at time zone k.zone, 'YYYY-MM-DD'),
      'accountId', coalesce(v_account, k.account_id), 'categoryId', v_category, 'note', v_note, 'card', nullif(v_card, ''),
      'via', 'apple_pay', 'createdAt', to_char(now() at time zone 'UTC', stamp))));
    v_result := case when v_amount = 0 or v_category is null then 'check' else 'saved' end;
  end if;

  update private.wallet_keys set last_at = now(), last_result = v_result where user_id = k.user_id;
  return v_result;
end $$;

revoke execute on function public.wallet_connect(text, text), public.wallet_status(), public.wallet_disconnect() from public, anon;
grant execute on function public.wallet_connect(text, text), public.wallet_status(), public.wallet_disconnect() to authenticated;
-- Команда на iPhone не входит в аккаунт, поэтому эту функцию может вызвать любой, но без ключа она ничего не делает.
revoke execute on function public.wallet_add(text, bigint, text, text, text) from public, authenticated;
grant execute on function public.wallet_add(text, bigint, text, text, text) to anon;
