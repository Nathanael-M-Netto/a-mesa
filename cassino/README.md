# CASSINO — Poker & Blackjack

Jogo separado d'[A Mesa](https://github.com/Nathanael-M-Netto/a-mesa). O lobby do Cassino escolhe entre dois modos internos: Blackjack e Poker.

- Fichas apenas da sessão, sem dinheiro real.
- Next.js 16 + React 19 + TypeScript strict + Tailwind 4.
- Regras puras, independentes da interface.
- Salão low-poly, personagens, câmera POV, cartas e fichas em Three.js.
- Blackjack e Poker já iniciam partidas locais no mesmo palco 3D.
- O Poker atual é Hold'em heads-up contra uma IA básica que paga ou passa.

As decisões de produto, os limites entre hub, jogo e motor compartilhável estão
registrados em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Rodando

```bash
npm install
npm run dev
```

## Verificação

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
