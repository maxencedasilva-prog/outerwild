import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ─── DOM Elements ───────────────────────────────────────────────────────────
const canvas = document.getElementById('canvas');
const detailPanel = document.getElementById('detail-panel');
const detailTitle = document.getElementById('detail-title');
const detailDesc = document.getElementById('detail-desc');
const btnDetailClose = document.getElementById('btn-detail-close');

// ─── WebGL Renderer ─────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ─── CSS2D Label Renderer ───────────────────────────────────────────────────
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
Object.assign(labelRenderer.domElement.style, {
  position: 'fixed', top: '0', left: '0', pointerEvents: 'none', zIndex: '5',
});
document.body.appendChild(labelRenderer.domElement);

// ─── Scene & Camera ─────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b2a24);
scene.fog = new THREE.FogExp2(0x0b2a24, 0.011);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 18, 36);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 6;
controls.maxDistance = 70;
controls.maxPolarAngle = Math.PI / 2 - 0.05; // prevent going underground
controls.target.set(0, 1.5, 0);

// ─── Lighting ───────────────────────────────────────────────────────────────
// Ambient storm green light
const ambientLight = new THREE.AmbientLight(0x4fa46f, 0.72);
scene.add(ambientLight);

const skyLight = new THREE.HemisphereLight(0x9fe8cb, 0x17402d, 1.45);
scene.add(skyLight);

// Storm light / space light
const stormLight = new THREE.DirectionalLight(0xa8ffd0, 1.65);
stormLight.position.set(12, 34, 18);
stormLight.castShadow = true;
stormLight.shadow.mapSize.set(2048, 2048);
stormLight.shadow.bias = -0.001;
scene.add(stormLight);

const islandFillLight = new THREE.DirectionalLight(0x72c6ff, 0.55);
islandFillLight.position.set(-18, 18, -12);
scene.add(islandFillLight);

function makeTexture(size, drawer) {
  const texCanvas = document.createElement('canvas');
  texCanvas.width = texCanvas.height = size;
  const ctx = texCanvas.getContext('2d');
  drawer(ctx, size);
  const texture = new THREE.CanvasTexture(texCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function makeOceanTexture() {
  const texture = makeTexture(512, (ctx, size) => {
    ctx.fillStyle = '#0b7c59';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1400; i++) {
      const shade = 70 + Math.random() * 75;
      ctx.fillStyle = `rgba(${20}, ${shade}, ${70 + Math.random() * 65}, ${0.025 + Math.random() * 0.05})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 5, 1 + Math.random() * 5);
    }

    for (let i = 0; i < 180; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 24 + Math.random() * 80;
      ctx.strokeStyle = `rgba(180, 255, 220, ${0.06 + Math.random() * 0.12})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.35, y - 8, x + len, y + Math.random() * 16 - 8);
      ctx.stroke();
    }

    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1, 1);
    }
  });
  texture.repeat.set(4, 4);
  return texture;
}

function makeRockTexture() {
  const texture = makeTexture(256, (ctx, size) => {
    ctx.fillStyle = '#344a36';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const shade = 55 + Math.random() * 75;
      ctx.fillStyle = `rgba(${shade}, ${shade + 18}, ${shade - 8}, ${0.18 + Math.random() * 0.28})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 4, 1 + Math.random() * 4);
    }
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = `rgba(18, 28, 20, ${0.18 + Math.random() * 0.25})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      const y = Math.random() * size;
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + Math.random() * 50 - 25);
      ctx.stroke();
    }
  });
  texture.repeat.set(2, 2);
  return texture;
}

const oceanTexture = makeOceanTexture();
const rockTexture = makeRockTexture();

// ─── Animated Stormy Ocean ──────────────────────────────────────────────────
// Circular ocean surface, closer to the in-game Giant's Deep horizon
const OCEAN_RADIUS = 58;
const oceanGeo = new THREE.CircleGeometry(OCEAN_RADIUS, 128);
oceanGeo.rotateX(-Math.PI / 2); // align horizontally
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x21b17e,
  map: oceanTexture,
  emissive: 0x072617,
  emissiveIntensity: 0.16,
  roughness: 0.32,
  metalness: 0.22,
  flatShading: false
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.receiveShadow = true;
scene.add(ocean);

const horizonMist = new THREE.Mesh(
  new THREE.TorusGeometry(OCEAN_RADIUS * 0.97, 0.55, 12, 160),
  new THREE.MeshBasicMaterial({
    color: 0x8fffd0,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
);
horizonMist.rotation.x = Math.PI / 2;
horizonMist.position.y = 0.18;
scene.add(horizonMist);

const stormDome = new THREE.Mesh(
  new THREE.SphereGeometry(72, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: 0x0e4c3a,
    transparent: true,
    opacity: 0.18,
    side: THREE.BackSide,
    depthWrite: false
  })
);
stormDome.position.y = -2;
scene.add(stormDome);

// Wave height function
function getWaveHeight(x, z, time) {
  return Math.sin(x * 0.15 + time * 2.0) * 0.42 + Math.cos(z * 0.12 + time * 1.5) * 0.32;
}

// ─── Cyclones (Tornades géantes) ────────────────────────────────────────────
const cyclones = [];
const clickables = [];
const surfaceLabels = [];
const coreLabels = [];
const jellyfishArray = [];
let isDived = false;

function createCyclone(x, z, phase, options = {}) {
  const scale = options.scale || 1;
  const cyclone = new THREE.Group();
  cyclone.position.set(x, 0, z);
  scene.add(cyclone);

  const funnelMat = new THREE.MeshBasicMaterial({
    color: options.color || 0x5fffb0,
    transparent: true,
    opacity: options.opacity || 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const layers = options.layers || 5;
  for (let i = 0; i < layers; i++) {
    const height = 2.0 * scale;
    const baseBoost = options.baseBoost || 1;
    const bottomBoost = 1 + Math.max(0, layers - i - 1) / layers * (baseBoost - 1);
    const topBoost = 1 + Math.max(0, layers - i - 2) / layers * (baseBoost - 1) * 0.72;
    const bottomR = (0.45 + i * 0.55) * scale * bottomBoost;
    const topR = (0.95 + i * 0.75) * scale * topBoost;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(topR, bottomR, height, 18, 1, true), funnelMat);
    cone.position.y = height * 0.5 + i * height;
    cone.rotation.z = (Math.random() - 0.5) * 0.14;
    cyclone.add(cone);
  }

  const sprayGeo = new THREE.BufferGeometry();
  const sprayCount = Math.floor(80 * scale);
  const sprayPositions = new Float32Array(sprayCount * 3);
  for (let i = 0; i < sprayCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = (0.8 + Math.random() * 2.4) * scale;
    sprayPositions[i * 3] = Math.cos(angle) * r;
    sprayPositions[i * 3 + 1] = Math.random() * layers * 1.7 * scale;
    sprayPositions[i * 3 + 2] = Math.sin(angle) * r;
  }
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPositions, 3));
  cyclone.add(new THREE.Points(sprayGeo, new THREE.PointsMaterial({
    color: 0xb8ffe2,
    size: 0.12 * scale,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })));

  const wake = new THREE.Mesh(
    new THREE.TorusGeometry(1.25 * scale, 0.035 * scale, 8, 52),
    new THREE.MeshBasicMaterial({ color: 0xb6ffe0, transparent: true, opacity: 0.38, depthWrite: false })
  );
  wake.rotation.x = Math.PI / 2;
  wake.position.y = 0.08;
  cyclone.add(wake);

  const collider = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2 * scale, 0.9 * scale, layers * 2.0 * scale),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 })
  );
  collider.position.y = layers * scale;
  collider.userData = {
    isClickable: true,
    name: options.name || "Cyclone Géant",
    description: options.description || "L'un des nombreux cyclones titanesques parcourant Léviathe. Ils sont si puissants qu'ils soulèvent régulièrement les îles de l'océan pour les envoyer en orbite dans l'espace."
  };
  cyclone.add(collider);
  clickables.push(collider);

  cyclones.push({ group: cyclone, baseX: x, baseZ: z, phase, collider, scale, wake, driftRadius: options.driftRadius || 4.5, driftSpeed: options.driftSpeed || 0.12 });
  return collider;
}

