# Arquitetura — compartilhado × específico

## Regra principal

Uma capacidade transversal é implementada uma vez na raiz. Uma decisão que
muda a regra, a narrativa, o elenco ou a direção de arte de um jogo permanece
no diretório desse jogo. Adaptadores locais podem existir para preservar
imports antigos, mas não copiam a implementação.

## Compartilhado

### `@a-mesa/tabletop-core`

- classificação de viewport e escolha de câmera responsiva;
- preferência persistente 2D/3D e preferências genéricas;
- curvas de arremesso e limites físicos acima do tampo;
- ECDH + AES-GCM para projeções privadas de estado;
- utilitários sem React, Three.js ou regra de jogo.

### `@a-mesa/tabletop-stage`

- renderer, loop, resize e descarte de recursos;
- atos de câmera com variantes desktop, retrato e paisagem baixa;
- cortes, tremor, exposição, qualidade e pós-processo;
- enquadramento mensurável, benchmark e inset/PiP;
- texturas de placa e suporte comum a cenas Three.js.

### Hub A Mesa

- topologia pública das URLs;
- catálogo e transição entre mesas;
- identidade do jogador que atravessa jogos;
- criação/entrada em sala antes de abrir um jogo;
- shell de navegação, áudio e preferências globais.

## Específico por jogo

- motor de regras e validação de ações;
- estado autoritativo de rodada;
- elenco, roupa, props, música e textos;
- coreografia, cutscenes e atos de câmera narrativos;
- assets GLB e materiais;
- banco Supabase do jogo quando ele já existe.

O Cassino mantém Poker e Blackjack como dois motores sob a mesma zona. O
Sem Perdão mantém seu banco atual. A Mesa e o Cassino compartilharão outro
projeto Supabase; FDP e La Corte continuam nos projetos próprios até uma
migração explícita.

## Visualização 2D/3D

O modo é uma projeção do mesmo estado, não uma partida separada:

1. o estado de sala/jogo permanece montado;
2. a preferência usa a chave `a-mesa-table-view-v1`;
3. o componente visual alterna entre renderer 2D e cena 3D;
4. URLs canônicas podem solicitar `/2d/<jogo>` ou `/3d/<jogo>`;
5. câmera e controles nunca alteram a regra.

## Física e colisão

Objetos de mesa têm uma superfície de apoio explícita. Toda carta, ficha ou
prop usa a altura do tampo mais metade da própria espessura. Voos usam uma
curva Bézier e são limitados pelo volume da mesa antes de pousar. Elementos
informativos (placas, nomes e HUD) ocupam zonas de leitura reservadas; lustres,
cortinas e avatares não atravessam essas zonas.

## Pipeline Blender

`SEM-PERDAO/tools/blender` é a referência de autoria:

- `mesa_kit.py`: geometria paramétrica, UV e exportação;
- `cultist.py`: ator modular, rig, clips e expressões;
- `props.py`: mobiliário e objetos;
- `docs/mesa-engine/ACTOR_PIPELINE.md`: orçamento, LOD, manifesto e validação.

Com Blender instalado:

```bash
npm run models:cultist --workspace sem-perdao
npm run models:props --workspace sem-perdao
npm run actors:check --workspace sem-perdao -- caminho/actor.glb
```

Os jogos podem ter scripts de direção próprios, mas devem reutilizar o kit,
o contrato GLB e os validadores. GLBs gerados entram no catálogo de assets;
geometria de fallback procedural continua disponível para aparelhos sem asset.

## Supabase

Sem Perdão usa apenas seu `.env.local`, nunca versionado. A chave de geração de
áudio não possui prefixo `NEXT_PUBLIC_` e fica restrita ao processo Node.

O Cassino atualmente usa Realtime Broadcast + Presence e não exige tabela SQL
para funcionar. Quando o projeto A Mesa/Cassino for criado, serão necessários:

1. URL do projeto e chave publicável;
2. canais públicos de Realtime habilitados, ou políticas de canais privados
   acompanhadas de autenticação;
3. somente depois, uma migration de persistência se histórico de salas for
   realmente desejado.

Criar tabelas que o cliente não usa aumentaria superfície de ataque sem tornar
o multiplayer mais funcional; por isso a primeira implantação não depende de
SQL.
