# A Mesa

Monorepo dos salões e jogos da família A Mesa. O shell público vive em
`hub/`; cada jogo conserva regras, identidade e dados próprios, enquanto
física, câmera, preferências, segurança e palco 3D são importados dos pacotes
da raiz.

## Rodar tudo

```bash
npm install
npm run dev
```

O hub abre em `http://localhost:3100` e expõe as zonas:

| Rota | Aplicação |
| --- | --- |
| `/` e `/3d` | A Mesa |
| `/cassino` | Cassino |
| `/fdp` | FDP |
| `/sem-perdao` | Sem Perdão |
| `/la-corte` | La Corte / Coup |

Poker e Blackjack ficam, respectivamente, em `/cassino/poker` e
`/cassino/blackjack`. As entradas canônicas `/2d/<jogo>`, `/3d/<jogo>` e
`/jogos/<jogo>` mantêm o modo de visualização e encaminham para a zona certa.

## Comandos da raiz

```bash
npm run lint
npm test
npm run build
npm run clean
npm run supabase:check
```

`clean` remove apenas builds, caches e relatórios regeneráveis. Ele não remove
assets, modelos, fontes, `.env.local` ou históricos Git.

O setup remoto compartilhado de A Mesa/Cassino está documentado em
[`supabase/README.md`](./supabase/README.md). O CLI fica disponível pela raiz;
`npm run supabase:login` e `npm run supabase:link` vinculam a máquina ao
projeto remoto sem colocar senha ou token no Git.

## Deploy na Vercel

O Hub funciona como zona principal e cada jogo conserva seu próprio build. Na
Vercel, conecte o mesmo repositório a um projeto por aplicação:

| Projeto | Root Directory |
| --- | --- |
| A Mesa | `.` |
| Cassino | `cassino` |
| FDP | `FDP` |
| Sem Perdão | `SEM-PERDAO` |
| La Corte | `coup-game` |

Depois dos quatro deploys de jogos, configure no projeto **A Mesa** as
variáveis de produção abaixo com a origem pública de cada projeto, sem a rota
final:

```text
CASINO_ZONE_ORIGIN=https://<projeto-cassino>.vercel.app
FDP_ZONE_ORIGIN=https://<projeto-fdp>.vercel.app
SEM_PERDAO_ZONE_ORIGIN=https://<projeto-sem-perdao>.vercel.app
CORTE_ZONE_ORIGIN=https://<projeto-la-corte>.vercel.app
```

As zonas preservam as URLs públicas `/cassino`, `/fdp`, `/sem-perdao` e
`/la-corte` dentro do domínio principal. As chaves Supabase pertencem ao
projeto do jogo correspondente; a chave ElevenLabs nunca é necessária em
runtime e não deve ser adicionada à Vercel.

## Histórico da centralização

A raiz é o único repositório Git. Os cinco históricos que existiam antes da
centralização estão preservados localmente em `.migration-history/*.bundle`
(ignorado pelo Git). Para consultar um projeto antigo sem tocar no monorepo:

```bash
git clone .migration-history/fdp.bundle /tmp/fdp-historico
```

Há um único `package-lock.json` na raiz. Os quatro apps Next usam o mesmo
Next.js e as dependências transitivas de build são deduplicadas por `overrides`.

## Organização

- `packages/tabletop-core`: viewport, preferências 2D/3D, física de mesa e
  canal seguro.
- `packages/tabletop-stage`: câmera, enquadramento, qualidade, pós-processo,
  inset/PiP e infraestrutura Three.js.
- `hub`: lobby, catálogo, rotas e sala compartilhada.
- `cassino`: Poker, Blackjack e direção de arte do salão.
- `FDP`: regras e apresentação do FDP.
- `SEM-PERDAO`: regras, multiplayer e pipeline Blender de referência.
- `coup-game`: regras e direção de arte de La Corte.

As fronteiras completas estão em [ARCHITECTURE.md](./ARCHITECTURE.md).