const greatCycloneCollider = createCyclone(-3, -13, 0.4, {
  scale: 1.85,
  layers: 7,
  opacity: 0.42,
  driftRadius: 0,
  driftSpeed: 0.0,
  baseBoost: 2.15,
  name: "Grande tornade",
  description: "Une tornade massive comme celles qui dominent la surface de Léviathe. Sa colonne aspire l'eau en spirale et projette les îles vers le ciel lorsqu'elles passent trop près."
});
createCyclone(12, 6, 2.1, { scale: 1.1 });
createCyclone(-13, 8, 4.5, { scale: 1.15 });
createCyclone(17, -10, 1.3, { scale: 0.82, driftRadius: 3.5 });
createCyclone(-20, -4, 3.4, { scale: 0.9, driftRadius: 3.8 });
createCyclone(0, 15, 5.2, { scale: 0.75, driftRadius: 3.0 });

// ─── Gabbro's Island (L'Île de Gabbro) ───────────────────────────────────────
const gabbroGroup = new THREE.Group();
gabbroGroup.position.set(8, 0, -4);
scene.add(gabbroGroup);

// Rock base
const rockMat = new THREE.MeshStandardMaterial({
  color: 0x59704b,
  map: rockTexture,
  roughness: 0.86,
  metalness: 0.02
});
const gabbroIslandBase = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4), rockMat);
gabbroIslandBase.scale.set(1.4, 0.65, 1.4);
gabbroIslandBase.position.y = -0.55;
gabbroIslandBase.castShadow = true;
gabbroIslandBase.receiveShadow = true;
gabbroGroup.add(gabbroIslandBase);

const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f8d39, roughness: 0.92 });
const beachMat = new THREE.MeshStandardMaterial({ color: 0xb99454, roughness: 0.88 });

const gabbroGrass = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 0.18, 18), grassMat);
gabbroGrass.scale.set(1.25, 1, 1.12);
gabbroGrass.position.y = 0.28;
gabbroGrass.castShadow = true;
gabbroGrass.receiveShadow = true;
gabbroGroup.add(gabbroGrass);

const gabbroBeach = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.16, 8, 48), beachMat);
gabbroBeach.rotation.x = Math.PI / 2;
gabbroBeach.scale.set(1.38, 1.06, 1);
gabbroBeach.position.y = 0.32;
gabbroGroup.add(gabbroBeach);

// Palm Trees (Arbres tropicaux)
const woodMat = new THREE.MeshStandardMaterial({ color: 0x6a3b1e, roughness: 0.9 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f9a42, roughness: 0.82 });

function createPalmTree(x, z, tiltAngle) {
  const tree = new THREE.Group();
  tree.position.set(x, 0.4, z);
  tree.rotation.z = tiltAngle;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.8), woodMat);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  // Curved leaves
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 1.1), leafMat);
    leaf.rotation.y = (i * Math.PI) / 2.5;
    leaf.rotation.x = 0.35;
    leaf.position.set(0, 1.8, 0);
    tree.add(leaf);
  }
  gabbroGroup.add(tree);
}
createPalmTree(-1.0, 0, -0.25);
createPalmTree(1.2, -0.3, 0.3);

function addPebbles(parent, count, radius) {
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x7a846c, roughness: 0.95 });
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = radius * (0.35 + Math.random() * 0.65);
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + Math.random() * 0.09), pebbleMat);
    pebble.position.set(Math.cos(angle) * r, 0.45 + Math.random() * 0.08, Math.sin(angle) * r);
    pebble.scale.y = 0.45 + Math.random() * 0.45;
    pebble.rotation.set(Math.random(), Math.random(), Math.random());
    pebble.castShadow = true;
    pebble.receiveShadow = true;
    parent.add(pebble);
  }
}

addPebbles(gabbroGroup, 18, 2.4);

// Hammock (Hamac) suspended between trees
const hammockMat = new THREE.MeshStandardMaterial({ color: 0xc2965b, roughness: 0.9 });
const hammock = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.03, 0.7), hammockMat);
hammock.position.set(0.1, 0.9, -0.15);
gabbroGroup.add(hammock);

// Gabbro character lying in the hammock
const gabbroBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.8), new THREE.MeshStandardMaterial({ color: 0x7088a7, roughness: 0.82 }));
gabbroBody.rotation.z = Math.PI / 2;
gabbroBody.position.set(0.1, 1.1, -0.15);
gabbroGroup.add(gabbroBody);

const gabbroHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0xbca082 }));
gabbroHead.position.set(-0.4, 1.25, -0.15);
gabbroGroup.add(gabbroHead);

// Gabbro Flute object
const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.4), new THREE.MeshStandardMaterial({ color: 0xc8a84c, metalness: 0.8, roughness: 0.1 }));
flute.rotation.z = 0.4;
flute.position.set(-0.1, 1.25, 0.05);
gabbroGroup.add(flute);

// Clickable collider
const gabbroCollider = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.0, 3.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
gabbroCollider.position.y = 1.0;
gabbroCollider.userData = { isClickable: true, name: "L'Île de Gabbro", description: "Le site de méditation de Gabbro, le voyageur spatial le plus décontracté d'Âtrebois. Couché dans son hamac, il joue de la flûte en attendant calmement que la boucle temporelle se réinitialise." };
gabbroGroup.add(gabbroCollider);
clickables.push(gabbroCollider);

// ─── Statue Island (L'Île de la Statue Nomai) ───────────────────────────────
const statueGroup = new THREE.Group();
statueGroup.position.set(-8, 0, 4);
scene.add(statueGroup);

// Stone base
const stoneIslandBase = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6), rockMat);
stoneIslandBase.scale.set(1.5, 0.65, 1.5);
stoneIslandBase.position.y = -0.6;
stoneIslandBase.castShadow = true;
stoneIslandBase.receiveShadow = true;
statueGroup.add(stoneIslandBase);

