/**
 * GameScene3D.js
 * Full Three.js scene for the FDP card game.
 * Called from GameBoard3D.tsx via syncState() on every game state change.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getCardBack, getCardFace, disposeCardTextures } from './cardTextures.js';
import {
  createBarGuest,
  disposeObject3D,
  installBarRoom,
  placeTableDetails,
} from './BarSceneKit.js';

// ─── Shared geometry (2 triangles, shared by every card mesh) ─────────────────
const CARD_W = 0.82;
const CARD_H = 1.15;
const CARD_GEOM = new THREE.PlaneGeometry(CARD_W, CARD_H);

// ─── Seat positions per player count (index 0 = human, clockwise) ─────────────
// Seats are pulled inward relative to table edge so they stay in camera frame.
const SEATS = {
  2: [
    { x: 0,    z: 2.8, fanAxis: 'x' },
    { x: 0,    z: -2.6, fanAxis: 'x' },
  ],
  3: [
    { x: 0,    z: 2.8,  fanAxis: 'x' },
    { x: 3.2,  z: -1.5, fanAxis: 'x' },
    { x: -3.2, z: -1.5, fanAxis: 'x' },
  ],
  4: [
    { x: 0,    z: 2.8,  fanAxis: 'x' },
    { x: 3.8,  z: 0.4,  fanAxis: 'z' },
    { x: 0,    z: -2.6, fanAxis: 'x' },
    { x: -3.8, z: 0.4,  fanAxis: 'z' },
  ],
  5: [
    { x: 0,    z: 2.8,  fanAxis: 'x' },
    { x: 3.5,  z: 1.5,  fanAxis: 'x' },
    { x: 2.4,  z: -2.2, fanAxis: 'x' },
    { x: -2.4, z: -2.2, fanAxis: 'x' },
    { x: -3.5, z: 1.5,  fanAxis: 'x' },
  ],
  6: [
    { x: 0,    z: 2.8,  fanAxis: 'x' },
    { x: 3.7,  z: 1.5,  fanAxis: 'x' },
    { x: 3.7,  z: -1.0, fanAxis: 'x' },
    { x: 0,    z: -2.6, fanAxis: 'x' },
    { x: -3.7, z: -1.0, fanAxis: 'x' },
    { x: -3.7, z: 1.5,  fanAxis: 'x' },
  ],
  7: [
    { x: 0,    z: 2.8,  fanAxis: 'x' },
    { x: 3.4,  z: 2.0,  fanAxis: 'x' },
    { x: 4.0,  z: -0.3, fanAxis: 'z' },
    { x: 2.0,  z: -2.5, fanAxis: 'x' },
    { x: -2.0, z: -2.5, fanAxis: 'x' },
    { x: -4.0, z: -0.3, fanAxis: 'z' },
    { x: -3.4, z: 2.0,  fanAxis: 'x' },
  ],
};

/**
 * O anel foi desenhado pra uma câmera de cima, onde sobrava tela nas laterais.
 * Da cadeira o cone é bem mais estreito: com x=±3.8 os vizinhos ficavam fora
 * do quadro e as plaquinhas encostavam na borda. Aperta em todo mundo, e mais
 * ainda no retrato, que é onde a tela é magra.
 */
const SEAT_RING = 0.72;

function seatsForViewport(count, portrait) {
  const seats = SEATS[count] ?? SEATS[4];
  const squeeze = portrait ? 0.9 : 1;
  return seats.map((seat) => ({
    ...seat,
    x: seat.x * SEAT_RING * squeeze,
    z: seat.z * SEAT_RING,
  }));
}

// ─── Card mesh ────────────────────────────────────────────────────────────────
class CardMesh {
  constructor(frontTex, backTex) {
    const frontMat = new THREE.MeshPhongMaterial({ map: frontTex, side: THREE.FrontSide,  shininess: 30 });
    const backMat  = new THREE.MeshPhongMaterial({ map: backTex,  side: THREE.BackSide,   shininess: 20 });
    this.front = new THREE.Mesh(CARD_GEOM, frontMat);
    this.back  = new THREE.Mesh(CARD_GEOM, backMat);
    this.group = new THREE.Group();
    this.group.add(this.front, this.back);

    // Lie flat on the table by default (XZ plane, normal pointing +Y)
    this.group.rotation.x = -Math.PI / 2;

    this._flipY    = 0;       // current Y rotation
    this._flipGoal = 0;       // target: 0 = back up, PI = face up
    this._animating = false;

    // Tag for raycaster
    this.front.userData.cardMesh = this;
    this.back.userData.cardMesh  = this;
  }

