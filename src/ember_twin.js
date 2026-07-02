import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ─── DOM Elements ────────────────────────────────────────────────────────────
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
scene.background = new THREE.Color(0x080402);
scene.fog = new THREE.FogExp2(0x080402, 0.015);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 16, 28);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 4;
controls.maxDistance = 50;
controls.maxPolarAngle = Math.PI / 2 - 0.02; // prevent underground camera
controls.target.set(0, 2.5, 0);

// ─── Starfield (Visible behind the Cave Mouth) ──────────────────────────────
function buildStarfield() {
  const count = 1200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  
  const starColors = [
    new THREE.Color(0xffffff), // white
    new THREE.Color(0xffddaa), // warm yellow
    new THREE.Color(0xffbbaa), // red
    new THREE.Color(0xaaccff)  // blue/cyan
  ];

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 220 + Math.random() * 60;
    
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(r * Math.sin(phi) * Math.sin(theta)) + 4; // keep above
    positions[i * 3 + 2] = r * Math.cos(phi) - 15; // slightly offset backward

    const color = starColors[Math.floor(Math.random() * starColors.length)];
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  const starMaterial = new THREE.PointsMaterial({
    size: 0.8,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true
  });
  
  scene.add(new THREE.Points(geo, starMaterial));
}
buildStarfield();

// ─── Lighting ───────────────────────────────────────────────────────────────
scene.add(new THREE.AmbientLight(0x351a10, 0.42)); // ambient dark orange/brown

const spaceLight = new THREE.DirectionalLight(0xff9944, 0.9);
spaceLight.position.set(-10, 20, 5);
spaceLight.castShadow = true;
spaceLight.shadow.mapSize.set(1024, 1024);
spaceLight.shadow.bias = -0.0008;
scene.add(spaceLight);

// ─── Cave Arch & Canyon Framing (Voûte Rocheuse du Dessin) ───────────────────
const caveGroup = new THREE.Group();
scene.add(caveGroup);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c3818, roughness: 0.98 });

// Grand arc rocheux encadrant le dessus de la caverne (comme les lignes du croquis)
for (let i = 0; i < 24; i++) {
  const angle = (i / 23) * Math.PI; // 0 to PI
  const r = 16.0 + Math.sin(angle * 3.0) * 0.8;
  const cx = Math.cos(angle) * r;
  const cy = Math.sin(angle) * r * 0.85 + 0.5;
  const cz = -1.0 + (Math.random() - 0.5) * 1.5;

  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8 + Math.random() * 0.7), rockMat);
  stone.position.set(cx, cy, cz);
  stone.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  stone.castShadow = true;
  stone.receiveShadow = true;
  caveGroup.add(stone);
}

// ─── Canyon Platforms & Stairs Layout ────────────────────────────────────────
const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0x904a25, roughness: 0.96 });

// 1. Plateforme Gauche (Tente)
const leftPlatform = new THREE.Mesh(new THREE.BoxGeometry(6.5, 1.2, 6.5), sandstoneMat);
leftPlatform.position.set(-6.5, 1.0, -3.0);
leftPlatform.rotation.y = 0.15;
leftPlatform.castShadow = true;
leftPlatform.receiveShadow = true;
scene.add(leftPlatform);

// 2. Pilier/Pont Central Surélevé (Feu de camp)
const centerPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 3.2, 8), sandstoneMat);
centerPillar.position.set(0, 1.0, 0);
centerPillar.castShadow = true;
centerPillar.receiveShadow = true;
scene.add(centerPillar);

const centerPlatform = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 4.2), sandstoneMat);
centerPlatform.position.set(0, 2.6, 0);
centerPlatform.castShadow = true;
centerPlatform.receiveShadow = true;
scene.add(centerPlatform);

// 3. Liaison Plateforme Gauche -> Pilier Central
const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.4, 1.6), sandstoneMat);
bridge.position.set(-3.4, 2.0, -1.3);
bridge.rotation.set(0.12, 0.4, 0.05); // tilted path
bridge.castShadow = true;
bridge.receiveShadow = true;
scene.add(bridge);

// 4. Bassin Bas Droit
const rightBasin = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.8, 1.0, 16), sandstoneMat);
rightBasin.position.set(6.8, -0.5, 2.5);
rightBasin.receiveShadow = true;
scene.add(rightBasin);