const statueGrass = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.4, 0.16, 18), grassMat);
statueGrass.scale.set(1.18, 1, 1.05);
statueGrass.position.y = 0.22;
statueGrass.castShadow = true;
statueGrass.receiveShadow = true;
statueGroup.add(statueGrass);

const statueBeach = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.16, 8, 48), beachMat);
statueBeach.rotation.x = Math.PI / 2;
statueBeach.scale.set(1.32, 1.04, 1);
statueBeach.position.y = 0.27;
statueGroup.add(statueBeach);

addPebbles(statueGroup, 22, 2.5);

// Nomai Ruins Pillars & Arches
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x8d9281, roughness: 0.88 });
for (let i = 0; i < 4; i++) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), pillarMat);
  p.position.set(Math.cos(i * Math.PI / 2) * 1.5, 1.1, Math.sin(i * Math.PI / 2) * 1.5);
  p.rotation.y = i * Math.PI / 4;
  p.castShadow = true;
  statueGroup.add(p);
}

// Statue workshop structure (half cylinder base)
const workshop = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.5, 8, 1, false, 0, Math.PI), pillarMat);
workshop.rotation.x = Math.PI / 2;
workshop.position.set(0, 0.75, 0);
workshop.castShadow = true;
statueGroup.add(workshop);

// Glowing Nomai Statue
const statue = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.55, 0.24), new THREE.MeshStandardMaterial({ color: 0x52645b, roughness: 0.82 }));
statue.position.set(0, 0.45, 0.2);
statueGroup.add(statue);

// Glowing Statue eyes
const eyesMat = new THREE.MeshBasicMaterial({ color: 0x79ffe1 });
const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), eyesMat);
eyes.position.set(0, 0.6, 0.32);
statueGroup.add(eyes);

// Clickable collider
const statueCollider = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.2, 3.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
statueCollider.position.y = 1.0;
statueCollider.userData = { isClickable: true, name: "L'Île de la Statue", description: "L'atelier de sculpture Nomai où les statues de pierre étaient taillées. C'est l'une de ces statues qui s'est liée à vous à votre départ de l'Observatoire, capturant vos souvenirs pour alimenter la boucle temporelle." };
statueGroup.add(statueCollider);
clickables.push(statueCollider);

// ─── Floating CSS2D Labels ──────────────────────────────────────────────────
// Bramble Island (fragment de Sombronces avec matiere fantome)
const brambleGroup = new THREE.Group();
brambleGroup.position.set(-17, 0, -8);
scene.add(brambleGroup);

const brambleIslandBase = new THREE.Mesh(new THREE.DodecahedronGeometry(2.35), rockMat);
brambleIslandBase.scale.set(1.35, 0.62, 1.2);
brambleIslandBase.position.y = -0.58;
brambleIslandBase.castShadow = true;
brambleIslandBase.receiveShadow = true;
brambleGroup.add(brambleIslandBase);

const brambleGrass = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.05, 0.14, 18), grassMat);
brambleGrass.scale.set(1.12, 1, 0.96);
brambleGrass.position.y = 0.23;
brambleGrass.castShadow = true;
brambleGrass.receiveShadow = true;
brambleGroup.add(brambleGrass);

const brambleBeach = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.14, 8, 48), beachMat);
brambleBeach.rotation.x = Math.PI / 2;
brambleBeach.scale.set(1.28, 0.95, 1);
brambleBeach.position.y = 0.28;
brambleGroup.add(brambleBeach);

const seedMat = new THREE.MeshStandardMaterial({
  color: 0x241735,
  emissive: 0x2b0f52,
  emissiveIntensity: 0.32,
  roughness: 0.96
});
const brambleSeed = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), seedMat);
brambleSeed.scale.set(1.1, 0.9, 1.28);
brambleSeed.position.set(0.05, 0.92, -0.1);
brambleSeed.castShadow = true;
brambleGroup.add(brambleSeed);

const thornVineMat = new THREE.MeshStandardMaterial({ color: 0x1b100f, roughness: 1.0 });
function addBrambleVine(angle, length, lift) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.62, 0),
    new THREE.Vector3(Math.cos(angle) * length * 0.34, 0.72 + lift, Math.sin(angle) * length * 0.34),
    new THREE.Vector3(Math.cos(angle + 0.35) * length * 0.72, 0.54 + lift * 0.4, Math.sin(angle + 0.35) * length * 0.72),
    new THREE.Vector3(Math.cos(angle - 0.2) * length, 0.36, Math.sin(angle - 0.2) * length)
  ]);
  const vine = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.055, 6, false), thornVineMat);
  vine.castShadow = true;
  brambleGroup.add(vine);

  for (let i = 1; i < 4; i++) {
    const p = curve.getPoint(i / 4);
    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 5), thornVineMat);
    thorn.position.copy(p);
    thorn.rotation.set(Math.random() * Math.PI, angle, Math.PI / 2);
    thorn.castShadow = true;
    brambleGroup.add(thorn);
  }
}
for (let i = 0; i < 7; i++) addBrambleVine(i / 7 * Math.PI * 2, 1.45 + Math.random() * 0.75, Math.random() * 0.38);

const ghostMat = new THREE.MeshBasicMaterial({
  color: 0x76ffe6,
  transparent: true,
  opacity: 0.58,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
for (let i = 0; i < 12; i++) {
  const angle = Math.random() * Math.PI * 2;
  const r = 0.55 + Math.random() * 1.35;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 + Math.random() * 0.1), ghostMat);
  crystal.position.set(Math.cos(angle) * r, 0.47 + Math.random() * 0.58, Math.sin(angle) * r);
  crystal.scale.y = 1.7 + Math.random() * 1.8;
  crystal.rotation.set(Math.random(), Math.random(), Math.random());
  brambleGroup.add(crystal);
}

