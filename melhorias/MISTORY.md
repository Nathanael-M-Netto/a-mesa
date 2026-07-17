# MiStory — melhorias (sem acesso ao repo; entregar como issue/PR)

MVP completo e caprichado (leaderboard, avatares, timer no servidor), mas sem a "vida de mesa" dos jogos de carta: nada de som, chat livre ou reação.

## 1. Chat livre da mesa com anti-spam
Existe o feed de perguntas/respostas do jogo, mas não um chat pra zoeira — que nos outros jogos é metade da graça. Portar o `ChatPanel` do SP/FDP (com cooldown de 15s e narração opcional) como painel separado do Q&A, via Socket.IO mesmo.

## 2. Sons sintetizados + botão de mudo
Portar `lib/sounds.ts` (WebAudio, sem assets): pergunta nova, resposta sim/não, chute, acerto (vitória), tempo esgotando. Persistir mudo em `localStorage`.

## 3. Tick na reta final do timer
O `RoundTimer` (server-driven) já existe — falta o tick sonoro dos últimos 10s, padrão do SP.

## 4. Reações-relâmpago (emoji)
Reagir a um chute absurdo ou a um "sim" bombástico. Portar do SP sobre o Socket.IO.

## 5. Enigmas customizáveis pelo host
Análogo ao baralho customizável do SP: hoje os 30 enigmas vêm do seed do banco. Deixar o mestre cadastrar enigma próprio no lobby (persistência local ou tabela) multiplicaria a vida útil do jogo.

## Nota sobre a migração (fase 5+ do plano)
É o mais distante do motor base (Socket.IO + Prisma + Fly.io vs Supabase broadcast). Os itens acima valem a pena mesmo antes da migração — são todos client-side ou triviais no servidor atual. Na migração, o mestre vira o host autoritativo natural e o banco de enigmas pode virar dados estáticos + customs, como o baralho do SP.

## Pra manter (e exportar pros outros)
- Leaderboard — o melhor placar da casa; inspiração pro futuro "ranking da firma" no hub.
- Avatares de jogador.
- Timer autoritativo no servidor (deadline vem de lá; o cliente só exibe).