// 5. Escalier reliant le Centre et le Bassin Bas Droit
const stairsGroup = new THREE.Group();
scene.add(stairsGroup);
const stepWidth = 1.4;
const stepsCount = 4;
for (let i = 0; i < stepsCount; i++) {
  const t = (i + 1) / (stepsCount + 1);
  const step = new THREE.Mesh(new THREE.BoxGeometry(stepWidth, 0.35, 0.75), sandstoneMat);
  // Lerp positions between center platform (0, 2.6, 0) and right basin (6.8, 0, 2.5)
  const sx = 0.0 + (6.0 - 0.0) * t;
  const sy = 2.45 - 2.1 * t;
  const sz = 0.0 + (2.0 - 0.0) * t;
  
  step.position.set(sx, sy, sz);
  step.rotation.y = 0.32; // align along path angle
  step.castShadow = true;
  step.receiveShadow = true;
  stairsGroup.add(step);
}

// ─── Chert's Dome Tent (Tente Dôme du Dessin) ────────────────────────────────
const tentGroup = new THREE.Group();
tentGroup.position.set(-6.5, 1.6, -3.0);
tentGroup.rotation.y = 0.4;
scene.add(tentGroup);

// Fabric Dome (Half-sphere)
const fabricMat = new THREE.MeshStandardMaterial({ color: 0xc8c3ba, roughness: 0.9 });
const fabric = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), fabricMat);
fabric.castShadow = true;
tentGroup.add(fabric);

// Crossing Frame Arches (as drawn in grey)
const frameMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.6, roughness: 0.3 });
const arch1 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.045, 6, 24, Math.PI), frameMat);
arch1.position.y = 0;
arch1.rotation.set(0, Math.PI / 4, 0);
tentGroup.add(arch1);

const arch2 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.045, 6, 24, Math.PI), frameMat);
arch2.position.y = 0;
arch2.rotation.set(0, -Math.PI / 4, 0);
tentGroup.add(arch2);

// Tent Light
const tentLight = new THREE.PointLight(0xffa244, 4, 4);
tentLight.position.set(0, 0.6, 0);
tentGroup.add(tentLight);

// ─── Campfire (Sur le Pilier Central) ────────────────────────────────────────
const campfireGroup = new THREE.Group();
campfireGroup.position.set(0, 2.8, 0);
scene.add(campfireGroup);

const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3d302a, roughness: 0.9 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x381b10, roughness: 0.92 });

// Stones
const campfireStones = new THREE.Group();
campfireGroup.add(campfireStones);
for (let i = 0; i < 9; i++) {
  const angle = (i / 9) * Math.PI * 2;
  const sx = Math.cos(angle) * 0.72;
  const sz = Math.sin(angle) * 0.72;
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12), stoneMat);
  stone.position.set(sx, 0.05, sz);
  stone.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
  stone.castShadow = true;
  campfireStones.add(stone);
}

// Logs
for (let i = 0; i < 3; i++) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5), woodMat);
  log.rotation.x = Math.PI / 2;
  log.rotation.y = (i * Math.PI) / 3 + 0.15;
  log.position.y = 0.04;
  log.castShadow = true;
  campfireGroup.add(log);
}

// Flickering pointlight
const fireLight = new THREE.PointLight(0xff5e00, 22, 16, 1.25);
fireLight.position.set(0, 0.45, 0);
fireLight.castShadow = true;
fireLight.shadow.bias = -0.002;
campfireGroup.add(fireLight);

