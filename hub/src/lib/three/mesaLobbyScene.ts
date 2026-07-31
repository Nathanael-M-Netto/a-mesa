import * as THREE from "three";
import type { MesaGameDefinition, SceneIdentity } from "@/lib/mesa/game-contract";
import { signTexture, TabletopStage } from "@/lib/three/TabletopStage";
import {
  createLobbyGuest,
  GUEST_PHRASES,
  type GuestFamily,
  type LobbyGuest,
} from "@/lib/three/mesaGuests";

/** Cada mesa usa o elenco do próprio jogo. */
const GUEST_FAMILY: Record<SceneIdentity, GuestFamily> = {
  tribunal: "cultista",
  corte: "cortesao",
  cassino: "salao",
  // O FDP ainda não tem elenco próprio: usa a base do Cassino com paleta de bar.
  fodinha: "salao",
  misterio: "salao",
  // Jogos parceiros (externos): reusam a base neutra por enquanto.
  arena: "salao",
  minhocas: "salao",
};

type TableLayout = {
  position: [number, number, number];
  rotation: number;
  camera: [number, number, number];
  portraitCamera: [number, number, number];
  compactCamera: [number, number, number];
};

// O quadro preserva mesa, elenco e letreiro. A roda continua disponível para
// quem quiser um close das cartas, mas o plano inicial não corta informação.
const TABLE_LAYOUT: Record<string, TableLayout> = {
  "sem-perdao": {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.1, 7.85],
    portraitCamera: [0, 6.9, 10.7],
    compactCamera: [0, 5.45, 8.35],
  },
  fdp: {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.12, 7.9],
    portraitCamera: [0, 6.92, 10.75],
    compactCamera: [0, 5.48, 8.4],
  },
  "la-corte": {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.18, 8.0],
    portraitCamera: [0, 6.96, 10.8],
    compactCamera: [0, 5.55, 8.5],
  },
  mistory: {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.1, 7.9],
    portraitCamera: [0, 6.92, 10.75],
    compactCamera: [0, 5.48, 8.4],
  },
  cassino: {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.12, 7.95],
    portraitCamera: [0, 6.92, 10.75],
    compactCamera: [0, 5.5, 8.45],
  },
  "zero-testemunhas": {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.15, 7.95],
    portraitCamera: [0, 6.95, 10.8],
    compactCamera: [0, 5.5, 8.45],
  },
  minhocas: {
    position: [0, 0, 0],
    rotation: 0,
    camera: [0, 5.1, 7.9],
    portraitCamera: [0, 6.9, 10.75],
    compactCamera: [0, 5.48, 8.4],
  },
};

/**
 * Clima do salão por mesa: não é só o feltro que muda — luz, chão, névoa,
 * exposição e o retrô do pós acompanham a identidade do jogo. O FDP é bar
 * de fim de tarde, claro e âmbar; o tribunal fecha escuro no vermelho.
 */
interface SceneMood {
  background: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  exposure: number;
  floor: number;
  rug: number;
  dust: number;
  dustOpacity: number;
  post: { grain: number; vignette: number; steps: number; scanline: number };
}

const MOODS: Record<SceneIdentity | "overview", SceneMood> = {
  overview: {
    background: 0x141110,
    fogDensity: 0.02,
    hemiSky: 0xe6d1aa,
    hemiGround: 0x1d100d,
    hemiIntensity: 2.15,
    keyColor: 0xffb75f,
    keyIntensity: 145,
    exposure: 1.22,
    floor: 0x16100d,
    rug: 0x321816,
    dust: 0xc9a55a,
    dustOpacity: 0.35,
    post: { grain: 0.01, vignette: 0.88, steps: 96, scanline: 0.008 },
  },
  // Barzinho no fim da tarde: claro, âmbar, quase sem vinheta.
  fodinha: {
    background: 0x38261a,
    fogDensity: 0.011,
    hemiSky: 0xffd9a6,
    hemiGround: 0x4a3020,
    hemiIntensity: 2.5,
    keyColor: 0xffa94d,
    keyIntensity: 158,
    exposure: 1.24,
    floor: 0x3a2a1d,
    rug: 0x6b3a24,
    dust: 0xffca7a,
    dustOpacity: 0.5,
    post: { grain: 0.006, vignette: 0.68, steps: 128, scanline: 0.004 },
  },
  // Porão do tribunal: escuro, vermelho, o mais retrô da casa (mas legível).
  tribunal: {
    background: 0x0d090c,
    fogDensity: 0.03,
    hemiSky: 0x9a8f8f,
    hemiGround: 0x120c0c,
    hemiIntensity: 1.5,
    keyColor: 0xff5a4a,
    keyIntensity: 125,
    exposure: 1.02,
    floor: 0x141013,
    rug: 0x2c1416,
    dust: 0xff6a5a,
    dustOpacity: 0.25,
    post: { grain: 0.017, vignette: 0.94, steps: 56, scanline: 0.012 },
  },
  // Palácio à noite: púrpura com dourado de velas.
  corte: {
    background: 0x150f1f,
    fogDensity: 0.02,
    hemiSky: 0xb99ce0,
    hemiGround: 0x141019,
    hemiIntensity: 1.9,
    keyColor: 0xd8a84e,
    keyIntensity: 155,
    exposure: 1.12,
    floor: 0x1a1420,
    rug: 0x33204a,
    dust: 0xd7b46a,
    dustOpacity: 0.4,
    post: { grain: 0.01, vignette: 0.86, steps: 96, scanline: 0.007 },
  },
  // Sala de arquivo fria: índigo baixo, sombras compridas.
  misterio: {
    background: 0x0b101c,
    fogDensity: 0.026,
    hemiSky: 0x8fa3d8,
    hemiGround: 0x0b0d14,
    hemiIntensity: 1.6,
    keyColor: 0x7c8cf8,
    keyIntensity: 115,
    exposure: 1.05,
    floor: 0x10141f,
    rug: 0x1c2436,
    dust: 0x8fa0e8,
    dustOpacity: 0.3,
    post: { grain: 0.012, vignette: 0.9, steps: 84, scanline: 0.008 },
  },
  // Casa de jogo: verde profundo com latão quente.
  cassino: {
    background: 0x0d1a14,
    fogDensity: 0.017,
    hemiSky: 0xd9e8d0,
    hemiGround: 0x0c110c,
    hemiIntensity: 2.0,
    keyColor: 0xf2c46b,
    keyIntensity: 170,
    exposure: 1.18,
    floor: 0x11201a,
    rug: 0x1c3a2c,
    dust: 0xf2c46b,
    dustOpacity: 0.45,
    post: { grain: 0.007, vignette: 0.8, steps: 128, scanline: 0.005 },
  },
  // Arena FPS: concreto frio, luz de refletor e brasa vermelha. Seco e duro.
  arena: {
    background: 0x121212,
    fogDensity: 0.028,
    hemiSky: 0x9aa0a2,
    hemiGround: 0x0c0c0c,
    hemiIntensity: 1.5,
    keyColor: 0xff5a3c,
    keyIntensity: 150,
    exposure: 1.04,
    floor: 0x171717,
    rug: 0x241010,
    dust: 0xff6a4a,
    dustOpacity: 0.22,
    post: { grain: 0.015, vignette: 0.9, steps: 72, scanline: 0.01 },
  },
  // Terreno de minhoca: campo verde de fim de tarde, claro e brincalhão.
  minhocas: {
    background: 0x1e3226,
    fogDensity: 0.014,
    hemiSky: 0xcfe3b4,
    hemiGround: 0x22331f,
    hemiIntensity: 2.6,
    keyColor: 0xf2d98a,
    keyIntensity: 165,
    exposure: 1.3,
    floor: 0x2c4a30,
    rug: 0x3a5a34,
    dust: 0xf0e2a0,
    dustOpacity: 0.4,
    post: { grain: 0.006, vignette: 0.7, steps: 128, scanline: 0.004 },
  },
};

