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
scene.background = new THREE.Color(0x010309);
scene.fog = new THREE.FogExp2(0x010309, 0.015);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 16, 26);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 5;
controls.maxDistance = 55;
controls.maxPolarAngle = Math.PI / 2 - 0.03; // prevent camera going underground
controls.target.set(0, 2, 0);

// ─── Animation References ───────────────────────────────────────────────────
let shipModel;
let slateGroup;
let slateHead;
let fireflies;
const FIREFLIES_COUNT = 25;
const fPositions = new Float32Array(FIREFLIES_COUNT * 3);
const fData = [];

// ─── Starfield ───────────────────────────────────────────────────────────────
function buildStarfield() {
  const count = 1200;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 200 + Math.random() * 100;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.sin(phi) * Math.sin(theta)) + 10; // keep stars above ground
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.8,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true
  });
  scene.add(new THREE.Points(geo, starMaterial));
}
buildStarfield();

// ─── Lighting ───────────────────────────────────────────────────────────────
// Ambient dark blue night glow (brightened for better visibility)
scene.add(new THREE.AmbientLight(0x2a3e5c, 0.58));

// Moonlight (brightened for better visibility)
const moonLight = new THREE.DirectionalLight(0x8cb6e8, 0.95);
moonLight.position.set(20, 40, -10);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.bias = -0.0005;
scene.add(moonLight);

// ─── Terrain (Valley Floor & Rocky Cliffs) ──────────────────────────────────
const groundGeo = new THREE.CylinderGeometry(20, 20, 2, 32);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x223a1a,
  roughness: 0.9,
  metalness: 0.05
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.position.y = -1;
ground.receiveShadow = true;
scene.add(ground);

// Outer cliffs forming the crater walls
const cliffsGroup = new THREE.Group();
scene.add(cliffsGroup);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2a, roughness: 0.95 });

for (let i = 0; i < 18; i++) {
  const angle = (i / 18) * Math.PI * 2;
  const radius = 19 + Math.random() * 2;
  const rx = Math.cos(angle) * radius;
  const rz = Math.sin(angle) * radius;
  const scaleY = 4 + Math.random() * 6;
  const scaleX = 4 + Math.random() * 3;
  const scaleZ = 4 + Math.random() * 3;

  const cliffGeo = new THREE.DodecahedronGeometry(1.5);
  const cliff = new THREE.Mesh(cliffGeo, rockMat);
  cliff.position.set(rx, scaleY * 0.4, rz);
  cliff.scale.set(scaleX, scaleY, scaleZ);
  cliff.rotation.set(Math.random() * 0.5, angle, Math.random() * 0.5);
  cliff.castShadow = true;
  cliff.receiveShadow = true;
  cliffsGroup.add(cliff);
}

// ─── Campfire (Feu de camp) ─────────────────────────────────────────────────
const campfireGroup = new THREE.Group();
campfireGroup.position.set(0, 0, 0);
scene.add(campfireGroup);

// Stone border
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: 0.9 });
for (let i = 0; i < 10; i++) {
  const angle = (i / 10) * Math.PI * 2;
  const sx = Math.cos(angle) * 1.1;
  const sz = Math.sin(angle) * 1.1;
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), stoneMat);
  stone.position.set(sx, 0.08, sz);
  stone.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
  stone.castShadow = true;
  campfireGroup.add(stone);
}

// Firewood logs
const woodMat = new THREE.MeshStandardMaterial({ color: 0x3d2012, roughness: 0.9 });
for (let i = 0; i < 4; i++) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8), woodMat);
  log.rotation.x = Math.PI / 2;
  log.rotation.y = (i * Math.PI) / 4 + 0.3;
  log.position.y = 0.06;
  log.castShadow = true;
  campfireGroup.add(log);
}