// Flame Particles
const PARTICLE_COUNT = 45;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
const pData = [];
for (let i = 0; i < PARTICLE_COUNT; i++) {
  const px = (Math.random() - 0.5) * 0.14;
  const pz = (Math.random() - 0.5) * 0.14;
  const py = Math.random() * 0.8;
  pPositions[i * 3] = px;
  pPositions[i * 3 + 1] = py;
  pPositions[i * 3 + 2] = pz;

  pData.push({
    x: px, z: pz,
    y: py,
    speed: 0.7 + Math.random() * 0.8,
    maxHeight: 0.8 + Math.random() * 0.6
  });
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const fireParticles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0xff8800,
  size: 0.14,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
campfireGroup.add(fireParticles);

// ─── Nomai Shuttle Launch Cannon (Gravicannon Nomai) ─────────────────────────
const cannonGroup = new THREE.Group();
cannonGroup.position.set(6.8, 0, 2.5); // centered in the right basin
cannonGroup.rotation.y = -Math.PI / 4.5; // pointed towards space opening
scene.add(cannonGroup);

const cannonStoneMat = new THREE.MeshStandardMaterial({
  color: 0x3d352b, roughness: 0.9, metalness: 0.2
});

const purpleGems = [];
const gemMat = new THREE.MeshStandardMaterial({
  color: 0xc84cff, roughness: 0.1,
  emissive: 0xa824ff, emissiveIntensity: 2.0
});

// Construction d'un berceau incurvé en cage (Ribcage structure) comme dans le jeu
const ringCount = 5;
for (let r = 0; r < ringCount; r++) {
  const t = r / (ringCount - 1);
  const radius = 1.6 + t * 0.9;
  const cy = 0.2 + t * 6.0;
  const cz = 2.5 - t * 4.0 - Math.sin(t * Math.PI) * 1.2;
  
  const segmentCount = 10;
  for (let s = 0; s < segmentCount; s++) {
    const angle = (s / (segmentCount - 1)) * Math.PI - Math.PI; // Bottom semi-circle cradle
    const sx = Math.cos(angle) * radius;
    const sy = cy + Math.sin(angle) * radius * 0.35;
    const sz = cz;
    
    const segment = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.6), cannonStoneMat);
    segment.position.set(sx, sy, sz);
    segment.rotation.set(0, -angle, 0.12);
    segment.castShadow = true;
    segment.receiveShadow = true;
    cannonGroup.add(segment);
  }
}

// 5 arches verticales longitudinales
const ribAngles = [-Math.PI, -2.4, -Math.PI / 2, -0.74, 0];
for (const angle of ribAngles) {
  const segmentCount = 18;
  for (let s = 0; s < segmentCount; s++) {
    const t = s / (segmentCount - 1);
    const radius = 1.6 + t * 0.9;
    const cy = 0.2 + t * 6.0;
    const cz = 2.5 - t * 4.0 - Math.sin(t * Math.PI) * 1.2;
    
    const sx = Math.cos(angle) * radius;
    const sy = cy + Math.sin(angle) * radius * 0.35;
    const sz = cz;
    
    const segment = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.55), cannonStoneMat);
    segment.position.set(sx, sy, sz);
    segment.rotation.set(0.65 - t * 0.8, -angle, 0);
    segment.castShadow = true;
    cannonGroup.add(segment);

    // Plaques gravitationnelles carrées violettes lumineuses à l'intérieur
    if (s % 3 === 2) {
      const ix = Math.cos(angle) * (radius - 0.22);
      const iy = cy + Math.sin(angle) * (radius - 0.22) * 0.35;
      const iz = cz;
      
      const gem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.08), gemMat);
      gem.position.set(ix, iy, iz);
      gem.rotation.set(0.65 - t * 0.8, -angle, 0);
      cannonGroup.add(gem);
      purpleGems.push(gem);
    }
  }
}

// Anneau de base
const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 8, 32), cannonStoneMat);
baseRing.position.set(0, 0.2, 2.5);
baseRing.rotation.x = Math.PI / 2;
baseRing.castShadow = true;
cannonGroup.add(baseRing);

// Ancre pour le label de description
const rampBase = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
rampBase.position.set(0, 1.2, 2.5);
cannonGroup.add(rampBase);

// Navette Nomai ronde
const shuttleGroup = new THREE.Group();
shuttleGroup.position.set(0, 0.5, 2.4);
shuttleGroup.rotation.x = 0.2;
cannonGroup.add(shuttleGroup);

const shuttleMat = new THREE.MeshStandardMaterial({
  color: 0x484b4d, roughness: 0.8, metalness: 0.6,
  emissive: 0x1c2830
});
const corePart = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), shuttleMat);
corePart.scale.set(1, 0.7, 1.4);
corePart.castShadow = true;
shuttleGroup.add(corePart);

const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), shuttleMat);
cockpit.position.set(0, 0.25, -0.35);
shuttleGroup.add(cockpit);

const backWings = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.35), shuttleMat);
backWings.position.set(0, -0.1, 0.3);
shuttleGroup.add(backWings);

