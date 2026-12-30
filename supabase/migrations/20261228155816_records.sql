-- Записи планера и финансов. Одна строка = одна запись приложения (задача, трата, заметка…).
-- data = null означает «удалено»: так об удалении узнаёт второе устройство.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create sequence private.records_rev;
grant usage on sequence private.records_rev to authenticated;

create table public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  collection text        not null check (collection ~ '^[A-Za-z]{1,40}$'),
  id         text        not null check (length(id) between 1 and 200),
  data       jsonb       check (octet_length(data::text) <= 500000),
  rev        bigint      not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, collection, id)
);
create index records_user_rev on public.records (user_id, rev);

alter table public.records enable row level security;

create policy "Свои записи видны" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Свои записи создаются" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Свои записи меняются" on public.records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;

-- Номер изменения ставит сервер. Блокировка на пользователя нужна, чтобы номера
-- становились видны по порядку: иначе второе устройство могло бы пропустить запись.
create function private.stamp_record() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  new.rev := nextval('private.records_rev');
  new.updated_at := now();
  return new;
end $$;

create trigger stamp_record before insert or update on public.records
  for each row execute function private.stamp_record();

-- Запись проходит, только если на сервере та же версия, которую видело устройство.
-- rev = null в ответе: запись успели изменить с другого устройства.
create function public.push_records(changes jsonb)
returns table (collection text, id text, rev bigint)
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  c jsonb;
  new_data jsonb;
  new_rev bigint;
begin
  if uid is null then raise exception 'Нужен вход' using errcode = '42501'; end if;
  if jsonb_array_length(changes) > 500 then raise exception 'Слишком много записей за раз' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));

  for c in select value from jsonb_array_elements(changes) loop
    new_data := nullif(c -> 'data', 'null'::jsonb);
    new_rev := null;
    if (c ->> 'rev')::bigint = 0 then
      insert into public.records as r (user_id, collection, id, data)
      values (uid, c ->> 'collection', c ->> 'id', new_data)
      on conflict do nothing
      returning r.rev into new_rev;
    else
      update public.records as r set data = new_data
      where r.user_id = uid and r.collection = c ->> 'collection' and r.id = c ->> 'id' and r.rev = (c ->> 'rev')::bigint
      returning r.rev into new_rev;
    end if;
    collection := c ->> 'collection'; id := c ->> 'id'; rev := new_rev;
    return next;
  end loop;
end $$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;
-- Триггерной функции права на вызов не нужны: её запускает сама таблица.
revoke execute on function private.stamp_record() from public;