/**
 * Altura do tampo (tableTop y 1.16 + metade da espessura 0.12). Todo objeto
 * que "descansa" na mesa se posiciona a partir daqui — é o que impede carta
 * voando e coroa afundando no feltro.
 */
const TABLE_SURFACE = 1.28;

/** Y do centro de um objeto de altura `height` apoiado no tampo. */
function restingY(height: number): number {
  return TABLE_SURFACE + height / 2;
}

const MATERIAL = {
  wood: new THREE.MeshStandardMaterial({ color: 0x2b170e, roughness: 0.83 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x140b08, roughness: 0.9 }),
  brass: new THREE.MeshStandardMaterial({
    color: 0xd0a44d,
    roughness: 0.36,
    metalness: 0.62,
  }),
  ink: new THREE.MeshStandardMaterial({ color: 0x17161a, roughness: 0.82 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xe9dfca, roughness: 0.78 }),
};

function mesh<G extends THREE.BufferGeometry>(
  geometry: G,
  material: THREE.Material,
  { cast = true, receive = true } = {},
): THREE.Mesh<G> {
  const value = new THREE.Mesh(geometry, material);
  value.castShadow = cast;
  value.receiveShadow = receive;
  return value;
}

function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const value = mesh(new THREE.BoxGeometry(...size), material);
  value.position.set(...position);
  value.rotation.set(...rotation);
  parent.add(value);
  return value;
}

function addCylinder(
  parent: THREE.Object3D,
  radius: number,
  height: number,
  position: [number, number, number],
  material: THREE.Material,
  segments = 12,
): THREE.Mesh {
  const value = mesh(
    new THREE.CylinderGeometry(radius, radius, height, segments),
    material,
  );
  value.position.set(...position);
  parent.add(value);
  return value;
}

const CARD_THICKNESS = 0.035;

/** Carta apoiada no tampo, com filete interno pra não ser um bloco liso. */
function createCard(
  color: "paper" | "ink" | "red",
  x: number,
  z: number,
  rotation = 0,
): THREE.Group {
  const group = new THREE.Group();
  const material =
    color === "paper"
      ? MATERIAL.paper
      : color === "ink"
        ? MATERIAL.ink
        : new THREE.MeshStandardMaterial({ color: 0xb52725, roughness: 0.75 });
  const card = mesh(new THREE.BoxGeometry(0.46, CARD_THICKNESS, 0.66), material);
  group.add(card);

  // Filete impresso: creme sobre carta escura, tinta sobre carta clara.
  const inkTone = color === "paper" ? 0x8d8574 : 0xd8cdb4;
  const border = mesh(
    new THREE.BoxGeometry(0.37, 0.004, 0.55),
    new THREE.MeshStandardMaterial({ color: inkTone, roughness: 0.85 }),
    { cast: false },
  );
  border.position.y = CARD_THICKNESS / 2;
  group.add(border);
  const inner = mesh(
    new THREE.BoxGeometry(0.32, 0.005, 0.5),
    material,
    { cast: false },
  );
  inner.position.y = CARD_THICKNESS / 2 + 0.002;
  group.add(inner);

  group.position.set(x, restingY(CARD_THICKNESS), z);
  group.rotation.y = rotation;
  return group;
}

/**
 * Martelo do juiz deitado na base de batida. A versão anterior tinha cabo
 * rotacionado em dois eixos e atravessava a cabeça; agora o martelo é montado
 * deitado num subgrupo (cabo no eixo X) e só o subgrupo inclina.
 */
function createGavel(): THREE.Group {
  const group = new THREE.Group();

  // Base de batida (sound block) com anel de latão.
  const block = mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.09, 16), MATERIAL.darkWood);
  block.position.y = restingY(0.09) - TABLE_SURFACE;
  group.add(block);
  const ring = mesh(new THREE.TorusGeometry(0.3, 0.018, 6, 20), MATERIAL.brass, { cast: false });
  ring.rotation.x = Math.PI / 2;
  ring.position.y = block.position.y + 0.05;
  group.add(ring);

  // Martelo deitado: cabeça cilíndrica no eixo X + cabo no mesmo eixo.
  const mallet = new THREE.Group();
  const head = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.38, 14), MATERIAL.wood);
  head.rotation.z = Math.PI / 2;
  mallet.add(head);
  [-0.19, 0.19].forEach((x) => {
    const band = mesh(new THREE.TorusGeometry(0.132, 0.016, 6, 16), MATERIAL.brass, { cast: false });
    band.rotation.y = Math.PI / 2;
    band.position.x = x;
    mallet.add(band);
  });
  const handle = mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.62, 10), MATERIAL.wood);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 0.5;
  mallet.add(handle);
  const knob = mesh(new THREE.SphereGeometry(0.062, 10, 8), MATERIAL.wood);
  knob.position.x = 0.83;
  mallet.add(knob);

  // Apoiado em diagonal sobre a base, cabeça repousando na madeira.
  mallet.position.set(-0.16, block.position.y + 0.17, 0.02);
  mallet.rotation.y = -0.5;
  mallet.rotation.z = 0.08;
  group.add(mallet);

  group.position.set(0.92, TABLE_SURFACE, -0.42);
  group.rotation.y = 0.3;
  return group;
}

function createBeer(): THREE.Group {
  const group = new THREE.Group();
  const glass = mesh(
    new THREE.CylinderGeometry(0.19, 0.16, 0.72, 16, 1, true),
    new THREE.MeshPhysicalMaterial({
      color: 0xf0bf48,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      transmission: 0.12,
    }),
  );
  glass.position.y = 0.37;
  group.add(glass);
  const foam = mesh(
    new THREE.CylinderGeometry(0.185, 0.185, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xfff3c9, roughness: 0.9 }),
  );
  foam.position.y = 0.73;
  group.add(foam);
  const handle = mesh(
    new THREE.TorusGeometry(0.19, 0.035, 7, 16, Math.PI * 1.45),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.38 }),
  );
  handle.position.set(0.19, 0.42, 0);
  handle.rotation.z = Math.PI / 2;
  group.add(handle);
  // O fundo do copo (base do cilindro) fica exatamente no feltro.
  group.position.set(0.86, TABLE_SURFACE - 0.01, -0.2);
  return group;
}

/** Garrafa de 600 suando na mesa do bar. */
function createBottle(x: number, z: number, tone = 0x2f6b3a): THREE.Group {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: tone,
    roughness: 0.22,
    transparent: true,
    opacity: 0.86,
  });
  const body = mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.62, 14), glass);
  body.position.y = 0.31;
  group.add(body);
  const shoulder = mesh(new THREE.CylinderGeometry(0.055, 0.13, 0.22, 14), glass);
  shoulder.position.y = 0.71;
  group.add(shoulder);
  const neck = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.2, 12), glass);
  neck.position.y = 0.9;
  group.add(neck);
  const cap = mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.05, 12),
    new THREE.MeshStandardMaterial({ color: 0xd8b23a, roughness: 0.42, metalness: 0.5 }),
  );
  cap.position.y = 1.02;
  group.add(cap);
  // Rótulo — a faixa clara que faz a garrafa parecer garrafa de boteco.
  const label = mesh(
    new THREE.CylinderGeometry(0.141, 0.141, 0.26, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xf0e6cf, roughness: 0.9 }),
    { cast: false },
  );
  label.position.y = 0.34;
  group.add(label);
  group.position.set(x, TABLE_SURFACE, z);
  return group;
}

