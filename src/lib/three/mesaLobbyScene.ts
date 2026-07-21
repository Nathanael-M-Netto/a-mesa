import * as THREE from "three";
import type { MesaGameDefinition, SceneIdentity } from "@/lib/mesa/game-contract";
import { signTexture, TabletopStage } from "@/lib/three/TabletopStage";

type TableLayout = {
  position: [number, number, number];
  rotation: number;
  camera: [number, number, number];
  portraitCamera: [number, number, number];
};

const TABLE_LAYOUT: Record<string, TableLayout> = {
  "sem-perdao": {
    position: [-6.2, 0, -3.25],
    rotation: 0.1,
    camera: [-6.2, 4.4, 2.3],
    portraitCamera: [-6.2, 6.6, 4.8],
  },
  fdp: {
    position: [0, 0, -4.1],
    rotation: 0,
    camera: [0, 4.25, 1.65],
    portraitCamera: [0, 6.5, 4],
  },
  "la-corte": {
    position: [6.2, 0, -3.25],
    rotation: -0.1,
    camera: [6.2, 4.4, 2.3],
    portraitCamera: [6.2, 6.6, 4.8],
  },
  mistory: {
    position: [-3.5, 0, 4.75],
    rotation: -0.06,
    camera: [-3.5, 4.3, 10],
    portraitCamera: [-3.5, 6.4, 11.8],
  },
  cassino: {
    position: [3.5, 0, 4.75],
    rotation: 0,
    camera: [3.5, 4.3, 10],
    portraitCamera: [3.5, 6.4, 11.8],
  },
};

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

function createCard(
  color: "paper" | "ink" | "red",
  x: number,
  z: number,
  rotation = 0,
): THREE.Mesh {
  const material =
    color === "paper"
      ? MATERIAL.paper
      : color === "ink"
        ? MATERIAL.ink
        : new THREE.MeshStandardMaterial({ color: 0xb52725, roughness: 0.75 });
  const card = mesh(new THREE.BoxGeometry(0.46, 0.035, 0.66), material);
  card.position.set(x, 1.31, z);
  card.rotation.y = rotation;
  return card;
}

function createChip(color: number, x: number, z: number, level = 0): THREE.Mesh {
  const chip = mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.055, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.56 }),
  );
  chip.position.set(x, 1.32 + level * 0.058, z);
  return chip;
}

function createGavel(): THREE.Group {
  const group = new THREE.Group();
  const head = addBox(group, [0.72, 0.28, 0.28], [0, 0, 0], MATERIAL.wood);
  head.rotation.z = -0.15;
  const handle = addCylinder(group, 0.065, 1.05, [0.05, -0.45, 0], MATERIAL.wood, 9);
  handle.rotation.z = -0.42;
  group.position.set(0.8, 1.56, -0.3);
  group.rotation.x = 0.18;
  group.rotation.y = 0.35;
  return group;
}

