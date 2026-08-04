import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { classifyViewport } from "@a-mesa/tabletop-core/viewport";
import { clampAboveTable, quadraticBezier } from "@a-mesa/tabletop-core/physics";
import { SUIT_SYMBOL, type PlayingCard } from "@/lib/cards";
import {
  CasinoGuest,
  type CasinoAppearance,
  type CasinoGesture,
} from "@/lib/three/casinoGuest";

export type { CasinoAppearance, CasinoJacket } from "@/lib/three/casinoGuest";

export type CasinoMode = "lobby" | "blackjack" | "poker";
export type CasinoActorId = "self" | "maya" | "ruby" | "marlow";
export type CasinoThrownProp = "chip" | "card" | "dice";

export interface CasinoSceneEvent {
  id: number;
  kind: "chat" | "emoji" | "throw" | "gesture";
  sourceId: CasinoActorId;
  targetId?: CasinoActorId;
  value: string;
}

export interface CasinoTableView {
  mode: CasinoMode;
  focus?: "blackjack" | "poker" | "avatar";
  phase?: string;
  playerCards?: PlayingCard[];
  houseCards?: Array<PlayingCard | null>;
  communityCards?: PlayingCard[];
  hideHouseHole?: boolean;
  chips?: number;
  houseChips?: number;
  pot?: number;
  bet?: number;
  outcome?: string | null;
  round?: number;
}

export interface CasinoRoomOptions {
  view: CasinoTableView;
  appearance?: CasinoAppearance;
  playerName?: string;
  leaned?: boolean;
}

type CasinoCameraAct =
  | CasinoMode
  | "blackjack-hand"
  | "poker-board"
  | "dealer-close"
  | "table-result"
  | "avatar-preview";

interface ObjectFlight {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  control: THREE.Vector3;
  end: THREE.Vector3;
  startedAt: number;
  duration: number;
  onComplete?: () => void;
}

interface SpeechBubble {
  mesh: THREE.Mesh;
  texture: THREE.Texture;
  startedAt: number;
  duration: number;
}

const COLOR = {
  void: 0x030605,
  wall: 0x080d0b,
  ink: 0x111411,
  paper: 0xf3ead7,
  gold: 0xd9ae58,
  brass: 0x8f672d,
  wood: 0x2c160e,
  felt: 0x0d4a34,
  poker: 0x4b1e2c,
  red: 0xc8443d,
};

const TABLE_SURFACE_Y = 1.085;

interface CameraFrame {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

// O plano sentado deixa uma margem real em torno do tampo: personagens,
// letreiro e HUD continuam no quadro sem transformar a mesa num close cortado.
const CAMERA: Record<CasinoCameraAct, CameraFrame> = {
  lobby: { position: [0, 4.7, 8.35], target: [0, 0.9, -0.2], fov: 47 },
  blackjack: { position: [0, 3.55, 6.35], target: [0, 1.08, -0.48], fov: 50 },
  poker: { position: [0, 3.68, 6.55], target: [0, 1.06, -0.4], fov: 50 },
  "blackjack-hand": { position: [0, 2.18, 3.35], target: [0, 1.04, 0.7], fov: 42 },
  "poker-board": { position: [0, 2.72, 3.25], target: [0, 1.04, -0.05], fov: 42 },
  "dealer-close": { position: [1.45, 2.02, -0.02], target: [0, 1.36, -2.92], fov: 41 },
  "table-result": { position: [0, 3.75, 4.85], target: [0, 0.9, -0.12], fov: 45 },
  "avatar-preview": { position: [0.2, 2.55, 8.15], target: [4.18, 0.95, 2.35], fov: 45 },
};

// Composição própria por formato, seguindo o contrato novo do motor da Corte:
// portrait muda o plano; celular deitado/tela baixa também merece uma classe.
const PORTRAIT_CAMERA: Partial<Record<CasinoCameraAct, CameraFrame>> = {
  lobby: { position: [0, 5.8, 10.1], target: [0, 1.05, -0.25], fov: 54 },
  blackjack: { position: [0, 4.15, 6.55], target: [0, 0.9, -0.28], fov: 58 },
  poker: { position: [0, 4.35, 6.8], target: [0, 0.92, -0.2], fov: 58 },
  "blackjack-hand": { position: [0, 3.65, 5.4], target: [0, 1.04, 0.58], fov: 54 },
  "poker-board": { position: [0, 4.05, 5.6], target: [0, 1.04, -0.02], fov: 54 },
  "table-result": { position: [0, 4.9, 6.9], target: [0, 0.95, -0.12], fov: 55 },
};

const COMPACT_LANDSCAPE_CAMERA: Partial<Record<CasinoCameraAct, CameraFrame>> = {
  lobby: { position: [0, 5.0, 9.2], target: [0, 1.15, -0.3], fov: 52 },
  blackjack: { position: [0, 3.9, 6.85], target: [0, 1.08, -0.48], fov: 54 },
  poker: { position: [0, 4.02, 7.05], target: [0, 1.08, -0.4], fov: 54 },
  "blackjack-hand": { position: [0, 3.15, 4.85], target: [0, 1.08, 0.62], fov: 49 },
  "poker-board": { position: [0, 3.4, 5.0], target: [0, 1.05, -0.02], fov: 49 },
  "table-result": { position: [0, 4.35, 6.1], target: [0, 1, -0.15], fov: 51 },
};

function canvasTexture(
  width: number,
  height: number,
  paint: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  { smooth = false } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  paint(context, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (smooth) {
    // Cartas e texto que precisam ser lidos: mipmaps + anisotropia.
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
  } else {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
  }
  return texture;
}

function fontFamily(): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
  return value || "Arial Black, sans-serif";
}

function makeSignTexture(title: string, eyebrow: string, tone = "#d9ae58"): THREE.CanvasTexture {
  return canvasTexture(512, 230, (context, width, height) => {
    context.fillStyle = "#090c0a";
    context.fillRect(0, 0, width, height);
    context.strokeStyle = tone;
    context.lineWidth = 10;
    context.strokeRect(10, 10, width - 20, height - 20);
    context.fillStyle = tone;
    context.font = `700 26px ${fontFamily()}`;
    context.textAlign = "center";
    context.fillText(eyebrow.toUpperCase(), width / 2, 54);
    context.fillStyle = "#f3ead7";
    context.font = `700 58px ${fontFamily()}`;
    context.fillText(title.toUpperCase(), width / 2, 130);
    context.fillStyle = "rgba(243,234,215,.55)";
    context.font = `700 19px ${fontFamily()}`;
    context.fillText("UMA CASA D'A MESA", width / 2, height - 35);
  });
}

function makeCardTexture(card: PlayingCard | null, hidden = false): THREE.CanvasTexture {
  // 512×712 com filtro suave: o dobro da resolução antiga, com índice e
  // naipe grandes no canto — legível da cadeira, sem apertar zoom.
  return canvasTexture(
    512,
    712,
    (context, width, height) => {
      if (hidden || !card) {
        context.fillStyle = "#101814";
        context.fillRect(0, 0, width, height);
        context.strokeStyle = "#d9ae58";
        context.lineWidth = 22;
        context.strokeRect(24, 24, width - 48, height - 48);
        context.strokeStyle = "rgba(217,174,88,.42)";
        context.lineWidth = 8;
        for (let line = -height; line < width + height; line += 56) {
          context.beginPath();
          context.moveTo(line, 0);
          context.lineTo(line - height, height);
          context.stroke();
        }
        context.fillStyle = "#d9ae58";
        context.font = `700 108px ${fontFamily()}`;
        context.textAlign = "center";
        context.fillText("C.", width / 2, height / 2 + 36);
        return;
      }

      const red = card.suit === "hearts" || card.suit === "diamonds";
      const color = red ? "#a8232a" : "#141410";
      context.fillStyle = "#f7f1e2";
      context.fillRect(0, 0, width, height);
      context.strokeStyle = "#cdbf9f";
      context.lineWidth = 14;
      context.strokeRect(12, 12, width - 24, height - 24);
      context.fillStyle = color;
      context.font = `700 148px Georgia, serif`;
      context.textAlign = "left";
      context.fillText(card.rank, 40, 152);
      context.font = "132px Georgia, serif";
      context.fillText(SUIT_SYMBOL[card.suit], 44, 286);
      context.textAlign = "center";
      context.font = "260px Georgia, serif";
      context.fillText(SUIT_SYMBOL[card.suit], width / 2, height / 2 + 116);
      context.save();
      context.translate(width, height);
      context.rotate(Math.PI);
      context.textAlign = "left";
      context.font = `700 148px Georgia, serif`;
      context.fillText(card.rank, 40, 152);
      context.restore();
    },
    { smooth: true },
  );
}

function disposeMaterial(material: THREE.Material): void {
  const withMap = material as THREE.Material & { map?: THREE.Texture | null };
  withMap.map?.dispose();
  material.dispose();
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    if (object instanceof THREE.Mesh) object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(disposeMaterial);
  });
}