// ─── Chert's Telescope (Sur la plateforme de Gauche) ─────────────────────────
const telescopeGroup = new THREE.Group();
telescopeGroup.position.set(-6.5, 1.6, -1.0);
telescopeGroup.rotation.y = -Math.PI / 6;
scene.add(telescopeGroup);

// Tripod legs
const steelMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
for (let i = 0; i < 3; i++) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2), steelMat);
  leg.position.y = 0.55;
  leg.rotation.z = 0.24;
  leg.rotation.y = (i * Math.PI * 2) / 3;
  leg.castShadow = true;
  telescopeGroup.add(leg);
}

// Telescope Tube
const tubeMat = new THREE.MeshStandardMaterial({ color: 0x202a24, metalness: 0.7, roughness: 0.4 });
const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.8), tubeMat);
tube.position.y = 1.35;
tube.position.z = 0.15;
tube.rotation.x = -Math.PI / 4.5;
tube.castShadow = true;
telescopeGroup.add(tube);

// Glowing Lens Sprite
const canvasLens = document.createElement('canvas');
canvasLens.width = 32; canvasLens.height = 32;
const ctxLens = canvasLens.getContext('2d');
const gradLens = ctxLens.createRadialGradient(16, 16, 0, 16, 16, 16);
gradLens.addColorStop(0, 'rgba(0,255,255,1)');
gradLens.addColorStop(0.3, 'rgba(0,128,255,0.7)');
gradLens.addColorStop(1, 'rgba(0,0,255,0)');
ctxLens.fillStyle = gradLens;
ctxLens.fillRect(0, 0, 32, 32);
const lensTex = new THREE.CanvasTexture(canvasLens);

const lensSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: lensTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
}));
lensSprite.scale.set(0.55, 0.55, 1.0);
lensSprite.position.set(0, 2.0, 0.8);
telescopeGroup.add(lensSprite);

// ─── Giant Sand Siphon Column (Dans le Bassin) ────────────────────────────────
const columnGroup = new THREE.Group();
columnGroup.position.set(8.5, 0, 4.0); // placed in the basin
scene.add(columnGroup);

const COLUMN_PARTICLES = 160;
const colPositions = new Float32Array(COLUMN_PARTICLES * 3);
const colData = [];
for (let i = 0; i < COLUMN_PARTICLES; i++) {
  const theta = Math.random() * Math.PI * 2;
  const r = 0.8 + Math.random() * 1.3;
  const cy = Math.random() * 45.0;
  
  colPositions[i * 3] = r * Math.cos(theta);
  colPositions[i * 3 + 1] = cy;
  colPositions[i * 3 + 2] = r * Math.sin(theta);

  colData.push({
    theta,
    r,
    y: cy,
    speed: 7.0 + Math.random() * 5.0,
    rotSpeed: 0.9 + Math.random() * 1.1
  });
}
const colGeo = new THREE.BufferGeometry();
colGeo.setAttribute('position', new THREE.BufferAttribute(colPositions, 3));
const sandColumn = new THREE.Points(colGeo, new THREE.PointsMaterial({
  color: 0xe59f3c,
  size: 0.3,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
columnGroup.add(sandColumn);

const sandLight = new THREE.PointLight(0xffa834, 14, 30, 1.2);
sandLight.position.set(0, 8, 0);
columnGroup.add(sandLight);

// ─── Chert Traveler sitting near campfire ─────────────────────────────────────
const chertGroup = new THREE.Group();
chertGroup.position.set(-1.8, 2.8 + 0.22, 0.6); // sitting on log
chertGroup.rotation.y = 0.4;
scene.add(chertGroup);

const suitMat = new THREE.MeshStandardMaterial({ color: 0x565c60, roughness: 0.8 });
const helmetMat = new THREE.MeshStandardMaterial({ color: 0xc8a452, roughness: 0.3, metalness: 0.8 });

// Suit Body
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.62), suitMat);
body.position.y = 0.4;
body.castShadow = true;
chertGroup.add(body);

// Helmet
const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), helmetMat);
head.position.y = 0.84;
head.castShadow = true;
chertGroup.add(head);

// Visor
const visor = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
visor.position.set(0, 0.86, 0.15);
visor.rotation.x = Math.PI / 2.2;
chertGroup.add(visor);

