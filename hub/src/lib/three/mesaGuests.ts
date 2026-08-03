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

export type GuestFamily = "cultista" | "cortesao" | "salao" | "operador" | "jogador";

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

/** Crachá do tribunal clandestino (do drawCracha do reus.ts, enxuto). */
let cracha: THREE.CanvasTexture | null = null;
function badgeTexture(): THREE.CanvasTexture {
  if (cracha) return cracha;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 80;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  const grad = context.createLinearGradient(0, 0, 128, 80);
  grad.addColorStop(0, "#181719");
  grad.addColorStop(0.52, "#33291f");
  grad.addColorStop(1, "#141316");
  context.fillStyle = grad;
  context.fillRect(0, 0, 128, 80);
  context.strokeStyle = "#b18442";
  context.lineWidth = 5;
  context.strokeRect(3, 3, 122, 74);
  context.fillStyle = "#b18442";
  context.fillRect(7, 7, 114, 21);
  context.fillStyle = "#17161a";
  context.font = "700 11px Archivo, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("RÉU · TURNO DA NOITE", 64, 18);
  context.fillStyle = "#f2efe9";
  context.font = "700 22px Archivo Black, sans-serif";
  context.fillText("RÉU", 64, 49);
  context.font = "700 9px Archivo, sans-serif";
  context.fillText("SEM PERDÃO", 64, 68);
  cracha = new THREE.CanvasTexture(canvas);
  cracha.colorSpace = THREE.SRGBColorSpace;
  cracha.magFilter = THREE.NearestFilter;
  cracha.minFilter = THREE.NearestFilter;
  cracha.generateMipmaps = false;
  return cracha;
}

// ── Paletas por família (as mesmas dos jogos de origem) ─────────────────────

// Sem Perdão — COR_ROBE e COR_ACENTO do reus.ts (o Júri Encapuzado).
const ROBE_COLORS = [0x8f201b, 0x625d63, 0x25243a, 0x48563b, 0x4a2a5e, 0x8a4c1f, 0x1e4744, 0xb3a98f];
const ROBE_ACCENTS = [0xd8ccb2, 0xa97d3e, 0xff3b2f, 0x43d9d4, 0xe3b341, 0xa06bff];
// La Corte — ROBES do figures.js (mantos de veludo) + ouro da gargantilha.
const COURT_COLORS = [0x52252c, 0x1e3a45, 0x3e3821, 0x352547, 0x23372b, 0x473221];
const COURT_GOLD = 0xd9b56b;
const JACKET_COLORS = [0x15171a, 0x5c1528, 0xd8cdb4, 0x1b4a3a, 0x1d2440];
const BAR_COLORS = [0x1f653e, 0xc79a1f, 0x263d72, 0xa33a24, 0x276069, 0x8a8577];
const SHIRT_COLORS = [0xe2d2ac, 0x1a1a1c, 0x8f2733];
const SKIN_COLORS = [0xe8bd97, 0xc08a5e, 0x8a5a3c, 0x5f3d2a];
const HAIR_COLORS = [0x201410, 0x4b2c20, 0x0f0d0c, 0x6b4a2a, 0x8a8a8a];

const FACES = ["calm", "grin", "sharp", "sleepy"] as const;

// ── Capuz em ogiva do cultista (portado de reus.ts) ─────────────────────────
// A silhueta do Sem Perdão vem daqui: a casca do capuz tem uma abertura em
// ogiva virada pra mesa, com o vazio preto e a carinha luminosa dentro.

function meiaAberturaOgiva(v: number): number {
  const pontos: Array<readonly [number, number]> = [
    [0, 0.015], [0.14, 0.025], [0.24, 0.13], [0.36, 0.48], [0.49, 0.67],
    [0.66, 0.61], [0.82, 0.36], [0.94, 0.04], [1, 0.015],
  ];
  let valor = pontos[pontos.length - 1][1];
  for (let i = 1; i < pontos.length; i += 1) {
    const anterior = pontos[i - 1];
    const atual = pontos[i];
    if (v <= atual[0]) {
      const k = THREE.MathUtils.smoothstep(v, anterior[0], atual[0]);
      valor = THREE.MathUtils.lerp(anterior[1], atual[1], k);
      break;
    }
  }
  return valor;
}