function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  color: number,
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.04 }),
  );
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export class CasinoRoom3D {
  private readonly canvas: HTMLCanvasElement;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 45);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly table = new THREE.Group();
  private readonly dynamic = new THREE.Group();
  private readonly effects = new THREE.Group();
  private readonly avatars = new THREE.Group();
  private readonly feltMaterial = new THREE.MeshStandardMaterial({ color: COLOR.felt, roughness: 0.98 });
  private wallSign: THREE.Mesh | null = null;
  private readonly lampLight: THREE.PointLight;
  private readonly accentLight: THREE.SpotLight;
  private animationFrame = 0;
  private disposed = false;
  private lastTime = performance.now();
  private viewKey = "";
  private lastView: CasinoTableView | null = null;
  private shake = 0;
  private readonly shakeOffset = new THREE.Vector3();
  private objectFlights: ObjectFlight[] = [];
  private speechBubbles: SpeechBubble[] = [];
  private readonly guests = new Map<CasinoActorId, CasinoGuest>();
  private readonly povAnchor = new THREE.Vector3();
  private readonly povDirection = new THREE.Vector3();
  private readonly cameraTimers = new Set<ReturnType<typeof setTimeout>>();
  private povLean = 0;
  private nextAmbientGestureAt = 0;
  private activeCameraAct: CasinoCameraAct = "lobby";
  private appearance: CasinoAppearance;
  private playerName: string;
  private mode: CasinoMode;

  constructor(canvas: HTMLCanvasElement, options: CasinoRoomOptions) {
    this.canvas = canvas;
    this.mode = options.view.mode;
    this.appearance = options.appearance ?? {
      jacket: "ink",
      hat: "fedora",
      shirt: "ivory",
      face: "calm",
      accessory: "bowtie",
      skin: "warm",
    };
    this.playerName = options.playerName?.trim().slice(0, 14) || "VOCÊ";
    this.scene.background = new THREE.Color(COLOR.void);
    this.scene.fog = new THREE.FogExp2(COLOR.void, 0.062);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.93;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.4;
    this.controls.maxDistance = 10.5;
    this.controls.minPolarAngle = 0.56;
    this.controls.maxPolarAngle = 1.38;
    this.controls.rotateSpeed = 0.32;
    canvas.addEventListener("wheel", this.handleLeanWheel, { passive: false });

    this.scene.add(this.table, this.dynamic, this.effects, this.avatars);
    this.buildRoom();
    this.buildTable();
    this.rebuildAvatars();

    this.lampLight = new THREE.PointLight(0xffdfaa, 62, 13, 1.7);
    this.lampLight.position.set(0, 5.05, 0);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(512, 512);
    this.scene.add(this.lampLight);

    this.accentLight = new THREE.SpotLight(COLOR.gold, 24, 16, Math.PI / 7, 0.65, 1.4);
    this.accentLight.position.set(-4.8, 4.1, 3.8);
    this.accentLight.target.position.set(0, 0.6, 0);
    this.scene.add(this.accentLight, this.accentLight.target);

    const ambient = new THREE.HemisphereLight(0x8ca897, 0x090706, 0.62);
    this.scene.add(ambient);
    this.applyCamera(this.mode);
    this.setView(options.view);
    this.resize();
    if (options.leaned) this.setLeaned(true);
    this.tick();
  }

  private buildRoom(): void {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 34),
      new THREE.MeshStandardMaterial({ color: 0x080a08, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 10),
      new THREE.MeshStandardMaterial({ color: COLOR.wall, roughness: 1 }),
    );
    wall.position.set(0, 4.7, -7.2);
    this.scene.add(wall);
    for (let x = -8; x <= 8; x += 2) addBox(this.scene, [0.035, 7.5, 0.04], [x, 3.7, -7.12], 0x111713);

    const signTexture = makeSignTexture("CASSINO 21", "SALÃO PRIVADO");
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.05),
      new THREE.MeshBasicMaterial({ map: signTexture }),
    );
    // A placa fica abaixo da faixa do header em desktop e também sobrevive a
    // telas baixas; antes o título era cortado no topo do quadro.
    sign.position.set(0, 3.55, -7.02);
    sign.visible = this.mode === "lobby";
    this.wallSign = sign;
    this.scene.add(sign);

    // Painéis, arandelas e molduras dão profundidade ao salão sem competir
    // com a leitura da mesa.
    for (const side of [-1, 1]) {
      addBox(this.scene, [3.4, 2.25, 0.09], [side * 5.55, 3.35, -7.04], 0x111813);
      addBox(this.scene, [0.12, 2.45, 0.12], [side * 3.7, 3.35, -6.96], COLOR.brass);
      const sconce = new THREE.PointLight(0xffb86b, 13, 5.5, 1.8);
      sconce.position.set(side * 4.15, 3.75, -6.45);
      this.scene.add(sconce);
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd59a }),
      );
      globe.position.copy(sconce.position);
      this.scene.add(globe);
    }

    addBox(this.scene, [0.035, 2.1, 0.035], [0, 6.25, 0], 0x28221a);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(1.02, 0.67, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x171713, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    shade.position.y = 5.4;
    this.scene.add(shade);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8 }),
    );
    bulb.position.y = 5.06;
    this.scene.add(bulb);
  }

  private buildTable(): void {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.46, 3.58, 0.34, 32),
      new THREE.MeshStandardMaterial({ color: COLOR.wood, roughness: 0.75 }),
    );
    base.scale.z = 0.62;
    base.position.y = 0.72;
    base.castShadow = true;
    base.receiveShadow = true;
    this.table.add(base);

    const felt = new THREE.Mesh(new THREE.CylinderGeometry(3.21, 3.21, 0.08, 48), this.feltMaterial);
    felt.scale.z = 0.62;
    felt.position.y = 0.92;
    felt.receiveShadow = true;
    this.table.add(felt);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(3.34, 0.09, 7, 64),
      new THREE.MeshStandardMaterial({ color: COLOR.brass, roughness: 0.44, metalness: 0.58 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.y = 0.62;
    rim.position.y = 0.99;
    rim.castShadow = true;
    this.table.add(rim);

    const inlay = new THREE.Mesh(
      new THREE.TorusGeometry(3.08, 0.026, 6, 64),
      new THREE.MeshStandardMaterial({ color: 0xd9ae58, roughness: 0.48, metalness: 0.5 }),
    );
    inlay.rotation.x = Math.PI / 2;
    inlay.scale.y = 0.62;
    inlay.position.y = 1.015;
    this.table.add(inlay);

    // Porta-copos embutidos ficam fora da área das cartas.
    for (const x of [-2.55, 2.55]) {
      const cup = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.035, 7, 22),
        new THREE.MeshStandardMaterial({ color: COLOR.brass, roughness: 0.38, metalness: 0.62 }),
      );
      cup.rotation.x = Math.PI / 2;
      cup.position.set(x, 1.02, 0.68);
      this.table.add(cup);
    }

    [-1.9, 1.9].forEach((x) => addBox(this.table, [0.58, 0.72, 0.58], [x, 0.31, 0], COLOR.wood));
    const deckBox = addBox(this.table, [0.72, 0.18, 1.02], [2.52, 1.08, -0.2], COLOR.ink, [0, 0.2, 0]);
    deckBox.userData.deck = true;
  }

  private rebuildAvatars(): void {
    disposeTree(this.avatars);
    this.avatars.clear();
    this.guests.clear();

    const addGuest = (
      id: CasinoActorId,
      name: string,
      role: string,
      appearance: CasinoAppearance,
      position: [number, number, number],
      rotationY: number,
      scale = 1,
    ) => {
      const guest = new CasinoGuest({ id, name, role, appearance });
      guest.group.position.set(...position);
      guest.group.rotation.y = rotationY;
      guest.group.scale.setScalar(scale);
      this.guests.set(id, guest);
      this.avatars.add(guest.group);
      return guest;
    };

    addGuest("maya", "MAYA", "CRUPIÊ", {
      jacket: "wine",
      hat: "visor",
      shirt: "black",
      face: "sharp",
      accessory: "bowtie",
      skin: "warm",
    }, [0, 0.34, -2.92], 0, 1.02);

    addGuest("ruby", "RUBY", "ALTA MESA", {
      jacket: "emerald",
      hat: "bowler",
      shirt: "ivory",
      face: "grin",
      accessory: "carnation",
      skin: "deep",
    }, [-4.25, 0.28, -0.42], Math.PI / 2.48, 1);

    addGuest("marlow", "MARLOW", "BLEFADOR", {
      jacket: "ivory",
      hat: "fedora",
      shirt: "ruby",
      face: "sleepy",
      accessory: "pocketwatch",
      skin: "light",
    }, [4.25, 0.28, -0.42], -Math.PI / 2.48, 1);

    const self = addGuest(
      "self",
      this.playerName,
      "SEU LUGAR",
      this.appearance,
      [3.55, 0.24, 2.3],
      -Math.PI * 0.72,
      0.92,
    );
    self.group.visible = this.mode === "lobby";
    self.group.userData.selfPreview = true;
    if (this.activeCameraAct === "avatar-preview") {
      this.guests.forEach((guest, id) => { guest.group.visible = id === "self"; });
    }
  }

  private layoutGuestsForViewport(mode: "landscape" | "portrait" | "compact-landscape"): void {
    const maya = this.guests.get("maya")?.group;
    const ruby = this.guests.get("ruby")?.group;
    const marlow = this.guests.get("marlow")?.group;
    const self = this.guests.get("self")?.group;
    if (!maya || !ruby || !marlow) return;

    maya.position.set(0, mode === "portrait" ? 0.2 : 0.34, mode === "portrait" ? -3.35 : mode === "compact-landscape" ? -2.78 : -2.92);
    maya.rotation.y = 0;
    maya.scale.setScalar(mode === "landscape" ? 1.06 : mode === "portrait" ? 0.98 : 0.94);

    // O salão tem quatro personagens e uma coluna editorial à esquerda. Ele
    // usa uma ferradura própria: convidados atrás do trilho, personagem do
    // jogador à direita e nenhum corpo atravessando o texto de apresentação.
    if (this.mode === "lobby") {
      if (mode === "portrait") {
        ruby.position.set(-1.48, 0.2, -3.08);
        ruby.rotation.y = 0.24;
        ruby.scale.setScalar(0.84);
        marlow.position.set(1.48, 0.2, -3.08);
        marlow.rotation.y = -0.24;
        marlow.scale.setScalar(0.84);
        self?.position.set(1.95, 0.18, 1.35);
        self?.scale.setScalar(0.74);
      } else if (mode === "compact-landscape") {
        ruby.position.set(-2.35, 0.22, -2.05);
        ruby.rotation.y = 0.34;
        ruby.scale.setScalar(0.84);
        marlow.position.set(2.35, 0.22, -2.05);
        marlow.rotation.y = -0.34;
        marlow.scale.setScalar(0.84);
        self?.position.set(3.2, 0.18, 1.15);
        self?.scale.setScalar(0.78);
      } else {
        ruby.position.set(-2.9, 0.27, -1.55);
        ruby.rotation.y = 0.48;
        ruby.scale.setScalar(0.94);
        marlow.position.set(2.65, 0.27, -1.7);
        marlow.rotation.y = -0.46;
        marlow.scale.setScalar(0.94);
        self?.position.set(4.05, 0.2, 1.45);
        self?.scale.setScalar(0.82);
      }
      if (self) self.rotation.y = -Math.PI * 0.72;
      return;
    }

    if (mode === "portrait") {
      // Em pé, os assentos laterais viram uma composição de fundo: continuam
      // sendo pessoas distintas, mas não desaparecem fora do eixo estreito.
      ruby.position.set(-1.72, 0.2, -3.18);
      ruby.rotation.y = 0.28;
      ruby.scale.setScalar(0.9);
      marlow.position.set(1.72, 0.2, -3.18);
      marlow.rotation.y = -0.28;
      marlow.scale.setScalar(0.9);
    } else if (mode === "compact-landscape") {
      // Em tela baixa, os assentos laterais precisam avançar: no raio normal
      // ficavam escondidos atrás dos readouts e pareciam ter sumido da mesa.
      ruby.position.set(-2.8, 0.24, -2.35);
      ruby.rotation.y = 0.38;
      ruby.scale.setScalar(0.88);
      marlow.position.set(2.8, 0.24, -2.35);
      marlow.rotation.y = -0.38;
      marlow.scale.setScalar(0.88);
    } else {
      ruby.position.set(-4.25, 0.28, -0.42);
      ruby.rotation.y = Math.PI / 2.48;
      ruby.scale.setScalar(1.04);
      marlow.position.set(4.25, 0.28, -0.42);
      marlow.rotation.y = -Math.PI / 2.48;
      marlow.scale.setScalar(1.04);
    }
  }

  private applyCamera(act: CasinoCameraAct): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const viewportMode = classifyViewport(width, height);
    const portrait = viewportMode === "portrait";
    const compactLandscape = viewportMode === "compact-landscape";
    this.layoutGuestsForViewport(viewportMode);
    const config = portrait
      ? PORTRAIT_CAMERA[act] ?? CAMERA[act]
      : compactLandscape
        ? COMPACT_LANDSCAPE_CAMERA[act] ?? CAMERA[act]
        : CAMERA[act];
    this.activeCameraAct = act;
    const seatedPov = act === "blackjack" || act === "poker";
    const position = new THREE.Vector3(...config.position);
    this.camera.fov = config.fov;
    this.camera.position.copy(position);
    this.camera.updateProjectionMatrix();
    this.controls.target.set(...config.target);
    this.controls.enablePan = false;
    // Zoom liberado em todo ato de órbita; na cadeira o zoom vira o
    // "debruçar" do handleLeanWheel (a órbita continua só girando o olhar).
    this.controls.enableZoom = !seatedPov;
    this.controls.minDistance = act === "lobby" ? 4.4 : 2.6;
    this.controls.maxDistance = 10.5;
    this.controls.rotateSpeed = seatedPov ? 0.34 : 0.5;
    this.controls.minAzimuthAngle = seatedPov ? -1.18 : -Infinity;
    this.controls.maxAzimuthAngle = seatedPov ? 1.18 : Infinity;
    this.controls.minPolarAngle = seatedPov ? 0.72 : 0.5;
    this.controls.maxPolarAngle = seatedPov ? 1.76 : 1.45;
    this.controls.update();
    this.povLean = 0;
    if (seatedPov) {
      this.povAnchor.copy(this.camera.position);
      this.lockPovToChair();
    }
  }

  /**
   * Converte a órbita em direção do olhar sem tirar o jogador da cadeira.
   * `povLean` desloca o corpo na direção do olhar — o zoom do assento.
   */
  private lockPovToChair(): void {
    const distance = Math.max(1, this.camera.position.distanceTo(this.controls.target));
    this.povDirection.subVectors(this.controls.target, this.camera.position).normalize();
    this.camera.position
      .copy(this.povAnchor)
      .addScaledVector(this.povDirection, this.povLean);
    this.controls.target
      .copy(this.camera.position)
      .addScaledVector(this.povDirection, distance);
    this.camera.lookAt(this.controls.target);
  }

  /** Roda do mouse na cadeira: debruça sobre a mesa ou recosta na cadeira. */
  private handleLeanWheel = (event: WheelEvent): void => {
    if (this.activeCameraAct !== "blackjack" && this.activeCameraAct !== "poker") return;
    event.preventDefault();
    this.povLean = THREE.MathUtils.clamp(
      this.povLean - event.deltaY * 0.0016,
      -0.55,
      1.15,
    );
    this.lockPovToChair();
  };

  /** Alternativa explícita à roda do mouse — essencial em touch e trackpads. */
  setLeaned(leaned: boolean): void {
    if (this.activeCameraAct !== "blackjack" && this.activeCameraAct !== "poker") return;
    this.povLean = leaned ? 0.92 : 0;
    this.lockPovToChair();
  }

  /** Corte seco + impacto, seguindo o teatro atual do SEM PERDÃO. */
  private cutTo(act: CasinoCameraAct, force = 0.08): void {
    this.applyCamera(act);
    this.tremor(force);
  }

  private returnToSeat(delay = 760): void {
    const timer = setTimeout(() => {
      this.cameraTimers.delete(timer);
      if (!this.disposed && this.mode !== "lobby") this.cutTo(this.mode, 0.025);
    }, delay);
    this.cameraTimers.add(timer);
  }

  private scheduleCut(act: CasinoCameraAct, delay: number, force = 0.05): void {
    const timer = setTimeout(() => {
      this.cameraTimers.delete(timer);
      if (!this.disposed) this.cutTo(act, force);
    }, delay);
    this.cameraTimers.add(timer);
  }

  tremor(force = 0.1): void {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    this.shake = Math.max(this.shake, force);
  }

  setMode(mode: CasinoMode): void {
    if (this.mode === mode) {
      if (this.wallSign) this.wallSign.visible = mode === "lobby";
      return;
    }
    this.mode = mode;
    if (this.wallSign) this.wallSign.visible = mode === "lobby";
    this.applyCamera(mode);
    this.guests.forEach((guest, id) => {
      guest.group.visible = id === "self" ? mode === "lobby" : true;
    });
    this.feltMaterial.color.setHex(mode === "poker" ? COLOR.poker : COLOR.felt);
  }

  setAppearance(appearance: CasinoAppearance): void {
    if (JSON.stringify(this.appearance) === JSON.stringify(appearance)) return;
    this.appearance = appearance;
    this.rebuildAvatars();
  }

  setPlayerProfile(name: string, appearance: CasinoAppearance): void {
    const normalizedName = name.trim().slice(0, 14) || "VOCÊ";
    if (
      this.playerName === normalizedName
      && JSON.stringify(this.appearance) === JSON.stringify(appearance)
    ) return;
    this.playerName = normalizedName;
    this.appearance = appearance;
    this.rebuildAvatars();
  }

  private addCard(
    card: PlayingCard | null,
    hidden: boolean,
    position: [number, number, number],
    rotation = 0,
    dealIndex = 0,
  ): void {
    const texture = makeCardTexture(card, hidden);
    const edge = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 0.8 });
    const front = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82 });
    const back = new THREE.MeshStandardMaterial({ color: 0x0d1a14, roughness: 0.9 });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.96, 0.035),
      [edge, edge, edge, edge, front, back],
    );
    mesh.rotation.set(-Math.PI / 2, 0, rotation);
    mesh.position.set(2.55, 1.45, -0.2);
    mesh.castShadow = true;
    mesh.userData.target = new THREE.Vector3(...position);
    mesh.userData.dealFrom = mesh.position.clone();
    mesh.userData.dealStart = performance.now() / 1000 + dealIndex * 0.055;
    mesh.userData.dealDuration = 0.28;
    this.dynamic.add(mesh);
  }

  private addChipStack(x: number, z: number, count: number, color = 0xa53239): void {
    const shown = Math.max(1, Math.min(7, Math.ceil(count / 35)));
    for (let index = 0; index < shown; index += 1) {
      const chip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.045, 20),
        new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.08 }),
      );
      chip.position.set(x + (index % 2) * 0.08, 1.04 + index * 0.043, z);
      chip.rotation.y = index * 0.72;
      chip.castShadow = true;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.018, 5, 18),
        new THREE.MeshStandardMaterial({ color: index % 2 ? COLOR.paper : COLOR.gold, roughness: 0.5 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(chip.position);
      ring.position.y += 0.024;
      this.dynamic.add(chip, ring);
    }
  }

  private launchChip(
    from: [number, number, number],
    to: [number, number, number],
    color: number,
    delay = 0,
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.055, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.12 }),
    );
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const control = start.clone().lerp(end, 0.5);
    control.y += 1.05;
    mesh.position.copy(start);
    mesh.rotation.z = Math.PI / 2;
    mesh.castShadow = true;
    this.effects.add(mesh);
    this.objectFlights.push({
      mesh,
      start,
      control,
      end,
      startedAt: performance.now() / 1000 + delay,
      duration: 0.42,
    });
  }

  private throwChips(
    from: [number, number, number],
    to: [number, number, number],
    color: number,
  ): void {
    for (let index = 0; index < 3; index += 1) {
      this.launchChip(
        [from[0] + index * 0.07, from[1], from[2]],
        [to[0] + (index - 1) * 0.12, to[1], to[2]],
        color,
        index * 0.055,
      );
    }
  }

  private actorPoint(actorId: CasinoActorId, hand = false): THREE.Vector3 {
    if (actorId === "self" && this.mode !== "lobby") {
      return hand
        ? new THREE.Vector3(-0.58, 1.18, 4.55)
        : new THREE.Vector3(0, 1.62, 4.72);
    }
    this.scene.updateMatrixWorld(true);
    const guest = this.guests.get(actorId);
    if (!guest) return new THREE.Vector3(0, 1.2, 0);
    return hand ? guest.handWorldPosition() : guest.headWorldPosition();
  }

  private bubbleTexture(text: string, tone: number): THREE.CanvasTexture {
    return canvasTexture(512, 240, (context, width, height) => {
      context.fillStyle = "rgba(8,11,9,.94)";
      context.fillRect(14, 14, width - 28, height - 42);
      context.strokeStyle = `#${tone.toString(16).padStart(6, "0")}`;
      context.lineWidth = 9;
      context.strokeRect(14, 14, width - 28, height - 42);
      context.fillStyle = "#f3ead7";
      context.font = `700 35px ${fontFamily()}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      const words = text.trim().split(/\s+/).slice(0, 16);
      const lines: string[] = [];
      let line = "";
      for (const word of words) {
        const probe = line ? `${line} ${word}` : word;
        if (context.measureText(probe).width > width - 80 && line) {
          lines.push(line);
          line = word;
        } else {
          line = probe;
        }
      }
      if (line) lines.push(line);
      lines.slice(0, 3).forEach((value, index) => {
        context.fillText(value, width / 2, 77 + index * 44);
      });
      context.fillStyle = `#${tone.toString(16).padStart(6, "0")}`;
      context.beginPath();
      context.moveTo(width / 2 - 20, height - 28);
      context.lineTo(width / 2 + 20, height - 28);
      context.lineTo(width / 2, height - 2);
      context.closePath();
      context.fill();
    });
  }

  private showSpeech(actorId: CasinoActorId, text: string, duration = 2.5): void {
    const clean = text.replace(/\s+/g, " ").trim().slice(0, 90);
    if (!clean || (actorId === "self" && this.mode !== "lobby")) return;
    while (this.speechBubbles.length >= 5) {
      const old = this.speechBubbles.shift();
      if (!old) break;
      this.effects.remove(old.mesh);
      old.mesh.geometry.dispose();
      disposeMaterial(old.mesh.material as THREE.Material);
    }
    const tone = actorId === "maya" ? COLOR.gold : actorId === "ruby" ? 0x4fa37f : actorId === "marlow" ? COLOR.red : COLOR.paper;
    const texture = this.bubbleTexture(clean, tone);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    const bubble = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.87), material);
    bubble.position.copy(this.actorPoint(actorId)).add(new THREE.Vector3(0, 0.25, 0));
    bubble.quaternion.copy(this.camera.quaternion);
    bubble.renderOrder = 30;
    this.effects.add(bubble);
    this.speechBubbles.push({
      mesh: bubble,
      texture,
      startedAt: performance.now() / 1000,
      duration,
    });
  }

  private createThrownProp(prop: CasinoThrownProp): THREE.Mesh {
    if (prop === "card") {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.48, 0.025),
        new THREE.MeshStandardMaterial({ color: 0xf3ead7, roughness: 0.75 }),
      );
      card.castShadow = true;
      return card;
    }
    if (prop === "dice") {
      const dice = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.25, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xe6dcc7, roughness: 0.72 }),
      );
      dice.castShadow = true;
      return dice;
    }
    const chip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.055, 12),
      new THREE.MeshStandardMaterial({ color: COLOR.gold, roughness: 0.48, metalness: 0.12 }),
    );
    chip.rotation.z = Math.PI / 2;
    chip.castShadow = true;
    return chip;
  }

  private throwProp(sourceId: CasinoActorId, targetId: CasinoActorId, prop: CasinoThrownProp): void {
    if (this.objectFlights.length >= 12) {
      const old = this.objectFlights.shift();
      if (old) {
        this.effects.remove(old.mesh);
        disposeTree(old.mesh);
      }
    }
    const object = this.createThrownProp(prop);
    const start = this.actorPoint(sourceId, true);
    const end = this.actorPoint(targetId);
    const control = start.clone().lerp(end, 0.5);
    control.y += 1.65;
    object.position.copy(start);
    this.effects.add(object);
    this.objectFlights.push({
      mesh: object,
      start,
      control,
      end,
      startedAt: performance.now() / 1000,
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.42 : 0.72,
      onComplete: () => {
        if (targetId === "self") this.tremor(prop === "chip" ? 0.09 : 0.15);
        this.guests.get(targetId)?.act("hit");
      },
    });
    this.guests.get(sourceId)?.act("celebrate");
  }

  applySceneEvent(event: CasinoSceneEvent): void {
    const actor = this.guests.get(event.sourceId);
    if (event.kind === "chat") {
      this.showSpeech(event.sourceId, event.value);
      actor?.setExpression("suspicious");
      return;
    }
    if (event.kind === "emoji") {
      this.showSpeech(event.sourceId, event.value, 1.75);
      actor?.react(event.value);
      return;
    }
    if (event.kind === "gesture") {
      actor?.act(event.value as CasinoGesture);
      return;
    }
    if (event.kind === "throw" && event.targetId) {
      this.throwProp(event.sourceId, event.targetId, event.value as CasinoThrownProp);
    }
  }

  private playStateTransition(previous: CasinoTableView | null, view: CasinoTableView): void {
    if (!previous || previous.mode !== view.mode || view.mode === "lobby") return;

    if (view.mode === "blackjack") {
      const betRaised = (view.bet ?? 0) > (previous.bet ?? 0);
      const cardsDealt = (view.playerCards?.length ?? 0) > (previous.playerCards?.length ?? 0);
      if (betRaised) {
        this.throwChips([-2.25, 1.2, 1.42], [0, 1.18, 0.58], COLOR.gold);
        this.guests.get("maya")?.act("deal");
        this.guests.get("ruby")?.act("tap");
      }
      if (view.outcome && view.outcome !== previous.outcome) {
        const playerWon = view.outcome === "win" || view.outcome === "blackjack";
        this.throwChips(
          [0, 1.2, 0.58],
          playerWon ? [-2.25, 1.22, 1.42] : [0, 1.25, -1.75],
          playerWon ? COLOR.gold : COLOR.red,
        );
        if (playerWon) {
          this.guests.get("ruby")?.act("applaud");
          this.guests.get("marlow")?.act("toast");
          this.guests.get("maya")?.setExpression("smile");
        } else if (view.outcome === "push") {
          this.guests.get("maya")?.act("tap");
          this.guests.get("ruby")?.setExpression("suspicious");
        } else {
          this.guests.get("maya")?.act("celebrate");
          this.guests.get("marlow")?.act("laugh");
          this.tremor(0.18);
        }
        this.cutTo(playerWon ? "table-result" : "dealer-close", 0.15);
        return;
      }
      if ((view.round ?? 0) !== (previous.round ?? 0)) {
        this.cutTo("blackjack", 0.045);
        return;
      }
      if (betRaised && cardsDealt) {
        this.cutTo("dealer-close", 0.05);
        this.scheduleCut("blackjack-hand", 340, 0.07);
        this.returnToSeat(1120);
        return;
      }
      if (cardsDealt) {
        this.cutTo("blackjack-hand", 0.065);
        this.guests.get("maya")?.act("deal");
        this.returnToSeat(820);
      }
      return;
    }

    if ((view.pot ?? 0) > (previous.pot ?? 0)) {
      this.throwChips([0, 1.18, 1.62], [0, 1.18, 0.58], COLOR.red);
      this.guests.get("marlow")?.act("tap");
    }
    if (view.outcome && view.outcome !== previous.outcome) {
      const playerWon = view.outcome === "win";
      this.throwChips(
        [0, 1.2, 0.58],
        playerWon ? [-2.25, 1.22, 1.42] : [2.1, 1.22, -1.18],
        playerWon ? COLOR.gold : COLOR.ink,
      );
      if (playerWon) {
        this.guests.get("ruby")?.act("applaud");
        this.guests.get("maya")?.setExpression("smile");
      } else if (view.outcome === "push") {
        this.guests.get("maya")?.act("tap");
      } else {
        this.guests.get("marlow")?.act("toast");
        this.guests.get("ruby")?.act("laugh");
      }
      this.cutTo(playerWon || view.outcome === "push" ? "table-result" : "dealer-close", 0.15);
      return;
    }
    if ((view.round ?? 0) !== (previous.round ?? 0)) {
      this.cutTo("poker", 0.045);
      return;
    }
    if ((view.communityCards?.length ?? 0) > (previous.communityCards?.length ?? 0)) {
      this.cutTo("poker-board", 0.085);
      this.guests.get("maya")?.act("deal");
      this.returnToSeat(940);
    }
  }

  private addTableSign(title: string, eyebrow: string, x: number, color: string): void {
    const texture = makeSignTexture(title, eyebrow, color);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.78, 0.96, 0.035),
      [
        new THREE.MeshStandardMaterial({ color: COLOR.brass }),
        new THREE.MeshStandardMaterial({ color: COLOR.brass }),
        new THREE.MeshStandardMaterial({ color: COLOR.brass }),
        new THREE.MeshStandardMaterial({ color: COLOR.brass }),
        new THREE.MeshBasicMaterial({ map: texture }),
        new THREE.MeshStandardMaterial({ color: COLOR.ink }),
      ],
    );
    sign.position.set(x, 1.17, 0.15);
    sign.rotation.set(-Math.PI / 2, 0, x < 0 ? -0.11 : 0.11);
    sign.castShadow = true;
    this.dynamic.add(sign);
  }

  setView(view: CasinoTableView): void {
    const previous = this.lastView;
    this.setMode(view.mode);
    const key = JSON.stringify({
      ...view,
      playerCards: view.playerCards?.map((card) => card.id),
      houseCards: view.houseCards?.map((card) => card?.id ?? "hidden"),
      communityCards: view.communityCards?.map((card) => card.id),
    });
    if (key === this.viewKey) return;
    this.viewKey = key;
    this.lastView = view;
    this.feltMaterial.color.setHex(view.focus === "poker" || view.mode === "poker" ? COLOR.poker : COLOR.felt);
    disposeTree(this.dynamic);
    this.dynamic.clear();
    if (view.mode === "lobby") {
      if (view.focus === "avatar" && previous?.focus !== "avatar") {
        this.guests.forEach((guest, id) => { guest.group.visible = id === "self"; });
        this.cutTo("avatar-preview", 0.045);
        this.guests.get("self")?.act("toast");
      } else if (view.focus !== "avatar" && previous?.focus === "avatar") {
        this.guests.forEach((guest) => { guest.group.visible = true; });
        this.cutTo("lobby", 0.035);
      }
    }
    this.playStateTransition(previous, view);

    if (view.mode === "lobby") {
      this.addTableSign("BLACKJACK", "21 · CONTRA A CASA", -1.05, "#d9ae58");
      this.addTableSign("POKER", "TEXAS HOLD'EM", 1.05, "#b94753");
      this.addChipStack(-0.1, -0.35, 180, 0xd9ae58);
      this.addChipStack(0.18, -0.2, 110, 0xa53239);
      return;
    }

    if (view.mode === "blackjack") {
      (view.houseCards ?? []).forEach((card, index) => {
        const offset = ((view.houseCards?.length ?? 1) - 1) * 0.32;
        this.addCard(card, Boolean(view.hideHouseHole && index === 1), [index * 0.64 - offset, 1.09, -1.08], index * 0.03, index);
      });
      // A sua mão não deita no feltro: ela vive no leque da UI (`.pov-hand`),
      // que é onde você realmente segura a carta. Desenhar nos dois lugares
      // deixava a mesma carta duplicada — uma no tampo e outra embaixo.
      if (view.bet) this.addChipStack(0, 0.58, view.bet, 0xd9ae58);
      this.addChipStack(-2.35, 1.15, view.chips ?? 0, 0xa53239);
      return;
    }

    (view.communityCards ?? []).forEach((card, index) => {
      const offset = ((view.communityCards?.length ?? 1) - 1) * 0.37;
      this.addCard(card, false, [index * 0.74 - offset, 1.1, -0.02], index * 0.018, index + 2);
    });
    // Idem no poker — e aqui pesa mais: hole card é carta fechada. Deitada no
    // tampo ela fica exposta a qualquer ângulo de câmera que alguém consiga.
    // O lugar dela é o leque da UI, só seu.
    (view.houseCards ?? []).forEach((card, index) => {
      this.addCard(card, view.phase !== "settled", [index * 0.72 - 0.36, 1.1, -1.43], index === 0 ? 0.06 : -0.06, index);
    });
    this.addChipStack(0, 0.6, view.pot ?? 0, 0xa53239);
    this.addChipStack(-2.35, 1.15, view.chips ?? 0, 0xd9ae58);
    this.addChipStack(2.25, -1.1, view.houseChips ?? 0, 0x222525);
  }

  resize(): void {
    const host = this.canvas.parentElement;
    const width = Math.max(1, host?.clientWidth ?? window.innerWidth);
    const height = Math.max(1, host?.clientHeight ?? window.innerHeight);
    // Nítido de verdade: resolução nativa (com DPR), só cedendo um pouco em
    // telas estreitas. Era 0.72–0.84 SEM devicePixelRatio — carta ilegível.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr * (width < 700 ? 0.9 : 1));
    this.renderer.setSize(width, height, false);
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applyCamera(this.activeCameraAct);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const time = now / 1000;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.guests.forEach((guest) => guest.tick(time, delta));
    if (time > this.nextAmbientGestureAt && this.mode !== "lobby") {
      this.nextAmbientGestureAt = time + 3.8 + Math.random() * 4.2;
      const actorIds: CasinoActorId[] = ["ruby", "marlow", "maya"];
      const gestures: CasinoGesture[] = ["tap", "toast", "laugh", "facepalm"];
      const actor = this.guests.get(actorIds[Math.floor(Math.random() * actorIds.length)]);
      actor?.act(gestures[Math.floor(Math.random() * gestures.length)]);
    }

    this.dynamic.children.forEach((object) => {
      const target = object.userData.target as THREE.Vector3 | undefined;
      if (!target) return;
      const from = object.userData.dealFrom as THREE.Vector3 | undefined;
      const start = object.userData.dealStart as number;
      const duration = object.userData.dealDuration as number;
      const progress = THREE.MathUtils.clamp((time - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      if (from) object.position.lerpVectors(from, target, eased);
      else object.position.lerp(target, eased);
      object.position.y += Math.sin(progress * Math.PI) * 0.2;
      if (progress >= 1) object.position.copy(target);
    });

    this.objectFlights = this.objectFlights.filter((flight) => {
      if (time < flight.startedAt) return true;
      const progress = THREE.MathUtils.clamp(
        (time - flight.startedAt) / flight.duration,
        0,
        1,
      );
      const position = quadraticBezier(flight.start, flight.control, flight.end, progress);
      flight.mesh.position.set(position.x, position.y, position.z);
      // Props podem passar sobre o feltro, mas nunca o atravessam. A colisão
      // é geométrica e independe do FPS, então não reaparece como carta
      // flutuando ou sumindo dentro da mesa em aparelhos lentos.
      if (progress < 1) {
        const clamped = clampAboveTable(flight.mesh.position, {
          radiusX: 3.28,
          radiusZ: 2.05,
          surfaceY: TABLE_SURFACE_Y,
          clearance: 0.09,
        });
        flight.mesh.position.set(clamped.x, clamped.y, clamped.z);
      }
      flight.mesh.rotation.x = progress * Math.PI * 5;
      flight.mesh.rotation.y = progress * Math.PI * 3;
      if (progress < 1) return true;
      this.effects.remove(flight.mesh);
      disposeTree(flight.mesh);
      flight.onComplete?.();
      return false;
    });

    this.speechBubbles = this.speechBubbles.filter((bubble) => {
      const progress = THREE.MathUtils.clamp((time - bubble.startedAt) / bubble.duration, 0, 1);
      bubble.mesh.position.y += delta * 0.035;
      bubble.mesh.quaternion.copy(this.camera.quaternion);
      const material = bubble.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = progress > 0.72 ? (1 - progress) / 0.28 : 1;
      if (progress < 1) return true;
      this.effects.remove(bubble.mesh);
      bubble.mesh.geometry.dispose();
      disposeMaterial(material);
      return false;
    });

    this.lampLight.intensity = 61 + Math.sin(time * 2.1) * 1.7;
    const outcomePulse = this.viewKey.includes('"outcome":"win"') ? 1 : 0;
    this.accentLight.intensity = 21 + outcomePulse * (8 + Math.sin(time * 8) * 5);
    const pokerTone = this.mode === "poker" || this.viewKey.includes('"focus":"poker"');
    this.feltMaterial.color.lerp(new THREE.Color(pokerTone ? COLOR.poker : COLOR.felt), Math.min(1, delta * 6));
    this.controls.update();
    if (this.activeCameraAct === "blackjack" || this.activeCameraAct === "poker") {
      this.lockPovToChair();
    }
    this.shakeOffset.set(0, 0, 0);
    if (this.shake > 0.003) {
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake * 0.25,
      );
      this.camera.position.add(this.shakeOffset);
      this.shake *= Math.exp(-delta * 10);
    } else {
      this.shake = 0;
    }
    this.renderer.render(this.scene, this.camera);
    this.camera.position.sub(this.shakeOffset);
    this.animationFrame = requestAnimationFrame(this.tick);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.cameraTimers.forEach((timer) => clearTimeout(timer));
    this.cameraTimers.clear();
    this.canvas.removeEventListener("wheel", this.handleLeanWheel);
    this.controls.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
  }
}