  setFaceUp(faceUp, instant = false) {
    // Cards lie flat (rotation.x = -π/2). Normal points +Y when rotation.y = 0,
    // so FrontSide is visible from above at y=0 (face up) and BackSide at y=π (face down).
    this._flipGoal = faceUp ? 0 : Math.PI;
    if (instant) {
      this._flipY = this._flipGoal;
      this.group.rotation.y = this._flipY;
      this._animating = false;
    } else {
      this._animating = true;
    }
  }

  update(dt) {
    if (!this._animating) return;
    this._flipY = THREE.MathUtils.lerp(this._flipY, this._flipGoal, 1 - Math.exp(-9 * dt));
    this.group.rotation.y = this._flipY;
    if (Math.abs(this._flipY - this._flipGoal) < 0.003) {
      this._flipY = this._flipGoal;
      this.group.rotation.y = this._flipGoal;
      this._animating = false;
    }
  }

  dispose() {
    this.front.material.dispose();
    this.back.material.dispose();
    // textures are owned by the cardTextures cache — don't dispose here
  }
}

// ─── GameScene3D ──────────────────────────────────────────────────────────────
export class GameScene3D {
  constructor(canvas) {
    this._canvas   = canvas;
    this._cards    = new Map(); // cardId → { mesh: CardMesh, ownerId: number }
    this._avatars  = new Map(); // playerId → detailed guest outside the rail
    this._raycaster = new THREE.Raycaster();
    this._pointer   = new THREE.Vector2(-2, -2);
    this._timer     = new THREE.Timer();
    this._rafId     = null;
    this._humanId   = 0;
    this._prevState = null;
    this._povAnchor = new THREE.Vector3();
    this._povTarget = new THREE.Vector3();
    this._lean      = 0;
    this._controls  = null;

    /** Set from GameBoard3D: (cardId) => void */
    this.onCardClick = null;
    /** Whether clicking human's cards should fire onCardClick */
    this.canPlayCard = false;

    this._init();
  }

  // ── Setup ──────────────────────────────────────────────────────────────────
  _init() {
    this._initRenderer();
    this._initScene();
    this._initCamera();
    this._initLights();
    this._initTable();
    this._bindEvents();
    this._startLoop();
  }

  _initRenderer() {
    this._renderer = new THREE.WebGLRenderer({
      canvas:          this._canvas,
      antialias:       true,
      powerPreference: 'low-power',
      precision:       'mediump',
      alpha:           false,
    });
    this._renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this._renderer.shadowMap.enabled = false;
    this._renderer.outputColorSpace = THREE.SRGBColorSpace;
    this._renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this._renderer.toneMappingExposure = 1.05;
    this._resize();
  }

  _initScene() {
    this._scene = new THREE.Scene();
    this._scene.background = new THREE.Color(0x0d0907);
    this._scene.fog = new THREE.Fog(0x0d0907, 18, 32);
  }

  _initCamera() {
    const { clientWidth: w, clientHeight: h } = this._canvas;
    const portrait = h > w;
    this._camera = new THREE.PerspectiveCamera(portrait ? 56 : 50, w / h, 0.1, 40);
    this._setCameraForAspect(w, h);

    // Você está *sentado* na mesa, não olhando de cima. A cadeira não anda,
    // mas a cabeça vira: a órbita é curta e o pan é desligado, mesmo padrão
    // do Cassino, senão dá pra sair voando pra fora do bar.
    this._controls = new OrbitControls(this._camera, this._canvas);
    this._controls.enableDamping = true;
    this._controls.dampingFactor = 0.085;
    this._controls.enablePan = false;
    this._controls.minDistance = 3.2;
    this._controls.maxDistance = 8.6;
    this._controls.minPolarAngle = 0.62;
    this._controls.maxPolarAngle = 1.34;
    this._controls.rotateSpeed = 0.32;
    this._controls.target.copy(this._povTarget);
    this._controls.update();
  }

  _setCameraForAspect(w, h) {
    const portrait = h > w;
    this._portrait = portrait;
    // POV do assento de baixo (SEATS[*][0] = { x: 0, z: 2.8 }): a câmera fica
    // logo atrás e um pouco acima do seu ombro, com o balcão do bar à frente.
    if (portrait) {
      this._povAnchor.set(0, 3.35, 7.65);
      this._povTarget.set(0, 0.92, -0.75);
      this._camera.fov = 54;
    } else {
      this._povAnchor.set(0, 3.05, 7.05);
      this._povTarget.set(0, 0.92, -0.85);
      this._camera.fov = 49;
    }
    this._camera.position.copy(this._povAnchor);
    this._camera.aspect = w / h;
    this._camera.updateProjectionMatrix();
    if (this._controls) {
      this._controls.target.copy(this._povTarget);
      this._controls.update();
    }
    this._camera.lookAt(this._povTarget);
  }