// Logs to sit on
const sitLogMat = new THREE.MeshStandardMaterial({ color: 0x54321b, roughness: 0.95 });
const sitLogs = [
  { x: -2.2, z: 0.8, rot: 0.5 },
  { x: 1.8, z: -1.6, rot: 1.2 },
  { x: 0.4, z: 2.3, rot: -0.3 }
];
sitLogs.forEach(({ x, z, rot }) => {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.6), sitLogMat);
  log.rotation.z = Math.PI / 2;
  log.rotation.y = rot;
  log.position.set(x, 0.24, z);
  log.castShadow = true;
  log.receiveShadow = true;
  scene.add(log);
});

// Campfire PointLight
const fireLight = new THREE.PointLight(0xff7700, 32, 22, 1.4);
fireLight.position.set(0, 0.7, 0);
fireLight.castShadow = true;
fireLight.shadow.bias = -0.002;
campfireGroup.add(fireLight);

// Campfire Particle System (flames/embers)
const PARTICLE_COUNT = 60;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
const pData = [];

for (let i = 0; i < PARTICLE_COUNT; i++) {
  const x = (Math.random() - 0.5) * 0.4;
  const z = (Math.random() - 0.5) * 0.4;
  const y = Math.random() * 2.2;
  pPositions[i * 3] = x;
  pPositions[i * 3 + 1] = y;
  pPositions[i * 3 + 2] = z;

  pData.push({
    x, z,
    y,
    speed: 0.4 + Math.random() * 0.6,
    maxHeight: 1.8 + Math.random() * 0.8
  });
}

const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xffaa00,
  size: 0.35,
  transparent: true,
  opacity: 0.88,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const fireParticles = new THREE.Points(pGeo, pMat);
campfireGroup.add(fireParticles);

// ─── Pine Trees (Sapins) ─────────────────────────────────────────────────────
function createPineTree(x, z, scale = 1.0) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);

  // Trunk
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.8), woodMat);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  tree.add(trunk);

  // Pine layers
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x122d17, roughness: 0.95 });
  for (let i = 0; i < 3; i++) {
    const layer = new THREE.Mesh(new THREE.ConeGeometry(0.9 - i * 0.2, 1.5, 6), leafMat);
    layer.position.y = 1.6 + i * 0.9;
    layer.castShadow = true;
    layer.receiveShadow = true;
    tree.add(layer);
  }

  scene.add(tree);
}

// Populate trees around the clearing
const treePositions = [
  [-6, -4], [-8, 2], [-5, 8], [7, 7], [9, -1], [5, -9], [-4, -8],
  [-11, -5], [-12, 4], [-8, 10], [10, 8], [12, -4], [6, -12], [-10, -9]
];
treePositions.forEach(([tx, tz]) => {
  createPineTree(tx, tz, 0.8 + Math.random() * 0.4);
});

// ─── Geyser ──────────────────────────────────────────────────────────────────
const geyserGroup = new THREE.Group();
geyserGroup.position.set(-9, 0, -6);
scene.add(geyserGroup);

// Geyser pool base
const poolMat = new THREE.MeshStandardMaterial({ color: 0x3d3d3c, roughness: 0.95 });
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35), poolMat);
  stone.position.set(Math.cos(angle) * 1.5, 0.1, Math.sin(angle) * 1.5);
  stone.rotation.set(Math.random(), Math.random(), Math.random());
  stone.castShadow = true;
  geyserGroup.add(stone);
}

// Water pool surface
const waterMat = new THREE.MeshStandardMaterial({ color: 0x2288bb, transparent: true, opacity: 0.8, roughness: 0.1 });
const poolSurface = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.1), waterMat);
poolSurface.position.y = 0.05;
geyserGroup.add(poolSurface);

