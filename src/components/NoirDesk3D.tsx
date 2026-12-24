'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  computeTensionLighting,
  getCameraPreset,
  getThemeScenePalette,
  type NoirCameraStage,
} from '@/src/lib/noir-scene-config';
import type { ThemeSlug } from '@/src/types/game';

interface NoirDesk3DProps {
  theme: ThemeSlug;
  tension?: number;
  stage?: NoirCameraStage;
  reducedMotion?: boolean;
}

// Reusable scratch math objects (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _targetPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 0.75, -0.35);
const _scratchColor = new THREE.Color();

function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3a2417';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i += 1) {
      const y = (i / 240) * 512;
      const alpha = 0.08 + Math.random() * 0.14;
      ctx.fillStyle = i % 2 === 0 ? `rgba(18,10,5,${alpha})` : `rgba(88,56,34,${alpha * 0.7})`;
      ctx.fillRect(0, y, 512, 1.5 + Math.random() * 2.5);
    }
    for (let k = 0; k < 28; k += 1) {
      ctx.strokeStyle = `rgba(15,8,4,${0.12 + Math.random() * 0.12})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      const baseY = Math.random() * 512;
      ctx.moveTo(0, baseY);
      ctx.bezierCurveTo(170, baseY + (Math.random() - 0.5) * 14, 340, baseY + (Math.random() - 0.5) * 14, 512, baseY);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.4);
  return tex;
}

function createPaperTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8bca6';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = 'rgba(30,24,18,0.08)';
    for (let i = 0; i < 180; i += 1) {
      ctx.fillRect(Math.random() * 256, Math.random() * 320, 2, 1);
    }
    // Redacted noir dossier lines
    ctx.fillStyle = '#2b241d';
    ctx.fillRect(24, 28, 120, 10);
    for (let row = 0; row < 12; row += 1) {
      const y = 62 + row * 18;
      ctx.fillStyle = row === 3 || row === 7 ? 'rgba(20,16,14,0.82)' : 'rgba(42,35,28,0.45)';
      ctx.fillRect(24, y, 130 + ((row * 37) % 72), row === 3 || row === 7 ? 7 : 3);
    }
    // Red stamp rectangle
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.save();
    ctx.translate(166, 250);
    ctx.rotate(-0.18);
    ctx.strokeRect(-48, -16, 96, 32);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#362619';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4200; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const r = 1 + Math.random() * 2.4;
      const shade = Math.random();
      ctx.fillStyle =
        shade > 0.65
          ? `rgba(116,80,46,${0.16 + Math.random() * 0.16})`
          : shade > 0.25
            ? `rgba(68,44,26,${0.22 + Math.random() * 0.18})`
            : `rgba(22,14,8,${0.28 + Math.random() * 0.2})`;
      ctx.fillRect(x, y, r, r);
    }
    ctx.fillStyle = 'rgba(12,7,4,0.45)';
    for (let p = 0; p < 55; p += 1) {
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 256, 0.9 + Math.random() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.8, 1.2);
  return tex;
}

function createBlotterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14171a';
    ctx.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 3600; i += 1) {
      const a = 0.03 + Math.random() * 0.05;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a * 0.5})` : `rgba(0,0,0,${a * 1.4})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 320, 1.6, 1.6);
    }
    const grad = ctx.createRadialGradient(256, 160, 40, 256, 160, 300);
    grad.addColorStop(0, 'rgba(255,210,145,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = 'rgba(200,155,60,0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 484, 292);
    ctx.strokeStyle = 'rgba(200,155,60,0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(20, 20, 472, 280);
    ctx.setLineDash([]);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVenetianWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c0c10';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1600; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
    }
    ctx.save();
    ctx.rotate(-0.14);
    for (let s = 0; s < 12; s += 1) {
      const y = s * 28 - 20;
      const g = ctx.createLinearGradient(0, y, 0, y + 15);
      g.addColorStop(0, 'rgba(255,214,158,0)');
      g.addColorStop(0.5, 'rgba(255,214,158,0.16)');
      g.addColorStop(1, 'rgba(255,214,158,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-40, y, 620, 15);
    }
    ctx.restore();
    const vg = ctx.createRadialGradient(256, 130, 80, 256, 130, 320);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,4,6,0.92)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function NoirDesk3D({
  theme,
  tension = 22,
  stage = 'home',
  reducedMotion = false,
}: NoirDesk3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ theme, tension, stage, reducedMotion });
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    stateRef.current = { theme, tension, stage, reducedMotion };
  }, [theme, tension, stage, reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      queueMicrotask(() => setContextLost(true));
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const initialPalette = getThemeScenePalette(stateRef.current.theme);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialPalette.bgHex);
    scene.fog = new THREE.FogExp2(initialPalette.fogHex, 0.088);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const initialCam = getCameraPreset(stateRef.current.stage);
    const camera = new THREE.PerspectiveCamera(
      initialCam.fov,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      45
    );
    camera.position.set(...initialCam.pos);
    _currentLook.set(...initialCam.target);
    camera.lookAt(_currentLook);

    // 3-point studio lighting rig + banker lamp spot
    const hemi = new THREE.HemisphereLight(initialPalette.fillSkyHex, initialPalette.fillGroundHex, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(initialPalette.keyHex, 2.2);
    keyLight.position.set(3.2, 6.4, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialPalette.rimHex, 1.35);
    rimLight.position.set(-4.2, 3.6, -4.5);
    scene.add(rimLight);

    const lampSpot = new THREE.SpotLight(initialPalette.lampSpotHex, 9.8, 11, Math.PI * 0.28, 0.65, 1.6);
    lampSpot.position.set(-1.95, 2.35, -0.55);
    lampSpot.target.position.set(-0.35, 0.0, 0.2);
    scene.add(lampSpot);
    scene.add(lampSpot.target);

    let studioSoftbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      studioSoftbox = new THREE.RectAreaLight(initialPalette.keyHex, 2.4, 3.2, 1.4);
      studioSoftbox.position.set(1.6, 3.1, 2.1);
      studioSoftbox.lookAt(0, 0.1, 0);
      scene.add(studioSoftbox);
    }

    // Materials & procedural textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const woodTex = createWoodTexture();
    woodTex.anisotropy = maxAniso;
    const paperTex = createPaperTexture('#b91c1c');
    paperTex.anisotropy = maxAniso;
    const corkTex = createCorkTexture();
    corkTex.anisotropy = maxAniso;
    const blotterTex = createBlotterTexture();
    blotterTex.anisotropy = maxAniso;
    const wallTex = createVenetianWallTexture();
    wallTex.anisotropy = maxAniso;

    const disposables: Array<{ dispose: () => void }> = [
      envTex,
      woodTex,
      paperTex,
      corkTex,
      blotterTex,
      wallTex,
    ];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const deskMat = track(new THREE.MeshStandardMaterial({ color: initialPalette.deskHex, map: woodTex, roughness: 0.62, metalness: 0.1 }));
    const blotterMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: blotterTex, roughness: 0.84, metalness: 0.08 }));
    const brassMat = track(new THREE.MeshPhysicalMaterial({ color: 0xd4a84b, metalness: 0.94, roughness: 0.2, clearcoat: 0.45 }));
    const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.72, roughness: 0.44 }));
    const lampShadeMat = track(new THREE.MeshPhysicalMaterial({
      color: initialPalette.lampShadeHex,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 1.0,
      emissive: new THREE.Color(initialPalette.lampShadeHex),
      emissiveIntensity: 0.45,
    }));
    const bulbMat = track(new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffc870, emissiveIntensity: 2.2, roughness: 0.2 }));
    const paperMat = track(new THREE.MeshStandardMaterial({ color: 0xd9cdb8, map: paperTex, roughness: 0.92, metalness: 0.0 }));
    const folderMat = track(new THREE.MeshStandardMaterial({ color: 0x8f7148, roughness: 0.86, metalness: 0.02 }));
    const crimsonPinMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.15, emissive: 0x7f1d1d, emissiveIntensity: 0.5 }));
    const threadMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.65, roughness: 0.5 }));
    const lensMat = track(new THREE.MeshPhysicalMaterial({
      color: 0xdceeff,
      roughness: 0.06,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.38 : 1.0,
      ior: 1.52,
      thickness: 0.18,
      clearcoat: 1.0,
      depthWrite: false,
    }));

    // 1. Desk & raised leather blotter
    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(12, 0.36, 6.2)), deskMat);
    desk.position.set(0, -0.18, 0);
    desk.receiveShadow = true;
    scene.add(desk);

    const blotter = new THREE.Mesh(track(new THREE.BoxGeometry(4.9, 0.03, 2.9)), blotterMat);
    blotter.position.set(0, 0.015, 0.2);
    blotter.receiveShadow = true;
    scene.add(blotter);

    const backWallMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: wallTex,
        emissive: new THREE.Color(initialPalette.rimHex),
        emissiveMap: wallTex,
        emissiveIntensity: 0.38,
        roughness: 0.94,
        metalness: 0.04,
      })
    );
    const backWall = new THREE.Mesh(
      track(new THREE.PlaneGeometry(19, 9.2)),
      backWallMat
    );
    backWall.position.set(0, 3.6, -2.95);
    scene.add(backWall);

    const boardGroup = new THREE.Group();
    boardGroup.position.set(0.2, 2.05, -2.82);
    const corkMat = track(new THREE.MeshStandardMaterial({ color: 0xcab090, map: corkTex, roughness: 0.95, metalness: 0.02 }));
    const boardBacking = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 2.6, 0.08)), corkMat);
    boardGroup.add(boardBacking);
    const frameHGeo = track(new THREE.BoxGeometry(5.84, 0.12, 0.14));
    const frameVGeo = track(new THREE.BoxGeometry(0.12, 2.6, 0.14));
    const topFrame = new THREE.Mesh(frameHGeo, deskMat);
    topFrame.position.y = 1.32;
    const botFrame = new THREE.Mesh(frameHGeo, deskMat);
    botFrame.position.y = -1.32;
    const leftFrame = new THREE.Mesh(frameVGeo, deskMat);
    leftFrame.position.x = -2.86;
    const rightFrame = new THREE.Mesh(frameVGeo, deskMat);
    rightFrame.position.x = 2.86;
    boardGroup.add(topFrame, botFrame, leftFrame, rightFrame);

    // Pinned cards + crimson pins + dynamic 3D red threads
    const pinCoords: Array<[number, number]> = [
      [-1.95, 0.65],
      [-0.55, 0.8],
      [0.95, 0.52],
      [2.05, 0.72],
      [-1.25, -0.52],
      [0.35, -0.62],
      [1.72, -0.45],
    ];
    const cardGeo = track(new THREE.BoxGeometry(0.72, 0.88, 0.02));
    const pinGeo = track(new THREE.SphereGeometry(0.055, 10, 10));
    pinCoords.forEach(([px, py], idx) => {
      const card = new THREE.Mesh(cardGeo, idx % 3 === 0 ? folderMat : paperMat);
      card.position.set(px, py - 0.34, 0.05 + idx * 0.002);
      card.rotation.z = ((idx % 5) - 2) * 0.065;
      boardGroup.add(card);
      const pin = new THREE.Mesh(pinGeo, crimsonPinMat);
      pin.position.set(px, py, 0.075);
      boardGroup.add(pin);
    });
    const threadPairs: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [0, 4],
      [4, 5],
      [2, 5],
      [2, 3],
      [5, 6],
      [1, 5],
    ];
    threadPairs.forEach(([a, b], idx) => {
      const [ax, ay] = pinCoords[a];
      const [bx, by] = pinCoords[b];
      const midX = (ax + bx) * 0.5;
      const midY = (ay + by) * 0.5 - 0.16 - (idx % 2) * 0.08;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(ax, ay, 0.095),
        new THREE.Vector3(midX, midY, 0.18),
        new THREE.Vector3(bx, by, 0.095)
      );
      const tube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 14, 0.011, 6, false)), threadMat);
      boardGroup.add(tube);
    });
    scene.add(boardGroup);

    // 3. Composite Banker's Brass Lamp (7 parts, grounded at y=0)
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-1.95, 0, -0.58);
    const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 24)), brassMat);
    lampBase.position.y = 0.06;
    lampBase.castShadow = !isSoftwareGl;
    const lampCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.24, 0.14, 18)), darkMetalMat);
    lampCollar.position.y = 0.18;
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24, 0),
      new THREE.Vector3(-0.08, 1.35, -0.05),
      new THREE.Vector3(0.06, 2.02, 0.14),
      new THREE.Vector3(0.28, 2.15, 0.22),
    ]);
    const lampArm = new THREE.Mesh(track(new THREE.TubeGeometry(armCurve, 20, 0.045, 10, false)), brassMat);
    lampArm.castShadow = !isSoftwareGl;
    const shadePivot = new THREE.Group();
    shadePivot.position.set(0.32, 2.12, 0.24);
    shadePivot.rotation.set(0.24, 0.35, -0.2);
    const shade = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.24, 0.56, 0.34, 24, 1, true)),
      lampShadeMat
    );
    const shadeCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 24)), brassMat);
    shadeCap.position.y = 0.17;
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 14, 12)), bulbMat);
    bulb.position.y = -0.02;
    const pullChain = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6)), brassMat);
    pullChain.position.set(0.18, -0.26, 0.08);
    const beamMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffc978,
        transparent: true,
        opacity: 0.068,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const lampBeam = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.42, 1.95, 2.65, 24, 1, true)),
      beamMat
    );
    lampBeam.position.set(0.18, -1.42, 0.14);
    lampBeam.renderOrder = 4;
    shadePivot.add(shade, shadeCap, bulb, pullChain, lampBeam);
    lampGroup.add(lampBase, lampCollar, lampArm, shadePivot);
    scene.add(lampGroup);

    // 4. Case Folders & Scattered Dossiers (grounded at y=0.03)
    const folderStack = new THREE.Group();
    folderStack.position.set(-0.25, 0.03, 0.45);
    const f1 = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.05, 1.95)), folderMat);
    f1.position.y = 0.025;
    f1.rotation.y = 0.18;
    f1.castShadow = !isSoftwareGl;
    f1.receiveShadow = true;
    const f2 = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.035, 1.78)), paperMat);
    f2.position.set(0.12, 0.068, -0.08);
    f2.rotation.y = -0.09;
    f2.castShadow = !isSoftwareGl;
    const f3 = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.025, 1.62)), paperMat);
    f3.position.set(-0.35, 0.05, 0.12);
    f3.rotation.y = 0.36;
    folderStack.add(f1, f2, f3);
    scene.add(folderStack);

    // 5. Composite Magnifying Glass (4 parts)
    const magGroup = new THREE.Group();
    magGroup.position.set(1.28, 0.045, 0.85);
    magGroup.rotation.y = -0.68;
    const magRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.32, 0.035, 12, 32)), brassMat);
    magRim.rotation.x = Math.PI / 2;
    magRim.position.y = 0.035;
    const magLens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.3, 0.024, 28)), lensMat);
    magLens.position.y = 0.035;
    magLens.renderOrder = 3;
    const magCollar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.045, 0.12, 12)), brassMat);
    magCollar.rotation.z = Math.PI / 2;
    magCollar.position.set(0.38, 0.035, 0);
    const magHandle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.045, 0.06, 0.62, 14)),
      track(new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.52, metalness: 0.1 }))
    );
    magHandle.rotation.z = Math.PI / 2;
    magHandle.position.set(0.74, 0.04, 0);
    magGroup.add(magRim, magLens, magCollar, magHandle);
    scene.add(magGroup);

    // 6. Courtroom Gavel (4 parts, glides closer during 'court' stage)
    const gavelGroup = new THREE.Group();
    gavelGroup.position.set(2.05, 0.03, -0.55);
    gavelGroup.rotation.y = 0.42;
    const soundBlock = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.38, 0.09, 24)), deskMat);
    soundBlock.position.y = 0.045;
    const gavelHead = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 18)), deskMat);
    gavelHead.rotation.x = Math.PI / 2;
    gavelHead.position.set(-0.08, 0.2, 0.0);
    const gavelBand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.116, 0.116, 0.05, 18)), brassMat);
    gavelBand.rotation.x = Math.PI / 2;
    gavelBand.position.set(-0.08, 0.2, 0.0);
    const gavelHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.04, 0.72, 12)), deskMat);
    gavelHandle.rotation.z = Math.PI / 2;
    gavelHandle.position.set(0.28, 0.16, 0.0);
    gavelGroup.add(soundBlock, gavelHead, gavelBand, gavelHandle);
    scene.add(gavelGroup);

    const sealEnvelope = new THREE.Group();
    sealEnvelope.position.set(-1.55, 0.032, 1.02);
    sealEnvelope.rotation.y = 0.28;
    const envBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.022, 0.62)), folderMat);
    envBody.position.y = 0.011;
    const waxSeal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.095, 0.022, 18)), crimsonPinMat);
    waxSeal.position.set(0, 0.028, 0.03);
    const brassRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.012, 8, 22)), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.set(0.28, 0.026, -0.14);
    sealEnvelope.add(envBody, waxSeal, brassRing);
    scene.add(sealEnvelope);

    // 7. Composite Detective Dictaphone / Reel Recorder (5 parts, reels spin with tension)
    const recorderGroup = new THREE.Group();
    recorderGroup.position.set(1.62, 0.032, -0.12);
    recorderGroup.rotation.y = -0.34;
    const recChassis = new THREE.Mesh(track(new THREE.BoxGeometry(0.74, 0.09, 0.5)), darkMetalMat);
    recChassis.position.y = 0.045;
    recChassis.castShadow = !isSoftwareGl;
    const recPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.66, 0.015, 0.42)), brassMat);
    recPlate.position.y = 0.092;
    const reelGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.024, 18));
    const reelLeft = new THREE.Mesh(reelGeo, darkMetalMat);
    reelLeft.position.set(-0.14, 0.11, -0.02);
    const reelRight = new THREE.Mesh(reelGeo, darkMetalMat);
    reelRight.position.set(0.14, 0.11, -0.02);
    const recLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 10, 10)), crimsonPinMat);
    recLed.position.set(0.26, 0.105, 0.14);
    recorderGroup.add(recChassis, recPlate, reelLeft, reelRight, recLed);
    scene.add(recorderGroup);

    // Soft contact shadows grounding key desk props
    const contactMat = track(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false }));
    const contactGeo = track(new THREE.CircleGeometry(0.65, 24));
    [
      [-1.95, 0.033, -0.58, 1.05],
      [-0.25, 0.031, 0.45, 1.5],
      [1.62, 0.031, -0.12, 0.78],
    ].forEach(([cx, cy, cz, sc]) => {
      const disc = new THREE.Mesh(contactGeo, contactMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(cx, cy, cz);
      disc.scale.setScalar(sc);
      scene.add(disc);
    });

    // 8. Instanced dust motes floating inside the lamp light
    const dustCount = 96;
    const dustGeo = track(new THREE.SphereGeometry(0.018, 6, 6));
    const dustMat = track(new THREE.MeshBasicMaterial({ color: initialPalette.dustHex, transparent: true, opacity: 0.46 }));
    const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    const dustSeeds = Array.from({ length: dustCount }, () => ({
      x: (Math.random() - 0.5) * 6.8,
      y: 0.2 + Math.random() * 3.4,
      z: (Math.random() - 0.5) * 4.4 - 0.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.18 + Math.random() * 0.32,
      scale: 0.65 + Math.random() * 0.9,
    }));
    dustSeeds.forEach((s, idx) => {
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      dustMesh.setMatrixAt(idx, _dummy.matrix);
    });
    dustMesh.computeBoundingSphere();
    dustMesh.frustumCulled = false;
    scene.add(dustMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Subtle pointer parallax
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation / frame pacing loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.08, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const { theme: curTheme, tension: curTension, stage: curStage, reducedMotion: curReduced } = stateRef.current;
      const motionOff = curReduced || osReduced;

      const pal = getThemeScenePalette(curTheme);
      const tLight = computeTensionLighting(curTension);

      // Theme & tension reactive lighting (zero-GC scratch Color reuse)
      const lerpRate = motionOff ? 1 : delta * 2.6;
      const fogObj = scene.fog as THREE.FogExp2;
      (scene.background as THREE.Color).lerp(_scratchColor.setHex(pal.bgHex), lerpRate);
      fogObj.color.lerp(_scratchColor.setHex(pal.fogHex), lerpRate);
      fogObj.density = 0.08 + (curTension / 100) * 0.022;
      hemi.color.lerp(_scratchColor.setHex(pal.fillSkyHex), lerpRate);
      hemi.groundColor.lerp(_scratchColor.setHex(pal.fillGroundHex), lerpRate);
      keyLight.color.lerp(_scratchColor.setHex(pal.keyHex), lerpRate);
      keyLight.intensity = 2.15 + (curTension / 100) * 0.25;
      rimLight.color.lerp(_scratchColor.setHex(pal.rimHex), lerpRate);
      rimLight.intensity = 1.28 * tLight.rimIntensityBoost;
      lampSpot.color.lerp(_scratchColor.setHex(pal.lampSpotHex), lerpRate);
      beamMat.color.lerp(_scratchColor.setHex(pal.lampSpotHex), lerpRate);
      dustMat.color.lerp(_scratchColor.setHex(pal.dustHex), lerpRate);
      deskMat.color.lerp(_scratchColor.setHex(pal.deskHex), motionOff ? 1 : delta * 1.8);
      if (studioSoftbox) {
        studioSoftbox.color.lerp(_scratchColor.setHex(pal.keyHex), lerpRate);
      }
      lampShadeMat.color.lerp(_scratchColor.setHex(pal.lampShadeHex), motionOff ? 1 : delta * 2.2);
      lampShadeMat.emissive.lerp(_scratchColor.setHex(pal.lampShadeHex), motionOff ? 1 : delta * 2.2);
      backWallMat.emissive.lerp(_scratchColor.setHex(pal.rimHex), motionOff ? 1 : delta * 2.2);
      backWallMat.emissiveIntensity = 0.3 + (tLight.rimIntensityBoost - 1) * 0.26;
      threadMat.emissiveIntensity = tLight.threadEmissiveIntensity;

      if (!motionOff) {
        const flicker = 1 + Math.sin(elapsed * 19.3) * Math.sin(elapsed * 7.1) * tLight.flickerStrength;
        lampSpot.intensity = 10.6 * flicker;
        beamMat.opacity = (0.062 + (tLight.rimIntensityBoost - 1) * 0.032) * Math.max(0.75, flicker);
        shadePivot.rotation.z = -0.2 + Math.sin(elapsed * 0.85) * 0.015;
        reelLeft.rotation.y += delta * (0.65 + (curTension / 100) * 1.6);
        reelRight.rotation.y += delta * (0.65 + (curTension / 100) * 1.6);
      }

      // Smoothly damp camera to stage preset + subtle parallax
      const preset = getCameraPreset(curStage);
      _targetPos.set(
        preset.pos[0] + (motionOff ? 0 : pointerX * 0.35),
        preset.pos[1] - (motionOff ? 0 : pointerY * 0.16),
        preset.pos[2]
      );
      _lookAt.set(...preset.target);
      if (motionOff) {
        camera.position.copy(_targetPos);
        _currentLook.copy(_lookAt);
        camera.fov = preset.fov;
        camera.updateProjectionMatrix();
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.2, delta);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _lookAt.x, 3.5, delta);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _lookAt.y, 3.5, delta);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _lookAt.z, 3.5, delta);
        const nextFov = THREE.MathUtils.damp(camera.fov, preset.fov, 3.0, delta);
        if (Math.abs(nextFov - camera.fov) > 0.02) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
      }
      camera.lookAt(_currentLook);

      // Court gavel gently shifts toward foreground in 'court' stage
      const gavelTargetX = curStage === 'court' ? 0.92 : 2.05;
      const gavelTargetZ = curStage === 'court' ? 0.55 : -0.55;
      gavelGroup.position.x = THREE.MathUtils.damp(gavelGroup.position.x, gavelTargetX, 3.0, delta);
      gavelGroup.position.z = THREE.MathUtils.damp(gavelGroup.position.z, gavelTargetZ, 3.0, delta);

      // Drift dust motes
      if (!motionOff) {
        dustSeeds.forEach((s, idx) => {
          const yOffset = ((elapsed * s.speed * tLight.dustSpeedScale + s.phase) % 3.4);
          _dummy.position.set(
            s.x + Math.sin(elapsed * 0.4 + s.phase) * 0.16,
            0.2 + yOffset,
            s.z + Math.cos(elapsed * 0.35 + s.phase) * 0.12
          );
          _dummy.scale.setScalar(s.scale);
          _dummy.updateMatrix();
          dustMesh.setMatrixAt(idx, _dummy.matrix);
        });
        dustMesh.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposables.forEach((res) => res.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (contextLost) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse at 30% 15%, rgba(217,119,6,0.18), transparent 55%), linear-gradient(180deg, #111014 0%, #09090b 100%)',
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      data-theme={theme}
      data-stage={stage}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
