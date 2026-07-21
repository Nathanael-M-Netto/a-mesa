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
- câmera por atos com variante portrait;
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

## Próximas camadas

1. **Concluir o lobby visual**: teste coletivo, polimento de câmera, performance e acessibilidade.
2. **Sala persistente d'A Mesa**: um código sobrevive à troca de jogo; jogadores confirmam prontos e voltam ao mesmo salão após o resultado.
3. **Extrair `mesa-room`**: presença, chat, reações, reconexão, host, timers e projeção segura.
4. **Adaptadores de jogo**: cada jogo oferece regras, opções, `projectTableView` e cena; o motor não conhece regras específicas.
5. **Jogo Cassino**: primeiro Blackjack para validar banca/assentos/apostas de sessão; depois Poker sobre as primitivas comuns.

## Regra de segurança

O palco 3D recebe apenas uma projeção segura. Informações privadas não devem ser escondidas somente pela UI — elas não podem chegar ao cliente errado. Essa regra vale especialmente para mãos de FDP, La Corte e Poker.