const ghostCloudGeo = new THREE.BufferGeometry();
const ghostCount = 120;
const ghostPositions = new Float32Array(ghostCount * 3);
for (let i = 0; i < ghostCount; i++) {
  const angle = Math.random() * Math.PI * 2;
  const r = Math.random() * 2.4;
  ghostPositions[i * 3] = Math.cos(angle) * r;
  ghostPositions[i * 3 + 1] = 0.38 + Math.random() * 1.6;
  ghostPositions[i * 3 + 2] = Math.sin(angle) * r;
}
ghostCloudGeo.setAttribute('position', new THREE.BufferAttribute(ghostPositions, 3));
const ghostCloud = new THREE.Points(ghostCloudGeo, new THREE.PointsMaterial({
  color: 0xa6fff0,
  size: 0.11,
  transparent: true,
  opacity: 0.5,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
brambleGroup.add(ghostCloud);

const brambleLight = new THREE.PointLight(0x7bffe6, 8, 7, 1.8);
brambleLight.position.set(0, 1.1, 0);
brambleGroup.add(brambleLight);

addPebbles(brambleGroup, 16, 2.1);

const brambleCollider = new THREE.Mesh(new THREE.BoxGeometry(3.7, 3.0, 3.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
brambleCollider.position.y = 1.0;
brambleCollider.userData = {
  isClickable: true,
  name: "Ile de Ronce",
  description: "Un fragment vegetal de Sombronces a pris racine sur une ile de Leviathe. La zone scintille de matiere fantome, visible sous forme de cristaux turquoise et d'une brume dangereuse."
};
brambleGroup.add(brambleCollider);
clickables.push(brambleCollider);

function addLabel(mesh, text, isCore = false) {
  const div = document.createElement('div');
  div.className = 'village-label';
  div.textContent = text;
  
  const label = new CSS2DObject(div);
  label.position.set(0, 2.5, 0);
  mesh.add(label);

  if (isCore) {
    label.visible = false;
    coreLabels.push(label);
  } else {
    surfaceLabels.push(label);
  }

  div.addEventListener('click', (e) => {
    e.stopPropagation();
    showDetails(mesh.userData.name, mesh.userData.description);
  });
  return label;
}

addLabel(gabbroCollider, "Île de Gabbro");
addLabel(statueCollider, "Île de la Statue Nomai");
addLabel(brambleCollider, "Ile de Ronce");
addLabel(greatCycloneCollider, "Grande tornade");
addLabel(cyclones[1].collider, "Cyclone");

// ─── Giants Deep Core (Cœur électrique et Module de Pistage Nomai) ───────────
const coreGroup = new THREE.Group();
coreGroup.visible = false; // caché au départ
scene.add(coreGroup);

// 1. Central Nomai Coordinates Tracking Module
const nomaiModuleGroup = new THREE.Group();
nomaiModuleGroup.position.set(0, -3.2, -1.8);
coreGroup.add(nomaiModuleGroup);

const nomaiStoneMat = new THREE.MeshStandardMaterial({
  color: 0x3d4f45, roughness: 0.8, metalness: 0.6,
  emissive: 0x051a10
});
const trackingGlowMat = new THREE.MeshBasicMaterial({
  color: 0x00ffcc, transparent: true, opacity: 0.85
});

// Three intersecting Torus rings forming the module shape
const tRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 28), nomaiStoneMat);
tRing1.castShadow = true;
nomaiModuleGroup.add(tRing1);

const tRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 28), nomaiStoneMat);
tRing2.rotation.y = Math.PI / 2;
tRing2.castShadow = true;
nomaiModuleGroup.add(tRing2);

const tRing3 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 28), nomaiStoneMat);
tRing3.rotation.x = Math.PI / 2;
tRing3.castShadow = true;
nomaiModuleGroup.add(tRing3);

// Central glowing core sphere
const moduleCore = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 16), new THREE.MeshBasicMaterial({
  color: 0x00ffaa, emissive: 0x00ffaa, emissiveIntensity: 1.5
}));
nomaiModuleGroup.add(moduleCore);

// Side projection capsules (Nomai antennas)
for (let i = 0; i < 3; i++) {
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 1.8), nomaiStoneMat);
  ant.position.y = 0.8;
  ant.rotation.z = (i * Math.PI * 2) / 3;
  ant.castShadow = true;
  nomaiModuleGroup.add(ant);
}

// Nomai Symbols floating and rotating
const symbolGroup = new THREE.Group();
nomaiModuleGroup.add(symbolGroup);
for (let i = 0; i < 8; i++) {
  const sym = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.04), trackingGlowMat);
  const angle = (i / 8) * Math.PI * 2;
  sym.position.set(Math.cos(angle) * 1.8, Math.sin(angle * 1.5) * 0.4, Math.sin(angle) * 1.8);
  symbolGroup.add(sym);
}

// Register clickable Nomai module
const moduleCollider = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
moduleCollider.userData = {
  isClickable: true,
  name: "Module de Pistage Nomai",
  description: "Le module de pistage de la sonde, détaché lors du tir du Lance-Sondes Orbital. Il s'est enfoncé sous le courant marin et a fini sa course au centre du cœur électrique de Léviathe. C'est ici que sont enregistrées les coordonnées de l'Œil de l'Univers."
};
nomaiModuleGroup.add(moduleCollider);
clickables.push(moduleCollider);

// 2. Giant Translucent Electric Barrier Dome
const barrierGroup = new THREE.Group();
barrierGroup.position.set(0, -3.2, -1.8);
coreGroup.add(barrierGroup);

const barrierMat = new THREE.MeshBasicMaterial({
  color: 0x33ffbb,
  transparent: true,
  opacity: 0.028,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false
});
const electricBarrier = new THREE.Mesh(new THREE.SphereGeometry(2.55, 32, 32), barrierMat);
barrierGroup.add(electricBarrier);

