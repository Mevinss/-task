-- Чат с ИИ о финансах. Регистрация в планере открыта, а запросы к ИИ платные,
-- поэтому спрашивать могут только те, кто есть в этой таблице, и не больше max раз в месяц.

create table private.chat_users (
  user_id uuid    primary key references auth.users (id) on delete cascade,
  month   text    not null default '',
  used    integer not null default 0,
  max     integer not null default 300 check (max >= 0)
);
alter table private.chat_users enable row level security;
revoke all on private.chat_users from public, anon, authenticated;

-- Владелец планера: самый первый аккаунт.
insert into private.chat_users (user_id) select id from auth.users order by created_at, id limit 1;

-- Сколько запросов осталось в этом месяце. null: этому аккаунту чат не открыт.
create function public.chat_left() returns integer
language sql stable security definer set search_path = '' as $$
  select case when c.month = to_char(now() at time zone 'Asia/Almaty', 'YYYY-MM') then greatest(0, c.max - c.used) else c.max end
  from private.chat_users c where c.user_id = (select auth.uid());
$$;

-- Списывает один запрос. Ответ: ok, limit, closed.
create function public.chat_take() returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  this text := to_char(now() at time zone 'Asia/Almaty', 'YYYY-MM');
begin
  update private.chat_users c
    set used = case when c.month = this then c.used + 1 else 1 end, month = this
    where c.user_id = uid and (case when c.month = this then c.used else 0 end) < c.max;
  if found then return 'ok'; end if;
  return case when exists (select 1 from private.chat_users c where c.user_id = uid) then 'limit' else 'closed' end;
end $$;

revoke execute on function public.chat_left(), public.chat_take() from public, anon, authenticated;
grant execute on function public.chat_left(), public.chat_take() to authenticated;