function createCrown(): THREE.Group {
  const group = new THREE.Group();
  const band = mesh(
    new THREE.TorusGeometry(0.32, 0.07, 7, 20),
    MATERIAL.brass,
  );
  band.rotation.x = Math.PI / 2;
  group.add(band);
  for (let index = 0; index < 5; index += 1) {
    const point = mesh(new THREE.ConeGeometry(0.095, 0.42, 5), MATERIAL.brass);
    const angle = (index / 5) * Math.PI * 2;
    point.position.set(Math.cos(angle) * 0.26, 0.22, Math.sin(angle) * 0.26);
    group.add(point);
  }
  group.position.set(0, 1.62, 0);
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

function createPatron(
  color: number,
  position: [number, number, number],
  rotation: number,
): THREE.Group {
  const patron = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  const skinMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6751, roughness: 0.92 });
  const body = mesh(new THREE.ConeGeometry(0.35, 1.05, 7), bodyMaterial);
  body.position.y = 0.6;
  patron.add(body);
  const head = mesh(new THREE.IcosahedronGeometry(0.23, 1), skinMaterial);
  head.position.y = 1.28;
  patron.add(head);
  const hat = mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.11, 8), MATERIAL.ink);
  hat.position.y = 1.5;
  patron.add(hat);
  patron.position.set(...position);
  patron.rotation.y = rotation;
  patron.userData.baseY = patron.position.y;
  patron.userData.bobOffset = Math.random() * Math.PI * 2;
  return patron;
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
    for (let index = 0; index < 4; index += 1) {
      group.add(createCard("paper", -0.52 + index * 0.34, 0.1, -0.18 + index * 0.1));
    }
    const vira = createCard("red", 0.55, -0.38, 0.25);
    vira.position.y += 0.04;
    group.add(vira);
    return;
  }

  if (identity === "corte") {
    group.add(createCrown());
    [-0.55, -0.2, 0.22, 0.6].forEach((x, index) => {
      group.add(createChip(index % 2 ? 0xb07c32 : 0xd2ad61, x, 0.25, index % 2));
    });
    return;
  }

  if (identity === "misterio") {
    addBox(group, [1.25, 0.12, 0.85], [0, 1.36, 0.12], MATERIAL.ink, [0, 0.2, 0]);
    group.add(createQuestionMark("#7c8cf8"));
    return;
  }

  if (identity === "cassino") {
    // Um único jogo futuro com duas áreas: Poker à esquerda e Blackjack à
    // direita. A escolha do modo acontece depois de entrar no Cassino.
    for (let index = 0; index < 5; index += 1) {
      group.add(createChip([0xb52a35, 0x202126, 0xe1c478][index % 3], -0.82 + index * 0.19, 0.15, index % 3));
    }
    group.add(createCard("paper", -0.72, -0.34, -0.14));
    group.add(createCard("paper", -0.25, -0.31, 0.13));
    addBox(group, [0.07, 0.07, 1.45], [0.22, 1.36, 0], MATERIAL.brass);
    group.add(createCard("paper", 0.58, 0.12, -0.2));
    group.add(createCard("ink", 0.92, -0.22, 0.05));
    group.add(createChip(0xe1c478, 0.7, 0.45, 1));
    return;
  }
}

function createTable(game: MesaGameDefinition, layout: TableLayout): {
  group: THREE.Group;
  ringMaterial: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
} {
  const group = new THREE.Group();
  group.name = `table-${game.id}`;
  group.position.set(...layout.position);
  group.rotation.y = layout.rotation;

  const feltMaterial = new THREE.MeshStandardMaterial({
    color: game.presentation.feltro,
    roughness: 0.87,
  });
  const tableTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.24, 20), feltMaterial);
  tableTop.scale.z = game.presentation.scene === "cassino" ? 0.72 : 0.78;
  tableTop.position.y = 1.16;
  group.add(tableTop);

  const rail = mesh(
    new THREE.TorusGeometry(1.82, 0.18, 8, 24),
    MATERIAL.wood,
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
    new THREE.MeshBasicMaterial({ map: signMap, toneMapped: false }),
    { cast: false, receive: false },
  );
  sign.position.set(0, 2.55, -1.36);
  sign.rotation.x = -0.04;
  group.add(sign);

  const signBack = addBox(group, [2.8, 1.5, 0.08], [0, 2.55, -1.41], MATERIAL.darkWood);
  signBack.renderOrder = -1;

  const light = new THREE.PointLight(game.presentation.luz, 44, 8.5, 1.8);
  light.position.set(0, 3.4, 0.8);
  group.add(light);

  return { group, ringMaterial, light };
}