const electricBarrierWire = new THREE.Mesh(new THREE.SphereGeometry(2.58, 24, 24), new THREE.MeshBasicMaterial({
  color: 0xaaffdd,
  wireframe: true,
  transparent: true,
  opacity: 0.028,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
barrierGroup.add(electricBarrierWire);

// Register clickable Electric Barrier
const barrierCollider = new THREE.Mesh(new THREE.SphereGeometry(2.7, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
barrierCollider.userData = {
  isClickable: true,
  name: "Barrière Électrique de Léviathe",
  description: "Un bouclier électrique de haute tension entourant le cœur de la planète. Il repousse violemment tout objet qui tente de le franchir, sauf ceux qui descendent en utilisant l'intérieur des méduses géantes."
};
barrierGroup.add(barrierCollider);
clickables.push(barrierCollider);

// 3. Abyssal seabed and Giant's Deep jellyfish
const coreBackdrop = new THREE.Mesh(
  new THREE.SphereGeometry(46, 48, 24),
  new THREE.MeshBasicMaterial({
    color: 0x02090e,
    transparent: true,
    opacity: 0.9,
    side: THREE.BackSide,
    depthWrite: false
  })
);
coreGroup.add(coreBackdrop);

const coreSeabed = new THREE.Mesh(
  new THREE.CircleGeometry(22, 96),
  new THREE.MeshBasicMaterial({
    color: 0x010308,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false
  })
);
coreSeabed.rotation.x = -Math.PI / 2;
coreSeabed.position.y = -6.4;
coreGroup.add(coreSeabed);

const redCoreGlow = new THREE.Mesh(
  new THREE.CircleGeometry(2.4, 48),
  new THREE.MeshBasicMaterial({
    color: 0x7b1635,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
);
redCoreGlow.rotation.x = -Math.PI / 2;
redCoreGlow.position.set(0, -6.32, -1.8);
coreGroup.add(redCoreGlow);

const coreElectricArcs = [];
const electricArcMat = new THREE.MeshBasicMaterial({
  color: 0x4e44d9,
  transparent: true,
  opacity: 0.42,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
for (let i = 0; i < 16; i++) {
  const angle = (i / 16) * Math.PI * 2;
  const radius = 3.2 + Math.random() * 10.5;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(Math.cos(angle) * radius, -6.18, Math.sin(angle) * radius),
    new THREE.Vector3(Math.cos(angle + 0.18) * (radius + 0.8), -6.08, Math.sin(angle + 0.18) * (radius + 0.8)),
    new THREE.Vector3(Math.cos(angle + 0.42) * (radius + 1.9), -6.2, Math.sin(angle + 0.42) * (radius + 1.9))
  ]);
  const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.025, 5, false), electricArcMat.clone());
  arc.userData.phase = Math.random() * Math.PI * 2;
  coreElectricArcs.push(arc);
  coreGroup.add(arc);
}

const abyssCorals = [];
const coralMat = new THREE.MeshStandardMaterial({
  color: 0x29112e,
  emissive: 0x090214,
  emissiveIntensity: 0.55,
  roughness: 0.96,
  metalness: 0.0
});
const coralTipMat = new THREE.MeshBasicMaterial({
  color: 0x5f35ff,
  transparent: true,
  opacity: 0.42,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

function createAbyssCoral(x, z, scale, phase) {
  const coral = new THREE.Group();
  coral.position.set(x, -6.35, z);
  coreGroup.add(coral);

  const trunkHeight = 3.2 * scale;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.22 * scale, trunkHeight * 0.35, -0.12 * scale),
    new THREE.Vector3(-0.18 * scale, trunkHeight * 0.72, 0.16 * scale),
    new THREE.Vector3(0.1 * scale, trunkHeight, 0)
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 18, 0.18 * scale, 7, false), coralMat);
  coral.add(trunk);

  const tips = [];
  for (let i = 0; i < 7; i++) {
    const branchAngle = phase + (i / 7) * Math.PI * 2;
    const startY = trunkHeight * (0.28 + Math.random() * 0.55);
    const branchLen = (1.2 + Math.random() * 1.8) * scale;
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startY, 0),
      new THREE.Vector3(Math.cos(branchAngle) * branchLen * 0.35, startY + branchLen * 0.25, Math.sin(branchAngle) * branchLen * 0.35),
      new THREE.Vector3(Math.cos(branchAngle + 0.25) * branchLen, startY + branchLen * 0.48, Math.sin(branchAngle + 0.25) * branchLen)
    ]);
    const branch = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 12, 0.075 * scale, 6, false), coralMat);
    coral.add(branch);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 8), coralTipMat.clone());
    tip.position.copy(branchCurve.getPoint(1));
    tip.userData.phase = phase + i * 0.7;
    tips.push(tip);
    coral.add(tip);
  }

  abyssCorals.push({ group: coral, tips, phase });
}

createAbyssCoral(-9.5, -4.8, 1.55, 0.2);
createAbyssCoral(8.7, -5.2, 1.35, 1.4);
createAbyssCoral(-6.4, 5.8, 1.85, 2.7);
createAbyssCoral(5.2, 5.7, 1.65, 4.1);
createAbyssCoral(11.2, 1.8, 1.1, 5.0);

const jellyBellMat = new THREE.MeshPhysicalMaterial({
  color: 0xff4b26,
  emissive: 0xb02a16,
  emissiveIntensity: 1.55,
  roughness: 0.68,
  metalness: 0.02,
  transmission: 0.22,
  thickness: 1.8,
  transparent: true,
  opacity: 0.86,
  side: THREE.DoubleSide,
  depthWrite: false
});
const jellyInnerMat = new THREE.MeshBasicMaterial({
  color: 0xff4d28,
  transparent: true,
  opacity: 0.18,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide
});
const jellyTentacleMat = new THREE.MeshBasicMaterial({
  color: 0xff351f,
  transparent: true,
  opacity: 0.72,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const jellyBlueGlowMat = new THREE.MeshBasicMaterial({
  color: 0x7766ff,
  transparent: true,
  opacity: 0.76,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

function createJellyfish(x, y, z, scale, phase, options = {}) {
  const jellyGroup = new THREE.Group();
  jellyGroup.position.set(x, y, z);
  jellyGroup.scale.setScalar(scale);
  coreGroup.add(jellyGroup);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(1.35, 34, 20), jellyBellMat.clone());
  bell.scale.set(1.14, 0.46, 1.14);
  bell.position.y = 1.12;
  jellyGroup.add(bell);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.075, 8, 56),
    new THREE.MeshBasicMaterial({ color: 0xff5b30, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.72;
  jellyGroup.add(rim);

  const innerVeil = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.92, 1.35, 28, 1, true), jellyInnerMat.clone());
  innerVeil.material.opacity = 0.16;
  innerVeil.position.y = -0.06;
  jellyGroup.add(innerVeil);

  const oralArms = [];
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const r = 0.38 + Math.random() * 0.38;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * r, 0.4, Math.sin(angle) * r),
      new THREE.Vector3(Math.cos(angle + 0.24) * (r * 0.7), -0.8, Math.sin(angle + 0.24) * (r * 0.7)),
      new THREE.Vector3(Math.cos(angle - 0.15) * (r * 0.42), -1.9, Math.sin(angle - 0.15) * (r * 0.42)),
      new THREE.Vector3(Math.cos(angle + 0.34) * 0.18, -3.1 - Math.random() * 0.55, Math.sin(angle + 0.34) * 0.18)
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.035 + Math.random() * 0.018, 6, false), jellyTentacleMat.clone());
    arm.userData.phase = phase + i * 0.55;
    oralArms.push(arm);
    jellyGroup.add(arm);
  }

  const tentacles = [];
  const tentacleCount = options.tentacleCount || 28;
  for (let i = 0; i < tentacleCount; i++) {
    const angle = (i / tentacleCount) * Math.PI * 2;
    const r = 0.85 + Math.random() * 0.34;
    const length = 3.4 + Math.random() * 1.8;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * r, 0.48, Math.sin(angle) * r),
      new THREE.Vector3(Math.cos(angle + 0.1) * (r * 0.92), -1.0, Math.sin(angle + 0.1) * (r * 0.92)),
      new THREE.Vector3(Math.cos(angle - 0.16) * (r * 0.78), -2.4, Math.sin(angle - 0.16) * (r * 0.78)),
      new THREE.Vector3(Math.cos(angle + 0.26) * (r * 0.55), -length, Math.sin(angle + 0.26) * (r * 0.55))
    ]);
    const tentacle = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012 + Math.random() * 0.012, 5, false), jellyTentacleMat.clone());
    tentacle.userData.phase = phase + i * 0.37;
    tentacles.push(tentacle);
    jellyGroup.add(tentacle);
  }

  const blueGlows = [];
  for (let i = 0; i < 5; i++) {
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.1 + Math.random() * 0.08, 12, 8), jellyBlueGlowMat.clone());
    const angle = Math.random() * Math.PI * 2;
    glow.position.set(Math.cos(angle) * 0.55, -0.15 - Math.random() * 1.65, Math.sin(angle) * 0.55);
    glow.scale.set(1, 1.8, 1);
    glow.userData.phase = phase + i * 1.3;
    blueGlows.push(glow);
    jellyGroup.add(glow);
  }

  const warmLight = new THREE.PointLight(0xff5930, options.light || 6.5, 9 * scale, 1.8);
  warmLight.position.set(0, 0.7, 0);
  jellyGroup.add(warmLight);

  const violetLight = new THREE.PointLight(0x6d62ff, options.blueLight || 2.2, 5.5 * scale, 2.0);
  violetLight.position.set(0.25, -1.25, 0.15);
  jellyGroup.add(violetLight);

  const jellyCollider = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.55, 5.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  jellyCollider.position.y = -1.0;
  jellyCollider.userData = {
    isClickable: true,
    name: options.name || "Méduse géante",
    description: options.description || "Une méduse géante dérive dans le noyau de Léviathe. Son corps isole l'électricité du cœur, ce qui permet de traverser la barrière en se glissant sous sa cloche orangée."
  };
  jellyGroup.add(jellyCollider);
  clickables.push(jellyCollider);

  jellyfishArray.push({ group: jellyGroup, bell, rim, innerVeil, oralArms, tentacles, blueGlows, warmLight, violetLight, phase, orbitRadius: options.orbitRadius || 0, orbitSpeed: options.orbitSpeed || 0, basePosition: new THREE.Vector3(x, y, z), bob: options.bob || 0.28 });
  return jellyCollider;
}