  /**
   * Debruçar na mesa: empurra o corpo na direção do olhar sem tirar a cadeira
   * do lugar. É o "zoom" que o Cassino já usa — dá pra ler o vinco da carta
   * sem virar câmera de drone.
   */
  setLeaned(leaned) {
    this._lean = leaned ? 0.85 : 0;
    if (!this._controls) return;
    const direction = new THREE.Vector3()
      .subVectors(this._povTarget, this._povAnchor)
      .normalize();
    this._camera.position.copy(this._povAnchor).addScaledVector(direction, this._lean);
    this._controls.target.copy(this._povTarget);
    this._controls.update();
  }

  _initLights() {
    // Clima de bar aberto, não de sala de jogo fechada: o hemisférico sobe e o
    // chão para de ser um buraco preto, então a madeira aparece inteira.
    this._scene.add(new THREE.HemisphereLight(0xffe8c2, 0x3a2418, 1.9));

    const dir = new THREE.DirectionalLight(0xffe6c0, 2.6);
    dir.position.set(3, 9, 6);
    dir.castShadow = false;
    this._scene.add(dir);

    // Preenchimento frontal: sem ele os bonecos e as cartas do jogador ficam
    // só na silhueta contra a luz do balcão.
    const fill = new THREE.DirectionalLight(0xffd9a8, 0.85);
    fill.position.set(-2, 4.5, 9);
    this._scene.add(fill);

    const rim = new THREE.DirectionalLight(0xc25a2a, 1.0);
    rim.position.set(-5, 2, -3);
    this._scene.add(rim);
  }

  _initTable() {
    this._barRoot = installBarRoom(this._scene);
    placeTableDetails(this._barRoot);
  }

  _syncAvatars(activePlayers, humanIdx, seats) {
    const livePlayerIds = new Set();
    const count = Math.min(activePlayers.length, 7);

    activePlayers.forEach((player, playerIndex) => {
      if (player.id === this._humanId) return;
      livePlayerIds.add(player.id);
      const relIdx = (playerIndex - humanIdx + count) % count;
      const seat = seats[relIdx] ?? seats[0];
      let avatar = this._avatars.get(player.id);
      if (!avatar) {
        avatar = createBarGuest(playerIndex + player.id);
        this._scene.add(avatar);
        this._avatars.set(player.id, avatar);
      }

      // O boneco senta logo atrás da borda do tampo. O raio acompanha a mesa
      // encolhida (SEAT_RING): antes ficava em 5.9 × 4.45, fora do quadro da
      // vista sentada — só apareciam os ombros nas beiradas da tela.
      const direction = new THREE.Vector2(seat.x, seat.z).normalize();
      const ellipseRadius = 1 / Math.sqrt(
        (direction.x * direction.x) / (4.35 * 4.35)
        + (direction.y * direction.y) / (3.35 * 3.35),
      );
      avatar.position.set(direction.x * ellipseRadius, 0, direction.y * ellipseRadius);
      avatar.lookAt(0, 0.45, 0);
      avatar.visible = !player.eliminated;
      avatar.userData.baseY = 0;
    });

    for (const [playerId, avatar] of this._avatars) {
      if (!livePlayerIds.has(playerId)) {
        this._scene.remove(avatar);
        disposeObject3D(avatar);
        this._avatars.delete(playerId);
      }
    }
  }

  // ── Public API ────────────────────────────────────────────────────────────