function hoodShell(): THREE.BufferGeometry {
  const raio = 0.42;
  const colunas = 24;
  const linhas = 18;
  const posicoes: number[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= linhas; y += 1) {
    const v = y / linhas;
    const theta = v * Math.PI;
    const abertura = meiaAberturaOgiva(v);
    const arco = Math.PI * 2 - abertura * 2;
    for (let x = 0; x <= colunas; x += 1) {
      const phi = abertura + arco * (x / colunas);
      const sen = Math.sin(theta);
      posicoes.push(raio * sen * Math.sin(phi), raio * Math.cos(theta), raio * sen * Math.cos(phi));
    }
  }
  for (let y = 0; y < linhas; y += 1) {
    for (let x = 0; x < colunas; x += 1) {
      const a = y * (colunas + 1) + x;
      const b = a + colunas + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return geometria;
}

function hoodRim(material: THREE.Material): THREE.Mesh {
  const raio = 0.42;
  const pontos: THREE.Vector3[] = [];
  const borda = (v: number, lado: -1 | 1) => {
    const theta = v * Math.PI;
    const phi = meiaAberturaOgiva(v) * lado;
    const sen = Math.sin(theta);
    return new THREE.Vector3(raio * sen * Math.sin(phi), raio * Math.cos(theta), raio * sen * Math.cos(phi) + 0.008);
  };
  for (let i = 0; i <= 20; i += 1) pontos.push(borda(THREE.MathUtils.lerp(0.105, 0.945, i / 20), -1));
  for (let i = 20; i >= 0; i -= 1) pontos.push(borda(THREE.MathUtils.lerp(0.105, 0.945, i / 20), 1));
  const curva = new THREE.CatmullRomCurve3(pontos, true, "centripetal");
  const aro = new THREE.Mesh(new THREE.TubeGeometry(curva, 52, 0.027, 6, true), material);
  aro.castShadow = true;
  return aro;
}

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

  // Túnica drapeada — o perfil do reus.ts, estreitado ~65% (a mesa do salão é
  // menor que a do jogo, senão o cultista cobre metade do tampo).
  const robeProfile = [
    [0.02, 0.0], [0.55, 0.02], [0.53, 0.28], [0.49, 0.58],
    [0.44, 0.86], [0.38, 1.1], [0.3, 1.3], [0.22, 1.42],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(part(new THREE.LatheGeometry(robeProfile, 20), cloth));

  // Corda de seita na cintura + pingente caído (COR_ACENTO).
  const cord = part(new THREE.TorusGeometry(0.4, 0.023, 8, 20), trim, [0, 0.43, 0]);
  cord.rotation.x = Math.PI / 2;
  group.add(cord);
  group.add(part(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), trim, [0.12, 0.33, 0.38]));

  // Cowl curto nos ombros: liga cabeça e túnica.
  const cowlProfile = [
    [0.44, 0.0], [0.4, 0.12], [0.35, 0.24], [0.29, 0.34], [0.24, 0.4],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(part(new THREE.LatheGeometry(cowlProfile, 20), cloth, [0, 1.05, 0]));

  // ── Capuz em ogiva (a assinatura do cultista) ──
  const head = new THREE.Group();
  const shellGroup = new THREE.Group();
  const shell = new THREE.Mesh(
    hoodShell(),
    new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.95, side: THREE.DoubleSide }),
  );
  shell.castShadow = true;
  // Aro acolchoado nas duas bordas do recorte, levemente puxado pro acento.
  const rimColor = new THREE.Color(robeColor).lerp(new THREE.Color(accentColor), 0.16).multiplyScalar(1.08);
  const rim = hoodRim(new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.85 }));
  shellGroup.add(shell, rim);
  // Capuz maior no topo, abertura funda virada pra baixo/pra mesa.
  shellGroup.scale.set(0.72, 0.82, 0.68);
  head.add(shellGroup);

  // O vazio: esfera preta fosca preenchendo o interior; o rosto mora nela.
  const void_ = part(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshBasicMaterial({ color: 0x0a090c }));
  void_.castShadow = false;
  void_.scale.set(1.04, 1.12, 0.94);
  void_.position.z = -0.01;
  head.add(void_);

  // Carinha luminosa (juiz em vermelho; senão o acento claro ou creme).
  const faceGlow = random() > 0.7
    ? "#ff3b2f"
    : `#${accentColor.toString(16).padStart(6, "0")}`;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.22),
    new THREE.MeshBasicMaterial({
      map: faceTexture(pick(FACES, random), faceGlow),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  face.position.set(0, 0.0, 0.19);
  head.add(face);
  head.position.set(0, 1.42, 0.05);
  head.rotation.x = 0.12; // debruçado sobre a mesa
  group.add(head);

  // Crachá de escritório na túnica — a credencial do tribunal clandestino.
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.16),
    new THREE.MeshBasicMaterial({ map: badgeTexture(), transparent: true, toneMapped: false }),
  );
  badge.position.set(-0.16, 0.72, 0.4);
  badge.rotation.set(0.1, 0.1, -0.04);
  group.add(badge);
  // Cordão do crachá.
  group.add(part(new THREE.TorusGeometry(0.16, 0.008, 5, 14, Math.PI), trim, [-0.16, 0.9, 0.36]));

  // Luvas flutuantes apoiadas na mesa (Rayman).
  const arms = [-1, 1].map((side) => {
    const glove = part(new THREE.SphereGeometry(0.11, 10, 8), cloth, [side * 0.42, 0.95, 0.4]);
    glove.scale.set(1, 0.78, 1.15);
    group.add(glove);
    return glove;
  });

  return { group, head, arms };
}

