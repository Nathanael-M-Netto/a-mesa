import * as THREE from 'three';

// Boteco, não cassino: o tampo é madeira envernizada com a lâmpada batendo
// no meio. O feltro verde ficou com o projeto Cassino, que é onde ele faz
// sentido. Tudo aqui subiu de luminosidade — o clima é de bar aberto, não de
// sala de jogo fechada.
const PALETTE = {
  wood: 0x43220f,
  woodLight: 0x8a4a22,
  felt: 0x7a4a26,       // tampo de madeira
  feltLight: 0xa9683a,  // o círculo de luz da lâmpada no tampo
  gold: 0xe6a942,
  cream: 0xf3e6cd,
  wall: 0x241710,
};

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.05,
    ...options,
  });
}

function mesh(geometry, mat, position = [0, 0, 0]) {
  const item = new THREE.Mesh(geometry, mat);
  item.position.set(...position);
  return item;
}

function box(size, color, position, options) {
  return mesh(new THREE.BoxGeometry(...size), material(color, options), position);
}

function canvasTexture(draw, width = 768, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function createSign(text, subtitle, colors = ['#f7bd22', '#c71818']) {
  const texture = canvasTexture((ctx, width, height) => {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    ctx.fillStyle = '#180c06';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = gradient;
    ctx.fillRect(12, 12, width - 24, height - 24);
    ctx.strokeStyle = '#fff1bd';
    ctx.lineWidth = 7;
    ctx.strokeRect(24, 24, width - 48, height - 48);
    ctx.fillStyle = '#fff8dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${height * 0.39}px Arial`;
    ctx.fillText(text, width / 2, height * 0.45);
    ctx.font = `700 ${height * 0.12}px Arial`;
    ctx.letterSpacing = '8px';
    ctx.fillText(subtitle, width / 2, height * 0.79);
  });
  const sign = mesh(
    new THREE.PlaneGeometry(4.4, 1.45),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  sign.userData.ownedTexture = texture;
  return sign;
}

export function createBottle(color = 0x2f6f42, labelColor = 0xe7c85f) {
  const group = new THREE.Group();
  const glass = material(color, {
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  group.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.48, 12), glass, [0, 0.24, 0]));
  group.add(mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.2, 12), glass, [0, 0.58, 0]));
  group.add(mesh(
    new THREE.CylinderGeometry(0.047, 0.047, 0.025, 12),
    material(0xd8b85c, { metalness: 0.6, roughness: 0.3 }),
    [0, 0.695, 0],
  ));
  group.add(mesh(
    new THREE.CylinderGeometry(0.121, 0.121, 0.18, 12, 1, true),
    material(labelColor, { roughness: 0.85 }),
    [0, 0.27, 0],
  ));
  return group;
}

export function createBeerGlass() {
  const group = new THREE.Group();
  const beer = mesh(
    new THREE.CylinderGeometry(0.12, 0.1, 0.36, 16),
    material(0xe0a21d, { transparent: true, opacity: 0.8, roughness: 0.25 }),
    [0, 0.18, 0],
  );
  const foam = mesh(
    new THREE.CylinderGeometry(0.122, 0.122, 0.055, 16),
    material(0xffefd0, { roughness: 0.95 }),
    [0, 0.385, 0],
  );
  const handle = mesh(
    new THREE.TorusGeometry(0.1, 0.025, 7, 12, Math.PI * 1.45),
    material(0xe8d39d, { transparent: true, opacity: 0.6 }),
    [0.13, 0.19, 0],
  );
  handle.rotation.y = Math.PI / 2;
  group.add(beer, foam, handle);
  return group;
}

export function createSnackBowl() {
  const group = new THREE.Group();
  group.add(mesh(
    new THREE.CylinderGeometry(0.27, 0.18, 0.13, 18, 1, true),
    material(0x963a22, { roughness: 0.8 }),
    [0, 0.065, 0],
  ));
  const snackMat = material(0xd39732, { roughness: 1 });
  for (let i = 0; i < 11; i += 1) {
    const angle = i * 2.4;
    const radius = 0.05 + (i % 3) * 0.055;
    const snack = mesh(
      new THREE.SphereGeometry(0.045 + (i % 2) * 0.012, 7, 5),
      snackMat,
      [Math.cos(angle) * radius, 0.13 + (i % 3) * 0.025, Math.sin(angle) * radius],
    );
    snack.scale.y = 0.6;
    group.add(snack);
  }
  return group;
}