// Animated Geyser Water Column
const waterColumnGeo = new THREE.CylinderGeometry(0.48, 0.6, 1.0, 16, 1, true);
waterColumnGeo.translate(0, 0.5, 0); // shift pivot to base
const waterColumn = new THREE.Mesh(waterColumnGeo, new THREE.MeshStandardMaterial({
  color: 0x66ccff,
  transparent: true,
  opacity: 0.85,
  roughness: 0.2,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
waterColumn.scale.set(1, 0.1, 1);
waterColumn.position.y = 0.05;
geyserGroup.add(waterColumn);

// Geyser steam particle system
const STEAM_COUNT = 30;
const sPositions = new Float32Array(STEAM_COUNT * 3);
const sData = [];
for (let i = 0; i < STEAM_COUNT; i++) {
  const sx = (Math.random() - 0.5) * 0.8;
  const sz = (Math.random() - 0.5) * 0.8;
  const sy = Math.random() * 5.0;
  sPositions[i * 3] = sx;
  sPositions[i * 3 + 1] = sy;
  sPositions[i * 3 + 2] = sz;

  sData.push({
    x: sx, z: sz,
    y: sy,
    speed: 0.8 + Math.random() * 0.8,
    active: false
  });
}
const sGeo = new THREE.BufferGeometry();
sGeo.setAttribute('position', new THREE.BufferAttribute(sPositions, 3));
const steamParticles = new THREE.Points(sGeo, new THREE.PointsMaterial({
  color: 0xeef5ff,
  size: 0.6,
  transparent: true,
  opacity: 0,
  blending: THREE.NormalBlending,
  depthWrite: false
}));
geyserGroup.add(steamParticles);

// ─── Observatory (L'Observatoire d'Âtrebois) ─────────────────────────────────
const observatoryGroup = new THREE.Group();
// Place on a high rocky cliff
observatoryGroup.position.set(0, 6.8, -19);
scene.add(observatoryGroup);

// Stone Tower
const towerMat = new THREE.MeshStandardMaterial({ color: 0x48484a, roughness: 0.95 });
const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 6.5, 12), towerMat);
tower.position.y = 3.25;
tower.castShadow = true;
tower.receiveShadow = true;
observatoryGroup.add(tower);

// Observatory Dome
const domeMat = new THREE.MeshStandardMaterial({ color: 0x8c6d42, roughness: 0.6, metalness: 0.6 });
const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
dome.position.y = 6.4;
dome.castShadow = true;
observatoryGroup.add(dome);

// Telescope tube
const telescope = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.5), new THREE.MeshStandardMaterial({
  color: 0x222224, roughness: 0.5, metalness: 0.8
}));
telescope.position.set(0, 7.5, 0.8);
telescope.rotation.x = -Math.PI / 5;
telescope.castShadow = true;
observatoryGroup.add(telescope);

// Door light (glowing lantern)
const towerLight = new THREE.PointLight(0xffaa22, 10, 8, 1.5);
towerLight.position.set(0, 1.5, 2.5);
observatoryGroup.add(towerLight);

// ─── Cabins (Les Habitations Hearthiennes) ──────────────────────────────────
const cabins = [];

function createCabin(x, z, rotationAngle, name, description) {
  const cabin = new THREE.Group();
  cabin.position.set(x, 0, z);
  cabin.rotation.y = rotationAngle;

  const cabMat = new THREE.MeshStandardMaterial({ color: 0x5a3e2e, roughness: 0.95 });

  // Main house body (irregular octagon/cylinder shape)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 2.2, 8), cabMat);
  body.position.y = 1.1;
  body.castShadow = true;
  body.receiveShadow = true;
  body.userData = { isClickable: true, name, description };
  cabin.add(body);
  cabins.push(body);

  // Roof (cone)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.5, 8), new THREE.MeshStandardMaterial({
    color: 0x384232, roughness: 0.98
  }));
  roof.position.y = 2.95;
  roof.castShadow = true;
  cabin.add(roof);

  // Glowing windows
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
  const window1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.1), winMat);
  window1.position.set(0, 1.2, 1.75);
  cabin.add(window1);

  // Window light
  const winLight = new THREE.PointLight(0xffaa00, 4, 6, 2.0);
  winLight.position.set(0, 1.2, 2.0);
  cabin.add(winLight);

  scene.add(cabin);
  return body;
}

// Cabin 1: Cabane de Slate (Slate's Cabin - repair desk near fire)
const slateCabin = createCabin(-4.5, 3.5, 0.6, "Cabane de Slate", "Le mécanicien bourru et génie technique du village. C'est ici qu'il a conçu votre vaisseau spatial bricolé avec des pièces récupérées de technologie Nomai.");

