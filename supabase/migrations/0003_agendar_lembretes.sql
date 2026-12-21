-- Agenda o e-mail de lembretes todo dia às 8h (horário de Brasília = 11h UTC).
-- Rode SÓ depois de publicar a função lembretes-diarios e trocar os dois valores entre <>.
-- No Supabase: Database › Extensions › ative pg_cron e pg_net antes.

select cron.schedule(
  'hig-lembretes-diarios',
  '0 11 * * *',
  $$
  select net.http_post(
    url := 'https://<SEU-PROJETO>.supabase.co/functions/v1/lembretes-diarios',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hig-segredo', '<HIG_SEGREDO_CRON>'),
    body := '{}'::jsonb
  );
  $$
);

-- Para pausar:  select cron.unschedule('hig-lembretes-diarios');