// Chert's Drums (Tambours de Chert)
const drumsGroup = new THREE.Group();
drumsGroup.position.set(-1.4, 2.8 + 0.05, 1.1); // on central platform
scene.add(drumsGroup);

const drumMat = new THREE.MeshStandardMaterial({ color: 0x82542a, roughness: 0.9 });
const drumSkinMat = new THREE.MeshStandardMaterial({ color: 0xe0cbaf, roughness: 0.95 });

const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.4), drumMat);
drum1.position.set(-0.22, 0.2, 0);
drum1.castShadow = true;
drumsGroup.add(drum1);

const skin1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02), drumSkinMat);
skin1.position.set(-0.22, 0.4, 0);
drumsGroup.add(skin1);

const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3), drumMat);
drum2.position.set(0.22, 0.15, 0);
drum2.castShadow = true;
drumsGroup.add(drum2);

const skin2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02), drumSkinMat);
skin2.position.set(0.22, 0.3, 0);
drumsGroup.add(skin2);

// ─── Clickable Groups Mapping ────────────────────────────────────────────────
const clickables = [];

function registerClickable(group, name, description) {
  group.traverse(child => {
    if (child.isMesh) {
      child.userData = { isClickable: true, name, description };
      clickables.push(child);
    }
  });
}

registerClickable(campfireGroup, "Feu de Camp de Chert", "Le feu de camp de Chert, allumé sur un promontoire rocheux central pour observer le ciel.");
registerClickable(tentGroup, "Tente d'expédition dôme", "Tente en forme de dôme soutenue par des arceaux métalliques, fidèle au campement spatial de Chert.");
registerClickable(telescopeGroup, "Télescope Astronomique", "Télescope de précision installé sur le camp pour cataloguer les morts stellaires dans l'univers.");
registerClickable(cannonGroup, "Gravicannon Nomai", "Un canon de lancement Nomai conçu pour propulser leur navette de pierre dans le système solaire à l'aide d'anneaux d'accélération gravitationnelle.");
registerClickable(columnGroup, "Siphon Gravitationnel", "Une gigantesque colonne de sable reliant continuellement la Sablière Rouge à la Sablière Noire.");
registerClickable(drumsGroup, "Tambours de Chert", "Les percussions sur lesquelles Chert bat la mesure pour accompagner l'hymne des voyageurs.");
registerClickable(chertGroup, "Chert, l'Astronome", "L'astronome de l'expédition. Il panique discrètement en réalisant que toutes les supernovas se produisent en même temps.");
registerClickable(stairsGroup, "Escalier du Canyon", "Des blocs de grès taillés en escalier permettant d'accéder au bassin inférieur de la caverne.");

// ─── Interactive CSS2D Labels (Placement correspondant au croquis) ───────────
function addLabel(mesh, text, name, description) {
  const div = document.createElement('div');
  div.className = 'village-label';
  div.textContent = text;
  
  const label = new CSS2DObject(div);
  label.position.set(0, 1.8, 0);
  mesh.add(label);

  div.addEventListener('click', (e) => {
    e.stopPropagation();
    showDetails(name, description);
  });
}

addLabel(campfireGroup.children[4], "Feu de Camp", "Feu de Camp de Chert", "Le feu de camp de Chert, allumé sur un promontoire rocheux central pour observer le ciel.");
addLabel(tentGroup.children[0], "Tente Dôme", "Tente d'expédition dôme", "Tente en forme de dôme soutenue par des arceaux métalliques, fidèle au campement spatial de Chert.");
addLabel(telescopeGroup.children[4], "Télescope", "Télescope Astronomique", "Télescope de précision installé sur le camp pour cataloguer les morts stellaires dans l'univers.");
addLabel(rampBase, "Gravicannon", "Gravicannon Nomai", "Un canon de lancement Nomai conçu pour propulser leur navette de pierre dans le système solaire à l'aide d'anneaux d'accélération gravitationnelle.");
addLabel(columnGroup.children[0], "Siphon", "Siphon Gravitationnel", "Une gigantesque colonne de sable reliant continuellement la Sablière Rouge à la Sablière Noire.");
addLabel(drumsGroup.children[0], "Tambours", "Tambours de Chert", "Les percussions sur lesquelles Chert bat la mesure pour accompagner l'hymne des voyageurs.");
addLabel(stairsGroup.children[2], "Escaliers", "Escalier du Canyon", "Des blocs de grès taillés en escalier permettant d'accéder au bassin inférieur de la caverne.");

