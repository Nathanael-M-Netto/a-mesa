# Estudo dos repositórios e plano de convergência

Análise feita em julho/2026 sobre os quatro jogos, com o objetivo declarado: **usar o motor do Sem Perdão como base de todos**, conectar tudo num hub agora e, futuramente, aproximar (ou unificar) os repositórios.

## O motor base (SEM PERDÃO)

O Sem Perdão é a referência porque separa as camadas do jeito certo:

| Camada | Arquivo | O que faz |
| --- | --- | --- |
| Regras puras | `src/lib/game.ts` | Transições de estado sem React/UI (`initGame`, `apply*`, `advanceToNextRound`, `removePlayer`) |
| Tipos | `src/lib/types.ts` | `GameState` completo, incluindo pilhas/pools que só o host enxerga |
| Bots | `src/lib/ai.ts` | Jogam sobre a mesma API pura |
| Sala online | `src/hooks/useMultiplayer.ts` | Host autoritativo via Supabase Realtime (broadcast, sem banco) |
| Mesa | `src/components/GameBoard.tsx` | UI consumindo o estado redigido |

Princípios que definem o motor (e que valem pra qualquer jogo novo):

1. **Host autoritativo** — o host guarda o `GameState` completo, aplica as ações de todos e roda os bots.
2. **Redação anti-trapaça** — cada convidado recebe uma cópia redigida (`redactStateFor`): nunca a mão dos outros, nunca as pilhas de compra. Campo novo com informação secreta tem que ser zerado na redação.
3. **Sala por código, sem cadastro** — canal de broadcast do Supabase Realtime com prefixo próprio por jogo; vários jogos podem dividir o mesmo projeto Supabase.
4. **Resiliência** — reconexão preserva assento/mão/pontos; a mesa joga pelo ausente; se o host cai, o próximo conectado assume.
5. **Stack** — Next.js 16 (App Router) + React 19 + Tailwind 4 + TS strict; deploy Vercel via push; env só `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY`.

## Onde cada jogo está

### FDP (`gabrielbueno99/FDP`) — mesma família
Fodinha. Já é Next 16 + Supabase Realtime + host autoritativo — é o irmão mais velho do Sem Perdão (o README do SP cita o FDP como origem do esquema). Diferenças: carrega `peerjs` (resquício, avaliar remoção), `three` (mesa 3D em `src/lib/three/*`), e o `useMultiplayer.ts` divergiu do do SP (que ganhou as melhorias mais recentes: reconexão, migração de host, redação mais rigorosa). **Trabalho: realinhar o `useMultiplayer`/redação com a versão do SP, não reescrever o jogo.**

### La Corte (`ppvaz/coup-game`) — migração planejada
Coup. Vite + JS puro (`app.js` monolítico na raiz, ~`src/game/coup.js` com regras, `src/rooms/room.js`, Supabase já presente). Sem TypeScript, sem React, deploy Vercel com rewrite de `/sala/*`. As **regras** já estão razoavelmente isoladas em `src/game/coup.js` — o caminho é portar regras para `src/lib/game.ts` tipado dentro de um app na base Next, e ganhar de graça bots/reconexão/redação do motor.

### MiStory (`GabrielVanzo/MiStory`) — migração planejada (a mais distante)
Enigmas de sim/não. Stack própria: Next 16 + Prisma 7/SQLite + **Socket.IO num servidor standalone** (`server.ts`), deploy Fly.io, Node 24 fixado por causa do `better-sqlite3` nativo. É o único com banco e servidor próprio. Na migração, o mestre da partida vira o "host autoritativo" natural; o acervo de enigmas (hoje no banco) pode virar dados estáticos + cartas customizadas em `localStorage`, como o baralho do SP. Migrar por último.

## Plano de convergência

**Fase 1 — Hub (este repo).** Portal com os 4 jogos, registro central em `src/lib/games.ts`, links de produção via env. Cada jogo continua no próprio repo/deploy.

**Fase 2 — Alinhar o FDP ao motor.** Trazer pro FDP o `useMultiplayer`/redação/reconexão do SP. É a validação de que o motor é extraível: o diff entre os dois `useMultiplayer.ts` é o mapa do que é motor e do que é jogo.

**Fase 3 — Extrair o motor.** Quando FDP e SP rodarem sobre código idêntico de sala, extrair pacote compartilhado (ex.: `@mesa/engine`): canal Supabase, protocolo host↔convidado, redação genérica, reconexão, migração de host, timer, chat. Cada jogo fornece só `game.ts` (regras puras), `ai.ts` e a mesa.

**Fase 4 — Monorepo.** Workspaces npm: `apps/hub`, `apps/fdp`, `apps/sem-perdao`, `apps/la-corte`, `apps/mistory`, `packages/engine`. Deploys Vercel independentes por app (a Vercel suporta monorepo nativamente). Jogos novos nascem como `apps/novo-jogo` usando `packages/engine`.

**Fase 5 — Migrar La Corte e MiStory** pra base, nessa ordem (La Corte é menor e já usa Supabase).

### Sala por código no hub (ideia futura)

Hoje cada jogo tem código de 5 caracteres no próprio domínio. Quando tudo estiver no monorepo, o hub pode aceitar um código único e rotear pro jogo certo — basta o código ganhar um prefixo de jogo no canal (o SP já usa "prefixo próprio" nos canais; padronizar isso no engine).

## Decisões deste hub

- **Mesma base** do SP (Next 16 + Tailwind 4 + TS, `dev --webpack`) pra já nascer compatível com o futuro monorepo.
- **Sem Supabase por enquanto** — o hub é estático; entra na Fase 3+ se ganhar lobby/roteador de salas.
- **Identidade**: hub escuro e neutro ("a mesa" onde as cartas dos jogos ficam); cada card usa a paleta do próprio jogo (FDP cassino verde/dourado, SP brutal creme/vermelho, La Corte pergaminho/roxo, MiStory índigo).
