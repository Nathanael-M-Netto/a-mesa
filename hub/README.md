# A MESA — salão dos jogos da firma

Hub que reúne [Sem Perdão](https://github.com/JablesPoles/SEM-PERDAO), [FDP](https://github.com/gabrielbueno99/FDP), [La Corte](https://github.com/ppvaz/coup-game), [MiStory](https://github.com/GabrielVanzo/MiStory) e os próximos jogos da casa.

**A Mesa é o hub, não o Cassino.** Ela tem identidade própria de salão clandestino de jogos de mesa. Cada mesa física revela um microcenário da identidade do jogo selecionado. O futuro **Cassino** será um jogo separado dentro do hub e, depois de entrar nele, permitirá escolher Poker ou Blackjack.

## O que existe agora

- `/` mantém o hub clássico, estável e direto.
- `/3d` abriga o novo salão WebGL enquanto ele continua em laboratório.
- Salão WebGL interativo em Three.js, carregado sob demanda.
- Mesas físicas selecionáveis por clique/raycast e por navegação 2D acessível.
- Câmeras por atos: visão geral e aproximação temática de cada jogo.
- Microcenários: tribunal e martelo, manilha e vira, coroa e moedas, arquivo de mistério e a futura mesa do Cassino.
- Pós-processo retrô/CRT suave, qualidade gráfica ajustável e `prefers-reduced-motion`.
- Áudio ambiente sintetizado opcional, sem arquivos externos.
- Layout responsivo com fallback navegável caso WebGL não abra.
- Catálogo e contrato tipado para novos jogos.

## Rodando

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). O experimento fica em [http://localhost:3000/3d](http://localhost:3000/3d).

## Estrutura

- `src/lib/mesa/game-contract.ts` — contrato neutro do hub, identidade e sala persistente futura.
- `src/lib/games.ts` — catálogo único dos jogos e suas identidades visuais.
- `src/lib/three/TabletopStage.ts` — runtime WebGL compartilhável, sem regras de jogo.
- `src/lib/three/mesaLobbyScene.ts` — montagem do salão e dos microcenários.
- `src/components/MesaLobby3D.tsx` — integração React, HUD, seleção e acessibilidade.
- `JOGO-CASSINO.md` — fronteira e plano do próximo jogo (Poker + Blackjack).

## Adicionando um jogo

Adicione uma definição em `src/lib/games.ts`, escolha uma `SceneIdentity` e implemente os objetos representativos em `mesaLobbyScene.ts`. O hub só conhece nome, disponibilidade, apresentação e URL; regras e informações secretas continuam dentro do jogo.

As URLs de produção são os padrões do catálogo. Para apontar para staging, copie `.env.example` para `.env.local` e use as `NEXT_PUBLIC_URL_*`.

## Documentação

- [Arquitetura e convergência](ARQUITETURA.md)
- [Próximo jogo: Cassino](JOGO-CASSINO.md)
- [Diagnóstico das quedas de conexão](DIAGNOSTICO-QUEDAS.md)
- [Auditoria de melhorias por jogo](melhorias/README.md)

## Deploy

O projeto principal usa o `vercel.json` da raiz do monorepo. Os jogos são
deploys separados e entram pelo mesmo domínio através das variáveis
`CASINO_ZONE_ORIGIN`, `FDP_ZONE_ORIGIN`, `SEM_PERDAO_ZONE_ORIGIN` e
`CORTE_ZONE_ORIGIN`. Consulte o README da raiz para a tabela de projetos e
Root Directories.

As variáveis `NEXT_PUBLIC_URL_*` continuam opcionais e servem apenas para
substituir uma zona por um endereço externo de staging.
