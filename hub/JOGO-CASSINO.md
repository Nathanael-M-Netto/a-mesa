# Cassino — próximo jogo d'A Mesa

Cassino será **um jogo separado**, não um tema do hub e não uma extensão do FDP. Dentro dele, o jogador escolhe entre Poker e Blackjack.

## Fluxo

```text
A Mesa
  ↓ seleciona “Cassino”
Lobby próprio do Cassino
  ↓ escolhe o modo
Poker ou Blackjack
  ↓ resultado
Volta ao lobby do Cassino
  ↓ sair
Volta à mesma sala d'A Mesa
```

## Identidade

- mesma família noturna de cassino do FDP (feltro, dourado, cartas creme);
- marca e interface próprias para não confundir regras;
- fichas sem valor real, saldo restrito à sessão;
- dealer e assentos físicos como elementos diegéticos;
- áudio de fichas, cartas, sino e ambiente compartilhado pelo pacote de áudio.

## Núcleo comum dos dois modos

- baralho e embaralhamento autoritativos;
- fichas e saldo da sessão;
- assentos vazios e espectadores;
- entrada/saída somente entre mãos;
- apostas, pote/banca e histórico de rodada;
- reconexão sem revelar cartas privadas;
- projeção por jogador (`projectTableView`).

## Ordem de implementação

1. **Blackjack primeiro** — regras menores, banca determinística e rodadas independentes; valida o motor de fichas, dealer, assentos e projeção privada.
2. **Poker depois** — reaproveita baralho, fichas e assentos, adicionando blinds, ordem de ação, pote lateral, showdown e avaliação de mãos.

## Contrato interno sugerido

```ts
type CasinoMode = 'blackjack' | 'poker';

interface CasinoSession {
  mode: CasinoMode | null;
  dealerId: string | 'house';
  seats: CasinoSeat[];
  phase: 'lobby' | 'betting' | 'dealing' | 'playing' | 'settling';
  handNumber: number;
}
```

Esse contrato pertence ao jogo Cassino. Ele não entra no `MesaRoom` e não transforma Poker ou Blackjack em jogos separados no catálogo do hub.
