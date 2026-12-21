-- Hig · grupo de teste (100 pessoas, 1 mês)
-- Rode este arquivo inteiro no SQL Editor do Supabase, uma vez.
-- Cada pessoa só enxerga os próprios dados (RLS). A equipe só vê números agregados.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------
-- Quem pode entrar: só e-mails convidados. Quem administra: só admins.
-- ---------------------------------------------------------------
create table public.convidados (
  email text primary key check (email = lower(email)),
  nome text,
  criado_em timestamptz not null default now()
);

create table public.admins (
  email text primary key check (email = lower(email))
);

alter table public.convidados enable row level security;
alter table public.admins enable row level security;
-- Sem políticas: ninguém lê pelo site. A equipe edita pelo painel do Supabase.

-- Bloqueia o cadastro de quem não está na lista de convidados.
create or replace function public.so_convidados()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.convidados where email = lower(new.email)) then
    raise exception 'Este e-mail não está no grupo de teste.';
  end if;
  return new;
end $$;

create trigger so_convidados_antes_de_criar
  before insert on auth.users
  for each row execute function public.so_convidados();

create or replace function public.eh_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where email = lower(auth.jwt() ->> 'email'));
$$;

-- ---------------------------------------------------------------
-- Perfil (criado sozinho no primeiro login)
-- ---------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text,
  aceitou_termos_em timestamptz,
  -- parte local do endereço de encaminhamento: <token>@<dominio de entrada>
  token_encaminhamento text not null unique default lower(encode(gen_random_bytes(5), 'hex')),
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome)
  values (new.id, (select nome from public.convidados where email = lower(new.email)))
  on conflict do nothing;
  return new;
end $$;

create trigger criar_perfil_depois_de_criar
  after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------------------------------------------------------------
-- Candidaturas, linha do tempo e avisos
-- ---------------------------------------------------------------
create table public.candidaturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cargo text not null,
  empresa text not null,
  plataforma text not null default 'outra',
  link text,
  local text,
  status text not null default 'enviada' check (status in
    ('salva','enviada','em_analise','teste','entrevista','aguardando_retorno','proposta','encerrada')),
  desfecho text check (desfecho in ('proposta_aceita','recusa','desistencia','sem_retorno','vaga_fechada')),
  proxima_acao text,
  proxima_data timestamptz,
  notas text,
  origem text not null default 'manual' check (origem in ('manual','link','email','print')),
  candidatou_em date default current_date,
  ultimo_evento_em timestamptz not null default now(),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index on public.candidaturas (user_id, status);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  candidatura_id uuid not null references public.candidaturas on delete cascade,
  tipo text not null,          -- status, nota, mensagem, criada, tarefa
  titulo text not null,
  detalhe text,
  origem text not null default 'manual' check (origem in ('manual','link','email','print','sistema')),
  ocorrido_em timestamptz not null default now()
);
create index on public.eventos (candidatura_id, ocorrido_em desc);

create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  candidatura_id uuid references public.candidaturas on delete set null,
  plataforma text not null default 'outra',
  remetente text,
  assunto text,
  trecho text,               -- só um trecho; o e-mail inteiro não é guardado
  tipo text,                 -- confirmacao, visualizado, teste, entrevista, recusa, proposta, mensagem
  link text,
  lido boolean not null default false,
  recebido_em timestamptz not null default now()
);
create index on public.avisos (user_id, recebido_em desc);

-- ---------------------------------------------------------------
-- Pergunta semanal e métricas de uso (sem conteúdo)
-- ---------------------------------------------------------------
create table public.perguntas_semanais (
  semana text primary key,   -- formato 2026-W48
  texto text not null
);

create table public.respostas_semanais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  semana text not null,
  pergunta text not null,
  nota int check (nota between 1 and 5),
  texto text,
  criado_em timestamptz not null default now(),
  unique (user_id, semana)
);

create table public.uso (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tipo text not null,        -- abriu, criou_candidatura, mudou_status, enviou_print, leu_aviso...
  criado_em timestamptz not null default now()
);
create index on public.uso (criado_em);

-- ---------------------------------------------------------------
-- RLS: cada pessoa vê e mexe só no que é dela
-- ---------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.candidaturas enable row level security;
alter table public.eventos enable row level security;
alter table public.avisos enable row level security;
alter table public.perguntas_semanais enable row level security;
alter table public.respostas_semanais enable row level security;
alter table public.uso enable row level security;

create policy "perfil: ler o meu" on public.perfis for select using (id = auth.uid());
create policy "perfil: editar o meu" on public.perfis for update using (id = auth.uid()) with check (id = auth.uid());

create policy "candidaturas: minhas" on public.candidaturas for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "eventos: meus" on public.eventos for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "avisos: ler os meus" on public.avisos for select using (user_id = auth.uid());
create policy "avisos: marcar lido" on public.avisos for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "avisos: apagar os meus" on public.avisos for delete using (user_id = auth.uid());

create policy "perguntas: todos leem" on public.perguntas_semanais for select using (auth.uid() is not null);
create policy "respostas: minhas" on public.respostas_semanais for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "uso: registrar o meu" on public.uso for insert with check (user_id = auth.uid());

-- Mantém atualizada_em e ultimo_evento_em
create or replace function public.tocar_candidatura()
returns trigger language plpgsql as $$
begin new.atualizada_em = now(); return new; end $$;
create trigger tocar before update on public.candidaturas
  for each row execute function public.tocar_candidatura();

create or replace function public.evento_atualiza_candidatura()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.candidaturas set ultimo_evento_em = greatest(ultimo_evento_em, new.ocorrido_em)
  where id = new.candidatura_id;
  return new;
end $$;
create trigger evento_atualiza after insert on public.eventos
  for each row execute function public.evento_atualiza_candidatura();

-- ---------------------------------------------------------------
-- Apagar minha conta e meus dados (LGPD)
-- ---------------------------------------------------------------
create or replace function public.apagar_meus_dados()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.apagar_meus_dados() from public;
grant execute on function public.apagar_meus_dados() to authenticated;

-- ---------------------------------------------------------------
-- Métricas para a equipe: só números, nunca o conteúdo das candidaturas
-- ---------------------------------------------------------------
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
    'pessoas_com_encaminhamento', (select count(distinct user_id) from avisos),
    'uso_por_tipo', (select coalesce(json_object_agg(tipo, n), '{}'::json)
                     from (select tipo, count(*) n from uso group by tipo) x),
    'ativos_por_dia', (select coalesce(json_agg(json_build_object('dia', dia, 'pessoas', n) order by dia), '[]'::json)
                       from (select date_trunc('day', criado_em)::date dia, count(distinct user_id) n
                             from uso where criado_em > now() - interval '35 days' group by 1) x),
    'respostas_semanais', (select coalesce(json_agg(json_build_object('semana', semana, 'respostas', n, 'nota_media', media) order by semana), '[]'::json)
                           from (select semana, count(*) n, round(avg(nota), 2) media from respostas_semanais group by semana) x),
    'comentarios_semanais', (select coalesce(json_agg(json_build_object('semana', semana, 'nota', nota, 'texto', texto) order by criado_em desc), '[]'::json)
                             from (select semana, nota, texto, criado_em from respostas_semanais
                                   where texto is not null and length(trim(texto)) > 0 order by criado_em desc limit 200) x)
  ) into r;
  return r;
end $$;
revoke all on function public.metricas_teste() from public;
grant execute on function public.metricas_teste() to authenticated;
