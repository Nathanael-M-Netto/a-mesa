import * as THREE from "three";

export type CasinoJacket = "ink" | "wine" | "ivory" | "emerald" | "midnight";
export type CasinoHat = "fedora" | "visor" | "bowler" | "none";
export type CasinoShirt = "ivory" | "black" | "ruby";
export type CasinoFace = "calm" | "grin" | "sharp" | "sleepy";
export type CasinoAccessory = "bowtie" | "carnation" | "pocketwatch" | "none";
export type CasinoSkin = "light" | "warm" | "deep";

export interface CasinoAppearance {
  jacket: CasinoJacket;
  hat: CasinoHat;
  shirt: CasinoShirt;
  face: CasinoFace;
  accessory: CasinoAccessory;
  skin: CasinoSkin;
}

export type CasinoExpression = "neutral" | "smile" | "shock" | "suspicious" | "focus";
export type CasinoGesture = "tap" | "applaud" | "toast" | "laugh" | "facepalm" | "celebrate" | "hit" | "deal";

interface ActiveGesture {
  type: CasinoGesture;
  elapsed: number;
}

const JACKET_COLOR: Record<CasinoJacket, number> = {
  ink: 0x171918,
  wine: 0x5a2030,
  ivory: 0xd8cdb7,
  emerald: 0x164c39,
  midnight: 0x292b48,
};

const SHIRT_COLOR: Record<CasinoShirt, number> = {
  ivory: 0xf1e9d7,
  black: 0x111311,
  ruby: 0x8f2932,
};

const SKIN_COLOR: Record<CasinoSkin, number> = {
  light: 0xd9aa82,
  warm: 0xb97955,
  deep: 0x754731,
};

const GESTURE_DURATION: Record<CasinoGesture, number> = {
  tap: 0.52,
  applaud: 1.15,
  toast: 1.45,
  laugh: 1.3,
  facepalm: 1.45,
  celebrate: 1.35,
  hit: 0.72,
  deal: 0.9,
};

const GESTURE_PRIORITY: Record<CasinoGesture, number> = {
  deal: 1,
  applaud: 1,
  toast: 1,
  laugh: 1,
  tap: 2,
  facepalm: 2,
  celebrate: 3,
  hit: 4,
};

const HAND_BASE = [
  new THREE.Vector3(-0.57, 0.58, 0.66),
  new THREE.Vector3(0.57, 0.58, 0.66),
] as const;

function displayFont(): string {
  if (typeof document === "undefined") return "sans-serif";
  return getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "sans-serif";
}