function createMartini(): THREE.Group {
  const group = new THREE.Group();
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdde8e5,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.04,
  });
  const cup = mesh(new THREE.ConeGeometry(0.34, 0.42, 20, 1, true), glassMaterial);
  cup.rotation.x = Math.PI;
  cup.position.y = 0.58;
  group.add(cup);
  addCylinder(group, 0.025, 0.48, [0, 0.22, 0], glassMaterial, 10);
  addCylinder(group, 0.22, 0.035, [0, -0.02, 0], glassMaterial, 18);
  const olive = mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x6f762f, roughness: 0.76 }),
  );
  olive.position.set(0.08, 0.59, 0);
  group.add(olive);
  // A base do pé (cilindro em -0.02, altura 0.035) apoia no feltro.
  group.position.set(0.86, TABLE_SURFACE + 0.0375, -0.2);
  return group;
}

/** Banqueta sob o convidado — ninguém fica flutuando em pé no feltro. */
function createStool(position: [number, number, number]): THREE.Group {
  const group = new THREE.Group();
  const seat = mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.13, 14), MATERIAL.darkWood);
  seat.position.y = 0.86;
  group.add(seat);
  for (let index = 0; index < 3; index += 1) {
    const angle = (index / 3) * Math.PI * 2;
    const leg = mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.86, 8), MATERIAL.wood);
    leg.position.set(Math.cos(angle) * 0.28, 0.43, Math.sin(angle) * 0.28);
    leg.rotation.z = Math.cos(angle) * -0.07;
    leg.rotation.x = Math.sin(angle) * 0.07;
    group.add(leg);
  }
  group.position.set(...position);
  return group;
}