/**
 * Nobre de La Corte — a mesma silhueta do createNoble (figures.js): manto de
 * veludo cônico, cabeça, cabelo escuro em calota e a GARGANTILHA DE OURO no
 * peito, que é a assinatura do cortesão. Olhos escuros pontuais.
 */
function buildCortesao(random: () => number): Body {
  const group = new THREE.Group();
  const robeColor = pick(COURT_COLORS, random);
  const robe = new THREE.MeshStandardMaterial({
    color: robeColor,
    roughness: 0.92,
    emissive: new THREE.Color(robeColor).multiplyScalar(0.035),
  });
  const gold = new THREE.MeshStandardMaterial({ color: COURT_GOLD, roughness: 0.28, metalness: 0.72 });
  const skinColor = [0xa46f55, 0x6e4939, 0xc19171][Math.floor(random() * 3) % 3];
  const skin = standard(skinColor, 0.9);
  const dark = standard(0x28201b, 0.9);

  // Manto: cone largo na base (mesma proporção do figures.js, reduzida).
  const bodyMesh = part(new THREE.CylinderGeometry(0.29, 0.48, 0.86, 10), robe, [0, 0.43, 0]);
  group.add(bodyMesh);

  // Gargantilha de ouro achatada no colarinho — o detalhe-marca.
  const collar = part(new THREE.TorusGeometry(0.28, 0.037, 8, 18), gold, [0, 0.9, 0.14]);
  collar.scale.set(1, 0.52, 1);
  collar.rotation.x = Math.PI / 2;
  group.add(collar);
  // Medalhão pendurado da gargantilha.
  group.add(part(new THREE.SphereGeometry(0.04, 8, 6), gold, [0, 0.78, 0.24]));

  const head = new THREE.Group();
  const skull = part(new THREE.SphereGeometry(0.23, 14, 10), skin);
  skull.scale.set(0.9, 1.08, 0.88);
  head.add(skull);
  // Cabelo/gorro escuro em calota, achatado (o `dark` do figures.js).
  const cap = part(new THREE.SphereGeometry(0.235, 12, 8), dark);
  cap.scale.set(1.03, 0.55, 1);
  cap.position.set(0, 0.15, 0.03);
  head.add(cap);
  // Chapéu de corte com pena, em metade dos nobres.
  if (random() > 0.5) {
    const brim = part(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 14), dark, [0, 0.18, 0]);
    head.add(brim);
    const crown = part(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 12), robe, [0, 0.27, 0]);
    head.add(crown);
    const feather = part(new THREE.ConeGeometry(0.03, 0.28, 5), gold, [0.14, 0.36, -0.02]);
    feather.rotation.z = -0.5;
    head.add(feather);
  }
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.2),
    new THREE.MeshBasicMaterial({
      map: faceTexture(pick(FACES, random), "#140f0a"),
      transparent: true,
      depthWrite: false,
    }),
  );
  face.position.set(0, 0.0, 0.205);
  head.add(face);
  head.position.set(0, 1.12, 0);
  group.add(head);

  // Mãos pousadas sobre a mesa, mangas do manto.
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(part(new THREE.CapsuleGeometry(0.09, 0.34, 4, 8), robe, [0, -0.17, 0]));
    arm.add(part(new THREE.SphereGeometry(0.1, 9, 7), skin, [0, -0.4, 0.05]));
    arm.position.set(side * 0.42, 0.86, 0.3);
    arm.rotation.x = -0.62;
    arm.rotation.z = side * 0.16;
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

const OPERATOR_VESTS = [0x1c1c1c, 0x24261f, 0x2a2320, 0x1e2a24];