function textureFromCanvas(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function faceTexture(expression: CasinoExpression, style: CasinoFace): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 92;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível para o rosto.");

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = style === "sharp" ? "#d9ae58" : "#171918";
  context.fillStyle = context.strokeStyle;
  context.lineWidth = 8;
  context.lineCap = "square";

  const eyeY = expression === "shock" ? 31 : style === "sleepy" ? 39 : 35;
  if (expression === "suspicious" || style === "sharp") {
    context.beginPath();
    context.moveTo(28, eyeY + 2);
    context.lineTo(48, eyeY - 3);
    context.moveTo(80, eyeY - 3);
    context.lineTo(100, eyeY + 2);
    context.stroke();
  } else if (style === "sleepy") {
    context.beginPath();
    context.moveTo(29, eyeY);
    context.lineTo(47, eyeY);
    context.moveTo(81, eyeY);
    context.lineTo(99, eyeY);
    context.stroke();
  } else {
    for (const x of [38, 90]) {
      context.beginPath();
      context.arc(x, eyeY, expression === "shock" ? 7 : 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.beginPath();
  if (expression === "smile" || style === "grin") {
    context.arc(64, 51, 24, 0.1 * Math.PI, 0.9 * Math.PI);
  } else if (expression === "shock") {
    context.arc(64, 66, 9, 0, Math.PI * 2);
  } else if (expression === "focus") {
    context.moveTo(49, 68);
    context.lineTo(79, 68);
  } else if (expression === "suspicious") {
    context.moveTo(48, 69);
    context.lineTo(78, 64);
  } else {
    context.moveTo(51, 66);
    context.lineTo(77, 66);
  }
  context.stroke();
  return textureFromCanvas(canvas);
}

function badgeTexture(name: string, role: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 124;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível para o crachá.");
  context.fillStyle = "#0b0e0c";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#d9ae58";
  context.lineWidth = 8;
  context.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  context.fillStyle = "#d9ae58";
  context.font = `700 19px ${displayFont()}`;
  context.textAlign = "center";
  context.fillText(role.toUpperCase().slice(0, 18), canvas.width / 2, 36);
  context.fillStyle = "#f3ead7";
  context.font = `700 38px ${displayFont()}`;
  context.fillText(name.toUpperCase().slice(0, 14), canvas.width / 2, 86);
  return textureFromCanvas(canvas);
}

function pulse(progress: number, rise = 0.18, fall = 0.82): number {
  if (progress <= 0 || progress >= 1) return 0;
  if (progress < rise) return progress / rise;
  if (progress > fall) return 1 - (progress - fall) / (1 - fall);
  return 1;
}

function mesh(
  geometry: THREE.BufferGeometry,
  color: number,
  roughness = 0.86,
  metalness = 0.03,
): THREE.Mesh {
  const object = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  );
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
}

export class CasinoGuest {
  readonly group = new THREE.Group();
  readonly id: string;
  readonly name: string;

  private readonly body = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly hands: [THREE.Group, THREE.Group];
  private readonly facePlane: THREE.Mesh;
  private readonly faceTextures: Record<CasinoExpression, THREE.CanvasTexture>;
  private readonly toastGlass: THREE.Group;
  private readonly idleSeed = Math.random() * Math.PI * 2;
  private gesture: ActiveGesture | null = null;
  private expression: CasinoExpression = "neutral";

  constructor(options: {
    id: string;
    name: string;
    role: string;
    appearance: CasinoAppearance;
  }) {
    this.id = options.id;
    this.name = options.name;
    const { appearance } = options;
    const jacketColor = JACKET_COLOR[appearance.jacket];
    const shirtColor = SHIRT_COLOR[appearance.shirt];
    const skinColor = SKIN_COLOR[appearance.skin];

    // Cadeira alta de salão: dá peso ao assento e mantém a silhueta reconhecível.
    const chair = new THREE.Group();
    const chairBack = mesh(new THREE.BoxGeometry(1.08, 1.88, 0.13), 0x241714, 0.78);
    chairBack.position.set(0, 0.72, -0.58);
    const chairSeat = mesh(new THREE.BoxGeometry(1.06, 0.13, 0.92), 0x241714, 0.78);
    chairSeat.position.set(0, -0.21, -0.02);
    const brassRail = mesh(new THREE.TorusGeometry(0.49, 0.035, 6, 18, Math.PI), 0x8f672d, 0.35, 0.62);
    brassRail.position.set(0, 1.61, -0.49);
    brassRail.rotation.z = Math.PI;
    chair.add(chairBack, chairSeat, brassRail);
    this.group.add(chair);

    const torso = mesh(new THREE.CylinderGeometry(0.48, 0.66, 1.08, 9), jacketColor, 0.92);
    torso.position.y = 0.7;
    this.body.add(torso);

    const shirt = mesh(new THREE.BoxGeometry(0.2, 0.63, 0.045), shirtColor, 0.9);
    shirt.position.set(0, 0.82, 0.51);
    this.body.add(shirt);

    for (const side of [-1, 1]) {
      const lapel = mesh(new THREE.BoxGeometry(0.24, 0.52, 0.035), jacketColor, 0.82);
      lapel.position.set(side * 0.17, 0.88, 0.53);
      lapel.rotation.z = side * -0.34;
      this.body.add(lapel);
    }

    const head = mesh(new THREE.DodecahedronGeometry(0.39, 0), skinColor, 0.98);
    this.headGroup.add(head);
    this.headGroup.position.y = 1.55;
    this.body.add(this.headGroup);

    this.faceTextures = {
      neutral: faceTexture("neutral", appearance.face),
      smile: faceTexture("smile", appearance.face),
      shock: faceTexture("shock", appearance.face),
      suspicious: faceTexture("suspicious", appearance.face),
      focus: faceTexture("focus", appearance.face),
    };
    this.facePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.3),
      new THREE.MeshBasicMaterial({
        map: this.faceTextures.neutral,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.facePlane.position.set(0, 0.015, 0.365);
    this.headGroup.add(this.facePlane);

    this.buildHat(appearance.hat, jacketColor);
    this.buildAccessory(appearance.accessory, jacketColor);

    const left = this.buildHand(-1, skinColor, jacketColor);
    const right = this.buildHand(1, skinColor, jacketColor);
    this.hands = [left, right];
    this.group.add(left, right);

    this.toastGlass = new THREE.Group();
    const bowl = mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.2, 10), 0xc9d8d2, 0.2, 0.1);
    const drink = mesh(new THREE.CylinderGeometry(0.072, 0.05, 0.1, 10), 0xb36a2f, 0.3);
    drink.position.y = -0.025;
    const stem = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 6), 0xc9d8d2, 0.2, 0.1);
    stem.position.y = -0.17;
    this.toastGlass.add(bowl, drink, stem);
    this.toastGlass.position.set(0, 0.19, 0.01);
    this.toastGlass.visible = false;
    right.add(this.toastGlass);

    const badge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: badgeTexture(options.name, options.role),
      transparent: true,
      depthTest: true,
    }));
    badge.scale.set(1.12, 0.36, 1);
    badge.position.set(0.08, 0.76, 0.69);
    badge.rotation.z = -0.05;
    this.body.add(badge);

    this.group.add(this.body);
    this.group.userData.avatar = true;
    this.group.userData.actorId = options.id;
  }

  private buildHat(hat: CasinoHat, color: number): void {
    if (hat === "none") return;
    if (hat === "visor") {
      const band = mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.09, 14), 0x174e38, 0.5);
      band.position.set(0, 0.32, 0);
      const brim = mesh(new THREE.BoxGeometry(0.62, 0.045, 0.3), 0x174e38, 0.5);
      brim.position.set(0, 0.31, 0.25);
      this.headGroup.add(band, brim);
      return;
    }

    const brimRadius = hat === "bowler" ? 0.48 : 0.56;
    const brim = mesh(new THREE.CylinderGeometry(brimRadius, brimRadius, 0.06, 14), color, 0.86);
    brim.position.y = 0.35;
    const crown = hat === "bowler"
      ? mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color, 0.86)
      : mesh(new THREE.CylinderGeometry(0.31, 0.37, 0.34, 12), color, 0.86);
    crown.position.y = hat === "bowler" ? 0.37 : 0.53;
    this.headGroup.add(brim, crown);
  }

  private buildAccessory(accessory: CasinoAccessory, jacketColor: number): void {
    if (accessory === "bowtie") {
      const left = mesh(new THREE.ConeGeometry(0.13, 0.2, 4), 0xc8443d, 0.75);
      const right = left.clone();
      left.position.set(-0.11, 1.08, 0.57);
      left.rotation.z = -Math.PI / 2;
      right.position.set(0.11, 1.08, 0.57);
      right.rotation.z = Math.PI / 2;
      this.body.add(left, right);
    } else if (accessory === "carnation") {
      const flower = mesh(new THREE.IcosahedronGeometry(0.11, 0), 0xc8443d, 0.8);
      flower.position.set(-0.3, 1.0, 0.56);
      this.body.add(flower);
    } else if (accessory === "pocketwatch") {
      const watch = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 12), 0xd9ae58, 0.35, 0.65);
      watch.rotation.x = Math.PI / 2;
      watch.position.set(0.29, 0.6, 0.57);
      const chain = mesh(new THREE.TorusGeometry(0.22, 0.012, 5, 16, Math.PI), 0xd9ae58, 0.35, 0.65);
      chain.position.set(0.08, 0.75, 0.56);
      chain.rotation.z = -0.3;
      this.body.add(watch, chain);
    } else if (accessory === "none") {
      const pocket = mesh(new THREE.BoxGeometry(0.18, 0.035, 0.025), jacketColor, 0.9);
      pocket.position.set(0.27, 0.76, 0.54);
      pocket.rotation.z = -0.08;
      this.body.add(pocket);
    }
  }

  private buildHand(side: -1 | 1, skinColor: number, jacketColor: number): THREE.Group {
    const hand = new THREE.Group();
    const palm = mesh(new THREE.DodecahedronGeometry(0.145, 0), skinColor, 0.98);
    palm.scale.set(0.92, 0.72, 1.08);
    const cuff = mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.14, 10), jacketColor, 0.9);
    cuff.position.set(0, 0, -0.14);
    cuff.rotation.x = Math.PI / 2;
    hand.add(palm, cuff);
    hand.position.copy(side < 0 ? HAND_BASE[0] : HAND_BASE[1]);
    return hand;
  }

  setExpression(expression: CasinoExpression): void {
    this.expression = expression;
    const material = this.facePlane.material as THREE.MeshBasicMaterial;
    material.map = this.faceTextures[expression];
    material.needsUpdate = true;
  }

  act(type: CasinoGesture): void {
    if (this.gesture && GESTURE_PRIORITY[this.gesture.type] > GESTURE_PRIORITY[type]) return;
    this.gesture = { type, elapsed: 0 };
    if (type === "applaud" || type === "toast" || type === "laugh" || type === "celebrate") this.setExpression("smile");
    if (type === "facepalm" || type === "tap") this.setExpression("suspicious");
    if (type === "hit") this.setExpression("shock");
    if (type === "deal") this.setExpression("focus");
  }

  /**
   * O boneco lê o selo que veio no canal e escolhe o gesto. Antes casava com
   * emoji; agora os selos são palavras, então o casamento é por texto — e
   * segue tolerante a selo desconhecido (cai no sorriso), pra cliente antigo
   * não travar a animação.
   */
  react(stamp: string): void {
    const token = stamp.toUpperCase();
    if (token === "PALMAS") this.act("applaud");
    else if (/NÃO AGUENTEI|PEGOU FOGO|BRINDE|RESPEITO|CHOREI|PALHAÇO/.test(token)) this.act("laugh");
    else if (/QUE MÃO|DERRETI|LEVOU TUDO|MORRI/.test(token)) this.setExpression("shock");
    else if (/EU SEI|DE OLHO|BLEFE|SUSPEITO|MESA FRIA|PEDRA/.test(token)) this.setExpression("suspicious");
    else this.setExpression("smile");
  }

  headWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    target.set(0, 2.17, 0);
    return this.group.localToWorld(target);
  }

  handWorldPosition(target = new THREE.Vector3()): THREE.Vector3 {
    return this.hands[1].getWorldPosition(target);
  }

  tick(time: number, delta: number): void {
    const breathing = Math.sin(time * 1.35 + this.idleSeed);
    this.body.position.set(0, breathing * 0.022, 0);
    this.body.rotation.set(0, 0, Math.sin(time * 0.48 + this.idleSeed) * 0.025);
    this.headGroup.rotation.set(breathing * 0.008, Math.sin(time * 0.35 + this.idleSeed) * 0.028, 0);
    this.hands[0].position.copy(HAND_BASE[0]);
    this.hands[1].position.copy(HAND_BASE[1]);
    this.toastGlass.visible = false;

    if (!this.gesture) return;
    this.gesture.elapsed += delta / GESTURE_DURATION[this.gesture.type];
    const progress = Math.min(1, this.gesture.elapsed);
    const envelope = pulse(progress);

    switch (this.gesture.type) {
      case "tap": {
        const slam = progress < 0.35 ? progress / 0.35 : Math.max(0, 1 - (progress - 0.35) / 0.22);
        this.hands[0].position.y += 0.44 * envelope - 0.4 * slam;
        this.hands[1].position.y += 0.44 * envelope - 0.4 * slam;
        this.body.rotation.x = 0.18 * envelope;
        break;
      }
      case "applaud": {
        const clap = Math.abs(Math.sin(progress * Math.PI * 5));
        this.hands[0].position.lerp(new THREE.Vector3(-0.06 - clap * 0.22, 1.0, 0.72), envelope);
        this.hands[1].position.lerp(new THREE.Vector3(0.06 + clap * 0.22, 1.0, 0.72), envelope);
        break;
      }
      case "toast": {
        this.hands[1].position.lerp(new THREE.Vector3(0.42, 1.42, 0.62), envelope);
        this.hands[1].rotation.z = -0.18 * envelope;
        this.toastGlass.visible = envelope > 0.05;
        break;
      }
      case "laugh": {
        this.body.rotation.x = -0.14 * envelope;
        this.body.rotation.z += Math.sin(time * 24) * 0.04 * envelope;
        this.hands[0].position.lerp(new THREE.Vector3(-0.28, 0.67, 0.61), envelope);
        this.hands[1].position.lerp(new THREE.Vector3(0.28, 0.67, 0.61), envelope);
        break;
      }
      case "facepalm": {
        this.hands[1].position.lerp(new THREE.Vector3(0.06, 1.64, 0.45), envelope);
        this.body.rotation.y = Math.sin(time * 8) * 0.05 * envelope;
        break;
      }
      case "celebrate": {
        this.hands[0].position.lerp(new THREE.Vector3(-0.5, 1.72, 0.35), envelope);
        this.hands[1].position.lerp(new THREE.Vector3(0.5, 1.72, 0.35), envelope);
        this.body.position.y += Math.abs(Math.sin(progress * Math.PI * 3)) * 0.14 * envelope;
        break;
      }
      case "hit": {
        const recoil = Math.sin(Math.min(1, progress / 0.48) * Math.PI);
        this.body.rotation.x = -0.28 * recoil;
        this.body.rotation.z += Math.sin(progress * Math.PI * 7) * 0.06 * envelope;
        this.hands[0].position.lerp(new THREE.Vector3(-0.18, 1.15, 0.55), recoil);
        this.hands[1].position.lerp(new THREE.Vector3(0.18, 1.15, 0.55), recoil);
        break;
      }
      case "deal": {
        this.hands[1].position.lerp(new THREE.Vector3(0.05, 0.62, 1.38), envelope);
        this.body.rotation.x = 0.11 * envelope;
        break;
      }
    }

    if (progress >= 1) {
      const finished = this.gesture.type;
      this.gesture = null;
      this.hands[0].rotation.set(0, 0, 0);
      this.hands[1].rotation.set(0, 0, 0);
      if (finished === "hit") this.setExpression("suspicious");
      else if (this.expression !== "neutral") this.setExpression("neutral");
    }
  }
}
