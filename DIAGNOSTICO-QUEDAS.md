# Diagnóstico — quedas de conexão (Sem Perdão / FDP)

Análise de julho/2026 sobre as quedas constantes relatadas nas mesas. Baseada na leitura completa de `useMultiplayer.ts` e `lib/supabase.ts` dos dois jogos.

## Veredito curto

**Não é a Vercel.** Os jogos são sites estáticos: a Vercel só serve a página no load; durante a partida a conexão é um WebSocket direto navegador ↔ Supabase Realtime. A Vercel não participa do gameplay e não tem como derrubar jogador.

**A suspeita forte é o Supabase Realtime no plano free, agravado por um problema de arquitetura nosso: amplificação O(N²) de mensagens.** O código de reconexão dos dois jogos já é bom (heartbeat de 15s, backoff exponencial, reconexão ao voltar pro primeiro plano) — o problema não é "não reconectar", é **por que o canal cai**.

## A matemática do problema

O broadcast do Supabase **não tem envio direcionado**: `channel.send()` entrega a mensagem para *todos* os inscritos no canal, e o filtro por `target` acontece no cliente (`useMultiplayer.ts`, handler de `game_state`). Como o host envia **uma cópia redigida do estado por convidado**, numa sala com H humanos:

- 1 commit de estado = (H−1) envios × (H−1) receptores ≈ **(H−1)² mensagens entregues**
- Com 8 jogadores: ~49 mensagens por jogada. Com 12: ~121.
- O heartbeat do host reenvia o estado completo **a cada 12s** → com 12 jogadores, ~10 msg/s de base *com a mesa parada*.
- Jogada que coincide com heartbeat: pico de ~240 mensagens quase simultâneas.

Contra os limites do free tier (confirmar valores atuais no dashboard):

| Limite (free) | Valor típico | Nossa situação |
| --- | --- | --- |
| Eventos por segundo | ~100/s por projeto (ajustável) | Picos estouram com mesa cheia |
| Mensagens por mês | ~2 milhões | ~36k/hora de mesa cheia; SP + FDP **dividem o mesmo projeto** |
| Conexões simultâneas | 200 | OK, folga |
| Payload | 250KB | OK (estado redigido é pequeno) |

Quando o projeto estoura eventos/s, o Realtime começa a descartar mensagens e a atrasar respostas de heartbeat do socket — o cliente conclui que a conexão morreu, fecha e reconecta. **É exatamente a "queda" que os jogadores veem.** E explica o padrão relatado: pior no Sem Perdão (mesas maiores, mais uso) que no FDP (menos jogado), e quedas atingindo vários jogadores ao mesmo tempo.

## Bônus descoberto na análise: vazamento de mãos

Como o estado redigido de *cada* convidado trafega no canal compartilhado, **todo cliente recebe (e descarta) o estado dos outros — incluindo a mão deles**. Quem abrir o DevTools vê as cartas de todo mundo. Isso fura a garantia anti-trapaça do HANDOFF do SP. A mesma correção estrutural do problema de volume (canal por jogador, abaixo) elimina os dois.

## Como confirmar (15 minutos no dashboard)

1. **Supabase Dashboard → Reports/Usage**: gráfico de *Realtime messages* do mês e *peak connections*. Se estiver perto de 2M, achamos o culpado.
2. **Logs → Realtime**: procurar erros de rate limit (`events per second`, `rate limit reached`) nos horários das quedas.
3. **Settings → Realtime**: ver o `max events per second` configurado.
4. **No navegador durante uma queda**: console → o status que o hook recebe (`CHANNEL_ERROR` / `TIMED_OUT` / `CLOSED`). Queda coletiva e simultânea = limite do projeto; queda de um jogador só = rede dele.

## Correções recomendadas (em ordem)

### 1. Imediatas (config, sem código)
- **Separar SP e FDP em projetos Supabase distintos** (cada um tem quota free própria — hoje dividem o mesmo projeto).
- **Subir `max events per second`** em Settings → Realtime.

### 2. Baratas (código, 1 commit)
- **Heartbeat de estado: de 12s para 30–45s.** O keep-alive do socket já é feito pelo `heartbeatIntervalMs: 15000` do cliente; o re-broadcast do estado é só recuperação de convidado e não precisa ser tão frequente. Só isso corta ~70% do tráfego de base.
- No FDP, `broadcastState` não pula bots (o do SP já pula com `lp.isBot`) — alinhar.

### 3. Estrutural (resolve o O(N²) e o vazamento de uma vez)
**Canal por jogador.** Manter `sp-ROOM` para lobby/chat/ações/presença e criar `sp-ROOM-p{id}` que só aquele jogador assina; o host publica o estado redigido de cada um no canal dele:

- Entregas por commit caem de (H−1)² para (H−1) — com 12 jogadores, ~10× menos mensagens.
- A mão de um jogador nunca mais trafega para os outros — fecha o buraco anti-trapaça.
- Entra no motor base (fase 3 do plano em `ARQUITETURA.md`) e todos os jogos herdam.

### 4. Menor (limpeza)
- `leaveLobby`/`disconnect` removem o canal e o status `CLOSED` dispara o fluxo de reconexão como se fosse queda — adicionar flag de saída intencional antes do `removeChannel`.

## O que provavelmente NÃO é

- **Vercel** — não participa da conexão de jogo.
- **Payload grande** — estado redigido tem poucos KB, longe dos 250KB.
- **Falta de reconexão no cliente** — os dois jogos já têm backoff + reconexão por visibilidade; é por isso que a queda "volta sozinha" mas incomoda.