function addThemeBackdrop(group: THREE.Group, game: MesaGameDefinition): void {
  const scene = game.presentation.scene;
  const panel = addBox(
    group,
    [8.4, 4.8, 0.25],
    [0, 3.05, -2.85],
    new THREE.MeshStandardMaterial({ color: game.presentation.fundo, roughness: 0.92 }),
  );
  panel.receiveShadow = true;

  if (scene === "fodinha") {
    // Boteco de esquina: balcão, prateleira lotada de garrafa, geladeira de
    // cerveja acesa e luminárias baixas — a mesa fica dentro de um bar.
    // Balcão em z=-3.3: o assento de trás fica em -2.2, então recuar aqui é o
    // que impede o convidado de nascer dentro do balcão/prateleira.
    const counter = addBox(group, [7.4, 1.15, 0.6], [0, 0.58, -3.3], MATERIAL.wood);
    counter.receiveShadow = true;
    addBox(group, [7.6, 0.12, 0.76], [0, 1.2, -3.28], MATERIAL.darkWood);

    [1.95, 2.9].forEach((y, shelfIndex) => {
      const shelf = addBox(group, [6.4, 0.14, 0.42], [0, y, -3.55], MATERIAL.wood);
      shelf.receiveShadow = true;
      for (let index = 0; index < 9; index += 1) {
        const x = -2.65 + index * 0.66;
        const tone = [0x3f7a44, 0x8a3a24, 0xd3a923, 0x2f6b3a][(index + shelfIndex) % 4];
        const bottle = addCylinder(
          group,
          0.1,
          0.5,
          [x, y + 0.32, -3.53],
          new THREE.MeshStandardMaterial({ color: tone, roughness: 0.4 }),
          10,
        );
        bottle.castShadow = false;
        addCylinder(
          group,
          0.04,
          0.16,
          [x, y + 0.63, -3.53],
          new THREE.MeshStandardMaterial({ color: tone, roughness: 0.4 }),
          8,
        ).castShadow = false;
      }
    });

    // Geladeira de garrafa: o brilho frio que todo bar tem no fundo.
    const fridge = addBox(group, [1.5, 2.1, 0.5], [-3.95, 1.05, -3.45], MATERIAL.darkWood);
    fridge.receiveShadow = true;
    const fridgeGlass = mesh(
      new THREE.PlaneGeometry(1.15, 1.62),
      new THREE.MeshBasicMaterial({ color: 0xbfe4d6, toneMapped: false, transparent: true, opacity: 0.62 }),
      { cast: false, receive: false },
    );
    fridgeGlass.position.set(-3.95, 1.12, -3.19);
    group.add(fridgeGlass);

    // Placa amarela/vermelha de bar da Skol — a referência visual pedida
    // para a mesa do FDP, em vez de um boteco genérico sem identidade.
    const skolMap = signTexture({
      title: "SKOL",
      kicker: "BAR DA FIRMA",
      footer: "GELADA · MESA ABERTA",
      background: "#f3c400",
      foreground: "#c62127",
      accent: "#c62127",
    });
    const skolSign = mesh(
      new THREE.PlaneGeometry(1.72, 0.86),
      new THREE.MeshBasicMaterial({ map: skolMap, toneMapped: false }),
      { cast: false, receive: false },
    );
    // Abaixo da linha visual do header: continua legível no desktop sem ser
    // cortada no retrato nem nas paisagens baixas de celular.
    // A luminária direita ocupa x≈1.6; a placa começa depois dela para que
    // “SKOL” nunca seja atravessado pelo cone, nem no plano largo.
    skolSign.position.set(3.0, 3.22, -2.58);
    skolSign.rotation.z = -0.035;
    group.add(skolSign);

    const crate = addBox(
      group,
      [1.12, 0.58, 0.7],
      [3.35, 0.3, -2.72],
      new THREE.MeshStandardMaterial({ color: 0xd7aa16, roughness: 0.88 }),
    );
    crate.rotation.y = -0.08;

    // Lâmpadas penduradas do balcão.
    [-1.6, 1.6].forEach((x) => {
      addCylinder(group, 0.012, 1.5, [x, 4.15, -1.9], MATERIAL.darkWood, 6).castShadow = false;
      const shade = mesh(
        new THREE.ConeGeometry(0.34, 0.36, 12, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x8a4a22, roughness: 0.72, side: THREE.DoubleSide }),
      );
      shade.position.set(x, 3.32, -1.9);
      group.add(shade);
      const bulb = mesh(
        new THREE.SphereGeometry(0.12, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd79a, toneMapped: false }),
        { cast: false, receive: false },
      );
      bulb.position.set(x, 3.16, -1.9);
      group.add(bulb);
    });
  } else if (scene === "cassino") {
    addBox(group, [0.16, 4.5, 0.26], [-2.55, 3.02, -2.65], MATERIAL.brass);
    addBox(group, [0.16, 4.5, 0.26], [2.55, 3.02, -2.65], MATERIAL.brass);
    // Cortina de veludo atrás e arandelas — sala de jogo, não parede lisa.
    const curtain = addBox(
      group,
      [5.1, 4.3, 0.14],
      [0, 3.05, -2.7],
      new THREE.MeshStandardMaterial({ color: 0x3d1420, roughness: 0.96 }),
    );
    curtain.receiveShadow = true;
    // Pregas só nas laterais: o miolo é uma zona de leitura da placa.
    [-2.15, -1.82, 1.82, 2.15].forEach((x) => {
      addCylinder(
        group,
        0.12,
        4.2,
        [x, 3.05, -2.68],
        new THREE.MeshStandardMaterial({ color: 0x4a1a28, roughness: 0.95 }),
        8,
      ).castShadow = false;
    });
    [-2.55, 2.55].forEach((x) => {
      const sconce = mesh(
        new THREE.SphereGeometry(0.2, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xf4c56a, toneMapped: false }),
        { cast: false, receive: false },
      );
      sconce.position.set(x, 3.9, -2.45);
      group.add(sconce);
    });
    const lamp = mesh(
      new THREE.SphereGeometry(0.25, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xf4c56a, toneMapped: false }),
      { cast: false, receive: false },
    );
    lamp.position.set(0, 4.55, -2.52);
    group.add(lamp);
  } else if (scene === "tribunal") {
    // Tribunal do Porão: concreto, tubulação, lâmpada nua, velas do ritual e
    // o sigilo pintado na parede — a seita se reúne aqui.
    // Pilares ficam nas margens da zona de leitura. O antigo pilar em x=0
    // atravessava o nome da mesa em qualquer câmera frontal.
    [-2.3, 2.3].forEach((x) =>
      addBox(group, [0.12, 4.5, 0.28], [x, 3.05, -2.65], MATERIAL.darkWood),
    );
    const pipe = addCylinder(group, 0.14, 7.8, [0, 4.62, -2.35], MATERIAL.darkWood, 10);
    pipe.rotation.z = Math.PI / 2;
    pipe.castShadow = false;
    // O eixo central é uma zona de leitura reservada para a placa da mesa.
    // A lâmpada continua dramática, mas não apaga mais metade do nome.
    addCylinder(group, 0.014, 1.2, [-1.72, 4.0, -1.5], MATERIAL.darkWood, 6).castShadow = false;
    const bareBulb = mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8f78, toneMapped: false }),
      { cast: false, receive: false },
    );
    bareBulb.position.set(-1.72, 3.4, -1.5);
    group.add(bareBulb);

    // Sigilo da seita: anel com raios, pintado em vermelho no reboco.
    const sigilMaterial = new THREE.MeshBasicMaterial({
      color: 0xb5241c,
      toneMapped: false,
      transparent: true,
      opacity: 0.72,
    });
    const sigil = mesh(new THREE.TorusGeometry(0.78, 0.05, 6, 26), sigilMaterial, {
      cast: false,
      receive: false,
    });
    sigil.position.set(0, 2.5, -2.7);
    group.add(sigil);
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const ray = mesh(new THREE.BoxGeometry(0.05, 0.42, 0.02), sigilMaterial, {
        cast: false,
        receive: false,
      });
      ray.position.set(Math.cos(angle) * 1.0, 2.5 + Math.sin(angle) * 1.0, -2.7);
      ray.rotation.z = -angle + Math.PI / 2;
      group.add(ray);
    }

    // Velas de altar nos cantos, com a chama viva.
    [-2.75, 2.75].forEach((x, index) => {
      const stand = addCylinder(group, 0.16, 1.5, [x, 0.75, -2.1], MATERIAL.darkWood, 10);
      stand.receiveShadow = true;
      addCylinder(group, 0.28, 0.08, [x, 0.04, -2.1], MATERIAL.darkWood, 12);
      const candle = addCylinder(
        group,
        0.09,
        0.44,
        [x, 1.72, -2.1],
        new THREE.MeshStandardMaterial({ color: 0xe4d8bd, roughness: 0.92 }),
        10,
      );
      candle.castShadow = false;
      const flame = mesh(
        new THREE.ConeGeometry(0.06, 0.2, 8),
        new THREE.MeshBasicMaterial({ color: 0xffb066, toneMapped: false }),
        { cast: false, receive: false },
      );
      flame.position.set(x, 2.06, -2.1);
      flame.userData.flicker = index;
      group.add(flame);
    });
  } else if (scene === "misterio") {
    // Mural do caso: recortes presos por barbante entre eles.
    for (let index = 0; index < 7; index += 1) {
      const note = addBox(
        group,
        [0.68, 0.48, 0.03],
        [-2.2 + index * 0.74, 3.4 + (index % 3) * 0.52, -2.68],
        MATERIAL.paper,
      );
      note.rotation.z = (index - 3) * 0.05;
      note.castShadow = false;
    }
    for (let index = 0; index < 6; index += 1) {
      const thread = addBox(
        group,
        [0.78, 0.02, 0.01],
        [-1.85 + index * 0.74, 3.65 + (index % 3) * 0.3, -2.65],
        new THREE.MeshBasicMaterial({ color: 0xb14b4b, toneMapped: false }),
      );
      thread.rotation.z = index % 2 ? 0.42 : -0.36;
      thread.castShadow = false;
    }
  } else if (scene === "arena") {
    // Fundo de arena: parede de concreto, tela de alambrado e um placar
    // vermelho aceso. Jogo externo, então é uma vitrine do que espera lá.
    const concrete = addBox(
      group,
      [5.2, 4.3, 0.16],
      [0, 3.05, -2.7],
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.98 }),
    );
    concrete.receiveShadow = true;
    // Alambrado: grade fina em X, o cerco da jaula.
    const wireMaterial = new THREE.MeshBasicMaterial({
      color: 0x3a3a3a,
      toneMapped: false,
      transparent: true,
      opacity: 0.7,
    });
    for (let index = -5; index <= 5; index += 1) {
      const post = mesh(new THREE.BoxGeometry(0.03, 4.0, 0.02), wireMaterial, { cast: false });
      post.position.set(index * 0.46, 3.0, -2.58);
      group.add(post);
      const rung = mesh(new THREE.BoxGeometry(5.0, 0.03, 0.02), wireMaterial, { cast: false });
      rung.position.set(0, 1.5 + index * 0.42, -2.57);
      group.add(rung);
    }
    // Placar/holofote vermelho.
    const scoreboard = addBox(group, [1.7, 0.7, 0.1], [0, 4.15, -2.62], MATERIAL.darkWood);
    scoreboard.receiveShadow = false;
    const glow = mesh(
      new THREE.PlaneGeometry(1.4, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xff4530, toneMapped: false }),
      { cast: false, receive: false },
    );
    glow.position.set(0, 4.15, -2.55);
    group.add(glow);
    [-2.4, 2.4].forEach((x) => {
      const spot = mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd0a0, toneMapped: false }),
        { cast: false, receive: false },
      );
      spot.position.set(x, 4.4, -2.4);
      group.add(spot);
    });
  } else if (scene === "minhocas") {
    // Fundo de terreno: colinas verdes em camadas, nuvem e sol de fim de tarde.
    const sky = addBox(
      group,
      [6.4, 4.6, 0.14],
      [0, 3.1, -2.75],
      new THREE.MeshStandardMaterial({ color: 0x2a4a34, roughness: 1 }),
    );
    sky.receiveShadow = true;
    const sun = mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0xf7e6a2, toneMapped: false }),
      { cast: false, receive: false },
    );
    sun.position.set(1.7, 4.1, -2.66);
    group.add(sun);
    // Colinas em camadas, tons de verde subindo.
    [[0x3a5a34, 2.2, 5.6], [0x2f5230, 1.8, 4.6], [0x274733, 1.45, 3.6]].forEach(
      ([color, y, width], layer) => {
        const hill = mesh(
          new THREE.CircleGeometry(width as number, 24, 0, Math.PI),
          new THREE.MeshStandardMaterial({ color: color as number, roughness: 1 }),
          { cast: false },
        );
        hill.position.set(layer % 2 ? 1.1 : -1.1, y as number, -2.64 + layer * 0.02);
        group.add(hill);
      },
    );
    // Nuvem fofa low-poly.
    [[-1.9, 3.9, 0.34], [-1.55, 3.98, 0.26], [-2.2, 3.95, 0.24]].forEach(([x, y, r]) => {
      const puff = mesh(
        new THREE.SphereGeometry(r as number, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xe9efe0, roughness: 1 }),
        { cast: false },
      );
      puff.position.set(x as number, y as number, -2.5);
      group.add(puff);
    });
  } else {
    addBox(group, [5.8, 0.2, 0.28], [0, 4.45, -2.62], MATERIAL.brass);
  }
}

