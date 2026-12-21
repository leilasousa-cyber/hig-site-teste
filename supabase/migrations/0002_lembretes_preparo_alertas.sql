-- Hig · grupo de teste · parte 2
-- Lembretes por e-mail, preparação para entrevista, alerta de vaga suspeita e relato de problemas.
-- Rode depois do 0001, uma vez, no SQL Editor.

-- Preferência de lembretes e controle para não mandar dois no mesmo dia
alter table public.perfis add column if not exists lembretes boolean not null default true;
alter table public.perfis add column if not exists ultimo_lembrete date;

-- Roteiro de preparação de cada vaga: { "feitos": ["empresa", ...], "notas": "..." }
alter table public.candidaturas add column if not exists preparo jsonb not null default '{}'::jsonb;

-- Sinais de golpe encontrados no e-mail inteiro (antes de cortar o trecho)
alter table public.avisos add column if not exists alerta text;

-- "Contar um problema"
create table if not exists public.problemas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tela text,
  texto text not null check (length(texto) between 3 and 2000),
  navegador text,
  criado_em timestamptz not null default now()
);
alter table public.problemas enable row level security;
create policy "problemas: registrar o meu" on public.problemas for insert with check (user_id = auth.uid());
create policy "problemas: ler os meus" on public.problemas for select using (user_id = auth.uid());

create table if not exists public.lembretes_enviados (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  itens int not null,
  enviado_em timestamptz not null default now()
);
alter table public.lembretes_enviados enable row level security;

-- Métricas: agora com os relatos de problema e os lembretes
create or replace function public.metricas_teste()
returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not public.eh_admin() then
    raise exception 'Só a equipe vê as métricas.';
  end if;
  select json_build_object(
    'convidados', (select count(*) from convidados),
    'entraram', (select count(*) from perfis),
    'aceitaram_termos', (select count(*) from perfis where aceitou_termos_em is not null),
    'ativos_7d', (select count(distinct user_id) from uso where criado_em > now() - interval '7 days'),
    'ativos_hoje', (select count(distinct user_id) from uso where criado_em > date_trunc('day', now())),
    'candidaturas', (select count(*) from candidaturas),
    'candidaturas_por_origem', (select coalesce(json_object_agg(origem, n), '{}'::json)
                                from (select origem, count(*) n from candidaturas group by origem) x),
    'candidaturas_por_status', (select coalesce(json_object_agg(status, n), '{}'::json)
                                from (select status, count(*) n from candidaturas group by status) x),
    'media_por_pessoa', (select round(avg(n), 1) from (select count(*) n from candidaturas group by user_id) x),
    'avisos_recebidos', (select count(*) from avisos),
    'avisos_com_alerta', (select count(*) from avisos where alerta is not null),
    'pessoas_com_encaminhamento', (select count(distinct user_id) from avisos),
    'lembretes_enviados', (select count(*) from lembretes_enviados),
    'lembretes_desligados', (select count(*) from perfis where not lembretes),
    'uso_por_tipo', (select coalesce(json_object_agg(tipo, n), '{}'::json)
                     from (select tipo, count(*) n from uso group by tipo) x),
    'ativos_por_dia', (select coalesce(json_agg(json_build_object('dia', dia, 'pessoas', n) order by dia), '[]'::json)
                       from (select date_trunc('day', criado_em)::date dia, count(distinct user_id) n
                             from uso where criado_em > now() - interval '35 days' group by 1) x),
    'respostas_semanais', (select coalesce(json_agg(json_build_object('semana', semana, 'respostas', n, 'nota_media', media) order by semana), '[]'::json)
                           from (select semana, count(*) n, round(avg(nota), 2) media from respostas_semanais group by semana) x),
    'comentarios_semanais', (select coalesce(json_agg(json_build_object('semana', semana, 'nota', nota, 'texto', texto) order by criado_em desc), '[]'::json)
                             from (select semana, nota, texto, criado_em from respostas_semanais
                                   where texto is not null and length(trim(texto)) > 0 order by criado_em desc limit 200) x),
    'problemas', (select coalesce(json_agg(json_build_object('tela', tela, 'texto', texto, 'navegador', navegador, 'quando', criado_em) order by criado_em desc), '[]'::json)
                  from (select tela, texto, navegador, criado_em from problemas order by criado_em desc limit 200) x)
  ) into r;
  return r;
end $$;
