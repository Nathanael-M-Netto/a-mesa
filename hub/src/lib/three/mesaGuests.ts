import * as THREE from "three";

/**
 * Bonecos do salão, portados da linguagem visual de cada jogo:
 *
 * - `cultista`  → o Júri Encapuzado do Sem Perdão (`reus.ts`): túnica em
 *   LatheGeometry, cowl nos ombros, capuz em ogiva e carinha luminosa dentro
 *   do vazio preto.
 * - `cortesao`  → a corte de La Corte: casaco de gola alta, capa e gorjeira.
 * - `salao`     → o convidado do Cassino (`casinoGuest.ts`): torso cônico,
 *   cabeça facetada com rosto em plano, chapéu e mãos flutuantes. O FDP usa
 *   esta base com paleta de boteco, já que ainda não tem elenco próprio.
 *
 * Cada assento sorteia a própria roupa a partir de uma seed, ninguém fica
 * igual ao vizinho. Todos respiram, gesticulam de vez em quando e soltam uma
 * fala ocasional em balão pixelado.
 */

export type GuestFamily = "cultista" | "cortesao" | "salao";

export interface LobbyGuest {
  group: THREE.Group;
  update(elapsed: number, delta: number, reducedMotion: boolean): void;
  dispose(): void;
}

/** Sorteio determinístico por assento — a mesa é sempre a mesma ao voltar. */
function seeded(seed: number): () => number {
  let state = (seed * 9301 + 49297) % 233280;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

const pick = <T>(values: readonly T[], random: () => number): T =>
  values[Math.floor(random() * values.length) % values.length];

function standard(color: number, roughness = 0.86, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function part(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const value = new THREE.Mesh(geometry, material);
  value.position.set(...position);
  value.castShadow = true;
  return value;
}

// ── Rostos e balões em canvas ───────────────────────────────────────────────

function faceTexture(kind: "calm" | "grin" | "sharp" | "sleepy", glow: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  context.clearRect(0, 0, 64, 48);
  context.fillStyle = glow;

  const eye = (x: number) => {
    if (kind === "sleepy") context.fillRect(x - 6, 20, 12, 3);
    else if (kind === "sharp") {
      context.beginPath();
      context.moveTo(x - 7, 15);
      context.lineTo(x + 7, 20);
      context.lineTo(x - 7, 23);
      context.closePath();
      context.fill();
    } else context.fillRect(x - 5, 15, 10, 9);
  };
  eye(20);
  eye(44);

  if (kind === "grin") {
    context.fillRect(22, 33, 20, 4);
    context.fillRect(19, 30, 4, 4);
    context.fillRect(41, 30, 4, 4);
  } else if (kind === "sleepy") {
    context.fillRect(27, 33, 10, 3);
  } else {
    context.fillRect(24, 32, 16, 4);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function bubbleTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  context.fillStyle = "#f2efe9";
  context.fillRect(0, 0, 256, 76);
  context.beginPath();
  context.moveTo(28, 76);
  context.lineTo(58, 76);
  context.lineTo(34, 94);
  context.closePath();
  context.fill();
  context.fillStyle = "#17161a";
  context.font = "700 27px Archivo, system-ui, sans-serif";
  context.textAlign = "center";
  context.fillText(text.slice(0, 22), 128, 48, 232);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

// ── Paletas por família ─────────────────────────────────────────────────────

const ROBE_COLORS = [0x8f201b, 0x625d63, 0x25243a, 0x48563b, 0x4a2a5e, 0x1e4744];
const ROBE_ACCENTS = [0xd8ccb2, 0xa97d3e, 0xff3b2f, 0xe3b341, 0xa06bff];
const COURT_COLORS = [0x452b61, 0x2d3f6b, 0x5c2434, 0x35543f, 0x4a3568];
const COURT_TRIMS = [0xc69b42, 0xd8c9a6, 0xb07c32, 0xe0d3b0];
const JACKET_COLORS = [0x15171a, 0x5c1528, 0xd8cdb4, 0x1b4a3a, 0x1d2440];
const BAR_COLORS = [0x1f653e, 0xc79a1f, 0x263d72, 0xa33a24, 0x276069, 0x8a8577];
const SHIRT_COLORS = [0xe2d2ac, 0x1a1a1c, 0x8f2733];
const SKIN_COLORS = [0xe8bd97, 0xc08a5e, 0x8a5a3c, 0x5f3d2a];
const HAIR_COLORS = [0x201410, 0x4b2c20, 0x0f0d0c, 0x6b4a2a, 0x8a8a8a];

const FACES = ["calm", "grin", "sharp", "sleepy"] as const;

// ── Corpos ──────────────────────────────────────────────────────────────────

interface Body {
  group: THREE.Group;
  head: THREE.Group;
  arms: THREE.Object3D[];
}

/** Cultista encapuzado do Tribunal do Porão (Sem Perdão). */
function buildCultista(random: () => number, accent: number): Body {
  const group = new THREE.Group();
  const robeColor = pick(ROBE_COLORS, random);
  const accentColor = random() > 0.5 ? accent : pick(ROBE_ACCENTS, random);
  const cloth = standard(robeColor, 0.94);
  const trim = standard(accentColor, 0.7);

  // Túnica drapeada com o perfil do reus.ts, porém estreitada: o original é
  // calibrado para assentos em raio 5.15 e aqui a mesa tem raio 2.1 — no
  // tamanho de origem o cultista vira um borrão que cobre metade do tampo.
  const robeProfile = [
    [0.02, 0.0], [0.55, 0.02], [0.53, 0.28], [0.49, 0.58],
    [0.44, 0.86], [0.38, 1.1], [0.3, 1.3], [0.22, 1.42],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(part(new THREE.LatheGeometry(robeProfile, 18), cloth));

  const cord = part(new THREE.TorusGeometry(0.4, 0.026, 7, 18), trim, [0, 0.66, 0]);
  cord.rotation.x = Math.PI / 2;
  group.add(cord);
  group.add(part(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 7), trim, [0.12, 0.52, 0.38]));

  const cowlProfile = [
    [0.44, 0.0], [0.4, 0.12], [0.35, 0.24], [0.29, 0.34], [0.24, 0.4],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(part(new THREE.LatheGeometry(cowlProfile, 18), cloth, [0, 1.13, 0]));

  // Capuz com abertura funda: dentro, o vazio preto e a carinha que brilha.
  const head = new THREE.Group();
  const hood = part(
    new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    cloth,
  );
  head.add(hood);
  const void_ = part(
    new THREE.SphereGeometry(0.24, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x08070a }),
  );
  void_.castShadow = false;
  head.add(void_);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.22),
    new THREE.MeshBasicMaterial({
      map: faceTexture(pick(FACES, random), `#${accentColor.toString(16).padStart(6, "0")}`),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  face.position.set(0, -0.015, 0.21);
  head.add(face);
  head.position.set(0, 1.52, 0);
  head.rotation.x = 0.1;
  group.add(head);

  // Luvas flutuantes apoiadas na mesa.
  const arms = [-1, 1].map((side) => {
    const glove = part(new THREE.SphereGeometry(0.12, 10, 8), cloth, [side * 0.44, 1.04, 0.36]);
    glove.scale.set(1, 0.78, 1.15);
    group.add(glove);
    return glove;
  });

  return { group, head, arms };
}

/** Cortesão de La Corte: casaco de gola, capa e gorjeira. */
function buildCortesao(random: () => number, accent: number): Body {
  const group = new THREE.Group();
  const coatColor = pick(COURT_COLORS, random);
  const trimColor = random() > 0.4 ? pick(COURT_TRIMS, random) : accent;
  const coat = standard(coatColor, 0.86);
  const trim = standard(trimColor, 0.52, 0.28);
  const skin = standard(pick(SKIN_COLORS, random), 0.92);

  const coatProfile = [
    [0.04, 0.0], [0.74, 0.03], [0.7, 0.32], [0.62, 0.68], [0.5, 1.0], [0.4, 1.2],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(part(new THREE.LatheGeometry(coatProfile, 16), coat));

  // Capa sobre um ombro só — silhueta de corte, não de sobretudo.
  const cape = part(
    new THREE.SphereGeometry(0.66, 14, 10, 0, Math.PI * 1.15, 0, Math.PI * 0.55),
    standard(trimColor, 0.9),
    [0, 1.12, -0.04],
  );
  cape.scale.set(1, 1.25, 0.86);
  cape.rotation.y = -0.5;
  group.add(cape);

  const placket = part(new THREE.BoxGeometry(0.12, 0.72, 0.05), trim, [0, 0.82, 0.48]);
  group.add(placket);

  // Gorjeira (ruff) — o detalhe que grita renascença.
  const ruff = part(new THREE.TorusGeometry(0.3, 0.09, 8, 18), standard(0xe8e2d2, 0.94), [0, 1.34, 0]);
  ruff.rotation.x = Math.PI / 2;
  group.add(ruff);

  const head = new THREE.Group();
  head.add(part(new THREE.SphereGeometry(0.26, 14, 11), skin));
  const hair = part(
    new THREE.SphereGeometry(0.268, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.56),
    standard(pick(HAIR_COLORS, random), 0.95),
    [0, 0.04, 0],
  );
  group.add(hair);
  head.add(hair);
  if (random() > 0.45) {
    const hat = part(new THREE.CylinderGeometry(0.3, 0.32, 0.1, 12), standard(coatColor, 0.8), [0, 0.26, 0]);
    head.add(hat);
    head.add(part(new THREE.SphereGeometry(0.06, 8, 6), trim, [0.22, 0.31, 0.06]));
  }
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.22),
    new THREE.MeshBasicMaterial({
      map: faceTexture(pick(FACES, random), "#1b1418"),
      transparent: true,
      depthWrite: false,
    }),
  );
  face.position.set(0, 0.01, 0.245);
  head.add(face);
  head.position.set(0, 1.56, 0);
  group.add(head);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(part(new THREE.CapsuleGeometry(0.1, 0.4, 4, 8), coat, [0, -0.2, 0]));
    arm.add(part(new THREE.SphereGeometry(0.115, 9, 7), skin, [0, -0.46, 0.06]));
    arm.position.set(side * 0.56, 1.06, 0.22);
    arm.rotation.x = -0.5;
    arm.rotation.z = side * 0.18;
    group.add(arm);
    return arm;
  });

  return { group, head, arms };
}

/** Convidado do salão (base do Cassino) — serve ao cassino e ao FDP. */
function buildSalao(random: () => number, accent: number, bar: boolean): Body {
  const group = new THREE.Group();
  const jacketColor = bar ? pick(BAR_COLORS, random) : pick(JACKET_COLORS, random);
  const shirtColor = pick(SHIRT_COLORS, random);
  const skinColor = pick(SKIN_COLORS, random);
  const jacket = standard(jacketColor, 0.9);
  const skin = standard(skinColor, 0.95);

  const torso = part(new THREE.CylinderGeometry(0.48, 0.68, 1.12, 10), jacket, [0, 0.66, 0]);
  group.add(torso);

  if (bar) {
    // Camisa de time/regata: faixa vertical e gola, cara de mesa de bar.
    const stripe = part(new THREE.BoxGeometry(0.16, 1.0, 0.06), standard(shirtColor, 0.9), [0, 0.7, 0.5]);
    group.add(stripe);
    group.add(part(new THREE.BoxGeometry(0.34, 0.1, 0.08), standard(shirtColor, 0.9), [0, 1.12, 0.46]));
  } else {
    group.add(part(new THREE.BoxGeometry(0.2, 0.66, 0.05), standard(shirtColor, 0.9), [0, 0.8, 0.5]));
    for (const side of [-1, 1]) {
      const lapel = part(new THREE.BoxGeometry(0.24, 0.54, 0.04), jacket, [side * 0.17, 0.86, 0.52]);
      lapel.rotation.z = side * -0.34;
      group.add(lapel);
    }
    // Gravata-borboleta ou flor na lapela.
    const trim = standard(random() > 0.5 ? accent : 0x8c2230, 0.6);
    group.add(part(new THREE.BoxGeometry(0.17, 0.08, 0.06), trim, [0, 1.13, 0.5]));
  }

  const head = new THREE.Group();
  head.add(part(new THREE.DodecahedronGeometry(0.36, 0), skin));
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.28),
    new THREE.MeshBasicMaterial({
      map: faceTexture(pick(FACES, random), "#1b1418"),
      transparent: true,
      depthWrite: false,
    }),
  );
  face.position.set(0, 0.01, 0.335);
  head.add(face);

  const hatKind = random();
  if (bar) {
    if (hatKind > 0.55) {
      // Boné do bar.
      head.add(part(new THREE.SphereGeometry(0.37, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), standard(pick(BAR_COLORS, random), 0.9), [0, 0.06, 0]));
      head.add(part(new THREE.BoxGeometry(0.46, 0.045, 0.3), standard(jacketColor, 0.9), [0, 0.07, 0.32]));
    } else {
      head.add(part(
        new THREE.SphereGeometry(0.375, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        standard(pick(HAIR_COLORS, random), 0.96),
        [0, 0.04, 0],
      ));
    }
  } else if (hatKind > 0.62) {
    head.add(part(new THREE.CylinderGeometry(0.25, 0.26, 0.3, 12), standard(jacketColor, 0.72), [0, 0.3, 0]));
    head.add(part(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 14), standard(jacketColor, 0.72), [0, 0.16, 0]));
  } else if (hatKind > 0.32) {
    head.add(part(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14, 1, true), standard(0x2c5a3f, 0.8), [0, 0.14, 0]));
    head.add(part(new THREE.BoxGeometry(0.5, 0.03, 0.26), standard(0x1c3a2a, 0.8), [0, 0.12, 0.24]));
  } else {
    head.add(part(
      new THREE.SphereGeometry(0.372, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      standard(pick(HAIR_COLORS, random), 0.96),
      [0, 0.05, 0],
    ));
  }
  head.position.y = 1.5;
  group.add(head);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(part(new THREE.CapsuleGeometry(0.11, 0.42, 4, 8), jacket, [0, -0.21, 0]));
    arm.add(part(new THREE.SphereGeometry(0.13, 9, 7), skin, [0, -0.48, 0.07]));
    arm.position.set(side * 0.58, 1.0, 0.2);
    arm.rotation.x = -0.55;
    arm.rotation.z = side * 0.2;
    group.add(arm);
    return arm;
  });

  return { group, head, arms };
}