function createCrown(): THREE.Group {
  const group = new THREE.Group();
  // Almofada de veludo: a coroa repousa nela em vez de flutuar sobre a mesa.
  const cushion = mesh(
    new THREE.BoxGeometry(0.78, 0.16, 0.78),
    new THREE.MeshStandardMaterial({ color: 0x571b2a, roughness: 0.95 }),
  );
  cushion.position.y = -0.14;
  group.add(cushion);
  const band = mesh(new THREE.TorusGeometry(0.27, 0.06, 7, 20), MATERIAL.brass);
  band.rotation.x = Math.PI / 2;
  group.add(band);
  for (let index = 0; index < 5; index += 1) {
    const point = mesh(new THREE.ConeGeometry(0.08, 0.34, 5), MATERIAL.brass);
    const angle = (index / 5) * Math.PI * 2;
    point.position.set(Math.cos(angle) * 0.22, 0.18, Math.sin(angle) * 0.22);
    // Pérola na ponta — a coroa deixa de ser cinco cones num anel.
    const pearl = mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf3e6c8, roughness: 0.5 }),
    );
    pearl.position.copy(point.position).setY(0.37);
    group.add(point, pearl);
  }
  // A almofada (altura 0.16, centro -0.14) é o que encosta no feltro.
  group.position.set(0, TABLE_SURFACE + 0.22, -0.12);
  return group;
}

const CHIP_HEIGHT = 0.055;

/** Pilha arrumada de fichas, com friso claro na borda de cada uma. */
function createChipStack(color: number, x: number, z: number, count: number): THREE.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.56 });
  const edge = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.62),
    roughness: 0.6,
  });
  for (let level = 0; level < count; level += 1) {
    const chip = mesh(new THREE.CylinderGeometry(0.17, 0.17, CHIP_HEIGHT, 16), material);
    chip.position.set(level % 2 ? 0.012 : -0.01, level * 0.06, level % 3 ? -0.01 : 0.012);
    const stripe = mesh(
      new THREE.CylinderGeometry(0.172, 0.172, CHIP_HEIGHT * 0.42, 16, 1, true),
      edge,
      { cast: false },
    );
    chip.add(stripe);
    group.add(chip);
  }
  group.position.set(x, restingY(CHIP_HEIGHT), z);
  return group;
}

function createQuestionMark(accent: string): THREE.Sprite {
  const texture = signTexture({
    title: "?",
    kicker: "ARQUIVO",
    footer: "SIM / NÃO",
    background: "#10131f",
    foreground: "#e6e9f5",
    accent,
  });
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.55, 0.78, 1);
  sprite.position.set(0, 2.05, -0.25);
  return sprite;
}

function addTableProps(group: THREE.Group, identity: SceneIdentity): void {
  if (identity === "tribunal") {
    group.add(createCard("ink", -0.35, 0.05, -0.18));
    group.add(createCard("paper", 0.25, 0.2, 0.15));
    group.add(createCard("paper", -0.05, -0.38, -0.05));
    group.add(createGavel());
    return;
  }

  if (identity === "fodinha") {
    // Mesa de boteco: leque de cartas, a vira por cima do monte, chope e as
    // garrafas de 600 que todo mundo divide.
    for (let index = 0; index < 4; index += 1) {
      group.add(createCard("paper", -0.52 + index * 0.34, 0.1, -0.18 + index * 0.1));
    }
    const vira = createCard("red", 0.55, -0.38, 0.25);
    vira.position.y = TABLE_SURFACE + CARD_THICKNESS * 1.5;
    group.add(vira);
    group.add(createBeer());
    group.add(createBottle(-1.12, -0.34));
    group.add(createBottle(-0.86, -0.62, 0x3f7a44));
    // Cinzeiro/petisco no canto, pra mesa não ser só carta e copo.
    const bowl = mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.9 }),
    );
    bowl.position.set(1.18, restingY(0.1), 0.42);
    group.add(bowl);
    return;
  }

  if (identity === "corte") {
    group.add(createCrown());
    // Pilhas afastadas da coroa — nada de moeda atravessando modelo.
    group.add(createChipStack(0xd2ad61, -0.92, 0.52, 3));
    group.add(createChipStack(0xb07c32, 0.88, 0.42, 2));
    group.add(createCard("ink", -0.35, 0.62, 0.3));
    return;
  }

  if (identity === "misterio") {
    // Dossiê aberto sobre a mesa + folhas soltas do caso.
    addBox(group, [1.25, 0.12, 0.85], [0, restingY(0.12), 0.12], MATERIAL.ink, [0, 0.2, 0]);
    const sheet = addBox(
      group,
      [0.62, 0.012, 0.44],
      [0.02, TABLE_SURFACE + 0.126, 0.1],
      MATERIAL.paper,
      [0, 0.2, 0],
    );
    sheet.castShadow = false;
    group.add(createCard("paper", -0.92, 0.5, -0.22));
    group.add(createCard("paper", 0.95, 0.42, 0.3));
    group.add(createQuestionMark("#7c8cf8"));
    return;
  }

  if (identity === "cassino") {
    // Um único jogo futuro com duas áreas: Poker à esquerda e Blackjack à
    // direita, separadas pelo trilho de latão — sem props se atravessando.
    addBox(group, [0.06, 0.05, 1.5], [0, restingY(0.05), 0], MATERIAL.brass);
    group.add(createChipStack(0xb52a35, -1.05, 0.42, 3));
    group.add(createChipStack(0x202126, -0.78, 0.5, 2));
    group.add(createCard("paper", -0.62, -0.28, -0.14));
    group.add(createCard("paper", -0.28, -0.18, 0.12));
    group.add(createCard("paper", 0.42, -0.3, -0.08));
    group.add(createCard("ink", 0.78, -0.16, 0.1));
    group.add(createChipStack(0xe1c478, 1.02, 0.4, 2));
    const martini = createMartini();
    martini.position.set(1.28, TABLE_SURFACE + 0.0375, -0.62);
    group.add(martini);
    return;
  }

  if (identity === "arena") {
    // A mesa vira maquete da arena: uma bancada de briefing com o mapa e as
    // três armas do loadout inicial do Zero Testemunhas.
    const board = addBox(group, [1.5, 0.05, 1.0], [0, restingY(0.05), 0], MATERIAL.ink);
    board.receiveShadow = true;
    // Grade do mapa riscada em vermelho.
    [-0.5, -0.17, 0.17, 0.5].forEach((x) => {
      const line = mesh(
        new THREE.BoxGeometry(0.012, 0.008, 0.86),
        new THREE.MeshBasicMaterial({ color: 0xee4530, toneMapped: false }),
        { cast: false },
      );
      line.position.set(x, restingY(0.05) + 0.03, 0);
      group.add(line);
    });
    [-0.34, 0, 0.34].forEach((z) => {
      const line = mesh(
        new THREE.BoxGeometry(1.36, 0.008, 0.012),
        new THREE.MeshBasicMaterial({ color: 0xee4530, toneMapped: false }),
        { cast: false },
      );
      line.position.set(0, restingY(0.05) + 0.03, z);
      group.add(line);
    });
    // Três "armas": blocos angulares de metal, o loadout 01·02·03.
    [-0.55, 0, 0.55].forEach((x, index) => {
      const gun = new THREE.Group();
      const body = mesh(
        new THREE.BoxGeometry(0.34, 0.06, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5, metalness: 0.6 }),
      );
      gun.add(body);
      const barrel = mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.4, metalness: 0.7 }),
      );
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.24 + index * 0.02, 0, 0);
      gun.add(barrel);
      gun.position.set(x, restingY(0.06) + 0.05, 0.72);
      gun.rotation.y = -0.2 + index * 0.2;
      group.add(gun);
    });
    // Munição empilhada no canto.
    for (let index = 0; index < 4; index += 1) {
      const shell = mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.11, 8),
        new THREE.MeshStandardMaterial({ color: 0xc0902f, roughness: 0.4, metalness: 0.5 }),
      );
      shell.position.set(1.0 + (index % 2) * 0.07, restingY(0.11), 0.5 - Math.floor(index / 2) * 0.08);
      shell.rotation.z = Math.PI / 2;
      group.add(shell);
    }
    return;
  }

  if (identity === "minhocas") {
    // A mesa vira o terreno da partida: montinhos de grama, caixotes de item
    // e as minhocas coloridas prontas pra guerra.
    const dirt = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
    const grass = new THREE.MeshStandardMaterial({ color: 0x4a7a3a, roughness: 1 });
    [[-0.7, 0.42, 0.34], [0.5, 0.36, -0.28], [0.05, 0.3, 0.5]].forEach(([x, r, z]) => {
      const mound = mesh(new THREE.SphereGeometry(r as number, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dirt);
      mound.position.set(x as number, TABLE_SURFACE, z as number);
      mound.scale.y = 0.55;
      group.add(mound);
      const cap = mesh(new THREE.SphereGeometry((r as number) * 1.01, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.28), grass);
      cap.position.set(x as number, TABLE_SURFACE + (r as number) * 0.18, z as number);
      cap.scale.y = 0.55;
      group.add(cap);
    });
    // Caixote de item com faixa clara (a "caixa que devolve carga").
    const crate = addBox(group, [0.28, 0.28, 0.28], [1.05, restingY(0.28), 0.1], MATERIAL.wood);
    crate.rotation.y = 0.3;
    const band = mesh(
      new THREE.BoxGeometry(0.3, 0.06, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xe8c877, roughness: 0.7 }),
      { cast: false },
    );
    band.position.set(1.05, restingY(0.28), 0.1);
    band.rotation.y = 0.3;
    group.add(band);
    // As minhocas: cápsulas coloridas com olhinhos, espalhadas no terreno.
    const worms: Array<[number, number, number]> = [
      [0xd85a7a, -0.5, 0.2],
      [0x5aa36a, 0.3, 0.42],
      [0xe08a3a, -0.15, -0.35],
    ];
    worms.forEach(([color, x, z]) => {
      const worm = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      const body = mesh(new THREE.CapsuleGeometry(0.11, 0.12, 4, 10), bodyMat);
      body.rotation.z = Math.PI / 2;
      worm.add(body);
      [-1, 1].forEach((side) => {
        const eye = mesh(
          new THREE.SphereGeometry(0.032, 8, 6),
          new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
          { cast: false },
        );
        eye.position.set(0.1, 0.06, side * 0.05);
        worm.add(eye);
        const pupil = mesh(
          new THREE.SphereGeometry(0.014, 6, 5),
          new THREE.MeshBasicMaterial({ color: 0x101010, toneMapped: false }),
          { cast: false },
        );
        pupil.position.set(0.128, 0.06, side * 0.05);
        worm.add(pupil);
      });
      worm.position.set(x, restingY(0.14), z);
      group.add(worm);
    });
    return;
  }
}

