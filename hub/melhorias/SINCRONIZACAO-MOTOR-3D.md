# Sincronização do motor 3D

Base auditada: `SEM-PERDAO@d39bdab` (21/07/2026).

O objetivo não é copiar a temática do tribunal. O que passa a ser contrato do
motor é o comportamento cênico:

| SEM PERDÃO | A Mesa | Cassino |
| --- | --- | --- |
| `setAto` com corte seco | corte direto até a mesa escolhida | corte por mão, street e resultado |
| `tremor` de revelação/veredito | impacto curto na seleção | impacto em deal, flop e pagamento |
| `focarProva` / `closeUpReu` | foco no objeto temático de cada jogo | foco na mão, board ou crupiê |
| arremesso 3D entre jogadores | primitive reservada para presença futura | fichas voam jogador ↔ pote ↔ vencedor |
| placar clicável | catálogo clicável do salão | placar clicável da sessão |
| teatro antes do painel 2D | detalhes entram após o corte | HUD preserva o centro da mesa |

## Regra de identidade

- Geometria procedural, câmera, impacto, presença e projeções são base comum.
- Paleta, cenário, roupa, objetos, texto e regras pertencem a cada jogo.
- Estado autoritativo e reconexão continuam sendo a próxima camada a extrair;
  o hub não deve conhecer regras de partida.
