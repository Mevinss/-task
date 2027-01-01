-- Часы для напоминаний: раз в минуту база проверяет, не пора ли что-то отправить.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('planner-telegram', '* * * * *', 'select private.tg_tick()');
-- Журнал запусков растёт сам, поэтому раз в сутки убираем старое.
select cron.schedule('planner-telegram-log', '17 3 * * *', 'delete from cron.job_run_details where end_time < now() - interval ''2 days''');
