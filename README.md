# A MESA — hub dos jogos da firma

Portal que reúne os jogos da casa num lugar só: [FDP](https://github.com/gabrielbueno99/FDP), [Sem Perdão](https://github.com/JablesPoles/SEM-PERDAO), [La Corte](https://github.com/ppvaz/coup-game) e [MiStory](https://github.com/GabrielVanzo/MiStory). Mesma base do Sem Perdão: Next.js 16 + Tailwind 4 + TypeScript.

O estudo dos quatro repositórios e o plano de convergência pro motor base estão em [ARQUITETURA.md](ARQUITETURA.md). O diagnóstico das quedas de conexão está em [DIAGNOSTICO-QUEDAS.md](DIAGNOSTICO-QUEDAS.md), e a auditoria de paridade de features (o que falta em cada jogo) em [melhorias/](melhorias/README.md).

## Rodando

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000).

## Links de "Jogar"

As URLs de produção dos jogos (deploys Vercel) são o padrão em [`src/lib/games.ts`](src/lib/games.ts). Pra apontar pra um preview/staging sem mexer no código, copie `.env.example` para `.env.local` e preencha as `NEXT_PUBLIC_URL_*` — a env sobrescreve o padrão.

## Adicionando um jogo

Todo o catálogo vive em [`src/lib/games.ts`](src/lib/games.ts). Jogo novo = nova entrada no array `GAMES` (nome, descrição, jogadores, paleta do card, repo e env da URL). A home renderiza a partir do registro; não precisa mexer em componente.

## Deploy (Vercel)

Igual os outros: importa o repo no [vercel.com](https://vercel.com/new), adiciona as `NEXT_PUBLIC_URL_*` nas Environment Variables e pronto.