function createRoom(stage: TabletopStage): THREE.Group[] {
  const animated: THREE.Group[] = [];
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x16100d, roughness: 0.96 });
  const floor = mesh(new THREE.PlaneGeometry(30, 24, 12, 12), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  stage.add(floor);

  const rug = mesh(
    new THREE.RingGeometry(2.7, 5.1, 24),
    new THREE.MeshStandardMaterial({ color: 0x321816, roughness: 0.96 }),
  );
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
    footer: "ESCOLHA UMA MESA · PUXE UMA CADEIRA",
    background: "#111012",
    foreground: "#f2efe9",
    accent: "#ff3b2f",
  });
  const mainSign = mesh(
    new THREE.PlaneGeometry(6.2, 3.1),
    new THREE.MeshBasicMaterial({ map: mainSignMap, toneMapped: false }),
    { cast: false, receive: false },
  );
  mainSign.position.set(0, 5.3, -9.02);
  stage.add(mainSign);

  const ambient = new THREE.HemisphereLight(0xe6d1aa, 0x1d100d, 2.15);
  stage.scene.add(ambient);
  const key = new THREE.SpotLight(0xffb75f, 145, 32, Math.PI / 4.5, 0.62, 1.45);
  key.position.set(0, 9, 4);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  stage.scene.add(key, key.target);

  const patronData: Array<[number, [number, number, number], number]> = [
    [0x5b1f1f, [-8.4, 0, -2.6], -1.1],
    [0x243f35, [-4.2, 0, -4], 1.2],
    [0x35304f, [4.1, 0, -4.2], -1.2],
    [0x4f293e, [8.3, 0, -2.5], 1.1],
    [0x213a4a, [-8.2, 0, 4.1], -1.4],
    [0x234a36, [-2.8, 0, 5.5], 1.3],
    [0x493323, [3.1, 0, 5.5], -1.3],
    [0x512726, [8.2, 0, 4.1], 1.4],
  ];
  for (const [color, position, rotation] of patronData) {
    const patron = createPatron(color, position, rotation);
    stage.add(patron);
    animated.push(patron);
  }

  // Dust catches the warm light without external assets.
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(270);
  for (let index = 0; index < dustPositions.length; index += 3) {
    dustPositions[index] = (Math.random() - 0.5) * 26;
    dustPositions[index + 1] = Math.random() * 7;
    dustPositions[index + 2] = (Math.random() - 0.5) * 18;
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xc9a55a,
      size: 0.035,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  stage.add(dust);

  stage.addUpdater(({ elapsed, reducedMotion }) => {
    if (reducedMotion) return;
    animated.forEach((patron, index) => {
      patron.position.y =
        Number(patron.userData.baseY) +
        Math.sin(elapsed * 1.35 + Number(patron.userData.bobOffset)) * 0.025;
      patron.rotation.z = Math.sin(elapsed * 0.45 + index) * 0.006;
    });
    dust.rotation.y = elapsed * 0.008;
  });

  return animated;
}

export interface MesaLobbySceneController {
  focus(gameId: string, immediate?: boolean): void;
  overview(immediate?: boolean): void;
}

export function createMesaLobbyScene(
  stage: TabletopStage,
  games: MesaGameDefinition[],
): MesaLobbySceneController {
  createRoom(stage);
  const rings = new Map<string, THREE.MeshBasicMaterial>();
  const lights = new Map<string, THREE.PointLight>();

  stage.defineCameraAct("overview", {
    position: [0, 11.5, 17.5],
    target: [0, 0.5, 0.15],
    fov: 48,
    portrait: {
      position: [0, 17.5, 22],
      target: [0, 0.3, 0],
      fov: 53,
    },
  });

  for (const game of games) {
    const layout = TABLE_LAYOUT[game.id];
    if (!layout) continue;
    const { group, ringMaterial, light } = createTable(game, layout);
    stage.add(group);
    stage.registerInteractive(group, game.id);
    rings.set(game.id, ringMaterial);
    lights.set(game.id, light);
    stage.defineCameraAct(`game-${game.id}`, {
      position: layout.camera,
      target: [layout.position[0], 1.25, layout.position[2]],
      fov: 43,
      portrait: {
        position: layout.portraitCamera,
        target: [layout.position[0], 1.25, layout.position[2]],
        fov: 48,
      },
    });
  }

  let focused: string | null = null;
  stage.addUpdater(({ elapsed, reducedMotion }) => {
    for (const [id, material] of rings) {
      const selected = id === focused;
      material.opacity = selected
        ? reducedMotion
          ? 0.9
          : 0.7 + Math.sin(elapsed * 3.2) * 0.2
        : 0.13;
      const light = lights.get(id);
      if (light) light.intensity = selected ? 105 : 38;
    }
  });

  const focus = (gameId: string, immediate = false) => {
    if (!TABLE_LAYOUT[gameId]) return;
    focused = gameId;
    stage.setCameraAct(`game-${gameId}`, { immediate });
  };

  const overview = (immediate = false) => {
    focused = null;
    stage.setCameraAct("overview", { immediate });
  };

  overview(true);
  return { focus, overview };
}
