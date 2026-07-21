import * as THREE from "three";

export type StageQuality = "cinematic" | "balanced" | "performance";

export const STAGE_QUALITY: Record<
  StageQuality,
  { label: string; pixelScale: number; maxDevicePixelRatio: number; shadows: boolean }
> = {
  cinematic: {
    label: "cinema",
    pixelScale: 1.35,
    maxDevicePixelRatio: 1.75,
    shadows: true,
  },
  balanced: {
    label: "equilibrado",
    pixelScale: 2,
    maxDevicePixelRatio: 1.25,
    shadows: true,
  },
  performance: {
    label: "leve",
    pixelScale: 3,
    maxDevicePixelRatio: 1,
    shadows: false,
  },
};

interface CameraDefinition {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  portrait?: {
    position: [number, number, number];
    target: [number, number, number];
    fov?: number;
  };
}

interface ResolvedCameraDefinition {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

interface CameraAct {
  landscape: ResolvedCameraDefinition;
  portrait: ResolvedCameraDefinition | null;
}

interface CameraTween {
  startedAt: number;
  duration: number;
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
}

type FrameUpdater = (frame: {
  delta: number;
  elapsed: number;
  now: number;
  reducedMotion: boolean;
}) => void;

const CRT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const CRT_FRAGMENT = /* glsl */ `
  uniform sampler2D uScene;
  uniform float uTime;
  uniform float uGrain;
  uniform float uVignette;
  varying vec2 vUv;

  float random(vec2 point) {
    return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float radius = dot(centered, centered);
    vec2 curved = centered * (1.0 + radius * 0.022);
    vec2 uv = curved * 0.5 + 0.5;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.012, 0.01, 0.009, 1.0);
      return;
    }

    vec3 color = texture2D(uScene, uv).rgb;
    float scanline = sin(gl_FragCoord.y * 3.14159) * 0.012;
    float noise = (random(gl_FragCoord.xy + uTime * 59.0) - 0.5) * uGrain;
    float vignette = smoothstep(1.28, 0.2, radius) * uVignette + (1.0 - uVignette);
    color = (color - scanline + noise) * vignette;
    color = floor(color * 36.0) / 36.0;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material)) {
    if (value instanceof THREE.Texture) value.dispose();
  }
  material.dispose();
}

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    if (Array.isArray(child.material)) child.material.forEach(disposeMaterial);
    else disposeMaterial(child.material);
  });
}

export function canvasTexture(
  draw: (context: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => void,
  { width = 512, height = 256 } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponível.");
  draw(context, canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

export function signTexture({
  title,
  kicker,
  footer,
  background,
  foreground,
  accent,
}: {
  title: string;
  kicker: string;
  footer: string;
  background: string;
  foreground: string;
  accent: string;
}): THREE.CanvasTexture {
  return canvasTexture((context, canvas) => {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = accent;
    context.lineWidth = 9;
    context.strokeRect(13, 13, canvas.width - 26, canvas.height - 26);
    context.fillStyle = accent;
    context.font = "900 21px Archivo, sans-serif";
    context.letterSpacing = "3px";
    context.fillText(kicker.toUpperCase(), 35, 33);
    context.fillStyle = foreground;
    context.font = "900 49px Archivo, sans-serif";
    context.fillText(title.toUpperCase(), 35, 82, canvas.width - 70);
    context.fillStyle = `${foreground}99`;
    context.font = "700 18px Archivo, sans-serif";
    context.fillText(footer.toUpperCase(), 35, canvas.height - 46, canvas.width - 70);
  });
}

/**
 * Runtime 3D compartilhado. Cuida apenas de WebGL, câmera, qualidade,
 * interação, pós-processo e descarte. Não conhece nenhum jogo.
 */
export class TabletopStage {
  readonly scene = new THREE.Scene();
  readonly root = new THREE.Group();
  readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
  readonly renderer: THREE.WebGLRenderer;

  private readonly canvas: HTMLCanvasElement;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly postScene = new THREE.Scene();
  private readonly postCamera = new THREE.Camera();
  private readonly postMaterial: THREE.ShaderMaterial;
  private readonly timer = new THREE.Timer();
  private readonly updaters = new Set<FrameUpdater>();
  private readonly cameraActs = new Map<string, CameraAct>();
  private readonly interactiveRoots: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly cameraTarget = new THREE.Vector3();
  private readonly resizeObserver: ResizeObserver;

  private frame = 0;
  private disposed = false;
  private cameraTween: CameraTween | null = null;
  private activeCameraAct: string | null = null;
  private viewportMode: "landscape" | "portrait" = "landscape";
  private drag: { x: number; y: number; originX: number; originY: number } | null = null;
  private onPick: ((id: string) => void) | null = null;
  private quality: StageQuality;
  private readonly reducedMotion: boolean;

  constructor(
    canvas: HTMLCanvasElement,
    options: {
      quality?: StageQuality;
      clearColor?: number;
      fogColor?: number;
      fogDensity?: number;
      exposure?: number;
    } = {},
  ) {
    this.canvas = canvas;
    this.quality = options.quality ?? "balanced";
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.timer.connect(document);
    this.scene.background = new THREE.Color(options.clearColor ?? 0x080706);
    this.scene.fog = new THREE.FogExp2(
      options.fogColor ?? 0x080706,
      options.fogDensity ?? 0.022,
    );
    this.root.name = "mesa-lobby-presentation";
    this.scene.add(this.root);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = options.exposure ?? 1.05;

    this.renderTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    this.renderTarget.texture.colorSpace = THREE.SRGBColorSpace;

    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: this.renderTarget.texture },
        uTime: { value: 0 },
        uGrain: { value: 0.014 },
        uVignette: { value: 0.88 },
      },
      vertexShader: CRT_VERTEX,
      fragmentShader: CRT_FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    this.postScene.add(quad);

    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.setQuality(this.quality);
    this.resize();
    this.animate = this.animate.bind(this);
    this.frame = requestAnimationFrame(this.animate);
  }

  add<T extends THREE.Object3D>(object: T): T {
    this.root.add(object);
    return object;
  }

  addUpdater(updater: FrameUpdater): () => void {
    this.updaters.add(updater);
    return () => this.updaters.delete(updater);
  }

  registerInteractive(object: THREE.Object3D, id: string): void {
    object.traverse((child) => {
      child.userData.interactionId = id;
    });
    this.interactiveRoots.push(object);
  }

  setPickHandler(handler: (id: string) => void): void {
    this.onPick = handler;
  }

  defineCameraAct(name: string, definition: CameraDefinition): void {
    const resolve = (
      value: Pick<CameraDefinition, "position" | "target" | "fov">,
    ): ResolvedCameraDefinition => ({
      position: new THREE.Vector3(...value.position),
      target: new THREE.Vector3(...value.target),
      fov: value.fov ?? 48,
    });

    this.cameraActs.set(name, {
      landscape: resolve(definition),
      portrait: definition.portrait
        ? resolve({
            ...definition.portrait,
            fov: definition.portrait.fov ?? definition.fov,
          })
        : null,
    });
  }

  setCameraAct(name: string, { immediate = false } = {}): void {
    const definition = this.cameraActs.get(name);
    if (!definition) return;
    const act =
      this.viewportMode === "portrait" && definition.portrait
        ? definition.portrait
        : definition.landscape;
    this.activeCameraAct = name;

    if (immediate || this.reducedMotion) {
      this.camera.position.copy(act.position);
      this.cameraTarget.copy(act.target);
      this.camera.fov = act.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.cameraTarget);
      this.cameraTween = null;
      return;
    }

    this.cameraTween = {
      startedAt: performance.now(),
      duration: 760,
      fromPosition: this.camera.position.clone(),
      toPosition: act.position.clone(),
      fromTarget: this.cameraTarget.clone(),
      toTarget: act.target.clone(),
      fromFov: this.camera.fov,
      toFov: act.fov,
    };
  }

  setQuality(quality: StageQuality): void {
    this.quality = quality;
    const profile = STAGE_QUALITY[quality];
    this.renderer.shadowMap.enabled = profile.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.resize();
  }

  getQuality(): StageQuality {
    return this.quality;
  }

  private resize(): void {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const nextMode = width / height < 0.82 ? "portrait" : "landscape";
    const modeChanged = nextMode !== this.viewportMode;
    this.viewportMode = nextMode;
    const profile = STAGE_QUALITY[this.quality];
    const sourceDpr = Math.min(window.devicePixelRatio || 1, 2);
    const outputDpr = Math.min(sourceDpr, profile.maxDevicePixelRatio);

    this.renderer.setPixelRatio(outputDpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderTarget.setSize(
      Math.max(1, Math.floor((width * sourceDpr) / profile.pixelScale)),
      Math.max(1, Math.floor((height * sourceDpr) / profile.pixelScale)),
    );
    if (modeChanged && this.activeCameraAct) {
      this.setCameraAct(this.activeCameraAct, { immediate: true });
    }
  }

  private updateCameraTween(now: number): void {
    if (!this.cameraTween) return;
    const tween = this.cameraTween;
    const progress = Math.min(1, (now - tween.startedAt) / tween.duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    this.camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
    this.cameraTarget.lerpVectors(tween.fromTarget, tween.toTarget, eased);
    this.camera.fov = THREE.MathUtils.lerp(tween.fromFov, tween.toFov, eased);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.cameraTarget);
    if (progress >= 1) this.cameraTween = null;
  }

  private pick(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.interactiveRoots, true)[0];
    return hit?.object.userData.interactionId ?? null;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    this.drag = {
      x: event.clientX,
      y: event.clientY,
      originX: event.clientX,
      originY: event.clientY,
    };
    this.canvas.setPointerCapture?.(event.pointerId);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.drag) {
      this.canvas.style.cursor = this.pick(event.clientX, event.clientY)
        ? "pointer"
        : "grab";
      return;
    }
    if (this.cameraTween) return;
    const dx = event.clientX - this.drag.x;
    const dy = event.clientY - this.drag.y;
    this.drag.x = event.clientX;
    this.drag.y = event.clientY;
    const offset = this.camera.position.clone().sub(this.cameraTarget);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta -= dx * 0.0035;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + dy * 0.0025,
      0.35,
      Math.PI / 2.05,
    );
    this.camera.position
      .copy(this.cameraTarget)
      .add(new THREE.Vector3().setFromSpherical(spherical));
    this.camera.lookAt(this.cameraTarget);
    this.canvas.style.cursor = "grabbing";
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.drag) return;
    const moved = Math.hypot(
      event.clientX - this.drag.originX,
      event.clientY - this.drag.originY,
    );
    this.drag = null;
    this.canvas.releasePointerCapture?.(event.pointerId);
    this.canvas.style.cursor = "grab";
    if (moved > 7) return;
    const id = this.pick(event.clientX, event.clientY);
    if (id) this.onPick?.(id);
  };

  private handlePointerCancel = (): void => {
    this.drag = null;
    this.canvas.style.cursor = "grab";
  };

  private handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (this.cameraTween) return;
    const offset = this.camera.position.clone().sub(this.cameraTarget);
    const maximum = this.viewportMode === "portrait" ? 24 : 19;
    offset.setLength(
      THREE.MathUtils.clamp(offset.length() + event.deltaY * 0.007, 5.5, maximum),
    );
    this.camera.position.copy(this.cameraTarget).add(offset);
    this.camera.lookAt(this.cameraTarget);
  };

  private animate(now: number): void {
    if (this.disposed) return;
    this.timer.update(now);
    const delta = Math.min(this.timer.getDelta(), 0.05);
    const elapsed = this.timer.getElapsed();
    this.updateCameraTween(now);
    for (const updater of this.updaters) {
      updater({ delta, elapsed, now, reducedMotion: this.reducedMotion });
    }
    this.postMaterial.uniforms.uTime.value = elapsed;
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
    this.frame = requestAnimationFrame(this.animate);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    disposeObject(this.root);
    disposeObject(this.postScene);
    this.renderTarget.dispose();
    this.timer.dispose();
    this.renderer.dispose();
    this.updaters.clear();
  }
}
