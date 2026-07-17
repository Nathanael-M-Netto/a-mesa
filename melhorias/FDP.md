# FDP — melhorias (temos push, dá pra aplicar direto)

Trazendo pro FDP o que o Sem Perdão tem de melhor.

> **Status (jul/2026): itens 0–3 e 5 aplicados** no repo local, prontos pra subir. Do item 4 foi aplicado o heartbeat 30s; o "pular bots" não se aplica (o FDP online não tem bots) e o canal por jogador fica pra fase do motor base.

## 0. BUG: anti-spam não cobre as mensagens rápidas
Os chips de provocação ("Chora mais!", "FDP!"…) chamam `onSend(t)` direto (`ChatPanel.tsx`, no `TAUNTS.map`), pulando o `submit()` — que é onde o cooldown mora. Dá pra metralhar os chips sem limite. **Correção:** extrair um `guardedSend(text)` que checa o cooldown, registra o timestamp na janela e só então chama `onSend`; usar tanto no input quanto nos chips, e desabilitar os chips durante o cooldown (mesmo visual do input). O mesmo bug existe no Sem Perdão — mesma correção lá.

## 1. Reações-relâmpago (emoji) — a maior ausência
O SP tem `sendReaction` no `useMultiplayer` + emoji flutuando sobre o pod do jogador por alguns segundos (`GameBoard.tsx`, `REACTION_LIFETIME_MS`, últimas 24 na memória). O FDP não tem nada. Portar:
- `Reaction` em `lib/types.ts`, `sendReaction`/`reactions` no hook (evento `reaction`, efêmero, fora do estado do jogo);
- barra de emojis na mesa + render sobre o `PlayerArea`.

## 2. Tick sonoro na reta final do relógio
O SP toca `tick` a cada segundo quando faltam ≤10s (`PhaseTimer`). O FDP só tem um `warning` único. Adicionar cue `tick` em `lib/sounds.ts` e tocar no `TurnTimer`.

## 3. Cues de som extras
O SP tem 9 cues vs 7 do FDP. Faz sentido importar: `roundWin` distinto de `trickWin` (hoje o fim de rodada não tem som próprio) e um som de "virada" (`flip`) para a vira/manilha.

## 4. Correções do diagnóstico de conexão (ver `DIAGNOSTICO-QUEDAS.md`)
- Heartbeat de estado de 12s → 30–45s. ✅ aplicado (30s)
- ~~`broadcastState` pular bots~~ — não se aplica: o lobby online do FDP não tem bots.
- (Estrutural, junto com o SP) canal por jogador — pendente, entra no motor base.

## 5. Limpeza
- Remover `peerjs` do `package.json` — resquício, nada importa ele.

## Já está em dia
Chat com narração + anti-spam (cooldown 15s, maxLength 200), timer de jogada, kick, aprovação de entrada no meio do jogo, migração de host, reconexão com assento, sons com mudo, música ambiente (exclusividade do FDP), cliente Supabase tunado.
