# Arquitetura do Cassino

## Lugar no ecossistema

- **A Mesa** é o hub dos jogos e mantém sua versão clássica em `/` e o salão
  experimental em `/3d`.
- **Cassino** é um jogo independente, apresentado pelo hub como os demais.
- **Blackjack** e **Poker** são modos internos do Cassino, não novos cards no
  lobby d'A Mesa.

## Identidade e base compartilhada

Cada jogo conserva tema, linguagem e objetos próprios. A parte que deve evoluir
como motor comum é o comportamento: entrada em sala, presença, reconexão, chat,
emojis, áudio, estados da partida e projeção privada por jogador.

O Cassino usa a arquitetura cênica da branch `experimento-3d` do SEM PERDÃO:
escuridão como cenário, geometria low-poly, câmera POV, personagens sentados e
HUD 2D somente onde a leitura precisa ser exata. A temática muda para feltro,
latão, roupas de salão e fichas sem valor monetário.

A sincronização de 21/07/2026 acompanha `SEM-PERDAO@d39bdab`: os estados agora
disparam cortes secos, tremor, foco por ato e ações físicas. No Cassino, o
arremesso do tribunal virou a trajetória real das fichas entre jogador, pote e
vencedor; o placar clicável virou o livro da sessão.

## Limites do código atual

- `src/lib/cards.ts`: baralho e embaralhamento sem dependência da interface.
- `src/lib/blackjack.ts`: máquina de estados e regras puras do Blackjack.
- `src/lib/poker.ts`: rodadas, blinds, ações e avaliação de mãos do Hold'em.
- `src/lib/three/casinoRoom.ts`: palco 3D compartilhado pelos dois modos.
- `src/components/CasinoStage3D.tsx`: ponte React para a sala persistente.
- `src/app/blackjack/page.tsx` e `src/app/poker/page.tsx`: HUDs e controles.
- `src/lib/audio.ts`: sinais sonoros gerados no navegador.

Separar regra e interface permite testar o jogo agora e conectar uma sala
multiplayer depois sem reescrever o cálculo das mãos.

## Próximas etapas

1. Persistir identidade e preferências do jogador.
2. Criar sala multiplayer com presença e reconexão explícita.
3. Projetar estado público e mão privada sem confiar no cliente.
4. Adicionar split, seguro e configuração de mesa ao Blackjack.
5. Evoluir o Poker da IA local para salas multiplayer, apostas completas,
   all-in e potes laterais.
6. Extrair palco, presença, chat, áudio e projeções para o pacote-base dos próximos
   jogos.
