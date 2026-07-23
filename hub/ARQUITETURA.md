# A Mesa — arquitetura compartilhada

Análise consolidada em julho de 2026 a partir do Sem Perdão (`main` e `experimento-3d`), FDP, La Corte e MiStory.

## Princípio do produto

Os jogos mantêm identidade, regras e narrativa próprias. O que deve ser compartilhado é o **motor de experiência de mesa**:

- sala, presença, prontos, reconexão e migração de host;
- identidade persistente do jogador;
- chat, reações, áudio, timers e HUD;
- runtime 3D, câmera, qualidade, pós-processo e descarte;
- contrato entre estado autoritativo e projeção segura da mesa;
- componentes de UI e padrões responsivos.

O Sem Perdão é a principal referência de produto e direção de arte. O `tabletop-stage` do La Corte é a principal referência de arquitetura gráfica. O FDP contribui com entrada rápida, PWA, música e maturidade mobile. O MiStory contribui com timer autoritativo, feed e placar.

## A fronteira correta

```text
A MESA (hub e sala persistente)
  ├── Sem Perdão
  ├── FDP
  ├── La Corte
  ├── MiStory
  └── Cassino (jogo futuro)
        ├── Poker
        └── Blackjack
```

A Mesa não é um cassino. Sua temática é um salão clandestino de jogos de mesa. Cassino será uma experiência independente selecionável no hub; Poker e Blackjack são modos internos dele.

## O melhor de cada projeto

### Sem Perdão — referência de identidade e UX

- identidade indie coesa e brutal minimal;
- lobby com avatar e lista de prontos;
- personagens 3D e objetos diegéticos;
- câmera por atos, reações físicas e áudio sintetizado;
- chat, emojis, timer e transição de host;
- regras puras + host autoritativo + estado redigido.

A branch `experimento-3d` é uma referência visual, não uma dependência. O salão reutiliza seus princípios (microcenário, câmera narrativa, low-poly e CRT), não as mais de 10 mil linhas do harness.

### La Corte — referência do palco 3D

O fluxo arquitetural a preservar:

```text
GameState autoritativo
       ↓
projectTableView(playerId)
       ↓
GameScene.sync(view)
       ↓
TabletopStage
```

O `TabletopStage` cuida de WebGL, câmera, resize, perfil gráfico, pós-processo, interação e descarte. Não conhece Coup, cartas, juiz ou apostas. Essa separação já orienta `src/lib/three/TabletopStage.ts` neste repositório.

### FDP — referência de acesso e mobile

- sala por código sem cadastro;
- fluxo curto para começar;
- PWA, música, sons e reações;
- reconexão e migração de host;
- responsividade já testada em partidas reais.

O `GameBoard3D` antigo é acoplado ao FDP e não deve virar motor comum.

### MiStory — referência de conteúdo e placar

- feed narrativo legível;
- timer baseado em deadline do servidor;
- leaderboard e avatares consistentes;
- boa separação de features da sala.

## O que foi implementado no hub

O hub clássico permanece em `/`. O salão temático abaixo vive em `/3d` até
passar pelo teste coletivo e substituir a entrada principal com segurança.

### Contrato neutro

`MesaGameDefinition` permite ao hub listar, enquadrar e abrir um jogo sem conhecer suas regras. O catálogo contém identidade 3D, jogadores, duração, status e links.

`MesaRoom` já documenta o estado persistente futuro: código, host, status, jogo selecionado, jogadores, opções e sessão ativa.

### Runtime visual

`TabletopStage` foi reescrito em TypeScript a partir dos conceitos robustos do La Corte:

- lazy-load do Three.js;
- render target reduzido + CRT/vinheta;
- câmera por atos com variantes desktop, portrait e paisagem baixa;
- arrasto, zoom e raycast;
- três perfis de qualidade;
- respeito a movimento reduzido;
- resize e descarte de GPU.

### Salão temático

O salão tem identidade própria. Cada seleção aproxima a câmera e acende um microcenário:

| Jogo | Representação no salão |
| --- | --- |
| Sem Perdão | cartas preta/brancas, martelo e luz vermelha |
| FDP | feltro verde, mão de cartas e vira destacada |
| La Corte | coroa, moedas e luz púrpura/dourada |
| MiStory | livro/arquivo e interrogação iluminada |
| Cassino | uma mesa dividida visualmente entre Poker e Blackjack |

### Sala persistente (mesa-room v1) — implementada

Com Supabase configurado (`NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY` — projeto próprio do hub, sem dividir quota com os jogos), o salão ganha a sala compartilhada:

- `src/lib/mesa/room/logic.ts` — núcleo **puro** (sem React/Supabase): snapshot versionado da `MesaRoom`, join/ready/apontar mesa/chamar pra mesa/sucessão de host, guard de chat **do lado do host** (porte do La Corte — spam nem entra no histórico), código de sala sem caracteres ambíguos. Validado por simulação (`tsc` + node, convenção da família).
- `src/lib/mesa/room/useMesaRoom.ts` — host autoritativo sobre Supabase Realtime: handshake `hello`/`room`, snapshots que broadcast atrasado não regride (padrão game-sync do La Corte), presença com prova de entrega e período de graça, sucessão de host por ordem de chegada, reconexão com backoff + desistência em 45s, restauração do host via sessionStorage.
- `src/components/MesaRoomPanel.tsx` — painel no salão: código copiável, roster com prontos, chat com mudo vindo do host, reações, e o fluxo "anfitrião aponta a mesa → todo mundo segue a câmera → CHAMAR PRA MESA → cada um abre o jogo em nova aba com `mesaRoom`/`mesaName`/`mesaLook`/`mesaIntent`". O salão fica vivo em segundo plano — a sala sobrevive à partida.
- Sem env, o fluxo cai no atalho antigo (link direto), nada quebra.

**Contrato de integração pros jogos**: ler `mesaRoom`, `mesaName`, `mesaLook` e `mesaIntent` da query string e pular direto pra sala com aquele código/nome. Enquanto o jogo não lê, o jogador só digita o código — a sala do salão continua funcionando entre partidas.

## Regras visuais do palco (lições do `tabletop-engine.md` do La Corte)

O documento do La Corte já dizia que os perfis inferiores de resolução são **diagnósticos** e não devem substituir o perfil topo "quando cartas, nomes ou estados deixarem de ser inequívocos". Estávamos violando isso: o topo renderizava a 1/1.35 da resolução e o cassino a 0.72–0.84 **sem** `devicePixelRatio`. Legibilidade agora é requisito, não preferência:

- **Nítido** (padrão) renderiza em resolução nativa; equilibrado e leve existem só como válvula de performance.
- O retrô vive no pós-processo, não na resolução: grão, vinheta, posterização e scanline são uniforms dosados por tema (`stage.setPostProfile`).
- Superfícies que se lê (carta, placa, nome) usam textura grande com mipmap e anisotropia; só a cenografia usa filtro nearest.

**Clima por mesa.** Trocar de jogo não muda só o feltro: luz, chão, névoa, poeira, exposição e o grão do pós fazem crossfade para o `SceneMood` do jogo (`mesaLobbyScene.ts`). O FDP é um bar de fim de tarde — claro, âmbar, quase sem vinheta; o tribunal fecha escuro no vermelho; a corte é púrpura com dourado de vela. É a mesma ideia do perfil Dia/Noite do La Corte, generalizada por jogo.

**Câmera.** Atos mais altos e mais próximos da mesa em todos os jogos, e o zoom vai perto o bastante para ler o tampo. Nos atos sentados do cassino a roda não afasta a câmera: ela **debruça o corpo** na direção do olhar, preservando a regra de que a cadeira não se move.

Uma câmera não é um único vetor escalado. Cada ato possui três composições:

- desktop/paisagem normal;
- retrato, que traz os assentos laterais para a composição de fundo;
- paisagem baixa (`height < 620`), que preserva mesa e ações sem deixar o HUD esconder o elenco.