// Cabin 2: Cabane de Gossan (Gossan's Cabin - flight trainer)
const gossanCabin = createCabin(5, 2.5, -0.8, "Cabane de Gossan", "Le mentor de vol du village. Gossan a entraîné tous les astronautes du programme spatial Outer Wilds Ventures à piloter dans le simulateur de vol du cratère.");

// Cabin 3: Cabane de Hal & Hornfels (Hal's Research Cabin)
const halCabin = createCabin(-4, -6, 2.5, "Recherches de Hal", "Hal étudie ici les reliques Nomai aux côtés d'Hornfels. C'est lui qui vous aide à traduire le premier texte Nomai découvert sur Rocaille grâce au traducteur portable.");

// Associate collider data with other scene components
observatoryGroup.children[0].userData = { isClickable: true, name: "L'Observatoire", description: "Dressé sur les falaises, l'Observatoire abrite le grand télescope d'Hornfels et le musée du village. C'est le point de départ de votre voyage spatial, là où repose la mystérieuse statue Nomai." };
cabins.push(observatoryGroup.children[0]);

geyserGroup.children[8].userData = { isClickable: true, name: "Le Geyser actif", description: "Un des geysers hydrothermiques d'Âtrebois connectés aux grottes d'eau intérieures. Parfois, l'eau s'accumule dans les chambres volcaniques souterraines avant de jaillir violemment sous forme de vapeur." };
cabins.push(geyserGroup.children[8]);

const campfireCollider = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
campfireCollider.position.y = 0.25;
campfireCollider.userData = { isClickable: true, name: "Le Feu de camp", description: "Le cœur du village. Hearthiens et voyageurs s'y rassemblent pour faire griller des guimauves, discuter et écouter Slate jouer l'hymne des voyageurs au banjo." };
campfireGroup.add(campfireCollider);
cabins.push(campfireCollider);

// ─── Slate (Personnage en bois et son banjo) ────────────────────────────────
slateGroup = new THREE.Group();
slateGroup.position.set(-2.2, 0.44, 0.8); // On the campfire log
slateGroup.rotation.y = 0.5 + Math.PI; // Face the fire
scene.add(slateGroup);

const slateBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x3d5442, roughness: 0.9 }));
slateBody.position.y = 0.2;
slateBody.castShadow = true;
slateGroup.add(slateBody);

slateHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: 0xa88c6f, roughness: 0.9 }));
slateHead.position.y = 0.48;
slateHead.castShadow = true;
slateGroup.add(slateHead);

const banjoGroup = new THREE.Group();
banjoGroup.position.set(0.0, 0.2, 0.16);
banjoGroup.rotation.set(0.4, 0.2, -0.6);

const banjoBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xd4b896, roughness: 0.5, metalness: 0.3 }));
banjoBody.rotation.x = Math.PI / 2;
banjoGroup.add(banjoBody);

const banjoNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3), new THREE.MeshStandardMaterial({ color: 0x54321b, roughness: 0.9 }));
banjoNeck.position.y = 0.18;
banjoGroup.add(banjoNeck);

slateGroup.add(banjoGroup);

const slateCollider = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
slateCollider.position.set(-2.2, 0.5, 0.8);
slateCollider.userData = { isClickable: true, name: "Slate", description: "L'ingénieur en chef d'Outer Wilds Ventures. Assis confortablement près du feu de camp, il joue l'hymne des voyageurs au banjo tout en surveillant la cuisson de ses guimauves." };
scene.add(slateCollider);
cabins.push(slateCollider);

// ─── Flight Trainer Model (Simulateur de vol miniature) ──────────────────────
const trainerGroup = new THREE.Group();
trainerGroup.position.set(3.5, 1.3, 5.0); // Near Gossan's Cabin
scene.add(trainerGroup);

const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2), new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.2 }));
stand.position.y = -0.6;
trainerGroup.add(stand);

shipModel = new THREE.Group();
shipModel.position.y = 0.1;

const cockpit = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.35, 8), new THREE.MeshStandardMaterial({ color: 0x777779, metalness: 0.6, roughness: 0.4 }));
cockpit.rotation.x = Math.PI / 2;
shipModel.add(cockpit);