export function createBarGuest(variant = 0) {
  const group = new THREE.Group();
  const skinColors = [0x8b4a2e, 0xd39a73, 0x6c3828, 0xb66f4d];
  const shirtColors = [0xd5a515, 0x1d633f, 0x7c2121, 0x244c76, 0xe1d4b1];
  const hairColors = [0x17120f, 0x41271b, 0x0c0b0a, 0x5d331e];
  const skin = material(skinColors[variant % skinColors.length], { roughness: 0.92 });
  const shirt = material(shirtColors[variant % shirtColors.length], { roughness: 0.92 });
  const hair = material(hairColors[variant % hairColors.length], { roughness: 1 });

  const stool = mesh(
    new THREE.CylinderGeometry(0.38, 0.34, 0.12, 16),
    material(0x431d10, { roughness: 0.9 }),
    [0, -0.72, 0],
  );
  const stoolStem = mesh(
    new THREE.CylinderGeometry(0.045, 0.065, 0.85, 10),
    material(0x171311, { metalness: 0.5, roughness: 0.45 }),
    [0, -1.1, 0],
  );
  const torso = mesh(new THREE.CapsuleGeometry(0.43, 0.72, 5, 10), shirt, [0, 0.1, 0]);
  torso.scale.z = 0.74;
  const neck = mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.2, 10), skin, [0, 0.71, 0]);
  const head = mesh(new THREE.SphereGeometry(0.31, 16, 12), skin, [0, 1.02, 0]);
  head.scale.set(0.92, 1.08, 0.9);
  const hairCap = mesh(
    new THREE.SphereGeometry(0.317, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hair,
    [0, 1.13, 0],
  );
  const nose = mesh(new THREE.ConeGeometry(0.055, 0.16, 8), skin, [0, 1.02, 0.285]);
  nose.rotation.x = Math.PI / 2;
  const eyeMat = material(0x18120e, { roughness: 1 });
  const eyeL = mesh(new THREE.SphereGeometry(0.025, 6, 5), eyeMat, [-0.1, 1.08, 0.276]);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;

  const armGeo = new THREE.CapsuleGeometry(0.105, 0.58, 4, 8);
  const armL = mesh(armGeo, shirt, [-0.42, 0.2, 0.25]);
  const armR = mesh(armGeo, shirt, [0.42, 0.2, 0.25]);
  armL.rotation.x = armR.rotation.x = Math.PI / 2.8;
  armL.rotation.z = -0.22;
  armR.rotation.z = 0.22;
  const handL = mesh(new THREE.SphereGeometry(0.12, 9, 7), skin, [-0.43, -0.04, 0.55]);
  const handR = mesh(new THREE.SphereGeometry(0.12, 9, 7), skin, [0.43, -0.04, 0.55]);

  group.add(stool, stoolStem, torso, neck, head, hairCap, nose, eyeL, eyeR, armL, armR, handL, handR);

  if (variant % 3 === 0) {
    const cap = mesh(new THREE.SphereGeometry(0.335, 16, 7, 0, Math.PI * 2, 0, Math.PI * 0.46), material(0xb48a23), [0, 1.16, 0]);
    const brim = box([0.34, 0.035, 0.18], 0xb48a23, [0, 1.16, 0.28]);
    group.add(cap, brim);
  }

  group.userData.head = head;
  group.userData.phase = variant * 0.83;
  return group;
}

export function createBarTable() {
  const group = new THREE.Group();

  const body = mesh(
    new THREE.CylinderGeometry(1, 1, 0.52, 64),
    material(PALETTE.wood, { roughness: 0.6 }),
    [0, -0.29, 0],
  );
  body.scale.set(5.36, 1, 3.76);

  const feltGeometry = new THREE.CircleGeometry(1, 64);
  // CircleGeometry lives in XY. After the rotation, Y becomes table depth (Z).
  feltGeometry.scale(5.08, 3.48, 1);
  const felt = mesh(
    feltGeometry,
    material(PALETTE.felt, { roughness: 0.94 }),
    [0, 0.015, 0],
  );
  felt.rotation.x = -Math.PI / 2;

  const feltGlowGeometry = new THREE.CircleGeometry(1, 64);
  feltGlowGeometry.scale(4.62, 3.04, 1);
  const feltGlow = mesh(
    feltGlowGeometry,
    material(PALETTE.feltLight, {
      roughness: 1,
      transparent: true,
      opacity: 0.23,
    }),
    [0, 0.025, 0],
  );
  feltGlow.rotation.x = -Math.PI / 2;

  const railGeometry = new THREE.RingGeometry(0.88, 1.07, 64);
  railGeometry.scale(5.16, 3.55, 1);
  const rail = mesh(
    railGeometry,
    material(PALETTE.woodLight, { roughness: 0.48 }),
    [0, 0.08, 0],
  );
  rail.rotation.x = -Math.PI / 2;

  const inlayGeometry = new THREE.RingGeometry(0.9, 0.925, 64);
  inlayGeometry.scale(5.08, 3.47, 1);
  const inlay = mesh(
    inlayGeometry,
    material(PALETTE.gold, { metalness: 0.55, roughness: 0.32 }),
    [0, 0.095, 0],
  );
  inlay.rotation.x = -Math.PI / 2;

  group.add(body, felt, feltGlow, rail, inlay);
  return group;
}

