'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createBarGuest,
  disposeObject3D,
  installBarRoom,
  placeTableDetails,
} from '../lib/three/BarSceneKit.js';

function createLobbyCard(value: string, suit: string, red = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 356;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Group();

  ctx.fillStyle = '#f4eddc';
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 348, 18);
  ctx.fill();
  ctx.strokeStyle = '#c9a55a';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = red ? '#a32626' : '#17211d';
  ctx.font = '900 72px Georgia';
  ctx.textAlign = 'left';
  ctx.fillText(value, 22, 78);
  ctx.font = '92px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(suit, 128, 220);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 1.02),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }),
  );
  card.rotation.x = -Math.PI / 2;
  card.userData.ownedTexture = texture;
  return card;
}

export function FdpLobby3D() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0907);
    scene.fog = new THREE.Fog(0x0d0907, 18, 34);
    scene.add(new THREE.HemisphereLight(0xffdfaa, 0x100805, 1.28));
    const key = new THREE.DirectionalLight(0xffd79b, 2.4);
    key.position.set(3, 10, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa92e1b, 0.85);
    rim.position.set(-6, 3, -2);
    scene.add(rim);

    const root = installBarRoom(scene);
    placeTableDetails(root);

    const guestSpots: Array<[number, number, number]> = [
      [-5.75, 0, 0.1],
      [5.75, 0, -0.15],
      [-3.2, 0, -3.55],
      [0, 0, -4.42],
      [3.25, 0, -3.52],
    ];
    const guests = guestSpots.map((spot, index) => {
      const guest = createBarGuest(index + 1);
      guest.position.set(...spot);
      guest.lookAt(0, 0.45, 0);
      scene.add(guest);
      return guest;
    });

    const cardValues = [
      ['A', '♠', false],
      ['7', '♥', true],
      ['K', '♣', false],
      ['Q', '♦', true],
      ['4', '♠', false],
    ] as const;
    const cards = cardValues.map(([value, suit, red], index) => {
      const card = createLobbyCard(value, suit, red);
      card.position.set(-1.55 + index * 0.76, 0.13 + index * 0.005, 0.45 + Math.abs(index - 2) * 0.08);
      card.rotation.z = (index - 2) * -0.08;
      scene.add(card);
      return card;
    });

    const vira = createLobbyCard('J', '♦', true);
    vira.position.set(2.72, 0.13, -0.55);
    vira.rotation.z = 0.15;
    scene.add(vira);
    cards.push(vira);

    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 50);
    let targetYaw = 0;
    let yaw = 0;
    let dragging = false;
    let dragStartX = 0;
    let yawAtDragStart = 0;

    const frameCamera = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const portrait = height > width;
      const radius = portrait ? 14.6 : 11.8;
      const centerX = portrait ? 0 : -0.8;
      camera.position.set(
        centerX + Math.sin(yaw) * radius,
        portrait ? 9.5 : 6.5,
        Math.cos(yaw) * radius,
      );
      camera.fov = portrait ? 59 : 52;
      camera.aspect = width / height;
      camera.lookAt(centerX, portrait ? 0.1 : 0.3, -1.25);
      camera.updateProjectionMatrix();
    };

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      frameCamera();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const pointerDown = (event: PointerEvent) => {
      dragging = true;
      dragStartX = event.clientX;
      yawAtDragStart = targetYaw;
      canvas.setPointerCapture(event.pointerId);
    };
    const pointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      targetYaw = THREE.MathUtils.clamp(yawAtDragStart - (event.clientX - dragStartX) * 0.0025, -0.24, 0.24);
    };
    const pointerUp = (event: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);

    const timer = new THREE.Timer();
    let frame = 0;
    const render = () => {
      frame = requestAnimationFrame(render);
      timer.update();
      const elapsed = timer.getElapsed();
      yaw = THREE.MathUtils.lerp(yaw, targetYaw, 0.075);
      frameCamera();
      guests.forEach((guest, index) => {
        guest.position.y = Math.sin(elapsed * 1.05 + index) * 0.012;
        if (guest.userData.head) {
          guest.userData.head.rotation.y = Math.sin(elapsed * 0.55 + index * 0.7) * 0.08;
        }
      });
      renderer.render(scene, camera);
    };
    render();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      for (const guest of guests) {
        scene.remove(guest);
        disposeObject3D(guest);
      }
      for (const card of cards) {
        scene.remove(card);
        disposeObject3D(card);
      }
      scene.remove(root);
      disposeObject3D(root);
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      style={{ touchAction: 'pan-y' }}
      aria-label="Mesa tridimensional do Bar da Firma"
    />
  );
}