/**
 * Mesa vazia da entrada. Antes o salão abria já na mesa do Sem Perdão, o que
 * dava destaque indevido a um jogo; agora a visão geral é uma mesa posta,
 * sem dono, esperando alguém escolher.
 */
function createNeutralTable(): THREE.Group {
  const group = new THREE.Group();
  group.name = "table-overview";

  const feltMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.9 });
  const tableTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.24, 24), feltMaterial);
  tableTop.scale.z = 0.78;
  tableTop.position.y = 1.16;
  group.add(tableTop);

  const rail = mesh(new THREE.TorusGeometry(1.82, 0.18, 8, 28), MATERIAL.wood);
  rail.rotation.x = Math.PI / 2;
  rail.scale.y = 0.78;
  rail.position.y = 1.3;
  group.add(rail);

  addCylinder(group, 0.78, 1.08, [0, 0.56, 0], MATERIAL.darkWood, 14);
  addCylinder(group, 1.18, 0.12, [0, 0.07, 0], MATERIAL.brass, 18);

  // Baralho fechado no centro e cadeiras vazias em volta: mesa posta.
  for (let level = 0; level < 6; level += 1) {
    const card = mesh(
      new THREE.BoxGeometry(0.46, CARD_THICKNESS, 0.66),
      level % 2 ? MATERIAL.ink : MATERIAL.paper,
    );
    card.position.set(0.02 * (level % 3), restingY(CARD_THICKNESS) + level * CARD_THICKNESS, -0.05);
    card.rotation.y = level * 0.035;
    group.add(card);
  }
  [[-3.05, 0.35], [3.05, 0.35], [-0.75, -2.2], [0.95, -2.15]].forEach(([x, z]) =>
    group.add(createStool([x, 0, z])),
  );

  const sign = mesh(
    new THREE.PlaneGeometry(3.1, 1.55),
    new THREE.MeshBasicMaterial({
      map: signTexture({
        title: "ESCOLHA",
        kicker: "SALÃO · 00",
        footer: "TOQUE NUMA MESA DA BARRA",
        background: "#141110",
        foreground: "#f2efe9",
        accent: "#c9a55a",
      }),
      toneMapped: false,
    }),
    { cast: false, receive: false },
  );
  // Folga real diante do suporte. Antes a rotação empurrava a borda superior
  // para dentro do `signBack`, escondendo justamente kicker e título.
  sign.position.set(0, 3.35, -2.58);
  group.add(sign);
  addBox(group, [3.25, 1.72, 0.08], [0, 3.35, -2.72], MATERIAL.darkWood);

  // Luminária da entrada: sem ela a mesa neutra some no escuro do salão.
  // Fora do eixo placa-câmera: continua iluminando sem virar um obstáculo.
  addCylinder(group, 0.014, 1.5, [2.75, 4.3, 0.25], MATERIAL.darkWood, 6).castShadow = false;
  const shade = mesh(
    new THREE.ConeGeometry(0.6, 0.5, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.8, side: THREE.DoubleSide }),
  );
  shade.position.set(2.75, 3.4, 0.25);
  group.add(shade);
  const bulb = mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd79a, toneMapped: false }),
    { cast: false, receive: false },
  );
  bulb.position.set(2.75, 3.2, 0.25);
  group.add(bulb);
  const light = new THREE.PointLight(0xffc98a, 62, 11, 1.7);
  light.position.set(0, 3.1, 0);
  group.add(light);

  return group;
}