export function installBarRoom(scene, { includeTable = true } = {}) {
  const room = new THREE.Group();
  room.name = 'fdp-bar-room';

  const floor = mesh(
    new THREE.PlaneGeometry(28, 24),
    material(0x28160e, { roughness: 0.96 }),
    [0, -1.55, 0],
  );
  floor.rotation.x = -Math.PI / 2;
  room.add(floor);

  for (let i = -6; i <= 6; i += 1) {
    const plank = box([1.35, 0.012, 23], i % 2 ? 0x321c11 : 0x28150d, [i * 1.4, -1.535, 0]);
    room.add(plank);
  }

  room.add(box([18, 7, 0.35], PALETTE.wall, [0, 1.75, -7.2]));
  room.add(box([18, 1.4, 0.42], 0x3a1d10, [0, -0.75, -6.96]));
  room.add(box([18, 0.09, 0.5], PALETTE.gold, [0, 0.02, -6.91], { metalness: 0.35 }));

  const shelfMat = material(0x552914, { roughness: 0.68 });
  for (const y of [0.7, 2.05]) {
    room.add(mesh(new THREE.BoxGeometry(11.5, 0.16, 0.55), shelfMat, [0, y, -6.72]));
  }
  const bottleColors = [0x2f6f42, 0x7e3c25, 0x385a72, 0x805d1d, 0x234f34];
  for (let shelf = 0; shelf < 2; shelf += 1) {
    for (let i = 0; i < 18; i += 1) {
      const bottle = createBottle(bottleColors[(i + shelf) % bottleColors.length], i % 3 === 0 ? 0xe8d262 : 0xe4ddd0);
      bottle.scale.setScalar(0.85 + (i % 3) * 0.05);
      bottle.position.set(-5.25 + i * 0.62, 0.78 + shelf * 1.35, -6.55);
      room.add(bottle);
    }
  }

  const mainSign = createSign('BAR DA FIRMA', 'CARTA • RESENHA • GELADA', ['#d9a51a', '#6e3118']);
  mainSign.position.set(-2.6, 3.65, -6.75);
  room.add(mainSign);
  const skol = createSign('SKOL', 'DESCE REDONDO', ['#efbd1e', '#d2261d']);
  skol.scale.setScalar(0.68);
  skol.position.set(4.1, 3.45, -6.7);
  room.add(skol);

  for (const x of [-4.7, 4.7]) {
    const cord = mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.0, 6), material(0x17100c), [x, 4.0, -1.8]);
    const shade = mesh(
      new THREE.CylinderGeometry(0.2, 0.72, 0.42, 18, 1, true),
      material(0x6b2016, { side: THREE.DoubleSide, roughness: 0.56 }),
      [x, 2.85, -1.8],
    );
    const bulb = mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      material(0xffbf68, { emissive: 0xff9d35, emissiveIntensity: 2 }),
      [x, 2.66, -1.8],
    );
    const light = new THREE.PointLight(0xffa34e, 3.4, 7, 2);
    light.position.set(x, 2.55, -1.6);
    room.add(cord, shade, bulb, light);
  }

  if (includeTable) room.add(createBarTable());
  scene.add(room);
  return room;
}

export function placeTableDetails(parent) {
  const beer = createBeerGlass();
  beer.position.set(-4.25, 0.1, -1.05);
  const bottle = createBottle(0x35734a, 0xe6c43e);
  bottle.position.set(-4.55, 0.1, -0.45);
  const bowl = createSnackBowl();
  bowl.position.set(4.18, 0.105, 1.65);
  const caps = new THREE.Group();
  const capMat = material(0xd6aa3b, { metalness: 0.42, roughness: 0.42 });
  for (let i = 0; i < 5; i += 1) {
    const cap = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.018, 12), capMat, [
      3.88 + (i % 3) * 0.14,
      0.105 + i * 0.003,
      -1.65 + Math.floor(i / 3) * 0.15,
    ]);
    caps.add(cap);
  }
  parent.add(beer, bottle, bowl, caps);
  return { beer, bottle, bowl, caps };
}

export function disposeObject3D(root) {
  const disposedMaterials = new Set();
  const disposedGeometries = new Set();
  root.traverse((item) => {
    if (item.geometry && !disposedGeometries.has(item.geometry)) {
      item.geometry.dispose();
      disposedGeometries.add(item.geometry);
    }
    const materials = Array.isArray(item.material) ? item.material : item.material ? [item.material] : [];
    for (const mat of materials) {
      if (disposedMaterials.has(mat)) continue;
      if (mat.map) mat.map.dispose();
      mat.dispose();
      disposedMaterials.add(mat);
    }
    item.userData?.ownedTexture?.dispose?.();
  });
}