const mainJellyCollider = createJellyfish(0, 1.8, -1.8, 1.18, 0.0, {
  tentacleCount: 28,
  light: 4.8,
  blueLight: 1.8,
  name: "Méduse géante du noyau",
  description: "La grande méduse orangée du cœur de Léviathe. Ses tentacules descendent dans l'obscurité et son corps protège naturellement de l'électricité qui entoure le module Nomai."
});
createJellyfish(-6.8, -0.1, -3.6, 0.48, 2.1, { orbitRadius: 0.45, orbitSpeed: 0.1, tentacleCount: 12, light: 1.8, blueLight: 0.7 });
createJellyfish(6.9, -0.8, -2.8, 0.44, 4.2, { orbitRadius: 0.55, orbitSpeed: -0.08, tentacleCount: 11, light: 1.6, blueLight: 0.6 });

// Core Labels
addLabel(moduleCollider, "Module de Pistage", true);
addLabel(barrierCollider, "Barrière Électrique", true);
addLabel(mainJellyCollider, "Méduse géante", true);

// Dive Button Logic
const btnDive = document.getElementById('btn-dive-core');
btnDive.addEventListener('click', (event) => {
  event.preventDefault();
  isDived = !isDived;
  
  if (isDived) {
    btnDive.textContent = "Remonter à la surface";
    btnDive.style.background = "rgba(0, 255, 204, 0.15)";
    btnDive.style.borderColor = "#00ffcc";
    
    ocean.visible = false;
    horizonMist.visible = false;
    stormDome.visible = false;
    gabbroGroup.visible = false;
    statueGroup.visible = false;
    brambleGroup.visible = false;
    cyclones.forEach(cy => cy.group.visible = false);
    
    coreGroup.visible = true;
    
    scene.background.setHex(0x01070b);
    scene.fog.color.setHex(0x01070b);
    scene.fog.density = 0.078;
    ambientLight.color.setHex(0x071421);
    ambientLight.intensity = 0.34;
    skyLight.intensity = 0.02;
    stormLight.intensity = 0.0;
    islandFillLight.intensity = 0.0;
    setSurfaceAudioMuted(true);
    setCoreAmbienceActive(true);
    
    controls.target.set(0, -0.8, -1.8);
    camera.position.set(0, 2.4, 15.0);
    controls.update();
  } else {
    btnDive.textContent = "Plonger sous le courant";
    btnDive.style.background = "rgba(180, 140, 80, 0.12)";
    btnDive.style.borderColor = "rgba(180, 140, 80, 0.32)";
    
    ocean.visible = true;
    horizonMist.visible = true;
    stormDome.visible = true;
    gabbroGroup.visible = true;
    statueGroup.visible = true;
    brambleGroup.visible = true;
    cyclones.forEach(cy => cy.group.visible = true);
    
    coreGroup.visible = false;
    
    scene.background.setHex(0x0b2a24);
    scene.fog.color.setHex(0x0b2a24);
    scene.fog.density = 0.011;
    ambientLight.color.setHex(0x4fa46f);
    ambientLight.intensity = 0.72;
    skyLight.intensity = 1.45;
    stormLight.intensity = 1.65;
    islandFillLight.intensity = 0.55;
    setSurfaceAudioMuted(false);
    setCoreAmbienceActive(false);
    
    controls.target.set(0, 1.5, 0);
    camera.position.set(0, 18, 36);
    controls.update();
  }
  
  detailPanel.classList.add('hidden');
  surfaceLabels.forEach(l => l.visible = !isDived);
  coreLabels.forEach(l => l.visible = isDived);
});

// ─── Raycasting for Clicks ──────────────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const mouseDown = new THREE.Vector2();

