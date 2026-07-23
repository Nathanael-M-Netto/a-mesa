# Sem Perdão — melhorias (sem acesso ao repo; entregar como issue/PR)

O SP é a referência de design, sons e multiplayer — a lista aqui é curta.

## 0. BUG: anti-spam não cobre as mensagens rápidas
Os chips de provocação chamam `onSend(t)` direto (`ChatPanel.tsx`, no `TAUNTS.map`), pulando o `submit()` — que é onde o cooldown de 15s mora. Dá pra metralhar os chips sem limite. **Correção:** extrair um `guardedSend(text)` que checa o cooldown, registra o timestamp na janela e só então chama `onSend`; usar no input **e** nos chips, e desabilitar os chips durante o cooldown. O FDP tem o mesmo bug (mesma origem do código) — mesma correção lá.

## 1. Música ambiente com toggle (do FDP)
O FDP tem `lib/music.ts` (loop ambiente em WebAudio, sintetizado, sem asset) + `MusicToggle` persistindo em `localStorage`, separado do mudo de efeitos. Portar com clima próprio do SP (algo mais tenso/minimal que o "cassino" do FDP).

## 2. Correções do diagnóstico de conexão (ver `DIAGNOSTICO-QUEDAS.md`)
- Heartbeat de estado de 12s → 30–45s (o keep-alive do socket já cobre o NAT).
- Estrutural: canal por jogador (`sp-ROOM-p{id}`) — corta as entregas de (H−1)² para (H−1) **e fecha o vazamento das mãos** que hoje trafegam no canal compartilhado (qualquer um com DevTools vê as cartas dos outros).
- `leaveLobby`/`disconnect`: marcar saída intencional antes do `removeChannel` pra não disparar o fluxo de reconexão à toa.

## 3. Ideias menores (opcionais)
- "Crônica" do La Corte como inspiração pra narração do chat virar um painel próprio com ícones.
- Projeto Supabase separado do FDP (hoje dividem quota — item 1 do diagnóstico).

## Já é o padrão-ouro
Chat com narração + anti-spam, reações emoji, 9 cues de som + mudo, timer com tick, modos 1 Juiz/Democracia, baralho customizável, reconexão/migração de host, aprovação de entrada, kick.
