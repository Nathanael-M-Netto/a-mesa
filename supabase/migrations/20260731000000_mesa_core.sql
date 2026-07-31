-- ============================================================================
-- A Mesa · núcleo compartilhado (A Mesa + FDP + Cassino)
-- ============================================================================
-- Este é o banco único das ZONAS conectadas ao hub: a sala do salão, o FDP e
-- o Cassino. Jogos externos (Sem Perdão, La Corte, MiStory, parceiros) têm o
-- próprio banco e NÃO usam estas tabelas.
--
-- Hoje o multiplayer roda em Realtime Broadcast + Presence e não depende de
-- SQL. Estas tabelas adicionam PERSISTÊNCIA opcional: uma sala sobrevive à
-- queda do host, dá pra retomar por código, e as partidas viram histórico
-- (base do futuro "ranking da firma"). O app passa a ler/gravar aqui só quando
-- essas features forem ligadas — criar as tabelas antes deixa o banco pronto.
--
-- SEGURANÇA: estes jogos não têm login; o navegador usa a chave publicável
-- (anon). Logo, o acesso é público por natureza. A RLS abaixo é honesta sobre
-- isso: leitura/escrita liberadas para `anon`, exclusão só para `service_role`
-- (limpeza via cron). Fichas são fictícias — nada de dinheiro real trafega.
-- ============================================================================

create extension if not exists "pgcrypto";

-- updated_at automático ---------------------------------------------------------
create or replace function public.mesa_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- Salas
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.mesa_rooms (
  code            text primary key
                    check (code ~ '^[A-Z0-9]{4,6}$'),
  -- 'a-mesa' = sala do salão; 'fdp', 'cassino', 'blackjack', 'poker' = jogo.
  game            text not null,
  host_client_id  text not null,
  status          text not null default 'lobby'
                    check (status in ('lobby', 'playing', 'results', 'closed')),
  -- Opções do host: modo, limite, bots, jogo selecionado no salão, etc.
  options         jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  last_active_at  timestamptz not null default now()
);

create index if not exists mesa_rooms_game_idx on public.mesa_rooms (game);
create index if not exists mesa_rooms_active_idx on public.mesa_rooms (last_active_at);

drop trigger if exists mesa_rooms_touch on public.mesa_rooms;
create trigger mesa_rooms_touch
  before update on public.mesa_rooms
  for each row execute function public.mesa_touch_updated_at();

-- ─────────────────────────────────────────────────────────────────────────────
-- Assentos (quem está em cada sala)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.mesa_room_players (
  id            uuid primary key default gen_random_uuid(),
  room_code     text not null references public.mesa_rooms (code) on delete cascade,
  -- Identidade estável do navegador (localStorage), não é conta de usuário.
  client_id     text not null,
  name          text not null default 'jogador',
  appearance    jsonb not null default '{}'::jsonb,
  is_host       boolean not null default false,
  ready         boolean not null default false,
  connected     boolean not null default true,
  -- Fichas da SESSÃO no Cassino; ignorado nos demais.
  chips         integer not null default 0,
  joined_at     timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (room_code, client_id)
);

create index if not exists mesa_room_players_room_idx
  on public.mesa_room_players (room_code);

-- ─────────────────────────────────────────────────────────────────────────────
-- Histórico de partidas (base do ranking da firma)
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.mesa_matches (
  id             uuid primary key default gen_random_uuid(),
  game           text not null,
  room_code      text,
  -- Snapshot dos participantes e do resultado no fim da mão/partida.
  players        jsonb not null default '[]'::jsonb,
  winner_client  text,
  winner_name    text,
  result         jsonb not null default '{}'::jsonb,
  started_at     timestamptz,
  ended_at       timestamptz not null default now()
);

create index if not exists mesa_matches_game_idx on public.mesa_matches (game);
create index if not exists mesa_matches_winner_idx on public.mesa_matches (winner_client);

-- ─────────────────────────────────────────────────────────────────────────────
-- Limpeza de salas ociosas (chamar por cron; ver supabase/README)
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.mesa_prune_stale_rooms(max_idle_hours integer default 12)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  removed integer;
begin
  with gone as (
    delete from public.mesa_rooms
    where last_active_at < now() - make_interval(hours => max_idle_hours)
    returning code
  )
  select count(*) into removed from gone;
  return removed;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- RLS — acesso público (anon), exclusão só pelo service_role
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.mesa_rooms         enable row level security;
alter table public.mesa_room_players  enable row level security;
alter table public.mesa_matches       enable row level security;

-- Salas: qualquer cliente lê, cria e atualiza (jogo aberto, sem login).
drop policy if exists mesa_rooms_read   on public.mesa_rooms;
drop policy if exists mesa_rooms_write  on public.mesa_rooms;
drop policy if exists mesa_rooms_update on public.mesa_rooms;
create policy mesa_rooms_read   on public.mesa_rooms for select using (true);
create policy mesa_rooms_write  on public.mesa_rooms for insert with check (true);
create policy mesa_rooms_update on public.mesa_rooms for update using (true) with check (true);

drop policy if exists mesa_players_read   on public.mesa_room_players;
drop policy if exists mesa_players_write  on public.mesa_room_players;
drop policy if exists mesa_players_update on public.mesa_room_players;
create policy mesa_players_read   on public.mesa_room_players for select using (true);
create policy mesa_players_write  on public.mesa_room_players for insert with check (true);
create policy mesa_players_update on public.mesa_room_players for update using (true) with check (true);

drop policy if exists mesa_matches_read  on public.mesa_matches;
drop policy if exists mesa_matches_write on public.mesa_matches;
create policy mesa_matches_read  on public.mesa_matches for select using (true);
create policy mesa_matches_write on public.mesa_matches for insert with check (true);

-- Sem policy de DELETE: apenas o service_role (backend/cron) remove linhas.

-- ─────────────────────────────────────────────────────────────────────────────
-- Realtime — permite ao cliente assinar mudanças destas tabelas se quiser
-- migrar do broadcast puro para postgres_changes no futuro.
-- ─────────────────────────────────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.mesa_rooms;
    alter publication supabase_realtime add table public.mesa_room_players;
    alter publication supabase_realtime add table public.mesa_matches;
  end if;
exception when duplicate_object then
  null;
end;
$$;