const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 6), new THREE.MeshStandardMaterial({ color: 0x222224, metalness: 0.9 }));
thruster.position.z = -0.22;
thruster.rotation.x = -Math.PI / 2;
shipModel.add(thruster);

const panelMat = new THREE.MeshStandardMaterial({ color: 0x2266aa, metalness: 0.7, roughness: 0.2 });
const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.01, 0.2), panelMat);
leftPanel.position.set(0.28, 0, 0);
shipModel.add(leftPanel);

const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.01, 0.2), panelMat);
rightPanel.position.set(-0.28, 0, 0);
shipModel.add(rightPanel);

trainerGroup.add(shipModel);

const trainerCollider = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
trainerCollider.position.set(3.5, 1.0, 5.0);
trainerCollider.userData = { isClickable: true, name: "Modèle de Vaisseau", description: "Le modèle réduit de navette spatiale de Gossan. C'est sur ce jouet capricieux télécommandé que tous les astronautes s'exercent aux bases délicates de la poussée et de la gravité." };
scene.add(trainerCollider);
cabins.push(trainerCollider);

// ─── Nomai Arch Ruin (Vestige Nomai luminescent) ─────────────────────────────
const archGroup = new THREE.Group();
archGroup.position.set(0, 0, -11.5); // On the path to the observatory
scene.add(archGroup);

const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3d3c36, roughness: 0.95 });
const runeMat = new THREE.MeshStandardMaterial({ color: 0x112220, emissive: 0x00ffcc, emissiveIntensity: 0.8, roughness: 0.2 });

const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 0.4), pillarMat);
leftPillar.position.set(-1.4, 1.5, 0);
leftPillar.rotation.z = 0.12;
leftPillar.castShadow = true;
archGroup.add(leftPillar);

const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.0, 0.4), pillarMat);
rightPillar.position.set(1.4, 1.5, 0);
rightPillar.rotation.z = -0.12;
rightPillar.castShadow = true;
archGroup.add(rightPillar);

const topStone = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, 0.4), pillarMat);
topStone.position.set(0, 3.0, 0);
topStone.rotation.z = 0.05;
topStone.castShadow = true;
archGroup.add(topStone);

const runeLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 0.42), runeMat);
runeLine.position.set(-1.3, 1.5, 0);
runeLine.rotation.z = 0.12;
archGroup.add(runeLine);

const runeLine2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.42), runeMat);
runeLine2.position.set(0, 3.0, 0);
runeLine2.rotation.z = 0.05;
archGroup.add(runeLine2);

const archCollider = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.5, 0.8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
archCollider.position.set(0, 1.75, -11.5);
archCollider.userData = { isClickable: true, name: "Ruines Nomai", description: "Un fragment d'arche en pierre Nomai d'origine inconnue. Ses motifs gravés s'illuminent d'une lueur turquoise mystique à l'approche de la nuit." };
scene.add(archCollider);
cabins.push(archCollider);

// ─── Fireflies (Nuées de lucioles) ───────────────────────────────────────────
for (let i = 0; i < FIREFLIES_COUNT; i++) {
  const side = Math.random() > 0.5 ? 1 : -1;
  const fx = side * (6 + Math.random() * 6);
  const fz = (Math.random() - 0.5) * 16;
  const fy = 1.0 + Math.random() * 4.0;
  
  fPositions[i * 3] = fx;
  fPositions[i * 3 + 1] = fy;
  fPositions[i * 3 + 2] = fz;

  fData.push({
    baseX: fx,
    baseY: fy,
    baseZ: fz,
    angle: Math.random() * Math.PI * 2,
    speed: 1.0 + Math.random() * 1.5
  });
}

