# La Corte — melhorias (sem acesso ao repo; entregar como issue/PR)

É o jogo com mais lacunas de "vida de mesa" — não tem chat, som nem timer. Boa parte vem de graça na migração pro motor base (fase 5 do plano em `ARQUITETURA.md`), mas os itens abaixo podem ser antecipados.

## 1. Chat da mesa com narração + anti-spam
Não existe chat. Portar o `ChatPanel` do SP/FDP já com o cooldown (3 mensagens/10s → 15s de mudo, `maxLength` 200) e narração de eventos no próprio chat — a "Crônica da corte" já faz o papel de narração visual, então o chat pode focar na conversa.

## 2. Sons sintetizados + botão de mudo
Portar `lib/sounds.ts` (WebAudio puro, sem assets) com cues no clima renascentista: sua vez, moeda, contestação, assassinato, eliminação, vitória. Persistir mudo em `localStorage` como nos outros.

## 3. Timer de turno com tick
Não há relógio — um jogador AFK trava a mesa. Portar o padrão do SP: `phaseStartedAt` no estado + timer visível + tick sonoro nos últimos 10s + a mesa age pelo AFK no estouro (o motor base já faz isso).

## 4. Reações-relâmpago (emoji)
Combinam demais com blefe — reagir a um Golpe ou a uma contestação perdida. Portar do SP.

## 5. Multiplayer: migração de host, mesa joga pelo ausente, aprovação de entrada, kick
O `room.js` já preserva assento em `disconnect`/`reconnect` e o cliente Supabase já está tunado (heartbeat 15s + backoff — igual aos outros), mas: se o host cai, a sala morre; desconectado trava o turno; qualquer um entra sem aprovação; não dá pra expulsar. Tudo isso é o pacote padrão do motor base — provavelmente não vale implementar em JS puro, e sim priorizar a migração.

## Pra manter (e exportar pros outros)
- Tema claro/escuro persistido — único jogo que tem.
- "Crônica da corte" — o log de eventos mais bonito da casa.
- Direção de arte própria com retratos e cenários.