renderer.domElement.addEventListener('mousedown', e => {
  mouseDown.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('click', e => {
  const dx = e.clientX - mouseDown.x;
  const dy = e.clientY - mouseDown.y;
  if (dx * dx + dy * dy > 25) return; // Drag occurred

  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(clickables, true);

  if (hits.length > 0) {
    const data = hits[0].object.userData;
    if (data?.isClickable) {
      showDetails(data.name, data.description);
    }
  }
});

function showDetails(title, description) {
  detailTitle.textContent = title;
  detailDesc.textContent = description;
  detailPanel.classList.remove('hidden');
}

btnDetailClose.addEventListener('click', () => {
  detailPanel.classList.add('hidden');
});

// ─── Wind and Storm Synthesizer ──────────────────────────────────────────────
let audioUnlocked = false;

function createWindNoise(ctx) {
  const bufferSize = ctx.sampleRate * 2.0;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noiseNode = ctx.createBufferSource();
  noiseNode.buffer = buffer;
  noiseNode.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 5.0; // whistle resonance
  filter.frequency.value = 320;

  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.value = 130;

  // LFO to simulate rising/falling gusts of wind
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.14;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 180;

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  const windGain = ctx.createGain();
  windGain.gain.value = 0.15; // wind volume

  const rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 4.0; // ocean storm volume (increased to match thunder level!)

  noiseNode.connect(filter);
  filter.connect(windGain);

  noiseNode.connect(rumbleFilter);
  rumbleFilter.connect(rumbleGain);

  const mixer = ctx.createGain();
  mixer.gain.value = 1.0;
  windGain.connect(mixer);
  rumbleGain.connect(mixer);

  noiseNode.start();
  return { mixer, noiseNode, lfo };
}

function createCoreAmbience(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0.0;

  const lowDrone = ctx.createOscillator();
  lowDrone.type = 'sine';
  lowDrone.frequency.value = 42;

  const lowGain = ctx.createGain();
  lowGain.gain.value = 0.22;

  const undertone = ctx.createOscillator();
  undertone.type = 'triangle';
  undertone.frequency.value = 63;

  const undertoneGain = ctx.createGain();
  undertoneGain.gain.value = 0.055;

  const shimmer = ctx.createOscillator();
  shimmer.type = 'sine';
  shimmer.frequency.value = 148;

  const shimmerGain = ctx.createGain();
  shimmerGain.gain.value = 0.018;

  const bufferSize = ctx.sampleRate * 3.0;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const pressureNoise = ctx.createBufferSource();
  pressureNoise.buffer = buffer;
  pressureNoise.loop = true;

  const pressureFilter = ctx.createBiquadFilter();
  pressureFilter.type = 'lowpass';
  pressureFilter.frequency.value = 210;
  pressureFilter.Q.value = 0.6;

  const pressureGain = ctx.createGain();
  pressureGain.gain.value = 0.045;

  const pulse = ctx.createOscillator();
  pulse.type = 'sine';
  pulse.frequency.value = 0.055;

  const pulseGain = ctx.createGain();
  pulseGain.gain.value = 0.055;
  pulse.connect(pulseGain);
  pulseGain.connect(lowGain.gain);

  const shimmerLfo = ctx.createOscillator();
  shimmerLfo.type = 'sine';
  shimmerLfo.frequency.value = 0.027;

  const shimmerLfoGain = ctx.createGain();
  shimmerLfoGain.gain.value = 0.012;
  shimmerLfo.connect(shimmerLfoGain);
  shimmerLfoGain.connect(shimmerGain.gain);

  lowDrone.connect(lowGain);
  lowGain.connect(master);
  undertone.connect(undertoneGain);
  undertoneGain.connect(master);
  shimmer.connect(shimmerGain);
  shimmerGain.connect(master);
  pressureNoise.connect(pressureFilter);
  pressureFilter.connect(pressureGain);
  pressureGain.connect(master);

  lowDrone.start();
  undertone.start();
  shimmer.start();
  pressureNoise.start();
  pulse.start();
  shimmerLfo.start();

  return { master, lowDrone, undertone, shimmer, pressureNoise, pulse, shimmerLfo };
}

function playThunder(ctx, destination) {
  const bufferSize = ctx.sampleRate * 3.5;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    // Add some random crackling snap
    const crackle = Math.random() < 0.08 ? (Math.random() * 2 - 1) * 0.5 : 0;
    data[i] = white + crackle;
  }

  const noiseNode = ctx.createBufferSource();
  noiseNode.buffer = buffer;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 350; // raised frequency so it is audible on laptops/speakers!

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(4.2, ctx.currentTime + 0.05); // loud strike!
  gain.gain.exponentialRampToValueAtTime(0.85, ctx.currentTime + 0.6); // decaying rumble
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3.2); // fade out

  noiseNode.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(destination);

  noiseNode.start();
}

// ─── Spatialized Audio ───────────────────────────────────────────────────────
const listener = new THREE.AudioListener();
camera.add(listener);

const fluteAudio = new THREE.PositionalAudio(listener);
const audioLoader = new THREE.AudioLoader();
let surfaceWindMixer = null;
let coreAmbience = null;
let fluteReady = false;

function setSurfaceAudioMuted(muted) {
  if (surfaceWindMixer?.gain) {
    surfaceWindMixer.gain.setTargetAtTime(muted ? 0.0 : 1.0, listener.context.currentTime, 0.18);
  }
  if (fluteReady) {
    fluteAudio.setVolume(muted ? 0.0 : 5.2);
  }
}

function setCoreAmbienceActive(active) {
  if (!coreAmbience?.master || listener.context.state === 'suspended') return;
  coreAmbience.master.gain.setTargetAtTime(active ? 0.28 : 0.0, listener.context.currentTime, 0.65);
}

// Attach Gabbro's flute to his island collider
gabbroCollider.add(fluteAudio);
fluteAudio.setRefDistance(4.5); // keep close-range gain controlled near Gabbro
fluteAudio.setMaxDistance(95);   // keep the flute audible while exploring the surface
fluteAudio.setRolloffFactor(0.72); // smoother falloff avoids harsh close/far jumps
fluteAudio.setLoop(true);

const unlockAudio = () => {
  if (audioUnlocked) return;
  audioUnlocked = true;

  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  
  // Ocean wind storm ambiance synthesizer
  try {
    const wind = createWindNoise(listener.context);
    surfaceWindMixer = wind.mixer;
    surfaceWindMixer.gain.value = isDived ? 0.0 : 1.0;
    surfaceWindMixer.connect(listener.context.destination);
  } catch (err) {
    console.warn("Failed to start wind synthesizer:", err);
  }

  try {
    coreAmbience = createCoreAmbience(listener.context);
    coreAmbience.master.connect(listener.context.destination);
    setCoreAmbienceActive(isDived);
  } catch (err) {
    console.warn("Failed to start core ambience:", err);
  }

  // Gabbro's flute track
  audioLoader.load('assets/audio/OW_TravelerTheme_flute.wav', (buffer) => {
    fluteAudio.setBuffer(buffer);
    fluteReady = true;
    fluteAudio.setVolume(isDived ? 0.0 : 5.2); // surface-only Gabbro flute
    fluteAudio.play();
  });

  document.removeEventListener('click', unlockAudio);
  document.removeEventListener('keydown', unlockAudio);
};
document.addEventListener('click', unlockAudio, { once: true });
document.addEventListener('keydown', unlockAudio, { once: true });

// ─── Animation Loop ─────────────────────────────────────────────────────────
const clock = new THREE.Clock();
let lightningFlashT = 0;