const fGeo = new THREE.BufferGeometry();
fGeo.setAttribute('position', new THREE.BufferAttribute(fPositions, 3));
const fMat = new THREE.PointsMaterial({
  color: 0xccff33,
  size: 0.28,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
fireflies = new THREE.Points(fGeo, fMat);
scene.add(fireflies);

// ─── Interactive CSS2D Labels ──────────────────────────────────────────────
function addLabel(mesh, text) {
  const div = document.createElement('div');
  div.className = 'village-label';
  div.textContent = text;
  
  const label = new CSS2DObject(div);
  label.position.set(0, 3.2, 0);
  mesh.add(label);

  // Link label hover to mesh highlight
  div.addEventListener('click', (e) => {
    e.stopPropagation();
    showDetails(mesh.userData.name, mesh.userData.description);
  });
}

addLabel(slateCabin, "Cabane de Slate");
addLabel(gossanCabin, "Cabane de Gossan");
addLabel(halCabin, "Recherches de Hal");
addLabel(observatoryGroup.children[0], "Observatoire");
addLabel(geyserGroup.children[8], "Le Geyser");
addLabel(campfireCollider, "Feu de Camp");
addLabel(slateCollider, "Slate");
addLabel(trainerCollider, "Maquette de vol");
addLabel(archCollider, "Ruines Nomai");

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
  const hits = raycaster.intersectObjects(cabins, true);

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

// ─── Audio spatialisé ────────────────────────────────────────────────────────
const listener = new THREE.AudioListener();
camera.add(listener);

const campfireCrackel = new THREE.PositionalAudio(listener);
const banjoSound = new THREE.PositionalAudio(listener);
const ambientSound = new THREE.Audio(listener);

const audioLoader = new THREE.AudioLoader();

// Attachement du feu crépitant
campfireCollider.add(campfireCrackel);
campfireCrackel.setRefDistance(1.8);
campfireCrackel.setMaxDistance(18);
campfireCrackel.setRolloffFactor(1.5);
campfireCrackel.setLoop(true);

// Attachement du banjo de Slate
campfireCollider.add(banjoSound);
banjoSound.setRefDistance(2.2);
banjoSound.setMaxDistance(24);
banjoSound.setRolloffFactor(1.2);
banjoSound.setLoop(true);

// Ambiance générale de la forêt d'Âtrebois
ambientSound.setVolume(0.4);
ambientSound.setLoop(true);

// Déblocage de l'AudioContext et lecture
const unlockAudio = () => {
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  
  // Charge et lance l'ambiance forestière crépusculaire
  audioLoader.load('assets/audio/ambiance_atrebois.mp3', (buffer) => {
    ambientSound.setBuffer(buffer);
    ambientSound.play();
  });

  // Charge et lance le banjo de Slate
  audioLoader.load('assets/audio/signal_atrebois.mp3', (buffer) => {
    banjoSound.setBuffer(buffer);
    banjoSound.setVolume(0.8);
    banjoSound.play();
  });

  // Effet de crépitement procédural localisé si le fichier mp3 n'est pas présent
  // (Sinon charge un fichier s'il existait)
  const synthBuffer = listener.context.createBuffer(1, listener.context.sampleRate * 2, listener.context.sampleRate);
  const synthData = synthBuffer.getChannelData(0);
  for (let i = 0; i < synthBuffer.length; i++) {
    // Generate soft white crackling clicks
    synthData[i] = Math.random() > 0.985 ? Math.random() * 0.4 - 0.2 : 0;
  }
  campfireCrackel.setBuffer(synthBuffer);
  campfireCrackel.setVolume(0.65);
  campfireCrackel.play();

  document.removeEventListener('click', unlockAudio);
  document.removeEventListener('keydown', unlockAudio);
};
document.addEventListener('click', unlockAudio, { once: true });
document.addEventListener('keydown', unlockAudio, { once: true });

// ─── Animation Loop ─────────────────────────────────────────────────────────
const clock = new THREE.Clock();

(function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  // 1. Damping Controls Update
  controls.update();

  // 1.5. Extra 3D Animations (Model ship, Slate body sway, Drifting fireflies)
  if (shipModel) {
    shipModel.position.y = 0.1 + Math.sin(elapsed * 2.5) * 0.08;
    shipModel.rotation.y = elapsed * 0.5;
  }

  if (slateGroup && slateHead) {
    slateGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.04;
    slateHead.rotation.y = Math.cos(elapsed * 1.4) * 0.08;
  }

  if (fireflies) {
    const fPositionsArray = fireflies.geometry.attributes.position.array;
    for (let i = 0; i < FIREFLIES_COUNT; i++) {
      fData[i].angle += delta * fData[i].speed;
      fPositionsArray[i * 3]     = fData[i].baseX + Math.sin(fData[i].angle) * 0.6;
      fPositionsArray[i * 3 + 1] = fData[i].baseY + Math.cos(fData[i].angle * 0.7) * 0.3;
      fPositionsArray[i * 3 + 2] = fData[i].baseZ + Math.cos(fData[i].angle * 1.2) * 0.6;
    }
    fireflies.geometry.attributes.position.needsUpdate = true;
  }

  // 2. Animate Campfire Embers/Flames
  const positions = fireParticles.geometry.attributes.position.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pData[i].y += pData[i].speed * delta;
    if (pData[i].y > pData[i].maxHeight) {
      pData[i].y = 0.1;
      pData[i].x = (Math.random() - 0.5) * 0.35;
      pData[i].z = (Math.random() - 0.5) * 0.35;
    }
    // float inwards slightly as embers rise
    positions[i * 3] = pData[i].x * (1.0 - pData[i].y / pData[i].maxHeight * 0.5);
    positions[i * 3 + 1] = pData[i].y;
    positions[i * 3 + 2] = pData[i].z * (1.0 - pData[i].y / pData[i].maxHeight * 0.5);
  }
  fireParticles.geometry.attributes.position.needsUpdate = true;

  // 3. Campfire Light Flicker
  fireLight.intensity = 26 + Math.sin(elapsed * 12.0) * 3.5 + Math.sin(elapsed * 27.5) * 1.5;

  // 4. Geyser water cycle (Erupts every 7 seconds)
  const geyserPeriod = elapsed % 7.0;
  let targetHeight = 0.1;
  let geyserOpacity = 0.1;
  let steamOpacity = 0.0;

  if (geyserPeriod >= 1.0 && geyserPeriod < 2.2) {
    // Eruption shooting up
    const t = (geyserPeriod - 1.0) / 1.2;
    targetHeight = 0.1 + t * 7.5;
    geyserOpacity = 0.4 + t * 0.45;
    steamOpacity = t * 0.5;
  } else if (geyserPeriod >= 2.2 && geyserPeriod < 4.2) {
    // Staying up
    targetHeight = 7.6 + Math.sin(elapsed * 22.0) * 0.2;
    geyserOpacity = 0.85;
    steamOpacity = 0.6;
  } else if (geyserPeriod >= 4.2 && geyserPeriod < 5.2) {
    // Falling down
    const t = (geyserPeriod - 4.2) / 1.0;
    targetHeight = 7.6 - t * 7.5;
    geyserOpacity = 0.85 - t * 0.75;
    steamOpacity = 0.6 * (1.0 - t);
  }

  // Smooth transitions
  waterColumn.scale.y += (targetHeight - waterColumn.scale.y) * delta * 12.0;
  waterColumn.material.opacity += (geyserOpacity - waterColumn.material.opacity) * delta * 10.0;
  steamParticles.material.opacity += (steamOpacity - steamParticles.material.opacity) * delta * 8.0;

  // Animate steam particles drifting upwards
  const sPositionsArray = steamParticles.geometry.attributes.position.array;
  for (let i = 0; i < STEAM_COUNT; i++) {
    sPositionsArray[i * 3 + 1] += sData[i].speed * delta;
    if (sPositionsArray[i * 3 + 1] > 7.5) {
      sPositionsArray[i * 3 + 1] = 0.2;
      sPositionsArray[i * 3] = (Math.random() - 0.5) * 0.8;
      sPositionsArray[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
  }
  steamParticles.geometry.attributes.position.needsUpdate = true;

  // Render WebGL Scene
  renderer.render(scene, camera);

  // Render CSS2D Labels
  labelRenderer.render(scene, camera);
})();

// ─── Window Resize ──────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
