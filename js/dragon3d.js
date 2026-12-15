/* ==========================================================================
   全球龍族博物圖鑑 · Interactive 3D Procedural Dragon Studio (Three.js ESM)
   Pure JavaScript (Zero TypeScript, Zero 404 external model dependencies)
   ========================================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

(function () {
  'use strict';

  const mountEl = document.getElementById('dragon-3d-mount');
  if (!mountEl) {
    return;
  }

  // Software WebGL detection (used strictly for rendering cost & frame pacing)
  const isSoftwareGl = (() => {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch (_err) {
      return true;
    }
  })();

  // Pre-allocated math helpers (zero GC inside animation loop)
  const _vec3A = new THREE.Vector3();
  const _vec3B = new THREE.Vector3();
  const _vec3C = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3(1, 1, 1);
  const _mat4 = new THREE.Matrix4();
  const _color = new THREE.Color();

  const SPECIES_PROFILES = {
    'SPEC-001': {
      archetype: 'eastern',
      primary: '#1b6656',
      belly: '#d6a54a',
      accent: '#38bdf8',
      horn: '#e6c887',
      metalness: 0.25,
      roughness: 0.34,
      wingType: 'none',
      legs: 4,
      scalePattern: 'scales'
    },
    'SPEC-002': {
      archetype: 'western',
      primary: '#7f1d1d',
      belly: '#b45309',
      accent: '#f97316',
      horn: '#292524',
      metalness: 0.36,
      roughness: 0.38,
      wingType: 'bat',
      legs: 4,
      scalePattern: 'plates'
    },
    'SPEC-003': {
      archetype: 'wyvern',
      primary: '#4b5563',
      belly: '#cbd5e1',
      accent: '#84cc16',
      horn: '#1e293b',
      metalness: 0.28,
      roughness: 0.42,
      wingType: 'wyvern',
      legs: 2,
      scalePattern: 'scales'
    },
    'SPEC-004': {
      archetype: 'serpent',
      primary: '#16354d',
      belly: '#67e8f9',
      accent: '#22d3ee',
      horn: '#0e7490',
      metalness: 0.4,
      roughness: 0.26,
      wingType: 'none',
      legs: 0,
      scalePattern: 'abyss'
    },
    'SPEC-005': {
      archetype: 'feathered',
      primary: '#0f766e',
      belly: '#eab308',
      accent: '#34d399',
      horn: '#dc2626',
      metalness: 0.3,
      roughness: 0.35,
      wingType: 'feather',
      legs: 2,
      scalePattern: 'feather'
    },
    'SPEC-006': {
      archetype: 'hydra',
      primary: '#3f5228',
      belly: '#a3b18a',
      accent: '#84cc16',
      horn: '#1c1917',
      metalness: 0.18,
      roughness: 0.46,
      wingType: 'none',
      legs: 4,
      heads: 7,
      scalePattern: 'scales'
    },
    'SPEC-007': {
      archetype: 'eastern',
      primary: '#1d4ed8',
      belly: '#e2e8f0',
      accent: '#60a5fa',
      horn: '#f8fafc',
      metalness: 0.32,
      roughness: 0.28,
      wingType: 'none',
      legs: 4,
      hasOrb: true,
      scalePattern: 'scales'
    },
    'SPEC-008': {
      archetype: 'western',
      primary: '#991b1b',
      belly: '#d97706',
      accent: '#fb923c',
      horn: '#f59e0b',
      metalness: 0.35,
      roughness: 0.36,
      wingType: 'bat',
      legs: 4,
      scalePattern: 'plates'
    },
    'SPEC-009': {
      archetype: 'wyvern',
      primary: '#3b3347',
      belly: '#94a3b8',
      accent: '#a3e635',
      horn: '#27272a',
      metalness: 0.25,
      roughness: 0.44,
      wingType: 'wyvern',
      legs: 2,
      scalePattern: 'scales'
    },
    'SPEC-010': {
      archetype: 'drake',
      primary: '#574234',
      belly: '#a16207',
      accent: '#f97316',
      horn: '#44403c',
      metalness: 0.45,
      roughness: 0.54,
      wingType: 'none',
      legs: 4,
      scalePattern: 'plates'
    },
    'SPEC-011': {
      archetype: 'serpent',
      primary: '#115e59',
      belly: '#e7e5e4',
      accent: '#38bdf8',
      horn: '#f5f5f4',
      metalness: 0.22,
      roughness: 0.3,
      wingType: 'none',
      legs: 2,
      flippers: true,
      scalePattern: 'abyss'
    },
    'SPEC-012': {
      archetype: 'lindworm',
      primary: '#44403c',
      belly: '#a8a29e',
      accent: '#84cc16',
      horn: '#292524',
      metalness: 0.2,
      roughness: 0.62,
      wingType: 'none',
      legs: 2,
      forelegsOnly: true,
      scalePattern: 'plates'
    }
  };

  const ENV_PRESETS = {
    museum: {
      bg: 0x161920,
      fogDensity: 0.017,
      keyColor: 0xfff1dc,
      keyIntensity: 2.35,
      hemiSky: 0x9bb8d8,
      hemiGround: 0x3b3127,
      hemiIntensity: 0.95,
      rimColor: 0x7dd3fc,
      rimIntensity: 1.15
    },
    volcanic: {
      bg: 0x1d110e,
      fogDensity: 0.02,
      keyColor: 0xffb36b,
      keyIntensity: 2.55,
      hemiSky: 0x9a3412,
      hemiGround: 0x29130c,
      hemiIntensity: 0.85,
      rimColor: 0xf97316,
      rimIntensity: 1.5
    },
    abyss: {
      bg: 0x09131d,
      fogDensity: 0.022,
      keyColor: 0xa5f3fc,
      keyIntensity: 2.1,
      hemiSky: 0x0e7490,
      hemiGround: 0x081018,
      hemiIntensity: 0.9,
      rimColor: 0x38bdf8,
      rimIntensity: 1.45
    }
  };

  const CAM_PRESETS = {
    overview: { pos: [7.8, 3.8, 8.6], target: [0, 0.7, 0] },
    head: { pos: [3.3, 2.2, 4.4], target: [2.2, 1.35, 0] },
    top: { pos: [0.2, 11.2, 3.6], target: [0, 0.4, 0] },
    side: { pos: [0.1, 1.8, 10.6], target: [0, 0.7, 0] },
    rider: { pos: [-3.4, 2.75, 0.1], target: [3.8, 1.15, 0] }
  };

  const ELEMENT_COLORS = {
    fire: [0xff4500, 0xff9a1f, 0xfef08a],
    storm: [0x38bdf8, 0xe0f2fe, 0x818cf8],
    water: [0x0ea5e9, 0xbae6fd, 0x22d3ee],
    venom: [0x84cc16, 0x22c55e, 0xd9f99d],
    wind: [0x34d399, 0xfde047, 0x99f6e4]
  };

  // UI elements
  const ui = {
    frame: document.getElementById('studio-3d-frame'),
    speciesSelect: document.getElementById('studio-3d-species'),
    explodeSlider: document.getElementById('studio-3d-explode'),
    explodeVal: document.getElementById('studio-3d-explode-val'),
    collapseBtn: document.getElementById('studio-3d-collapse-btn'),
    dockWrap: document.getElementById('studio-3d-dock-wrap'),
    pilotBtn: document.getElementById('studio-3d-pilot-btn'),
    resetBtn: document.getElementById('studio-3d-reset-btn'),
    breathBtn: document.getElementById('studio-3d-breath-btn'),
    feedBtn: document.getElementById('studio-3d-feed-btn'),
    badgeId: document.getElementById('studio-3d-id'),
    badgeAnatomy: document.getElementById('studio-3d-anatomy'),
    badgeTitle: document.getElementById('studio-3d-title'),
    badgeLatin: document.getElementById('studio-3d-latin'),
    telemetry: document.getElementById('studio-3d-telemetry'),
    actionBtns: Array.from(document.querySelectorAll('.js-3d-action')),
    camBtns: Array.from(document.querySelectorAll('.js-3d-cam')),
    envBtns: Array.from(document.querySelectorAll('.js-3d-env')),
    flyBtns: Array.from(document.querySelectorAll('.js-3d-fly'))
  };

  // Local helper to read species & localization cleanly
  function getLang() {
    return document.documentElement.lang === 'vi' ? 'vi' : 'zh';
  }

  function getSpeciesList() {
    return window.DRAGON_SPECIES || [];
  }

  function getLocalizedSpecies(id) {
    const raw = getSpeciesList().find((s) => s.id === id) || getSpeciesList()[0];
    if (!raw) return null;
    const lang = getLang();
    const viMap = window.DRAGON_SPECIES_VI || {};
    if (lang === 'vi' && viMap[raw.id]) {
      return Object.assign({}, raw, viMap[raw.id]);
    }
    return raw;
  }

  function t3d(key, fallback) {
    const lang = getLang();
    const dict = (window.DRAGON_I18N && window.DRAGON_I18N[lang]) || {};
    return dict[key] !== undefined ? dict[key] : fallback;
  }

  // Deterministic terrain height function
  function groundHeightAt(x, z) {
    const r = Math.sqrt(x * x + z * z);
    const crater = Math.max(0, (r - 5.5) * 0.22);
    const ridge = Math.sin(x * 0.26) * Math.cos(z * 0.24) * 0.85 + Math.sin((x + z) * 0.45) * 0.35;
    return -3.2 + crater + Math.min(1, r / 7) * ridge;
  }

  // ========================================================================
  // Three.js Renderer, Scene & Studio Lighting Initialization
  // ========================================================================
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const initWidth = mountEl.clientWidth || 960;
  const initHeight = mountEl.clientHeight || 560;
  renderer.setSize(initWidth, initHeight);
  mountEl.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const scene = new THREE.Scene();
  const initialEnv = ENV_PRESETS.museum;
  scene.background = new THREE.Color(initialEnv.bg);
  scene.fog = new THREE.FogExp2(initialEnv.bg, initialEnv.fogDensity);

  // Mandatory Studio Environment Map (RoomEnvironment + PMREMGenerator)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRenderTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(44, initWidth / initHeight, 0.1, 140);
  camera.position.set(...CAM_PRESETS.overview.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 2.6;
  controls.maxDistance = 22;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.target.set(...CAM_PRESETS.overview.target);
  controls.update();

  // Three-point lighting rig (max 1 shadow caster for optimal FPS)
  const hemiLight = new THREE.HemisphereLight(initialEnv.hemiSky, initialEnv.hemiGround, initialEnv.hemiIntensity);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(initialEnv.keyColor, initialEnv.keyIntensity);
  keyLight.position.set(8, 12, 7);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  const d = 11;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(initialEnv.rimColor, initialEnv.rimIntensity);
  rimLight.position.set(-9, 6, -8);
  scene.add(rimLight);

  const breathPointLight = new THREE.PointLight(0xf97316, 0, 14, 2);
  scene.add(breathPointLight);

  // ========================================================================
  // Procedural Textures (Zero External Assets)
  // ========================================================================
  const disposableResources = [];

  function createScaleTextures(primaryHex, accentHex, pattern) {
    const size = 256;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const ctx = albedoCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    ctx.fillStyle = primaryHex;
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);

    const rows = pattern === 'plates' ? 8 : 14;
    const cols = pattern === 'plates' ? 8 : 14;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let r = -1; r <= rows; r++) {
      for (let c = -1; c <= cols; c++) {
        const offsetX = (r % 2) * (cellW * 0.5);
        const cx = c * cellW + offsetX;
        const cy = r * cellH;

        ctx.save();
        bctx.save();
        ctx.translate(cx, cy);
        bctx.translate(cx, cy);

        if (pattern === 'feather') {
          ctx.beginPath();
          ctx.ellipse(0, 0, cellW * 0.36, cellH * 0.72, 0.2, 0, Math.PI * 2);
          ctx.fillStyle = (r + c) % 3 === 0 ? accentHex : primaryHex;
          ctx.globalAlpha = 0.72;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1;
          ctx.stroke();

          bctx.beginPath();
          bctx.ellipse(0, 0, cellW * 0.35, cellH * 0.7, 0.2, 0, Math.PI * 2);
          bctx.fillStyle = '#c8c8c8';
          bctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -cellH * 0.55);
          ctx.lineTo(cellW * 0.52, 0);
          ctx.lineTo(0, cellH * 0.55);
          ctx.lineTo(-cellW * 0.52, 0);
          ctx.closePath();
          ctx.fillStyle = (r + c) % 5 === 0 && pattern === 'abyss' ? accentHex : primaryHex;
          ctx.globalAlpha = (r + c) % 5 === 0 && pattern === 'abyss' ? 0.55 : 0.9;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.34)';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          const grad = bctx.createRadialGradient(0, -cellH * 0.12, 1, 0, 0, cellW * 0.55);
          grad.addColorStop(0, '#f0f0f0');
          grad.addColorStop(1, '#303030');
          bctx.beginPath();
          bctx.moveTo(0, -cellH * 0.52);
          bctx.lineTo(cellW * 0.48, 0);
          bctx.lineTo(0, cellH * 0.52);
          bctx.lineTo(-cellW * 0.48, 0);
          bctx.closePath();
          bctx.fillStyle = grad;
          bctx.fill();
        }

        ctx.restore();
        bctx.restore();
      }
    }

    const albedoMap = new THREE.CanvasTexture(albedoCanvas);
    albedoMap.colorSpace = THREE.SRGBColorSpace;
    albedoMap.wrapS = THREE.RepeatWrapping;
    albedoMap.wrapT = THREE.RepeatWrapping;
    albedoMap.repeat.set(3, 2);
    albedoMap.anisotropy = maxAnisotropy;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(3, 2);
    bumpMap.anisotropy = maxAnisotropy;

    return { albedoMap, bumpMap };
  }

  function createRadialShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ========================================================================
  // Natural Outdoor Basalt Terrain & Instanced Rock Perimeter
  // ========================================================================
  const terrainGroup = new THREE.Group();
  scene.add(terrainGroup);

  const terrainGeo = new THREE.PlaneGeometry(78, 78, 56, 56);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.92,
    metalness: 0.08
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainGroup.add(terrainMesh);

  // Soft contact shadow plane directly beneath the dragon
  const shadowGeo = new THREE.PlaneGeometry(6.6, 4.4);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: createRadialShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.48
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.set(0, groundHeightAt(0, 0) + 0.03, 0);
  terrainGroup.add(contactShadowMesh);

  // Instanced basalt rock outcrops framing natural perimeter (with ±15% scale & tint variation)
  const rockCount = 52;
  const rockGeo = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.1
  });
  const rockInstances = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInstances.castShadow = !isSoftwareGl;
  rockInstances.receiveShadow = true;
  const rockDummy = new THREE.Object3D();

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + (i % 3) * 0.17;
    const radius = 10.5 + ((i * 7) % 19);
    const rx = Math.cos(angle) * radius;
    const rz = Math.sin(angle) * radius;
    const ry = groundHeightAt(rx, rz);
    const baseScale = 0.85 + ((i * 13) % 10) * 0.12;
    const sx = baseScale * (0.88 + ((i * 3) % 7) * 0.04);
    const sy = baseScale * (0.7 + ((i * 5) % 8) * 0.11);
    const sz = baseScale * (0.86 + ((i * 11) % 6) * 0.05);

    rockDummy.position.set(rx, ry + sy * 0.32, rz);
    rockDummy.rotation.set(i * 0.4, angle, i * 0.25);
    rockDummy.scale.set(sx, sy, sz);
    rockDummy.updateMatrix();
    rockInstances.setMatrixAt(i, rockDummy.matrix);

    const tint = 0.16 + ((i * 17) % 10) * 0.015;
    _color.setRGB(tint, tint * 1.04, tint * 1.12);
    rockInstances.setColorAt(i, _color);
  }
  rockInstances.instanceMatrix.needsUpdate = true;
  if (rockInstances.instanceColor) rockInstances.instanceColor.needsUpdate = true;
  rockInstances.computeBoundingSphere();
  terrainGroup.add(rockInstances);

  // ========================================================================
  // Pre-Allocated 3D Particle Pool (Elemental Breath + Meat Splash, Zero GC)
  // ========================================================================
  const PARTICLE_COUNT = 110;
  const particleGeo = new THREE.IcosahedronGeometry(0.16, 1);
  const particleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92
  });
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
  particleMesh.frustumCulled = false;
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(particleMesh);

  const particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      baseScale: 1
    });
    _mat4.makeScale(0, 0, 0);
    particleMesh.setMatrixAt(i, _mat4);
    particleMesh.setColorAt(i, _color.setHex(0xffffff));
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  // 3D Meat Chunk Prey Mesh
  const preyGroup = new THREE.Group();
  const meatGeo = new THREE.CapsuleGeometry(0.24, 0.34, 6, 12);
  meatGeo.rotateZ(Math.PI / 2);
  const meatMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45, metalness: 0.05 });
  const meatBody = new THREE.Mesh(meatGeo, meatMat);
  const boneGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.78, 8);
  boneGeo.rotateZ(Math.PI / 2);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.65, metalness: 0.02 });
  const boneMesh = new THREE.Mesh(boneGeo, boneMat);
  preyGroup.add(meatBody, boneMesh);
  preyGroup.visible = false;
  scene.add(preyGroup);

  const preyState = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0
  };

  // Pre-allocated 3D Sky Prey Targets for mid-air hunting during Pilot Mode
  const SKY_PREY_COUNT = 3;
  const skyPreyList = [];
  const skyRingGeo = new THREE.TorusGeometry(0.65, 0.055, 8, 24);
  const skyRingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 });
  for (let i = 0; i < SKY_PREY_COUNT; i++) {
    const grp = new THREE.Group();
    const mBody = new THREE.Mesh(meatGeo, meatMat);
    const bMesh = new THREE.Mesh(boneGeo, boneMat);
    const ring = new THREE.Mesh(skyRingGeo, skyRingMat);
    grp.add(mBody, bMesh, ring);
    const angle = (i / SKY_PREY_COUNT) * Math.PI * 2 + 0.6;
    const rad = 11 + i * 3.5;
    const sx = Math.cos(angle) * rad;
    const sz = Math.sin(angle) * rad;
    const sy = groundHeightAt(sx, sz) + 3.2 + (i % 2) * 1.6;
    grp.position.set(sx, sy, sz);
    grp.visible = false;
    scene.add(grp);
    skyPreyList.push({
      mesh: grp,
      ring: ring,
      baseY: sy,
      phase: i * 1.7
    });
  }

  // ========================================================================
  // Procedural Multi-Part 3D Dragon Builder (8-14 distinct anatomical parts)
  // ========================================================================
  function trackDisposable(obj) {
    disposableResources.push(obj);
    return obj;
  }

  function disposeDragonResources() {
    while (disposableResources.length > 0) {
      const res = disposableResources.pop();
      if (res && typeof res.dispose === 'function') {
        res.dispose();
      }
    }
  }

  function makeExtrudedFin(width, height, depth) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(width * 0.55, height * 0.45);
    shape.lineTo(0, height);
    shape.lineTo(-width * 0.38, height * 0.35);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.35,
      bevelSize: depth * 0.3,
      bevelSegments: 2
    });
    geo.center();
    return trackDisposable(geo);
  }

  function buildHeadAssembly(materials, profile, scaleFactor) {
    const headGroup = new THREE.Group();
    headGroup.scale.setScalar(scaleFactor);

    // Upper skull & snout (beveled ExtrudeGeometry)
    const skullShape = new THREE.Shape();
    skullShape.moveTo(-0.42, -0.14);
    skullShape.lineTo(0.85, -0.05);
    skullShape.lineTo(0.95, 0.08);
    skullShape.lineTo(0.32, 0.28);
    skullShape.lineTo(-0.35, 0.32);
    skullShape.closePath();
    const skullGeo = trackDisposable(
      new THREE.ExtrudeGeometry(skullShape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.07,
        bevelSegments: 2
      })
    );
    skullGeo.translate(0, 0, -0.21);
    const skullMesh = new THREE.Mesh(skullGeo, materials.primary);
    skullMesh.castShadow = !isSoftwareGl;
    headGroup.add(skullMesh);

    // Articulated lower jaw pivot
    const jawPivot = new THREE.Group();
    jawPivot.position.set(-0.08, -0.14, 0);
    const jawGeo = trackDisposable(new THREE.BoxGeometry(0.92, 0.14, 0.34));
    jawGeo.translate(0.42, -0.04, 0);
    const jawMesh = new THREE.Mesh(jawGeo, materials.belly);
    jawMesh.castShadow = !isSoftwareGl;
    jawPivot.add(jawMesh);

    // Fang accents
    const fangGeo = trackDisposable(new THREE.ConeGeometry(0.032, 0.14, 6));
    const fangL = new THREE.Mesh(fangGeo, materials.horn);
    fangL.position.set(0.76, 0.05, 0.12);
    const fangR = fangL.clone();
    fangR.position.z = -0.12;
    jawPivot.add(fangL, fangR);
    headGroup.add(jawPivot);

    // Glowing eyes
    const eyeGeo = trackDisposable(new THREE.SphereGeometry(0.072, 10, 10));
    const eyeL = new THREE.Mesh(eyeGeo, materials.accent);
    eyeL.position.set(0.28, 0.18, 0.23);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.23;
    headGroup.add(eyeL, eyeR);

    // Horns / Antlers / Feather Crown depending on archetype
    if (profile.archetype === 'eastern') {
      const antlerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2, 0.25, 0),
        new THREE.Vector3(-0.65, 0.56, 0.12),
        new THREE.Vector3(-1.05, 0.72, 0.04)
      ]);
      const antlerGeo = trackDisposable(new THREE.TubeGeometry(antlerCurve, 12, 0.042, 7, false));
      const antL = new THREE.Mesh(antlerGeo, materials.horn);
      antL.position.z = 0.18;
      const antR = new THREE.Mesh(antlerGeo, materials.horn);
      antR.position.z = -0.18;
      antR.scale.z = -1;
      headGroup.add(antL, antR);

      // Whiskers
      const whiskerGeo = trackDisposable(new THREE.CylinderGeometry(0.012, 0.004, 0.9, 6));
      whiskerGeo.rotateZ(Math.PI * 0.62);
      const wL = new THREE.Mesh(whiskerGeo, materials.accent);
      wL.position.set(0.75, -0.02, 0.26);
      const wR = wL.clone();
      wR.position.z = -0.26;
      headGroup.add(wL, wR);
    } else if (profile.archetype === 'feathered') {
      const plumeGeo = makeExtrudedFin(0.26, 0.85, 0.05);
      for (let i = 0; i < 7; i++) {
        const plume = new THREE.Mesh(plumeGeo, i % 2 === 0 ? materials.accent : materials.horn);
        const angle = (i - 3) * 0.28;
        plume.position.set(-0.28, 0.28 + Math.cos(angle) * 0.12, Math.sin(angle) * 0.34);
        plume.rotation.set(angle * 0.6, 0, 0.55);
        headGroup.add(plume);
      }
    } else {
      const hornGeo = trackDisposable(new THREE.ConeGeometry(0.085, 0.78, 8));
      hornGeo.rotateZ(Math.PI * 0.38);
      const hornL = new THREE.Mesh(hornGeo, materials.horn);
      hornL.position.set(-0.42, 0.42, 0.2);
      const hornR = hornL.clone();
      hornR.position.z = -0.2;
      headGroup.add(hornL, hornR);
    }

    // Breath emitter anchor inside jaws
    const breathAnchor = new THREE.Object3D();
    breathAnchor.position.set(0.95, 0.02, 0);
    headGroup.add(breathAnchor);

    return { headGroup, jawPivot, breathAnchor };
  }

  function buildWingAssembly(materials, profile, sideSign) {
    const wingPivot = new THREE.Group();
    wingPivot.userData.side = sideSign;

    const span = profile.wingType === 'wyvern' ? 3.5 : profile.wingType === 'feather' ? 3.1 : 3.9;
    const armLen = span * 0.44;

    // Upper & outer wing spar bones (high metal/bone contrast)
    const sparGeo1 = trackDisposable(new THREE.CapsuleGeometry(0.08, armLen, 6, 10));
    sparGeo1.rotateX((Math.PI / 2) * sideSign);
    sparGeo1.translate(0, 0, (armLen * 0.5) * sideSign);
    const sparMesh1 = new THREE.Mesh(sparGeo1, materials.horn);
    sparMesh1.castShadow = !isSoftwareGl;
    wingPivot.add(sparMesh1);

    const outerLen = span * 0.58;
    const sparGeo2 = trackDisposable(new THREE.CapsuleGeometry(0.055, outerLen, 6, 10));
    sparGeo2.rotateX((Math.PI / 2) * sideSign);
    sparGeo2.translate(-0.35, -0.05, (armLen + outerLen * 0.48) * sideSign);
    const sparMesh2 = new THREE.Mesh(sparGeo2, materials.horn);
    sparMesh2.castShadow = !isSoftwareGl;
    wingPivot.add(sparMesh2);

    if (profile.wingType === 'feather') {
      const featherGeo = makeExtrudedFin(0.55, 1.55, 0.04);
      for (let i = 0; i < 8; i++) {
        const feather = new THREE.Mesh(featherGeo, i % 2 === 0 ? materials.primary : materials.accent);
        const dist = (0.45 + i * 0.36) * sideSign;
        feather.position.set(-0.7 - i * 0.1, -0.04, dist);
        feather.rotation.set(Math.PI / 2, 0, Math.PI * 0.48);
        wingPivot.add(feather);
      }
    } else {
      // Sculpted leathery membrane
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0.25, 0);
      wingShape.lineTo(0.1, span);
      wingShape.lineTo(-1.35, span * 0.86);
      wingShape.lineTo(-1.65, span * 0.45);
      wingShape.lineTo(-1.15, span * 0.08);
      wingShape.closePath();

      const memGeo = trackDisposable(
        new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.035,
          bevelEnabled: false
        })
      );
      memGeo.rotateX((Math.PI / 2) * sideSign);
      const memMesh = new THREE.Mesh(memGeo, materials.membrane);
      memMesh.castShadow = !isSoftwareGl;
      wingPivot.add(memMesh);
    }

    return wingPivot;
  }

  function buildLegAssembly(materials, isFront, isFlipper) {
    const legPivot = new THREE.Group();
    if (isFlipper) {
      const flipGeo = makeExtrudedFin(0.75, 1.45, 0.08);
      flipGeo.rotateX(Math.PI / 2);
      const flipMesh = new THREE.Mesh(flipGeo, materials.primary);
      flipMesh.position.set(-0.25, -0.2, 0.45);
      legPivot.add(flipMesh);
      return legPivot;
    }

    const thighGeo = trackDisposable(new THREE.CapsuleGeometry(0.15, 0.56, 6, 10));
    const thigh = new THREE.Mesh(thighGeo, materials.primary);
    thigh.position.set(0, -0.34, 0);
    thigh.rotation.z = isFront ? 0.18 : -0.25;
    thigh.castShadow = !isSoftwareGl;
    legPivot.add(thigh);

    const shinGeo = trackDisposable(new THREE.CapsuleGeometry(0.1, 0.52, 6, 10));
    const shin = new THREE.Mesh(shinGeo, materials.belly);
    shin.position.set(isFront ? 0.12 : -0.14, -0.82, 0);
    shin.rotation.z = isFront ? -0.15 : 0.22;
    shin.castShadow = !isSoftwareGl;
    legPivot.add(shin);

    const clawGeo = trackDisposable(new THREE.ConeGeometry(0.05, 0.26, 6));
    clawGeo.rotateZ(-Math.PI * 0.42);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(clawGeo, materials.horn);
      claw.position.set((isFront ? 0.22 : 0.02) + 0.1, -1.1, c * 0.1);
      legPivot.add(claw);
    }
    return legPivot;
  }

  function registerPart(group, explodeVec, explodeList) {
    group.userData.basePos = group.position.clone();
    group.userData.explodeVec = explodeVec;
    explodeList.push(group);
  }

  function buildDragonRig(speciesId) {
    disposeDragonResources();

    const profile = SPECIES_PROFILES[speciesId] || SPECIES_PROFILES['SPEC-001'];
    const { albedoMap, bumpMap } = createScaleTextures(profile.primary, profile.accent, profile.scalePattern);
    trackDisposable(albedoMap);
    trackDisposable(bumpMap);

    const materials = {
      primary: trackDisposable(
        new THREE.MeshStandardMaterial({
          map: albedoMap,
          bumpMap: bumpMap,
          bumpScale: 0.055,
          roughness: profile.roughness,
          metalness: profile.metalness
        })
      ),
      belly: trackDisposable(
        new THREE.MeshStandardMaterial({
          color: profile.belly,
          roughness: Math.min(0.92, profile.roughness + 0.28),
          metalness: Math.max(0.05, profile.metalness - 0.15)
        })
      ),
      horn: trackDisposable(
        new THREE.MeshStandardMaterial({
          color: profile.horn,
          roughness: 0.25,
          metalness: 0.62
        })
      ),
      accent: trackDisposable(
        new THREE.MeshStandardMaterial({
          color: profile.accent,
          emissive: profile.accent,
          emissiveIntensity: 0.95,
          roughness: 0.2,
          metalness: 0.3
        })
      ),
      membrane: trackDisposable(
        new THREE.MeshPhysicalMaterial({
          color: profile.primary,
          emissive: profile.accent,
          emissiveIntensity: 0.1,
          roughness: 0.62,
          metalness: 0.06,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88
        })
      )
    };

    const root = new THREE.Group();
    const rig = {
      root,
      profile,
      explodeParts: [],
      wings: [],
      tailSegments: [],
      secondaryHeads: [],
      jawPivots: [],
      breathAnchors: [],
      headPivot: null,
      orbMesh: null
    };

    const isSerpentine =
      profile.archetype === 'eastern' ||
      profile.archetype === 'serpent' ||
      profile.archetype === 'feathered' ||
      profile.archetype === 'lindworm';

    // 1. Primary Torso / Serpentine Body
    const torsoGroup = new THREE.Group();
    if (isSerpentine) {
      const spinePoints = [
        new THREE.Vector3(-2.6, 0.2, 0.35),
        new THREE.Vector3(-1.3, -0.15, -0.45),
        new THREE.Vector3(0, 0.3, 0.3),
        new THREE.Vector3(1.25, 0.65, -0.25),
        new THREE.Vector3(2.2, 1.35, 0)
      ];
      const curve = new THREE.CatmullRomCurve3(spinePoints);
      const bodyGeo = trackDisposable(new THREE.TubeGeometry(curve, 36, profile.archetype === 'serpent' ? 0.42 : 0.36, 14, false));
      const bodyMesh = new THREE.Mesh(bodyGeo, materials.primary);
      bodyMesh.castShadow = !isSoftwareGl;
      torsoGroup.add(bodyMesh);

      // Belly keel ridge
      const keelGeo = trackDisposable(new THREE.TubeGeometry(curve, 24, 0.24, 10, false));
      const keelMesh = new THREE.Mesh(keelGeo, materials.belly);
      keelMesh.position.y = -0.14;
      torsoGroup.add(keelMesh);
    } else {
      const chestGeo = trackDisposable(new THREE.CapsuleGeometry(0.68, 1.55, 8, 16));
      chestGeo.rotateZ(Math.PI / 2);
      const chestMesh = new THREE.Mesh(chestGeo, materials.primary);
      chestMesh.scale.set(1, 0.92, 0.86);
      chestMesh.castShadow = !isSoftwareGl;
      torsoGroup.add(chestMesh);

      const sternumGeo = trackDisposable(new THREE.CapsuleGeometry(0.5, 1.35, 8, 14));
      sternumGeo.rotateZ(Math.PI / 2);
      const sternumMesh = new THREE.Mesh(sternumGeo, materials.belly);
      sternumMesh.position.set(0.06, -0.24, 0);
      torsoGroup.add(sternumMesh);
    }
    root.add(torsoGroup);
    registerPart(torsoGroup, new THREE.Vector3(0, 0, 0), rig.explodeParts);

    // 2. Dorsal Fin / Armor Spine Plates
    const dorsalGroup = new THREE.Group();
    const plateCount = isSerpentine ? 11 : 7;
    const dorsalGeo = makeExtrudedFin(0.36, profile.archetype === 'serpent' ? 0.68 : 0.46, 0.08);
    for (let i = 0; i < plateCount; i++) {
      const frac = i / (plateCount - 1);
      const plate = new THREE.Mesh(dorsalGeo, i % 2 === 0 ? materials.horn : materials.accent);
      plate.position.set(-1.9 + frac * 3.4, isSerpentine ? 0.42 + Math.sin(frac * 4) * 0.22 : 0.72, 0);
      plate.rotation.z = -0.25;
      plate.castShadow = !isSoftwareGl;
      dorsalGroup.add(plate);
    }
    root.add(dorsalGroup);
    registerPart(dorsalGroup, new THREE.Vector3(0, 1.65, 0), rig.explodeParts);

    // 3. Neck & Head Assembly (Single or 7-Headed Hydra!)
    if (profile.heads && profile.heads > 1) {
      const hydraCount = profile.heads;
      for (let h = 0; h < hydraCount; h++) {
        const offsetFrac = (h - (hydraCount - 1) / 2) / ((hydraCount - 1) / 2);
        const hGroup = new THREE.Group();
        hGroup.position.set(1.1, 0.35, offsetFrac * 0.62);

        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.55, 0.75 + Math.abs(offsetFrac) * 0.35, offsetFrac * 0.45),
          new THREE.Vector3(1.25, 1.05 + (1 - Math.abs(offsetFrac)) * 0.4, offsetFrac * 0.65)
        ]);
        const neckGeo = trackDisposable(new THREE.TubeGeometry(neckCurve, 14, 0.14, 8, false));
        const neckMesh = new THREE.Mesh(neckGeo, materials.primary);
        neckMesh.castShadow = !isSoftwareGl;
        hGroup.add(neckMesh);

        const built = buildHeadAssembly(materials, profile, 0.66);
        built.headGroup.position.set(1.28, 1.05 + (1 - Math.abs(offsetFrac)) * 0.4, offsetFrac * 0.65);
        built.headGroup.rotation.y = -offsetFrac * 0.25;
        hGroup.add(built.headGroup);

        root.add(hGroup);
        registerPart(hGroup, new THREE.Vector3(1.6, 0.75, offsetFrac * 1.4), rig.explodeParts);
        rig.secondaryHeads.push({ group: hGroup, phase: h * 0.9, baseRotY: -offsetFrac * 0.18 });
        rig.jawPivots.push(built.jawPivot);
        rig.breathAnchors.push(built.breathAnchor);
      }
      rig.headPivot = rig.secondaryHeads[3].group;
    } else {
      const neckHeadGroup = new THREE.Group();
      neckHeadGroup.position.set(isSerpentine ? 2.15 : 1.05, isSerpentine ? 1.32 : 0.45, 0);

      if (!isSerpentine) {
        const neckCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.55, 0.55, 0),
          new THREE.Vector3(1.15, 0.88, 0)
        ]);
        const neckGeo = trackDisposable(new THREE.TubeGeometry(neckCurve, 14, 0.3, 12, false));
        const neckMesh = new THREE.Mesh(neckGeo, materials.primary);
        neckMesh.castShadow = !isSoftwareGl;
        neckHeadGroup.add(neckMesh);
      }

      const built = buildHeadAssembly(materials, profile, 1.0);
      built.headGroup.position.set(isSerpentine ? 0.25 : 1.25, isSerpentine ? 0.05 : 0.9, 0);
      neckHeadGroup.add(built.headGroup);

      root.add(neckHeadGroup);
      registerPart(neckHeadGroup, new THREE.Vector3(1.8, 0.75, 0), rig.explodeParts);
      rig.headPivot = neckHeadGroup;
      rig.jawPivots.push(built.jawPivot);
      rig.breathAnchors.push(built.breathAnchor);
    }

    // 4. Wings (Bat / Wyvern / Feathered)
    if (profile.wingType !== 'none') {
      const wingX = profile.wingType === 'wyvern' ? 0.45 : 0.55;
      const wingY = 0.52;
      const leftWing = buildWingAssembly(materials, profile, 1);
      leftWing.position.set(wingX, wingY, 0.42);
      root.add(leftWing);
      registerPart(leftWing, new THREE.Vector3(0, 1.1, 2.2), rig.explodeParts);

      const rightWing = buildWingAssembly(materials, profile, -1);
      rightWing.position.set(wingX, wingY, -0.42);
      root.add(rightWing);
      registerPart(rightWing, new THREE.Vector3(0, 1.1, -2.2), rig.explodeParts);

      rig.wings.push(leftWing, rightWing);
    }

    // 5. Limbs (4 legs, 2 hind legs, 2 forelegs, or 2 flippers)
    if (profile.legs > 0) {
      if (profile.legs === 4) {
        const coords = [
          { x: 0.78, y: isSerpentine ? 0.45 : -0.15, z: 0.52, front: true },
          { x: 0.78, y: isSerpentine ? 0.45 : -0.15, z: -0.52, front: true },
          { x: -0.95, y: isSerpentine ? 0.05 : -0.15, z: 0.52, front: false },
          { x: -0.95, y: isSerpentine ? 0.05 : -0.15, z: -0.52, front: false }
        ];
        coords.forEach((c) => {
          const leg = buildLegAssembly(materials, c.front, false);
          leg.position.set(c.x, c.y, c.z);
          root.add(leg);
          registerPart(leg, new THREE.Vector3(c.x * 0.45, -1.25, Math.sign(c.z) * 1.15), rig.explodeParts);
        });
      } else if (profile.legs === 2) {
        const xPos = profile.forelegsOnly || profile.flippers ? 0.75 : -0.45;
        const yPos = isSerpentine ? 0.2 : -0.15;
        [0.48, -0.48].forEach((zPos) => {
          const leg = buildLegAssembly(materials, !!profile.forelegsOnly, !!profile.flippers);
          leg.position.set(xPos, yPos, zPos * (profile.flippers ? 0.85 : 1));
          if (profile.flippers && zPos < 0) leg.scale.z = -1;
          root.add(leg);
          registerPart(leg, new THREE.Vector3(0, -1.25, Math.sign(zPos) * 1.25), rig.explodeParts);
        });
      }
    }

    // Optional Ryū Tidal Pearl Orb (SPEC-007)
    if (profile.hasOrb) {
      const orbGeo = trackDisposable(new THREE.SphereGeometry(0.28, 20, 20));
      const orbMat = trackDisposable(
        new THREE.MeshPhysicalMaterial({
          color: 0xf87171,
          emissive: 0xef4444,
          emissiveIntensity: 0.55,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1.0
        })
      );
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.position.set(1.45, 0.15, 0.65);
      root.add(orb);
      registerPart(orb, new THREE.Vector3(1.2, -0.4, 1.3), rig.explodeParts);
      rig.orbMesh = orb;
    }

    // 6. Articulated Segmented Tail
    const tailContainer = new THREE.Group();
    tailContainer.position.set(isSerpentine ? -2.55 : -1.22, isSerpentine ? 0.2 : 0.02, 0);
    let parentLink = tailContainer;
    const segCount = 6;
    for (let s = 0; s < segCount; s++) {
      const segPivot = new THREE.Group();
      if (s > 0) segPivot.position.set(-0.62, 0, 0);
      const r0 = 0.3 - s * 0.038;
      const r1 = 0.25 - s * 0.036;
      const segGeo = trackDisposable(new THREE.CylinderGeometry(Math.max(0.04, r1), Math.max(0.06, r0), 0.66, 10));
      segGeo.rotateZ(Math.PI / 2);
      segGeo.translate(-0.31, 0, 0);
      const segMesh = new THREE.Mesh(segGeo, materials.primary);
      segMesh.castShadow = !isSoftwareGl;
      segPivot.add(segMesh);

      // Tail Tip Specialization
      if (s === segCount - 1) {
        if (profile.wingType === 'wyvern' || profile.archetype === 'western') {
          const tipGeo = makeExtrudedFin(0.42, 0.64, 0.06);
          tipGeo.rotateZ(Math.PI / 2);
          const tip = new THREE.Mesh(tipGeo, materials.accent);
          tip.position.set(-0.72, 0, 0);
          segPivot.add(tip);
        } else if (profile.archetype === 'serpent' && profile.flippers) {
          const flukeGeo = makeExtrudedFin(0.55, 0.95, 0.07);
          flukeGeo.rotateX(Math.PI / 2);
          flukeGeo.rotateZ(Math.PI / 2);
          const fluke = new THREE.Mesh(flukeGeo, materials.accent);
          fluke.position.set(-0.75, 0, 0);
          segPivot.add(fluke);
        }
      }

      parentLink.add(segPivot);
      rig.tailSegments.push(segPivot);
      parentLink = segPivot;
    }
    root.add(tailContainer);
    registerPart(tailContainer, new THREE.Vector3(-2.1, 0.2, 0), rig.explodeParts);

    // Seat root comfortably above terrain
    root.position.set(0, 0.45, 0);
    return rig;
  }

  // ========================================================================
  // State, Interaction & Animation Loop
  // ========================================================================
  const studioState = {
    speciesId: 'SPEC-001',
    actionMode: 'idle', // 'idle' | 'dive'
    pilotMode: false,
    envMode: 'museum',
    camPreset: 'overview',
    targetExplode: 0,
    currentExplode: 0,
    jawOpenTimer: 0,
    breathTimer: 0,
    lungeTimer: 0,
    camTransitioning: false,
    targetCamPos: new THREE.Vector3(...CAM_PRESETS.overview.pos),
    targetCamLook: new THREE.Vector3(...CAM_PRESETS.overview.target),
    dockCollapsed: false,
    flight: {
      posX: 0,
      posY: 0.45,
      posZ: 0,
      yaw: 0,
      pitch: 0,
      bankRoll: 0,
      speed: 0,
      velY: 0,
      preyCaught: 0
    },
    keys: {
      forward: false,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false
    }
  };

  let activeRig = buildDragonRig(studioState.speciesId);
  scene.add(activeRig.root);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function populateSpeciesDropdown() {
    if (!ui.speciesSelect) return;
    const list = getSpeciesList();
    ui.speciesSelect.innerHTML = list
      .map((item) => {
        const loc = getLocalizedSpecies(item.id) || item;
        return `<option value="${item.id}" ${item.id === studioState.speciesId ? 'selected' : ''}>${item.id} · ${loc.name}</option>`;
      })
      .join('');
  }

  function updateBadgeInfo() {
    const loc = getLocalizedSpecies(studioState.speciesId);
    if (!loc) return;
    if (ui.badgeId) ui.badgeId.textContent = loc.id;
    if (ui.badgeAnatomy) ui.badgeAnatomy.textContent = loc.limbsCount || loc.anatomy;
    if (ui.badgeTitle) ui.badgeTitle.textContent = loc.name;
    if (ui.badgeLatin) ui.badgeLatin.textContent = loc.latinName;
  }

  function updateTelemetryHud() {
    if (!ui.telemetry) return;
    const f = studioState.flight;
    const groundY = groundHeightAt(f.posX, f.posZ);
    const alt = Math.max(0.5, f.posY - groundY).toFixed(1);
    const spdKmh = Math.round(Math.abs(f.speed) * 18);
    if (getLang() === 'vi') {
      ui.telemetry.textContent = `Tốc độ ${spdKmh} km/h · Độ cao ${alt}m · Săn mồi ${f.preyCaught}`;
    } else {
      ui.telemetry.textContent = `時速 ${spdKmh} km/h · 高度 ${alt}m · 獵食 ${f.preyCaught}`;
    }
  }

  function syncPilotButton() {
    if (!ui.pilotBtn) return;
    ui.pilotBtn.classList.toggle('is-active', studioState.pilotMode);
    ui.pilotBtn.setAttribute('aria-pressed', String(studioState.pilotMode));
    ui.pilotBtn.textContent = studioState.pilotMode
      ? t3d('studioPilotOn', '自主操控：關閉')
      : t3d('studioPilotOff', '自主操控：開啟');

    for (let i = 0; i < skyPreyList.length; i++) {
      skyPreyList[i].mesh.visible = studioState.pilotMode;
    }
  }

  function setPilotMode(enabled, switchToRider) {
    studioState.pilotMode = Boolean(enabled);
    syncPilotButton();
    if (studioState.pilotMode && switchToRider) {
      applyCameraPreset('rider');
    }
  }

  function resetDragonPosition() {
    const f = studioState.flight;
    f.posX = 0;
    f.posZ = 0;
    f.posY = 0.45;
    f.yaw = 0;
    f.pitch = 0;
    f.bankRoll = 0;
    f.speed = 0;
    f.velY = 0;
    activeRig.root.position.set(0, f.posY, 0);
    activeRig.root.rotation.set(0, 0, 0);
    contactShadowMesh.position.set(0, groundHeightAt(0, 0) + 0.03, 0);
    setPilotMode(false, false);
    applyCameraPreset('overview');
    updateTelemetryHud();
  }

  function selectSpecies3D(id, scrollIntoView) {
    if (!SPECIES_PROFILES[id]) return;
    studioState.speciesId = id;
    if (ui.speciesSelect) ui.speciesSelect.value = id;

    scene.remove(activeRig.root);
    activeRig = buildDragonRig(id);
    activeRig.root.position.set(studioState.flight.posX, studioState.flight.posY, studioState.flight.posZ);
    activeRig.root.rotation.y = studioState.flight.yaw;
    scene.add(activeRig.root);
    updateBadgeInfo();

    if (scrollIntoView && ui.frame) {
      const section = document.getElementById('dragon-3d-studio');
      if (section) section.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function applyEnvPreset(envKey) {
    const env = ENV_PRESETS[envKey] || ENV_PRESETS.museum;
    studioState.envMode = envKey;
    scene.background.setHex(env.bg);
    scene.fog.color.setHex(env.bg);
    scene.fog.density = env.fogDensity;
    keyLight.color.setHex(env.keyColor);
    keyLight.intensity = env.keyIntensity;
    hemiLight.color.setHex(env.hemiSky);
    hemiLight.groundColor.setHex(env.hemiGround);
    hemiLight.intensity = env.hemiIntensity;
    rimLight.color.setHex(env.rimColor);
    rimLight.intensity = env.rimIntensity;

    ui.envBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.env === envKey);
    });
  }

  function applyCameraPreset(camKey) {
    const preset = CAM_PRESETS[camKey] || CAM_PRESETS.overview;
    const f = studioState.flight;
    studioState.camPreset = camKey;

    if (camKey === 'rider') {
      const fwdX = Math.cos(f.yaw);
      const fwdZ = -Math.sin(f.yaw);
      studioState.targetCamPos.set(f.posX - fwdX * 4.2, f.posY + 2.35, f.posZ - fwdZ * 4.2);
      studioState.targetCamLook.set(f.posX + fwdX * 4.2, f.posY + 0.75, f.posZ + fwdZ * 4.2);
    } else {
      studioState.targetCamPos.set(f.posX + preset.pos[0], f.posY + preset.pos[1] - 0.45, f.posZ + preset.pos[2]);
      studioState.targetCamLook.set(f.posX + preset.target[0], f.posY + preset.target[1] - 0.45, f.posZ + preset.target[2]);
    }
    studioState.camTransitioning = true;

    ui.camBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.cam === camKey);
    });
  }

  function spawnParticle(x, y, z, vx, vy, vz, life, scale, colorHex) {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = life;
        p.maxLife = life;
        p.baseScale = scale;
        particleMesh.setColorAt(i, _color.setHex(colorHex));
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
        return;
      }
    }
  }

  function trigger3DBreath() {
    const sp = getLocalizedSpecies(studioState.speciesId);
    const element = (sp && sp.elementType) || 'fire';
    const palette = ELEMENT_COLORS[element] || ELEMENT_COLORS.fire;

    studioState.breathTimer = 1.45;
    studioState.jawOpenTimer = 1.1;
    breathPointLight.color.setHex(palette[0]);

    const f = studioState.flight;
    const fwdX = Math.cos(f.yaw);
    const fwdZ = -Math.sin(f.yaw);
    const baseSpeed = 7.5 + Math.max(0, f.speed) * 0.65;

    const anchors = activeRig.breathAnchors;
    for (let a = 0; a < anchors.length; a++) {
      anchors[a].getWorldPosition(_vec3A);
      for (let k = 0; k < (anchors.length > 1 ? 6 : 24); k++) {
        const spreadSide = (Math.random() - 0.5) * 2.4;
        const spreadY = (Math.random() - 0.5) * 2.1;
        spawnParticle(
          _vec3A.x,
          _vec3A.y,
          _vec3A.z,
          fwdX * baseSpeed - fwdZ * spreadSide,
          spreadY + Math.sin(f.pitch) * 3.0,
          fwdZ * baseSpeed + fwdX * spreadSide,
          0.65 + Math.random() * 0.45,
          0.85 + Math.random() * 1.15,
          palette[(k + a) % palette.length]
        );
      }
    }
  }

  function trigger3DMeatThrow() {
    const f = studioState.flight;
    const fwdX = Math.cos(f.yaw);
    const fwdZ = -Math.sin(f.yaw);
    const sideOffset = (Math.random() - 0.5) * 2.0;

    preyState.active = true;
    preyState.x = f.posX + fwdX * 7.2 - fwdZ * sideOffset;
    preyState.y = f.posY - 0.5;
    preyState.z = f.posZ + fwdZ * 7.2 + fwdX * sideOffset;
    preyState.vx = -fwdX * 5.8 + fwdZ * (sideOffset * 0.85);
    preyState.vy = 4.8;
    preyState.vz = -fwdZ * 5.8 - fwdX * (sideOffset * 0.85);
    preyGroup.visible = true;
    preyGroup.position.set(preyState.x, preyState.y, preyState.z);
    studioState.jawOpenTimer = 0.85;
  }

  function toggleDockCollapse() {
    studioState.dockCollapsed = !studioState.dockCollapsed;
    if (ui.dockWrap) {
      ui.dockWrap.classList.toggle('is-collapsed', studioState.dockCollapsed);
    }
    if (ui.collapseBtn) {
      ui.collapseBtn.setAttribute('aria-expanded', String(!studioState.dockCollapsed));
      ui.collapseBtn.textContent = studioState.dockCollapsed
        ? t3d('studioExpand', '▴ 展開 3D 控制列')
        : t3d('studioCollapse', '▾ 收起 3D 控制列');
    }
  }

  // Cancel preset transition immediately when user interacts with OrbitControls
  controls.addEventListener('start', () => {
    studioState.camTransitioning = false;
  });

  // Bind UI controls
  if (ui.speciesSelect) {
    ui.speciesSelect.addEventListener('change', (e) => {
      selectSpecies3D(e.target.value, false);
    });
  }

  if (ui.explodeSlider) {
    ui.explodeSlider.addEventListener('input', (e) => {
      const pct = Number(e.target.value) || 0;
      studioState.targetExplode = pct / 100;
      if (ui.explodeVal) ui.explodeVal.textContent = pct + '%';
    });
  }

  if (ui.pilotBtn) {
    ui.pilotBtn.addEventListener('click', () => {
      setPilotMode(!studioState.pilotMode, !studioState.pilotMode);
    });
  }

  if (ui.resetBtn) {
    ui.resetBtn.addEventListener('click', resetDragonPosition);
  }

  ui.actionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      studioState.actionMode = btn.dataset.action || 'idle';
      ui.actionBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  if (ui.breathBtn) {
    ui.breathBtn.addEventListener('click', trigger3DBreath);
  }
  if (ui.feedBtn) {
    ui.feedBtn.addEventListener('click', trigger3DMeatThrow);
  }

  ui.camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyCameraPreset(btn.dataset.cam || 'overview');
    });
  });

  ui.envBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      applyEnvPreset(btn.dataset.env || 'museum');
    });
  });

  if (ui.collapseBtn) {
    ui.collapseBtn.addEventListener('click', toggleDockCollapse);
  }

  // Holdable on-screen flight buttons (mouse & touch)
  ui.flyBtns.forEach((btn) => {
    const cmd = btn.dataset.fly;
    if (!cmd) return;
    const pressOn = (e) => {
      e.preventDefault();
      if (!studioState.pilotMode) {
        setPilotMode(true, false);
      }
      studioState.keys[cmd] = true;
      btn.classList.add('is-held');
    };
    const pressOff = () => {
      studioState.keys[cmd] = false;
      btn.classList.remove('is-held');
    };
    btn.addEventListener('pointerdown', pressOn);
    btn.addEventListener('pointerup', pressOff);
    btn.addEventListener('pointerleave', pressOff);
    btn.addEventListener('pointercancel', pressOff);
  });

  // Keyboard flight controls (WASD / Arrows / Q / E / Shift / Space / H)
  function mapKeyToFlight(e) {
    const k = e.key.toLowerCase();
    if (k === 'w' || e.key === 'ArrowUp') return 'forward';
    if (k === 's' || e.key === 'ArrowDown') return 'backward';
    if (k === 'a' || e.key === 'ArrowLeft') return 'left';
    if (k === 'd' || e.key === 'ArrowRight') return 'right';
    if (k === 'e' || k === 'r') return 'up';
    if (k === 'q' || k === 'c') return 'down';
    if (e.key === 'Shift') return 'boost';
    return null;
  }

  window.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA')) {
      return;
    }
    const modal = document.getElementById('specimen-modal');
    if (modal && !modal.hidden) return;

    const inside3d = active && active.closest('#dragon-3d-studio');
    if (!studioState.pilotMode && !inside3d) return;

    if (e.key.toLowerCase() === 'h' && inside3d) {
      e.preventDefault();
      toggleDockCollapse();
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      trigger3DBreath();
      return;
    }

    const mapped = mapKeyToFlight(e);
    if (mapped) {
      e.preventDefault();
      if (!studioState.pilotMode) {
        setPilotMode(true, false);
      }
      studioState.keys[mapped] = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    const mapped = mapKeyToFlight(e);
    if (mapped) {
      studioState.keys[mapped] = false;
    }
  });

  function clearFlightKeys() {
    Object.keys(studioState.keys).forEach((k) => {
      studioState.keys[k] = false;
    });
    ui.flyBtns.forEach((b) => b.classList.remove('is-held'));
  }
  window.addEventListener('blur', clearFlightKeys);

  // Cross-app event listeners (from catalog cards, modal, and language switcher)
  window.addEventListener('dragon:select3d', (e) => {
    const detail = e.detail || {};
    if (detail.id) {
      selectSpecies3D(detail.id, Boolean(detail.scrollIntoView));
    }
  });

  window.addEventListener('dragon:langchange', () => {
    populateSpeciesDropdown();
    updateBadgeInfo();
    syncPilotButton();
    updateTelemetryHud();
    if (ui.collapseBtn) {
      ui.collapseBtn.textContent = studioState.dockCollapsed
        ? t3d('studioExpand', '▴ 展開 3D 控制列')
        : t3d('studioCollapse', '▾ 收起 3D 控制列');
    }
  });

  // ResizeObserver for crisp viewport sizing
  function handleResize() {
    const w = mountEl.clientWidth;
    const h = mountEl.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  }
  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(handleResize);
    ro.observe(mountEl);
  }

  // Initialize dropdowns, badge & telemetry once DOM/data is ready
  populateSpeciesDropdown();
  updateBadgeInfo();
  syncPilotButton();
  updateTelemetryHud();

  // ========================================================================
  // Main Render Loop (requestAnimationFrame on GPU, afterDraw on Software GL)
  // ========================================================================
  const clock = new THREE.Clock();
  let frameId = 0;

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    const delta = Math.min(0.05, clock.getDelta());
    const elapsed = clock.getElapsedTime();

    const f = studioState.flight;
    const keys = studioState.keys;
    const isBoost = keys.boost || studioState.actionMode === 'dive';
    const flapSpeed = isBoost || Math.abs(f.speed) > 2 ? 6.4 : 2.8;
    const hoverAmp = isBoost ? 0.24 : 0.14;

    const prevX = f.posX;
    const prevY = f.posY;
    const prevZ = f.posZ;

    // 1. Direct 3D Flight & Steering Physics
    const turnInput = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    f.yaw += turnInput * 2.1 * delta;
    f.bankRoll = THREE.MathUtils.damp(f.bankRoll, turnInput * -0.42, 7, delta);

    let targetSpeed = 0;
    if (keys.forward) targetSpeed = keys.boost ? 14 : 8.5;
    else if (keys.backward) targetSpeed = -4.0;
    else if (keys.boost) targetSpeed = 13.5;

    f.speed = THREE.MathUtils.damp(f.speed, targetSpeed, 4.5, delta);

    const climbInput = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    f.velY = THREE.MathUtils.damp(f.velY, climbInput * 6.2, 6, delta);
    f.pitch = THREE.MathUtils.damp(f.pitch, climbInput * 0.28 - (isBoost && f.speed > 4 ? 0.12 : 0), 7, delta);

    const fwdX = Math.cos(f.yaw);
    const fwdZ = -Math.sin(f.yaw);
    f.posX += fwdX * f.speed * delta;
    f.posZ += fwdZ * f.speed * delta;
    f.posY += f.velY * delta;

    // Soft valley boundary so dragon stays inside navigable canyon
    const distFromCenter = Math.sqrt(f.posX * f.posX + f.posZ * f.posZ);
    if (distFromCenter > 26) {
      const pull = 26 / distFromCenter;
      f.posX *= pull;
      f.posZ *= pull;
    }

    const groundBelow = groundHeightAt(f.posX, f.posZ);
    const minAltOffset = activeRig.profile.archetype === 'drake' || activeRig.profile.archetype === 'lindworm' ? 1.55 : 2.1;
    const minY = groundBelow + minAltOffset;
    const maxY = 12.5;
    if (f.posY < minY) f.posY = minY;
    if (f.posY > maxY) f.posY = maxY;

    if (studioState.lungeTimer > 0) {
      studioState.lungeTimer = Math.max(0, studioState.lungeTimer - delta);
    }
    const lungeOffset = studioState.lungeTimer > 0 ? Math.sin(studioState.lungeTimer * Math.PI * 3.5) * 0.48 : 0;

    activeRig.root.position.set(
      f.posX + fwdX * lungeOffset,
      f.posY + Math.sin(elapsed * flapSpeed * 0.7) * hoverAmp,
      f.posZ + fwdZ * lungeOffset
    );
    activeRig.root.rotation.order = 'YXZ';
    activeRig.root.rotation.y = f.yaw;
    activeRig.root.rotation.z = f.pitch;
    activeRig.root.rotation.x = f.bankRoll;

    // Keep contact shadow aligned on terrain directly below dragon
    contactShadowMesh.position.set(f.posX, groundBelow + 0.04, f.posZ);
    const altGap = Math.max(0, f.posY - groundBelow);
    const shadowScale = Math.max(0.45, 1.15 - altGap * 0.055);
    contactShadowMesh.scale.set(shadowScale, shadowScale, 1);

    // Move camera & orbit target along with dragon so orbiting & flying work seamlessly together
    const dx = f.posX - prevX;
    const dy = f.posY - prevY;
    const dz = f.posZ - prevZ;
    if (studioState.pilotMode && (dx !== 0 || dy !== 0 || dz !== 0)) {
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
      controls.target.x += dx;
      controls.target.y += dy;
      controls.target.z += dz;
    }

    // Check sky prey hunting collisions in Pilot Mode
    if (studioState.pilotMode) {
      for (let i = 0; i < skyPreyList.length; i++) {
        const sp = skyPreyList[i];
        sp.mesh.position.y = sp.baseY + Math.sin(elapsed * 2.2 + sp.phase) * 0.42;
        sp.mesh.rotation.y += delta * 1.4;
        sp.ring.rotation.x += delta * 1.1;

        _vec3A.set(f.posX, f.posY, f.posZ);
        if (_vec3A.distanceTo(sp.mesh.position) < 2.65) {
          f.preyCaught += 1;
          studioState.jawOpenTimer = 0.45;
          studioState.lungeTimer = 0.25;
          for (let k = 0; k < 20; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 2.2 + Math.random() * 4.0;
            spawnParticle(
              sp.mesh.position.x,
              sp.mesh.position.y,
              sp.mesh.position.z,
              Math.cos(ang) * spd,
              Math.random() * 3.0,
              Math.sin(ang) * spd,
              0.55 + Math.random() * 0.3,
              0.75 + Math.random() * 0.55,
              k % 3 === 0 ? 0xfbbf24 : 0xb91c1c
            );
          }
          // Respawn sky prey elsewhere in valley
          const nAng = Math.random() * Math.PI * 2;
          const nRad = 9 + Math.random() * 14;
          const nx = Math.cos(nAng) * nRad;
          const nz = Math.sin(nAng) * nRad;
          sp.baseY = groundHeightAt(nx, nz) + 2.6 + Math.random() * 3.8;
          sp.mesh.position.set(nx, sp.baseY, nz);
        }
      }
    }

    updateTelemetryHud();

    // 2. Smooth Damped Exploded View Separation
    studioState.currentExplode = THREE.MathUtils.damp(studioState.currentExplode, studioState.targetExplode, 7, delta);
    for (let i = 0; i < activeRig.explodeParts.length; i++) {
      const part = activeRig.explodeParts[i];
      part.position.copy(part.userData.basePos).addScaledVector(part.userData.explodeVec, studioState.currentExplode);
    }

    // 3. Wing Flapping Kinematics
    if (activeRig.wings.length === 2) {
      const flapAngle = Math.sin(elapsed * flapSpeed) * (isBoost ? 0.54 : 0.36);
      activeRig.wings[0].rotation.x = flapAngle;
      activeRig.wings[1].rotation.x = -flapAngle;
    }

    // 4. Tail Wave Kinematics
    for (let s = 0; s < activeRig.tailSegments.length; s++) {
      const seg = activeRig.tailSegments[s];
      seg.rotation.y = Math.sin(elapsed * (isBoost ? 5.4 : 2.6) - s * 0.65) * 0.16 + turnInput * 0.08;
      seg.rotation.z = Math.cos(elapsed * 2.1 - s * 0.5) * 0.06;
    }

    // 5. Hydra Multi-head or Single Head Weaving & Jaw Opening
    if (activeRig.secondaryHeads.length > 0) {
      for (let h = 0; h < activeRig.secondaryHeads.length; h++) {
        const hd = activeRig.secondaryHeads[h];
        hd.group.rotation.y = hd.baseRotY + Math.sin(elapsed * 2.2 + hd.phase) * 0.14;
        hd.group.rotation.z = Math.cos(elapsed * 1.9 + hd.phase) * 0.08;
      }
    } else if (activeRig.headPivot) {
      activeRig.headPivot.rotation.z = Math.sin(elapsed * 1.8) * 0.05;
    }

    if (studioState.jawOpenTimer > 0) {
      studioState.jawOpenTimer = Math.max(0, studioState.jawOpenTimer - delta);
    }
    const targetJawAngle = studioState.jawOpenTimer > 0 ? -0.46 : -0.06 - Math.sin(elapsed * 2.5) * 0.03;
    for (let j = 0; j < activeRig.jawPivots.length; j++) {
      activeRig.jawPivots[j].rotation.z = THREE.MathUtils.damp(activeRig.jawPivots[j].rotation.z, targetJawAngle, 12, delta);
    }

    if (activeRig.orbMesh) {
      activeRig.orbMesh.position.y = activeRig.orbMesh.userData.basePos.y + Math.sin(elapsed * 3.0) * 0.14;
      activeRig.orbMesh.rotation.y = elapsed * 1.2;
    }

    // 6. Continuous Directional Breath Stream When Active
    if (studioState.breathTimer > 0) {
      studioState.breathTimer = Math.max(0, studioState.breathTimer - delta);
      breathPointLight.intensity = THREE.MathUtils.damp(breathPointLight.intensity, 4.5, 10, delta);

      const sp = getLocalizedSpecies(studioState.speciesId);
      const element = (sp && sp.elementType) || 'fire';
      const palette = ELEMENT_COLORS[element] || ELEMENT_COLORS.fire;

      const anchor = activeRig.breathAnchors[0];
      if (anchor) {
        anchor.getWorldPosition(_vec3A);
        breathPointLight.position.copy(_vec3A).add(_vec3B.set(fwdX * 1.2, 0, fwdZ * 1.2));
        const bSpd = 7.2 + Math.max(0, f.speed) * 0.65;
        const spreadSide = (Math.random() - 0.5) * 1.8;
        spawnParticle(
          _vec3A.x,
          _vec3A.y,
          _vec3A.z,
          fwdX * bSpd - fwdZ * spreadSide,
          (Math.random() - 0.5) * 1.6 + Math.sin(f.pitch) * 2.5,
          fwdZ * bSpd + fwdX * spreadSide,
          0.55 + Math.random() * 0.3,
          0.9 + Math.random() * 0.9,
          palette[Math.floor(Math.random() * palette.length)]
        );
      }
    } else {
      breathPointLight.intensity = THREE.MathUtils.damp(breathPointLight.intensity, 0, 8, delta);
    }

    // 7. Update 3D Thrown Meat Chunk & Snap Detection
    if (preyState.active) {
      preyState.x += preyState.vx * delta;
      preyState.y += preyState.vy * delta;
      preyState.z += preyState.vz * delta;
      preyState.vy -= 9.8 * delta;

      preyGroup.position.set(preyState.x, preyState.y, preyState.z);
      preyGroup.rotation.x += delta * 5.2;
      preyGroup.rotation.z += delta * 3.6;

      if (activeRig.breathAnchors[0]) {
        activeRig.breathAnchors[0].getWorldPosition(_vec3C);
        if (_vec3C.distanceTo(preyGroup.position) < 1.55 || preyState.y < groundHeightAt(preyState.x, preyState.z)) {
          preyState.active = false;
          preyGroup.visible = false;
          studioState.lungeTimer = 0.35;
          studioState.jawOpenTimer = 0.25;
          f.preyCaught += 1;
          for (let k = 0; k < 22; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 2.0 + Math.random() * 3.8;
            spawnParticle(
              _vec3C.x,
              _vec3C.y,
              _vec3C.z,
              Math.cos(ang) * spd,
              Math.random() * 3.2,
              Math.sin(ang) * spd,
              0.5 + Math.random() * 0.3,
              0.7 + Math.random() * 0.5,
              k % 3 === 0 ? 0xf59e0b : 0xb91c1c
            );
          }
        }
      }
    }

    // 8. Update Instanced Particle Pool (Zero GC)
    let particlesDirty = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      if (!p.active) continue;
      particlesDirty = true;
      p.life -= delta;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;
      p.vy += 0.35 * delta;

      const lifeRatio = p.life / p.maxLife;
      const sc = p.baseScale * (0.4 + (1 - lifeRatio) * 1.15) * Math.min(1, lifeRatio * 2.2);
      _vec3A.set(p.x, p.y, p.z);
      _scale.setScalar(sc);
      _quat.identity();
      _mat4.compose(_vec3A, _quat, _scale);
      particleMesh.setMatrixAt(i, _mat4);
    }
    if (particlesDirty) {
      particleMesh.instanceMatrix.needsUpdate = true;
    }

    // 9. Smooth Camera Preset Transition or Dynamic Rider Chase POV
    if (studioState.camPreset === 'rider' && !studioState.camTransitioning) {
      const chaseDist = 4.6;
      const desiredCamX = f.posX - fwdX * chaseDist;
      const desiredCamY = activeRig.root.position.y + 2.25;
      const desiredCamZ = f.posZ - fwdZ * chaseDist;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 5.5, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 5.5, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 5.5, delta);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, f.posX + fwdX * 3.8, 6.5, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, activeRig.root.position.y + 0.75, 6.5, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, f.posZ + fwdZ * 3.8, 6.5, delta);
    } else if (studioState.camTransitioning) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, studioState.targetCamPos.x, 6, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, studioState.targetCamPos.y, 6, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, studioState.targetCamPos.z, 6, delta);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, studioState.targetCamLook.x, 6, delta);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, studioState.targetCamLook.y, 6, delta);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, studioState.targetCamLook.z, 6, delta);

      if (
        camera.position.distanceTo(studioState.targetCamPos) < 0.05 &&
        controls.target.distanceTo(studioState.targetCamLook) < 0.05
      ) {
        studioState.camTransitioning = false;
      }
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  tick();

  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    window.removeEventListener('blur', clearFlightKeys);
    disposeDragonResources();
    terrainGeo.dispose();
    terrainMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    rockGeo.dispose();
    rockMat.dispose();
    skyRingGeo.dispose();
    skyRingMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    meatGeo.dispose();
    meatMat.dispose();
    boneGeo.dispose();
    boneMat.dispose();
    envRenderTarget.dispose();
    controls.dispose();
    renderer.dispose();
  });
})();