function createTable(game: MesaGameDefinition, layout: TableLayout): {
  group: THREE.Group;
  ringMaterial: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  guests: LobbyGuest[];
} {
  const group = new THREE.Group();
  group.name = `table-${game.id}`;
  group.position.set(...layout.position);
  group.rotation.y = layout.rotation;
  addThemeBackdrop(group, game);

  const feltMaterial = new THREE.MeshStandardMaterial({
    color: game.presentation.feltro,
    roughness: 0.87,
  });
  const tableTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.24, 20), feltMaterial);
  tableTop.scale.z = game.presentation.scene === "cassino" ? 0.72 : 0.78;
  tableTop.position.y = 1.16;
  group.add(tableTop);

  const railMaterial = game.presentation.scene === "fodinha"
    ? new THREE.MeshStandardMaterial({ color: 0xa2672f, roughness: 0.96 })
    : game.presentation.scene === "cassino"
      ? new THREE.MeshStandardMaterial({ color: 0x20120d, roughness: 0.5, metalness: 0.12 })
      : MATERIAL.wood;
  const rail = mesh(
    new THREE.TorusGeometry(1.82, 0.18, 8, 24),
    railMaterial,
  );
  rail.rotation.x = Math.PI / 2;
  rail.scale.y = tableTop.scale.z;
  rail.position.y = 1.3;
  group.add(rail);

  addCylinder(group, 0.78, 1.08, [0, 0.56, 0], MATERIAL.darkWood, 12);
  addCylinder(group, 1.18, 0.12, [0, 0.07, 0], MATERIAL.brass, 16);

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: game.presentation.luz,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const ring = mesh(new THREE.TorusGeometry(2.23, 0.035, 7, 36), ringMaterial, {
    cast: false,
    receive: false,
  });
  ring.rotation.x = Math.PI / 2;
  ring.scale.y = tableTop.scale.z;
  ring.position.y = 1.32;
  group.add(ring);

  addTableProps(group, game.presentation.scene);

  // Ferradura fora do trilho (raio ~2.1), porém atrás da borda frontal. No
  // retrato, assentos em z positivo ficavam perto demais da câmera e viravam
  // apenas braços nas laterais; recuados, corpo, roupa e gesto entram no plano.
  const seats: Array<[number, number, number]> = [
    [-2.25, 0.3, Math.PI * 0.33],
    [2.25, 0.3, -Math.PI * 0.33],
    [0, -2.72, 0],
  ];
  const scene = game.presentation.scene;
  const accent = new THREE.Color(game.presentation.acento).getHex();
  const guests = seats.map(([x, z, rotation], index) => {
    const guest = createLobbyGuest({
      family: GUEST_FAMILY[scene],
      // Seed por mesa + assento: ninguém repete a roupa do vizinho.
      variant: index + 1 + game.id.length * 7,
      accent,
      phrases: GUEST_PHRASES[scene] ?? [],
      bar: scene === "fodinha",
    });
    guest.group.scale.setScalar(index < 2 ? 1 : 1.06);
    // A bacia fica abaixo do tampo, mas cabeça e mãos não afundam no trilho.
    guest.group.position.set(x, 0.52, z);
    guest.group.rotation.y = rotation;
    group.add(guest.group);
    return guest;
  });
  seats.forEach(([x, z]) => group.add(createStool([x, 0, z])));

  const signMap = signTexture({
    title: game.marca.replace("*", ""),
    kicker: game.codigoMesa,
    footer: game.status === "em-breve" ? "EM CONSTRUÇÃO" : game.tagline,
    background: game.presentation.fundo,
    foreground: game.presentation.texto,
    accent: game.presentation.acento,
  });
  const sign = mesh(
    new THREE.PlaneGeometry(2.65, 1.33),
    new THREE.MeshBasicMaterial({
      map: signMap,
      toneMapped: false,
      // Placa é informação de navegação, não decoração: depois de reservar o
      // eixo central, ela também não pode perder letras por z-fighting com o
      // painel temático ou seu suporte.
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    { cast: false, receive: false },
  );
  sign.position.set(0, 3.35, -2.58);
  sign.rotation.x = -0.04;
  group.add(sign);

  const signBack = addBox(group, [2.8, 1.5, 0.08], [0, 3.35, -2.72], MATERIAL.darkWood);
  signBack.renderOrder = -1;

  const light = new THREE.PointLight(game.presentation.luz, 44, 8.5, 1.8);
  light.position.set(0, 3.4, 0.8);
  group.add(light);

  return { group, ringMaterial, light, guests };
}

interface RoomHandles {
  floorMaterial: THREE.MeshStandardMaterial;
  rugMaterial: THREE.MeshStandardMaterial;
  ambient: THREE.HemisphereLight;
  key: THREE.SpotLight;
  dustMaterial: THREE.PointsMaterial;
  mainSign: THREE.Mesh;
}

function createRoom(stage: TabletopStage): RoomHandles {
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x16100d, roughness: 0.96 });
  const floor = mesh(new THREE.PlaneGeometry(30, 24, 12, 12), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  stage.add(floor);

  const rugMaterial = new THREE.MeshStandardMaterial({ color: 0x321816, roughness: 0.96 });
  const rug = mesh(new THREE.RingGeometry(2.7, 5.1, 24), rugMaterial);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  stage.add(rug);

  const backWall = addBox(
    stage.root,
    [30, 8, 0.45],
    [0, 4, -9.3],
    new THREE.MeshStandardMaterial({ color: 0x100d0c, roughness: 0.93 }),
  );
  backWall.receiveShadow = true;
  addBox(stage.root, [0.45, 8, 24], [-14.8, 4, 1.8], MATERIAL.darkWood);
  addBox(stage.root, [0.45, 8, 24], [14.8, 4, 1.8], MATERIAL.darkWood);

  for (let x = -12; x <= 12; x += 4) {
    addBox(stage.root, [0.18, 7.8, 0.24], [x, 3.9, -9], MATERIAL.brass);
  }

  const mainSignMap = signTexture({
    title: "A MESA",
    kicker: "OS JOGOS DA FIRMA",
    footer: "SALÃO DE JOGOS",
    background: "#111012",
    foreground: "#f2efe9",
    accent: "#ff3b2f",
  });
  const mainSign = mesh(
    new THREE.PlaneGeometry(5.8, 1.9),
    new THREE.MeshBasicMaterial({ map: mainSignMap, toneMapped: false }),
    { cast: false, receive: false },
  );
  // Faixa alta, separada da placa de cada mesa e de qualquer luminária.
  mainSign.position.set(0, 6.4, -9.02);
  stage.add(mainSign);

  const ambient = new THREE.HemisphereLight(0xe6d1aa, 0x1d100d, 2.15);
  stage.scene.add(ambient);
  const key = new THREE.SpotLight(0xffb75f, 145, 32, Math.PI / 4.5, 0.62, 1.45);
  key.position.set(0, 9, 4);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  stage.scene.add(key, key.target);

  // Dust catches the warm light without external assets.
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(270);
  for (let index = 0; index < dustPositions.length; index += 3) {
    dustPositions[index] = (Math.random() - 0.5) * 26;
    dustPositions[index + 1] = Math.random() * 7;
    dustPositions[index + 2] = (Math.random() - 0.5) * 18;
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: 0xc9a55a,
    size: 0.035,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  stage.add(dust);

  stage.addUpdater(({ elapsed, reducedMotion }) => {
    if (reducedMotion) return;
    dust.rotation.y = elapsed * 0.008;
  });

  return { floorMaterial, rugMaterial, ambient, key, dustMaterial, mainSign };
}

export interface MesaLobbySceneController {
  focus(gameId: string, immediate?: boolean): void;
  overview(immediate?: boolean): void;
}

export function createMesaLobbyScene(
  stage: TabletopStage,
  games: MesaGameDefinition[],
): MesaLobbySceneController {
  const room = createRoom(stage);
  const neutralTable = createNeutralTable();
  stage.add(neutralTable);
  const rings = new Map<string, THREE.MeshBasicMaterial>();
  const lights = new Map<string, THREE.PointLight>();
  const tables = new Map<string, THREE.Group>();
  const guests = new Map<string, LobbyGuest[]>();
  const gamesById = new Map(games.map((game) => [game.id, game]));

  stage.defineCameraAct("overview", {
    position: [0, 4.25, 8.45],
    target: [0, 1.35, -0.15],
    fov: 43,
    portrait: {
      position: [0, 5.65, 9.4],
      target: [0, 1.4, -0.15],
      fov: 49,
    },
    compactLandscape: {
      position: [0, 5.0, 9.4],
      target: [0, 1.5, -0.2],
      fov: 48,
    },
  });

  for (const game of games) {
    const layout = TABLE_LAYOUT[game.id];
    if (!layout) continue;
    const created = createTable(game, layout);
    const { group, ringMaterial, light } = created;
    // A entrada mostra a mesa neutra; a do jogo só aparece quando escolhido.
    group.visible = false;
    stage.add(group);
    stage.registerInteractive(group, game.id);
    rings.set(game.id, ringMaterial);
    lights.set(game.id, light);
    tables.set(game.id, group);
    guests.set(game.id, created.guests);
    stage.defineCameraAct(`game-${game.id}`, {
      position: layout.camera,
      target: [layout.position[0], 1.48, layout.position[2] - 0.12],
      fov: 43,
      portrait: {
        position: layout.portraitCamera,
        target: [layout.position[0], 1.55, layout.position[2] - 0.14],
        fov: 57,
      },
      compactLandscape: {
        position: layout.compactCamera,
        target: [layout.position[0], 1.58, layout.position[2] - 0.16],
        fov: 49,
      },
    });
  }

  // A entrada não pertence ao primeiro item do catálogo. Só existe foco
  // depois de uma escolha explícita do jogador.
  let focused: string | null = null;
  let switchedAt = performance.now();

  // ── Clima com transição: tudo em volta da mesa acompanha o tema ──
  const targetMood = { ...MOODS.overview };
  const currentPost = { ...MOODS.overview.post };
  const scratch = new THREE.Color();
  if (!(stage.scene.background instanceof THREE.Color)) {
    stage.scene.background = new THREE.Color(MOODS.overview.background);
  }

  const setMood = (mood: SceneMood) => {
    Object.assign(targetMood, mood, { post: { ...mood.post } });
  };

  stage.addUpdater(({ delta }) => {
    // Meia-vida ~120ms: a troca de mesa é um crossfade, não um corte.
    const k = 1 - Math.exp(-delta * 5.5);
    const background = stage.scene.background as THREE.Color;
    background.lerp(scratch.set(targetMood.background), k);
    if (stage.scene.fog instanceof THREE.FogExp2) {
      stage.scene.fog.color.copy(background);
      stage.scene.fog.density = THREE.MathUtils.lerp(
        stage.scene.fog.density,
        targetMood.fogDensity,
        k,
      );
    }
    room.ambient.color.lerp(scratch.set(targetMood.hemiSky), k);
    room.ambient.groundColor.lerp(scratch.set(targetMood.hemiGround), k);
    room.ambient.intensity = THREE.MathUtils.lerp(room.ambient.intensity, targetMood.hemiIntensity, k);
    room.key.color.lerp(scratch.set(targetMood.keyColor), k);
    room.key.intensity = THREE.MathUtils.lerp(room.key.intensity, targetMood.keyIntensity, k);
    room.floorMaterial.color.lerp(scratch.set(targetMood.floor), k);
    room.rugMaterial.color.lerp(scratch.set(targetMood.rug), k);
    room.dustMaterial.color.lerp(scratch.set(targetMood.dust), k);
    room.dustMaterial.opacity = THREE.MathUtils.lerp(room.dustMaterial.opacity, targetMood.dustOpacity, k);
    stage.setExposure(THREE.MathUtils.lerp(stage.getExposure(), targetMood.exposure, k));
    currentPost.grain = THREE.MathUtils.lerp(currentPost.grain, targetMood.post.grain, k);
    currentPost.vignette = THREE.MathUtils.lerp(currentPost.vignette, targetMood.post.vignette, k);
    currentPost.steps = THREE.MathUtils.lerp(currentPost.steps, targetMood.post.steps, k);
    currentPost.scanline = THREE.MathUtils.lerp(currentPost.scanline, targetMood.post.scanline, k);
    stage.setPostProfile(currentPost);
  });

  const applyTheme = (gameId: string | null) => {
    const game = gameId ? gamesById.get(gameId) : null;
    setMood(game ? MOODS[game.presentation.scene] ?? MOODS.overview : MOODS.overview);
    neutralTable.visible = !game;
    // No close de uma mesa, o letreiro geral do salão ficava cortado atrás do
    // header em retrato. A placa do próprio jogo já cumpre a navegação ali.
    room.mainSign.visible = !game;
    for (const [id, table] of tables) {
      table.visible = !!game && id === gameId;
      if (table.visible) table.scale.setScalar(0.94);
    }
    switchedAt = performance.now();
  };

  applyTheme(null);
  stage.addUpdater(({ elapsed, delta, reducedMotion }) => {
    for (const [id, material] of rings) {
      const selected = id === focused;
      material.opacity = selected
        ? reducedMotion
          ? 0.9
          : 0.7 + Math.sin(elapsed * 3.2) * 0.2
        : 0.13;
      const light = lights.get(id);
      if (light) {
        const isTribunal = gamesById.get(id)?.presentation.scene === "tribunal";
        const flicker = isTribunal && selected && !reducedMotion
          ? Math.sin(elapsed * 16.4) > 0.84 ? 42 : Math.sin(elapsed * 3.7) * 8
          : 0;
        light.intensity = selected ? 105 + flicker : 0;
      }
      const table = tables.get(id);
      if (table?.visible) {
        const reveal = reducedMotion
          ? 1
          : Math.min(1, (performance.now() - switchedAt) / 430);
        const scale = THREE.MathUtils.lerp(0.94, 1, 1 - Math.pow(1 - reveal, 3));
        table.scale.setScalar(scale);
        table.position.y = selected && !reducedMotion
          ? Math.sin(elapsed * 2.7) * 0.01
          : 0;
        // Só a mesa visível gasta frame com respiração, gesto e balão.
        guests.get(id)?.forEach((guest) => guest.update(elapsed, delta, reducedMotion));
      }
    }
  });

  const focus = (gameId: string, immediate = false) => {
    if (!TABLE_LAYOUT[gameId]) return;
    focused = gameId;
    applyTheme(gameId);
    if (immediate) stage.setCameraAct(`game-${gameId}`, { immediate: true });
    else stage.cutCameraAct(`game-${gameId}`, 0.085);
  };

  const overview = (immediate = false) => {
    // Entrada sem dono: mesa neutra e clima do salão, nenhum jogo em destaque.
    focused = null;
    applyTheme(null);
    if (immediate) stage.setCameraAct("overview", { immediate: true });
    else stage.cutCameraAct("overview", 0.045);
  };

  overview(true);
  return { focus, overview };
}