// ── Boneco completo, com vida ───────────────────────────────────────────────

export function createLobbyGuest(options: {
  family: GuestFamily;
  variant: number;
  accent: number;
  phrases: readonly string[];
  /** Paleta de boteco na família `salao` (usada pelo FDP). */
  bar?: boolean;
}): LobbyGuest {
  const random = seeded(options.variant * 977 + 13);
  const body =
    options.family === "cultista"
      ? buildCultista(random, options.accent)
      : options.family === "cortesao"
        ? buildCortesao(random, options.accent)
        : buildSalao(random, options.accent, !!options.bar);

  const group = new THREE.Group();
  group.add(body.group);

  // Balão de fala: billboard que aparece de vez em quando e some sozinho.
  const bubbleMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0,
    toneMapped: false,
  });
  const bubble = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.41), bubbleMaterial);
  bubble.position.set(0.12, 2.02, 0.24);
  bubble.visible = false;
  group.add(bubble);

  const phrases = options.phrases.length ? options.phrases : ["…"];
  const bubbleTextures = phrases.map(bubbleTexture);

  const idleSeed = random() * Math.PI * 2;
  const restArm = body.arms.map((arm) => arm.rotation.x);
  let nextGestureAt = 3 + random() * 7;
  let nextSpeechAt = 6 + random() * 14;
  let gestureUntil = 0;
  let gestureKind = 0;
  let speechUntil = 0;

  const update = (elapsed: number, delta: number, reducedMotion: boolean) => {
    if (reducedMotion) return;

    // Respiração e um balanço leve de quem está sentado à mesa.
    const breath = Math.sin(elapsed * 1.5 + idleSeed);
    body.group.position.y = breath * 0.012;
    body.group.rotation.z = Math.sin(elapsed * 0.72 + idleSeed) * 0.012;
    body.head.rotation.y = Math.sin(elapsed * 0.45 + idleSeed) * 0.16;

    if (elapsed > nextGestureAt) {
      nextGestureAt = elapsed + 6 + Math.random() * 10;
      gestureUntil = elapsed + 1.1;
      gestureKind = Math.floor(Math.random() * 3);
    }

    const gesturing = elapsed < gestureUntil;
    const pulse = gesturing ? Math.sin(((gestureUntil - elapsed) / 1.1) * Math.PI) : 0;
    body.arms.forEach((arm, index) => {
      const lead = gestureKind === 2 || index === gestureKind % 2;
      // 0 = bate na mesa, 1 = ergue o braço, 2 = aplaude com os dois.
      const amount = lead ? pulse : pulse * 0.25;
      arm.rotation.x = restArm[index] - (gestureKind === 1 ? amount * 1.15 : amount * 0.5);
      arm.position.z = 0.2 + (gestureKind === 2 ? Math.abs(Math.sin(elapsed * 22)) * amount * 0.12 : 0);
    });
    if (gesturing && gestureKind === 1) {
      body.head.rotation.x = -pulse * 0.18;
    } else {
      body.head.rotation.x = 0;
    }

    if (elapsed > nextSpeechAt) {
      nextSpeechAt = elapsed + 12 + Math.random() * 22;
      speechUntil = elapsed + 3.4;
      bubbleMaterial.map = bubbleTextures[Math.floor(Math.random() * bubbleTextures.length)];
      bubbleMaterial.needsUpdate = true;
      bubble.visible = true;
    }
    if (bubble.visible) {
      const left = speechUntil - elapsed;
      if (left <= 0) {
        bubble.visible = false;
        bubbleMaterial.opacity = 0;
      } else {
        bubbleMaterial.opacity = Math.min(1, left / 0.5) * Math.min(1, (3.4 - left) / 0.25);
        bubble.position.y = 2.02 + (3.4 - left) * 0.02;
      }
    }
  };

  const dispose = () => {
    bubbleTextures.forEach((texture) => texture.dispose());
  };

  return { group, update, dispose };
}

/** Falas por mesa — o sabor de cada jogo aparece no que a mesa comenta. */
export const GUEST_PHRASES: Record<string, readonly string[]> = {
  tribunal: ["culpado.", "essa doeu", "sem perdão", "eu voto nessa", "que absurdo"],
  fodinha: ["paga a rodada!", "táca-le pau", "mais uma?", "chora não", "manilha!"],
  corte: ["duvido…", "é blefe", "contesto!", "sua vez", "guarda as moedas"],
  misterio: ["é sim ou não?", "pergunta melhor", "quase lá", "tem pista nova"],
  cassino: ["mais uma carta", "aposto tudo", "a casa paga", "boa mão", "passo"],
  arena: ["recarrega!", "vi ele", "cobre a porta", "20 kills", "corre!"],
  minhocas: ["mira no vento", "segura o tiro", "que caos", "boa, minhoca", "erra não"],
};