Placas têm uma **zona de leitura** central. Pilares, lustres, lâmpadas e
personagens não atravessam esse eixo; kicker, nome e subtítulo também mantêm
folga real do suporte para não sofrer z-fighting. A matriz de regressão visual
deve capturar cada mesa nesses três formatos antes de uma mudança de câmera ser
aprovada.

## Assets e personagens — contrato aprendido no Sem Perdão

`tools/blender` do Sem Perdão confirma o caminho para os modelos futuros: o
script é a fonte versionada, e o GLB é produto de build. Geometria paramétrica
de baixo custo preserva silhueta; costura, desgaste, bordado e identidade vivem
principalmente em textura. Cada execução precisa gerar GLB, previews frontal e
3/4 e um relatório de orçamento.

O contrato compartilhável é:

- `ActorRoot`, coordenadas em metros, `+Y` para cima e frente declarada;
- âncoras estáveis de cabeça, peito, mãos, nameplate e origem de projétil;
- clips semânticos (`idle`, `deal`, `hit`, `celebrate`), não nomes de regra;
- peças modulares no mesmo rig e paletas no manifesto, sem um arquivo por roupa;
- poses exageradas o suficiente para sobreviver ao tamanho real do boneco na tela;
- budget derivado da resolução final e descarte explícito de mixer, material e textura.

O Coup reforça a fronteira: palco, câmera, projéteis, qualidade, benchmark,
salas e transporte são motor; o vocabulário de ações, arte, regras e direção
dramática fica no jogo. O terceiro jogo deve conseguir consumir a API sem
importar identificadores de Coup ou Sem Perdão.

## Centralização planejada — próxima etapa

A centralização será feita depois do polimento visual e da configuração dos
ambientes, sem copiar os projetos inteiros para dentro de uma página. O alvo é
um único app-base e pacotes internos:

```text
apps/a-mesa
  /                 entrada
  /2d               salão clássico
  /3d               salão imersivo
  /cassino           lobby do Cassino
  /cassino/poker
  /cassino/blackjack
  /jogos/[slug]      adaptador dos demais jogos

packages/
  tabletop-stage     renderer, câmeras, física visual e descarte
  mesa-room          presença, reconexão, chat e comandos confiáveis
  mesa-actors        manifests, catálogo, âncoras e asset store
  mesa-ui            HUD, temas, acessibilidade e breakpoints
```

Trocar `/2d` por `/3d` preserva a mesma sala e o mesmo estado; a apresentação é
uma casca descartável. O Cassino e o hub compartilham um Supabase. Cada jogo
continua usando seu banco atual por meio de um adaptador próprio — nenhuma chave
privada ou schema de jogo entra no pacote comum.

Antes da migração, cada repositório precisa expor quatro fronteiras: regras
puras, `projectTableView(playerId)`, comandos validados e catálogo de
apresentação. Só depois disso o código duplicado sobe para `packages/`.

## Próximas camadas

1. **Concluir o lobby visual**: matriz de câmera, personagens/props, performance e acessibilidade.
2. **Configurar os `.env` e validar salas reais** sem alterar o modelo de dados dos jogos.
3. **Jogos lerem o contrato da sala** (`mesaRoom`/`mesaName`/`mesaIntent`) para entrada sem digitação; retorno ao salão após o resultado.
4. **Evoluir `mesa-room`**: timers, opções de jogo por sessão, e projeção segura quando a partida em si rodar dentro d'A Mesa. Para dados privados no canal compartilhado, o La Corte já validou criptografia ponta-a-ponta por destinatário (`secure-channel.js`, ECDH P-256 + AES-GCM) — é o candidato a padrão do motor, junto com canal por jogador.
5. **Extrair os pacotes compartilhados e centralizar as rotas**, preservando adaptadores e bancos separados.
6. **Completar o Cassino online**: Blackjack multiassento primeiro; Poker depois, com ordem de ação, potes e mãos privadas reais.

## Regra de segurança

O palco 3D recebe apenas uma projeção segura. Informações privadas não devem ser escondidas somente pela UI — elas não podem chegar ao cliente errado. Essa regra vale especialmente para mãos de FDP, La Corte e Poker.