/** Operador de arena (Zero Testemunhas): colete tático, capacete, viseira. */
function buildOperador(random: () => number): Body {
  const group = new THREE.Group();
  const vest = standard(pick(OPERATOR_VESTS, random), 0.8);
  const skin = standard(pick(SKIN_COLORS, random), 0.92);
  const strap = standard(0x0e0e0e, 0.7);
  const red = new THREE.MeshBasicMaterial({ color: 0xee4530, toneMapped: false });

  // Torso: colete de placas, ombros marcados.
  group.add(part(new THREE.CylinderGeometry(0.42, 0.56, 0.98, 8), vest, [0, 0.5, 0]));
  group.add(part(new THREE.BoxGeometry(0.72, 0.34, 0.5), vest, [0, 0.78, 0]));
  // Alças em X no peito + fivela.
  [-1, 1].forEach((side) => {
    const s = part(new THREE.BoxGeometry(0.07, 0.7, 0.04), strap, [side * 0.14, 0.72, 0.28]);
    s.rotation.z = side * 0.28;
    group.add(s);
  });
  group.add(part(new THREE.BoxGeometry(0.14, 0.1, 0.05), red, [0, 0.66, 0.3]));

  const head = new THREE.Group();
  head.add(part(new THREE.SphereGeometry(0.22, 12, 10), skin));
  // Capacete: calota + aba curta.
  const helmet = part(new THREE.SphereGeometry(0.25, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.58), strap);
  helmet.position.y = 0.04;
  head.add(helmet);
  head.add(part(new THREE.BoxGeometry(0.5, 0.03, 0.18), strap, [0, 0.06, 0.18]));
  // Viseira acesa em vermelho — a assinatura da arena.
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.04), red);
  visor.position.set(0, 0.0, 0.21);
  head.add(visor);
  head.position.set(0, 1.12, 0);
  group.add(head);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(part(new THREE.CapsuleGeometry(0.1, 0.36, 4, 8), vest, [0, -0.18, 0]));
    arm.add(part(new THREE.SphereGeometry(0.1, 9, 7), strap, [0, -0.42, 0.05]));
    arm.position.set(side * 0.5, 0.72, 0.28);
    arm.rotation.x = -0.6;
    arm.rotation.z = side * 0.16;
    group.add(arm);
    return arm;
  });

  return { group, head, arms };
}

const CASUAL_HOODIES = [0x2f6b3a, 0xb4472f, 0x276069, 0xc79a1f, 0x3a4a7a];

/** Jogador casual (Minhocas): moletom colorido, gorro, cara de resenha. */
function buildJogador(random: () => number): Body {
  const group = new THREE.Group();
  const hoodie = standard(pick(CASUAL_HOODIES, random), 0.9);
  const skin = standard(pick(SKIN_COLORS, random), 0.92);

  group.add(part(new THREE.CylinderGeometry(0.44, 0.56, 0.96, 10), hoodie, [0, 0.5, 0]));
  // Bolso canguru + cordão do capuz.
  const pocket = part(new THREE.BoxGeometry(0.4, 0.2, 0.05), standard(0x000000, 1), [0, 0.38, 0.47]);
  pocket.castShadow = false;
  group.add(pocket);
  group.add(part(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), standard(0xeeeee0, 0.8), [0.08, 0.78, 0.42]));

  const head = new THREE.Group();
  head.add(part(new THREE.SphereGeometry(0.23, 14, 11), skin));
  // Capuz caído nos ombros atrás.
  const hood = part(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.4), hoodie);
  hood.position.set(0, 0.06, -0.14);
  head.add(hood);
  // Gorro de lã na metade deles, senão cabelo.
  if (random() > 0.5) {
    const beanie = part(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), standard(pick(CASUAL_HOODIES, random), 0.95), [0, 0.06, 0]);
    head.add(beanie);
    head.add(part(new THREE.SphereGeometry(0.05, 8, 6), standard(0xeeeee0, 0.9), [0, 0.28, 0]));
  } else {
    head.add(part(new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), standard(pick(HAIR_COLORS, random), 0.96), [0, 0.05, 0]));
  }
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.2),
    new THREE.MeshBasicMaterial({ map: faceTexture(random() > 0.4 ? "grin" : "calm", "#141008"), transparent: true, depthWrite: false }),
  );
  face.position.set(0, 0.0, 0.205);
  head.add(face);
  head.position.set(0, 1.1, 0);
  group.add(head);

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.add(part(new THREE.CapsuleGeometry(0.1, 0.36, 4, 8), hoodie, [0, -0.18, 0]));
    arm.add(part(new THREE.SphereGeometry(0.1, 9, 7), skin, [0, -0.42, 0.05]));
    arm.position.set(side * 0.5, 0.72, 0.3);
    arm.rotation.x = -0.62;
    arm.rotation.z = side * 0.16;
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
        ? buildCortesao(random)
        : options.family === "operador"
          ? buildOperador(random)
          : options.family === "jogador"
            ? buildJogador(random)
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