  /**
   * Called from React whenever gameState changes.
   * Idempotent — safe to call with same state, only does work on change.
   */
  syncState(state, humanId) {
    this._humanId   = humanId;
    this._prevState = state;

    const { players, currentTrick, vira, manilhaValue, trickWinnerId, phase, round } = state;

    const activePlayers = players.filter(p => !p.eliminated);
    const n = Math.min(activePlayers.length, 7);
    const seats = seatsForViewport(n, this._portrait);

    // Map humanId to seat index 0
    const humanIdx = activePlayers.findIndex(p => p.id === humanId);
    this._syncAvatars(activePlayers, humanIdx, seats);

    // Track which card IDs are still "live" this tick
    const liveIds = new Set();

    // ── Vira card ───────────────────────────────────────────────────────────
    if (vira) {
      const viraId = `__vira__${vira.id}`;
      liveIds.add(viraId);
      if (!this._cards.has(viraId)) {
        const face = getCardFace(vira.suit, vira.value, { isManilha: false });
        const back = getCardBack();
        const mesh = new CardMesh(face, back);
        mesh.setFaceUp(true, true);
        // Right side of table, slightly toward back
        mesh.group.position.set(3.4, 0.12, -0.3);
        this._scene.add(mesh.group);
        this._cards.set(viraId, { mesh, ownerId: -1 });
      }
    }

    // ── Player hands ────────────────────────────────────────────────────────
    for (const player of activePlayers) {
      if (player.eliminated) continue;
      // A sua mão não deita na mesa: ela fica no leque da UI, embaixo, como
      // em qualquer jogo de carta — e como o Cassino já faz. Da cadeira, o
      // que você vê da mesa é o baralho dos outros e a vaza no meio.
      if (player.id === humanId) continue;

      const relIdx = (activePlayers.indexOf(player) - humanIdx + n) % n;
      const seat   = seats[relIdx] ?? seats[0];
      const isHuman = player.id === humanId;

      // Rodada 1 é às cegas: você joga sem saber o que tem na mão e enxerga a
      // carta de todo mundo. Da rodada 2 em diante inverte — só a sua é aberta.
      // O 3D dizia `isHuman || round === 1`, que abria justamente a sua carta
      // na rodada 1; e como o host manda a mão do próprio jogador redigida, o
      // que apareceria ali nem era a carta de verdade.
      const showFace = round === 1 ? !isHuman : isHuman;

      const hand = player.hand;
      const step = 0.82;
      const totalW = (hand.length - 1) * step;

      hand.forEach((card, i) => {
        liveIds.add(card.id);

        let mesh;
        if (this._cards.has(card.id)) {
          mesh = this._cards.get(card.id).mesh;
        } else {
          // New card — create and place
          const isManilha = card.value === manilhaValue;
          const face = showFace
            ? getCardFace(card.suit, card.value, { isManilha })
            : getCardFace(card.suit, card.value, { isManilha }); // create anyway for later reveal
          const back = getCardBack();
          mesh = new CardMesh(face, back);
          mesh.setFaceUp(showFace, true);
          this._scene.add(mesh.group);
          this._cards.set(card.id, { mesh, ownerId: player.id });
        }

        // Position in hand (spread along fan axis)
        let x = seat.x;
        let z = seat.z;
        if (seat.fanAxis === 'x') {
          x += -totalW / 2 + i * step;
        } else {
          z += -totalW / 2 + i * step;
        }

        mesh.group.position.set(x, 0.12, z);

        // Human's cards tilt slightly toward camera for better readability
        if (isHuman) {
          mesh.group.rotation.x = -Math.PI / 2 + 0.22;
        }

        // Sync face-up state (e.g. round changes)
        mesh.setFaceUp(showFace);

        // Clickable cards: slight hover-lift to distinguish
        const isClickable = this.canPlayCard && isHuman;
        mesh.group.position.y = isClickable ? 0.18 : 0.12;
      });
    }

    // ── Trick area cards ────────────────────────────────────────────────────
    currentTrick.forEach(({ playerId, card }, i) => {
      const trickId = `__trick__${card.id}`;
      liveIds.add(trickId);

      if (!this._cards.has(trickId)) {
        const isManilha = card.value === manilhaValue;
        const isWinning = phase === 'trick-end' && playerId === trickWinnerId;
        const face = getCardFace(card.suit, card.value, { isManilha, isWinning });
        const back = getCardBack();
        const mesh = new CardMesh(face, back);
        mesh.setFaceUp(true, true);
        this._scene.add(mesh.group);
        this._cards.set(trickId, { mesh, ownerId: playerId });
      } else if (phase === 'trick-end' && playerId === trickWinnerId) {
        // Regenerate face texture with winning highlight
        const entry = this._cards.get(trickId);
        const isManilha = card.value === manilhaValue;
        const face = getCardFace(card.suit, card.value, { isManilha, isWinning: true });
        entry.mesh.front.material.map = face;
        entry.mesh.front.material.needsUpdate = true;
      }

      // Place trick cards clustered at center, offset slightly toward the player who played them
      const playerIdx = activePlayers.findIndex(p => p.id === playerId);
      const relIdx    = playerIdx === -1 ? i : (playerIdx - humanIdx + n) % n;
      const seat      = seats[relIdx] ?? seats[0];
      const dist      = Math.sqrt(seat.x * seat.x + seat.z * seat.z) || 1;
      const SPREAD    = 0.38;
      const cx        = (seat.x / dist) * SPREAD;
      const cz        = (seat.z / dist) * SPREAD;

      const entry = this._cards.get(trickId);
      entry.mesh.group.position.set(cx, 0.13 + i * 0.006, cz);
      entry.mesh.group.rotation.y = 0;
    });

    // ── Remove stale cards ───────────────────────────────────────────────────
    for (const [id, { mesh }] of this._cards) {
      if (!liveIds.has(id)) {
        this._scene.remove(mesh.group);
        mesh.dispose();
        this._cards.delete(id);
      }
    }
  }