// ─── Click / Details Panel ──────────────────────────────────────────────────
function showDetails(title, description) {
  detailTitle.textContent = title;
  detailDesc.textContent = description;
  detailPanel.classList.remove('hidden');
}

btnDetailClose.addEventListener('click', () => {
  detailPanel.classList.add('hidden');
});

// ─── Raycasting for clicks ───────────────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const mouseDown = new THREE.Vector2();

renderer.domElement.addEventListener('mousedown', e => {
  mouseDown.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('click', e => {
  const dx = e.clientX - mouseDown.x;
  const dy = e.clientY - mouseDown.y;
  if (dx * dx + dy * dy > 25) return; // ignore drag clicks

  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(clickables, true);

  if (hits.length > 0) {
    let obj = hits[0].object;
    while (obj && !obj.userData.isClickable) {
      obj = obj.parent;
    }
    if (obj && obj.userData.isClickable) {
      showDetails(obj.userData.name, obj.userData.description);
    }
  }
});

// ─── Audio System (Chert's Drums Theme) ──────────────────────────────────────
let audioUnlocked = false;

const unlockAudio = () => {
  if (audioUnlocked) return;
  audioUnlocked = true;

  const audioContext = THREE.AudioContext.getContext();
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }

  const listener = new THREE.AudioListener();
  camera.add(listener);

  const drumsSound = new THREE.Audio(listener);
  const audioLoader = new THREE.AudioLoader();

  // Load drums theme
  audioLoader.load('assets/audio/OW_TravelerTheme_drums.wav', (buffer) => {
    drumsSound.setBuffer(buffer);
    drumsSound.setLoop(true);
    drumsSound.setVolume(0.9);
    drumsSound.play();
  });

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

  controls.update();

  // 1. Campfire light flicker
  fireLight.intensity = 20.0 + Math.sin(elapsed * 16.0) * 2.5 + Math.cos(elapsed * 26.0) * 1.0;

  // 2. Animate campfire flame particles
  if (fireParticles) {
    const posArr = fireParticles.geometry.attributes.position.array;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pData[i].y += pData[i].speed * delta;
      if (pData[i].y > pData[i].maxHeight) {
        pData[i].y = 0.05;
        pData[i].x = (Math.random() - 0.5) * 0.14;
        pData[i].z = (Math.random() - 0.5) * 0.14;
      }
      posArr[i * 3] = pData[i].x;
      posArr[i * 3 + 1] = pData[i].y;
      posArr[i * 3 + 2] = pData[i].z;
    }
    fireParticles.geometry.attributes.position.needsUpdate = true;
  }

  // 3. Animate sand siphon particles
  if (sandColumn) {
    const colPosArr = sandColumn.geometry.attributes.position.array;
    for (let i = 0; i < COLUMN_PARTICLES; i++) {
      colData[i].y += colData[i].speed * delta;
      colData[i].theta += colData[i].rotSpeed * delta;
      
      if (colData[i].y > 45.0) {
        colData[i].y = 0.0;
        colData[i].theta = Math.random() * Math.PI * 2;
      }
      
      colPosArr[i * 3] = colData[i].r * Math.cos(colData[i].theta);
      colPosArr[i * 3 + 1] = colData[i].y;
      colPosArr[i * 3 + 2] = colData[i].r * Math.sin(colData[i].theta);
    }
    sandColumn.geometry.attributes.position.needsUpdate = true;
  }

  // 4. Pulsate Gravity Cannon purple tiles
  const gemIntensity = 0.6 + Math.sin(elapsed * 2.5) * 0.4;
  purpleGems.forEach(gem => {
    gem.material.color.setRGB(0.78 * gemIntensity + 0.22, 0.3 * gemIntensity, 1.0);
  });

  // 6. Sway Chert's head/body as if drumming
  if (chertGroup) {
    chertGroup.children[1].rotation.x = Math.sin(elapsed * 1.5) * 0.08;
    chertGroup.children[1].rotation.z = Math.cos(elapsed * 1.2) * 0.04;
  }

  // Render
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
})();

// ─── Window Resize ──────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
