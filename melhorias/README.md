# Paridade de features entre os jogos

Auditoria de julho/2026: o que cada jogo tem de melhor e o que falta nos outros. Um documento por jogo, pronto pra virar issue/PR no repo correspondente quando houver acesso:

- [FDP.md](FDP.md) — temos push: dá pra aplicar direto
- [SEM-PERDAO.md](SEM-PERDAO.md)
- [LA-CORTE.md](LA-CORTE.md)
- [MISTORY.md](MISTORY.md)

## Matriz (✓ tem · ~ parcial · ✗ falta)

| Feature | FDP | Sem Perdão | La Corte | MiStory |
| --- | :-: | :-: | :-: | :-: |
| Chat da mesa com narração | ✓ | ✓ | ✗ | ~ (só Q&A do jogo) |
| Anti-spam no chat (cooldown 15s) | ✓ | ✓ | — | ✗ |
| Reações-relâmpago (emoji sobre o avatar) | ✗ | ✓ | ✗ | ✗ |
| Sons sintetizados + botão de mudo | ✓ (7 cues) | ✓ (9 cues) | ✗ | ✗ |
| Música ambiente + toggle | ✓ | ✗ | ✗ | ✗ |
| Timer de fase visível | ✓ | ✓ | ✗ | ✓ (server) |
| Tick sonoro na reta final (≤10s) | ~ (só 1 aviso) | ✓ | ✗ | ✗ |
| Reconexão preservando assento | ✓ | ✓ | ~ | ✗ |
| Mesa joga pelo desconectado | ✓ | ✓ | ✗ | n/a |
| Migração de host | ✓ | ✓ | ✗ | n/a (server) |
| Bots pra completar mesa | ✓ | ✓ | ~ (só solo) | n/a |
| Entrada no meio com aprovação do host | ✓ | ✓ | ✗ | ✗ |
| Expulsar jogador (kick) | ✓ | ✓ | ✗ | ✓ |
| Conteúdo customizável (cartas/enigmas) | n/a | ✓ | n/a | ~ (banco seed) |
| Tema claro/escuro | ✗ | ✗ | ✓ | ✗ |
| Log de eventos estilizado ("crônica") | ~ (resumo de rodada) | ~ (narração no chat) | ✓ | ✓ (feed) |
| Placar/leaderboard bonito | ~ | ~ | ~ | ✓ |
| Cliente Supabase tunado (heartbeat 15s + backoff) | ✓ | ✓ | ✓ | n/a |

Nota: a observação "o limite de chat só existe no FDP" ficou pra trás — o Sem Perdão **já tem** o mesmo cooldown de 15s (mesma implementação, portada). Quem não tem chat nenhum é La Corte e MiStory.

⚠️ **Bug conhecido nos dois anti-spams (FDP e SP):** os chips de mensagem rápida chamam `onSend` direto e pulam o cooldown — dá pra spammar por eles. Correção descrita em [FDP.md](FDP.md) e [SEM-PERDAO.md](SEM-PERDAO.md); quem portar o chat pro La Corte/MiStory deve já levar a versão corrigida.

## O que cada jogo tem pra exportar

- **Sem Perdão** — a referência de design/clean; reações emoji; o set de sons mais rico (flip, carimbo do veredito, tick do relógio, rodada ganha); modos de jogo; baralho customizável; a reconexão mais evoluída.
- **FDP** — música ambiente com toggle; origem do anti-spam do chat; mesa 3D (opcional).
- **La Corte** — tema claro/escuro persistido; "Crônica da corte" (log de eventos com ícones e destaque do último).
- **MiStory** — leaderboard caprichado; avatares; timer autoritativo no servidor.

Ideia pro hub, mais pra frente: um **ranking da firma** cruzando vitórias dos quatro jogos (inspirado no leaderboard do MiStory).