  /**
   * Projects 3D seat positions to 2D screen pixels.
   * Used by React to position player-info badges as CSS overlays.
   * Returns Map<playerId, {x, y, relIdx}>.
   */
  getSeatScreenPositions(activePlayers, humanId) {
    const result = new Map();
    const n = Math.min(activePlayers.length, 7);
    const seats = seatsForViewport(n, this._portrait);
    const humanIdx = activePlayers.findIndex(p => p.id === humanId);

    for (const player of activePlayers) {
      const relIdx = (activePlayers.indexOf(player) - humanIdx + n) % n;
      const seat   = seats[relIdx] ?? seats[0];
      const avatar = this._avatars.get(player.id);
      const world = avatar
        ? avatar.position.clone().add(new THREE.Vector3(0, 1.55, 0))
        : new THREE.Vector3(seat.x, 1.2, seat.z);
      const ndc    = world.clone().project(this._camera);
      const x = (ndc.x + 1) / 2 * this._canvas.clientWidth;
      const y = (-ndc.y + 1) / 2 * this._canvas.clientHeight;
      result.set(player.id, { x, y, relIdx });
    }
    return result;
  }

  // ── Events ────────────────────────────────────────────────────────────────
  _bindEvents() {
    const el = this._canvas;
    el.addEventListener('pointerdown', this._onPointer.bind(this));
    el.addEventListener('pointerleave', () => this._pointer.set(-2, -2));

    const ro = new ResizeObserver(this._resize.bind(this));
    ro.observe(el);
    this._ro = ro;
  }

  _toNDC(e) {
    const rect = this._canvas.getBoundingClientRect();
    this._pointer.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
  }

  _onPointer(e) {
    if (!this.onCardClick || !this.canPlayCard) return;
    this._toNDC(e);
    this._raycaster.setFromCamera(this._pointer, this._camera);

    // Only check human player's hand meshes
    const humanMeshes = [];
    for (const [, { mesh, ownerId }] of this._cards) {
      if (ownerId === this._humanId) humanMeshes.push(mesh.front, mesh.back);
    }

    const hits = this._raycaster.intersectObjects(humanMeshes);
    if (hits.length === 0) return;

    // Resolve which game card was hit
    const hitCardMesh = hits[0].object.userData.cardMesh;
    for (const [cardId, { mesh, ownerId }] of this._cards) {
      if (mesh === hitCardMesh && ownerId === this._humanId) {
        // Strip trick prefix if present (shouldn't happen here, but safe)
        if (!cardId.startsWith('__')) {
          this.onCardClick(cardId);
        }
        break;
      }
    }
  }

  _resize() {
    const w = this._canvas.clientWidth;
    const h = this._canvas.clientHeight;
    if (!w || !h) return;
    this._renderer.setSize(w, h, false);
    if (this._camera) this._setCameraForAspect(w, h);
  }

  // ── Render loop ───────────────────────────────────────────────────────────
  _startLoop() {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      this._timer.update();
      const dt = Math.min(this._timer.getDelta(), 0.05); // cap delta at 50ms
      for (const { mesh } of this._cards.values()) mesh.update(dt);
      const elapsed = this._timer.getElapsed();
      for (const avatar of this._avatars.values()) {
        avatar.position.y = (avatar.userData.baseY ?? 0)
          + Math.sin(elapsed * 1.15 + avatar.userData.phase) * 0.015;
        if (avatar.userData.head) {
          avatar.userData.head.rotation.y = Math.sin(elapsed * 0.55 + avatar.userData.phase) * 0.08;
        }
      }
      this._controls?.update();
      this._renderer.render(this._scene, this._camera);
    };
    tick();
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────
  dispose() {
    cancelAnimationFrame(this._rafId);
    this._controls?.dispose();
    this._ro?.disconnect();
    for (const { mesh } of this._cards.values()) {
      this._scene.remove(mesh.group);
      mesh.dispose();
    }
    this._cards.clear();
    for (const avatar of this._avatars.values()) {
      this._scene.remove(avatar);
      disposeObject3D(avatar);
    }
    this._avatars.clear();
    if (this._barRoot) {
      this._scene.remove(this._barRoot);
      disposeObject3D(this._barRoot);
    }
    disposeCardTextures();
    this._renderer.dispose();
  }
}