(function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  // 1. Controls update
  controls.update();

  // 2. Animate Ocean Waves (Vertex displacement)
  const pos = ocean.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const height = getWaveHeight(px, pz, elapsed);
    pos.setY(i, height);
  }
  pos.needsUpdate = true;
  ocean.geometry.computeVertexNormals();
  horizonMist.rotation.z = elapsed * 0.015;
  stormDome.rotation.y = elapsed * 0.01;

  // 3. Bobbing Floating Islands on the waves
  const gabbroHeight = getWaveHeight(gabbroGroup.position.x, gabbroGroup.position.z, elapsed);
  gabbroGroup.position.y = gabbroHeight;
  gabbroGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.02; // slight sway
  gabbroGroup.rotation.x = Math.cos(elapsed * 1.2) * 0.02;

  const statueHeight = getWaveHeight(statueGroup.position.x, statueGroup.position.z, elapsed);
  statueGroup.position.y = statueHeight;
  statueGroup.rotation.z = -Math.cos(elapsed * 1.3) * 0.025;
  statueGroup.rotation.x = Math.sin(elapsed * 1.0) * 0.02;

  const brambleHeight = getWaveHeight(brambleGroup.position.x, brambleGroup.position.z, elapsed);
  brambleGroup.position.y = brambleHeight;
  brambleGroup.rotation.z = Math.sin(elapsed * 1.1 + 0.8) * 0.022;
  brambleGroup.rotation.x = Math.cos(elapsed * 0.95 + 0.4) * 0.018;
  brambleSeed.rotation.y = elapsed * 0.18;
  ghostCloud.rotation.y = elapsed * 0.24;
  brambleLight.intensity = 6 + Math.sin(elapsed * 3.2) * 2;

  // Sway the hammock slightly
  hammock.position.y = 0.9 + Math.sin(elapsed * 2.2) * 0.08;
  gabbroBody.position.y = 1.1 + Math.sin(elapsed * 2.2) * 0.08;
  gabbroHead.position.y = 1.25 + Math.sin(elapsed * 2.2) * 0.08;
  flute.position.y = 1.25 + Math.sin(elapsed * 2.2) * 0.08;

  // 4. Spin and drift Cyclones
  cyclones.forEach((cy) => {
    cy.group.children.forEach((child, idx) => {
      if (child.isMesh && child.geometry?.type === 'CylinderGeometry') {
        child.rotation.y = elapsed * (2.8 - idx * 0.25) * (idx % 2 === 0 ? 1 : -1);
      }
    });
    if (cy.wake) {
      cy.wake.rotation.z = elapsed * (1.4 / cy.scale);
      cy.wake.scale.setScalar(1 + Math.sin(elapsed * 2 + cy.phase) * 0.08);
    }

    const driftAngle = elapsed * cy.driftSpeed + cy.phase;
    const dx = Math.cos(driftAngle) * cy.driftRadius;
    const dz = Math.sin(driftAngle) * cy.driftRadius;
    cy.group.position.set(cy.baseX + dx, 0, cy.baseZ + dz);
  });

  // 5. Lightning flashes
  if (!isDived) {
    lightningFlashT -= delta;
  } else {
    lightningFlashT = 0;
  }
  if (!isDived && lightningFlashT <= 0 && Math.random() > 0.990) { // balanced frequency for more natural spacing
    // Trigger flash (duration: 0.15 - 0.35s)
    lightningFlashT = 0.15 + Math.random() * 0.2;
    if (audioUnlocked && listener.context) {
      try {
        playThunder(listener.context, listener.context.destination);
      } catch (err) {
        console.warn("Failed to play thunder:", err);
      }
    }
  }

  if (!isDived && lightningFlashT > 0) {
    // Flash intensity spike
    const flashIntensity = 1.2 + Math.random() * 2.8;
    ambientLight.color.setHex(0x75d89a);
    ambientLight.intensity = 0.72 + flashIntensity * 0.35;
    skyLight.intensity = 1.45 + flashIntensity * 0.25;
    stormLight.intensity = 1.65 + flashIntensity;
    scene.background.setHex(0x2f6a55);
  } else if (!isDived) {
    // Return to normal
    ambientLight.color.setHex(0x4fa46f);
    ambientLight.intensity = 0.72;
    skyLight.intensity = 1.45;
    stormLight.intensity = 1.65;
    scene.background.setHex(0x0b2a24);
  }

  // 6. Animate Giants Deep Core
  if (isDived) {
    nomaiModuleGroup.rotation.y = elapsed * 0.18;
    symbolGroup.rotation.y = -elapsed * 0.35;
    tRing1.rotation.x = elapsed * 0.1;
    tRing2.rotation.z = -elapsed * 0.08;
    
    electricBarrier.rotation.y = elapsed * 0.04;
    electricBarrier.rotation.z = -elapsed * 0.03;
    electricBarrierWire.rotation.y = -elapsed * 0.07;
    barrierMat.opacity = 0.12 + Math.sin(elapsed * 4.0) * 0.04;
    
    redCoreGlow.material.opacity = 0.26 + Math.sin(elapsed * 2.8) * 0.12;
    redCoreGlow.scale.setScalar(1 + Math.sin(elapsed * 1.9) * 0.08);
    coreSeabed.rotation.z = elapsed * 0.015;
    coreBackdrop.rotation.y = elapsed * 0.006;
    coreElectricArcs.forEach((arc, idx) => {
      arc.material.opacity = 0.12 + Math.max(0, Math.sin(elapsed * 3.4 + arc.userData.phase)) * 0.32;
      arc.scale.setScalar(1 + Math.sin(elapsed * 1.7 + idx) * 0.018);
    });
    abyssCorals.forEach((coral) => {
      coral.group.rotation.z = Math.sin(elapsed * 0.42 + coral.phase) * 0.018;
      coral.tips.forEach((tip) => {
        tip.material.opacity = 0.18 + Math.max(0, Math.sin(elapsed * 2.8 + tip.userData.phase)) * 0.34;
      });
    });

    jellyfishArray.forEach(jelly => {
      const orbitAngle = elapsed * jelly.orbitSpeed + jelly.phase;
      const orbitX = Math.cos(orbitAngle) * jelly.orbitRadius;
      const orbitZ = Math.sin(orbitAngle) * jelly.orbitRadius;
      const bobY = Math.sin(elapsed * 1.15 + jelly.phase) * jelly.bob;
      jelly.group.position.set(jelly.basePosition.x + orbitX, jelly.basePosition.y + bobY, jelly.basePosition.z + orbitZ);
      jelly.group.rotation.y = Math.sin(elapsed * 0.32 + jelly.phase) * 0.16;

      const pulse = 1 + Math.sin(elapsed * 2.4 + jelly.phase) * 0.045;
      jelly.bell.scale.set(1.14 * pulse, 0.46 / pulse, 1.14 * pulse);
      jelly.rim.scale.setScalar(1 + Math.sin(elapsed * 2.4 + jelly.phase) * 0.065);
      jelly.innerVeil.material.opacity = 0.12 + Math.sin(elapsed * 2.0 + jelly.phase) * 0.035;
      jelly.warmLight.intensity = 4.8 + Math.sin(elapsed * 2.1 + jelly.phase) * 1.5;
      jelly.violetLight.intensity = 1.2 + Math.max(0, Math.sin(elapsed * 3.3 + jelly.phase)) * 2.0;

      jelly.oralArms.forEach((arm, idx) => {
        arm.rotation.x = Math.sin(elapsed * 1.4 + arm.userData.phase) * 0.055;
        arm.rotation.z = Math.cos(elapsed * 1.25 + idx * 0.4 + jelly.phase) * 0.065;
      });
      jelly.tentacles.forEach((tentacle, idx) => {
        tentacle.rotation.x = Math.sin(elapsed * 1.15 + tentacle.userData.phase) * 0.08;
        tentacle.rotation.z = Math.cos(elapsed * 1.35 + idx * 0.23 + jelly.phase) * 0.1;
        tentacle.material.opacity = 0.38 + Math.sin(elapsed * 1.8 + idx) * 0.13;
      });
      jelly.blueGlows.forEach((glow, idx) => {
        glow.material.opacity = 0.35 + Math.max(0, Math.sin(elapsed * 3.8 + glow.userData.phase)) * 0.48;
        glow.scale.setScalar(0.85 + Math.sin(elapsed * 2.6 + idx) * 0.14);
      });
    });
  }

  // Render scenes
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
})();

// ─── Resize ─────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
