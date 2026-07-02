import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadOBJModel } from './utils.js';

// ─── DOM Elements ────────────────────────────────────────────────────────────
const detailPanel = document.getElementById('detail-panel');
const detailTitle = document.getElementById('detail-title');
const detailDesc = document.getElementById('detail-desc');
const btnDetailClose = document.getElementById('btn-detail-close');

// ─── Three.js Scene Setup ────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x180f2d, 0.015);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 25);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('canvas'), antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// CSS2D Renderer for labels
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0px';
labelRenderer.domElement.style.pointerEvents = 'none';
document.getElementById('overlay').appendChild(labelRenderer.domElement);

// Orbit Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 4;
controls.maxDistance = 45;
controls.target.set(0, 0, 0);

// ─── Animation References ───────────────────────────────────────────────────
let singularity;
let accretionDisk1;
let accretionDisk2;
let gravityLight;
let hollowLantern;
let debrisParticles;
let podLight;
const DEBRIS_COUNT = 45;
const debrisData = [];
const clickables = [];
const crystals = []; // For pulsing the small purple crystals

// ─── Lighting ───────────────────────────────────────────────────────────────
// Ambient bright purple/violet starlight (brightened for better clarity)
scene.add(new THREE.AmbientLight(0x351d4f, 0.88));

// Distant space light (intense cosmic violet/blue directional glow)
const spaceLight = new THREE.DirectionalLight(0x8f65fa, 1.35);
spaceLight.position.set(-20, 30, -10);
scene.add(spaceLight);

// ─── Central Black Hole & Accretion Disk (Trou Noir Singulier) ───────────────
const blackHoleGroup = new THREE.Group();
scene.add(blackHoleGroup);

// Black sphere
singularity = new THREE.Mesh(
  new THREE.SphereGeometry(2.0, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0x000000 })
);
blackHoleGroup.add(singularity);

// Lensing accretion disk (two layers rotating in opposite directions)
const diskMat1 = new THREE.MeshBasicMaterial({
  color: 0x9e5cff,
  transparent: true,
  opacity: 0.62,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide
});
accretionDisk1 = new THREE.Mesh(new THREE.RingGeometry(2.3, 5.0, 48), diskMat1);
accretionDisk1.rotation.x = Math.PI / 2;
blackHoleGroup.add(accretionDisk1);

const diskMat2 = new THREE.MeshBasicMaterial({
  color: 0xff4cc6,
  transparent: true,
  opacity: 0.32,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide
});
accretionDisk2 = new THREE.Mesh(new THREE.RingGeometry(2.5, 4.2, 48), diskMat2);
accretionDisk2.rotation.set(Math.PI / 2.2, 0.15, 0);
blackHoleGroup.add(accretionDisk2);

// Pull point light (intense violet gravitational glow bathing the interior)
gravityLight = new THREE.PointLight(0x9e45ff, 45, 24, 1.4);
blackHoleGroup.add(gravityLight);

// ─── Helper for Small Glowing Purple Crystals (Petit Détail Violet) ─────────
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0xbe7eff,
  emissive: 0x8a2be2,
  emissiveIntensity: 2.0,
  roughness: 0.2
});
const crystalGeo = new THREE.ConeGeometry(0.08, 0.35, 4);

function addCrystalCluster(parent, localPos, count = 3) {
  const clusterGroup = new THREE.Group();
  clusterGroup.position.copy(localPos);
  
  for (let i = 0; i < count; i++) {
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    // Tilted orientations
    crystal.rotation.set(
      (Math.random() - 0.5) * 0.6,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.6
    );
    crystal.position.set(
      (Math.random() - 0.5) * 0.25,
      0.15,
      (Math.random() - 0.5) * 0.25
    );
    // Random height scales
    const s = 0.7 + Math.random() * 0.6;
    crystal.scale.set(s, s, s);
    
    clusterGroup.add(crystal);
    crystals.push(crystal);
  }
  
  // Tiny purple light for the cluster
  const crystalLight = new THREE.PointLight(0xa142ff, 1.5, 3.0, 1.5);
  crystalLight.position.set(0, 0.2, 0);
  clusterGroup.add(crystalLight);
  
  parent.add(clusterGroup);
}

// ─── Hollow Planet Crust Slabs (La Croûte Interne) ──────────────────────────
const crustGroup = new THREE.Group();
scene.add(crustGroup);

const rockMat = new THREE.MeshStandardMaterial({ color: 0x221c28, roughness: 0.95 });
// Place a ring of 10 large slabs at the outer perimeter
const slabPositions = [];
for (let i = 0; i < 10; i++) {
  const angle = (i / 10) * Math.PI * 2;
  const radius = 11.5 + (Math.random() - 0.5) * 0.8;
  const sx = Math.cos(angle) * radius;
  const sz = Math.sin(angle) * radius;
  const sy = (Math.random() - 0.5) * 6.0;

  const slabGeo = new THREE.BoxGeometry(4.5 + Math.random() * 2, 0.8, 4.5 + Math.random() * 2);
  const slab = new THREE.Mesh(slabGeo, rockMat);
  slab.position.set(sx, sy, sz);
  slab.rotation.set(Math.random() * 0.4, -angle, Math.random() * 0.4);
  slab.castShadow = true;
  slab.receiveShadow = true;
  crustGroup.add(slab);
  slabPositions.push(slab.position.clone());

  // Add a blue gravity tile on 4 of the slabs!
  if (i === 0 || i === 2 || i === 5 || i === 8) {
    const tileGeo = new THREE.BoxGeometry(1.8, 0.04, 0.65);
    const tileMat = new THREE.MeshStandardMaterial({
      color: 0x00ccff,
      transparent: true,
      opacity: 0.8,
      emissive: 0x00ccff,
      emissiveIntensity: 0.8
    });
    const tile = new THREE.Mesh(tileGeo, tileMat);
    tile.position.set(0, 0.42, 0.2); // flat on slab surface
    slab.add(tile);
  }

  // Scatter small purple crystals on random slabs
  if (i % 3 === 0) {
    addCrystalCluster(slab, new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.4, (Math.random() - 0.5) * 1.5), 3);
  }
}

// Helper to connect adjacent slabs with wooden suspension bridges
function connectSlabsWithBridge(posA, posB) {
  const bridgeGroup = new THREE.Group();
  scene.add(bridgeGroup);
  
  const numPlanks = 8;
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x3d281a, roughness: 0.95 });
  for (let j = 0; j <= numPlanks; j++) {
    const t = j / numPlanks;
    const sag = Math.sin(t * Math.PI) * -0.65;
    const p = new THREE.Vector3().lerpVectors(posA, posB, t);
    p.y += sag;
    
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.24), plankMat);
    plank.position.copy(p);
    plank.lookAt(posB);
    plank.rotation.y += Math.PI / 2;
    plank.castShadow = true;
    bridgeGroup.add(plank);
  }
}

// Connect several neighboring slabs with bridges
if (slabPositions.length >= 8) {
  connectSlabsWithBridge(slabPositions[1], slabPositions[2]);
  connectSlabsWithBridge(slabPositions[4], slabPositions[5]);
  connectSlabsWithBridge(slabPositions[7], slabPositions[8]);
  connectSlabsWithBridge(slabPositions[9], slabPositions[0]);
}

// ─── Hollow's Lantern Volcanic Moon (Lanterne) ───────────────────────────
hollowLantern = new THREE.Mesh(
  new THREE.SphereGeometry(0.85, 16, 16),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
);
const lanternMat = new THREE.MeshStandardMaterial({
  color: 0xff3b00,
  emissive: 0xff2200,
  emissiveIntensity: 1.2,
  roughness: 0.4
});
loadOBJModel('assets/models/Proxy_VM.obj', hollowLantern, lanternMat, 0.85);
const moonGlow = new THREE.PointLight(0xff3b00, 8, 8, 1.4);
hollowLantern.add(moonGlow);
scene.add(hollowLantern);

// ─── Gravitational Debris (Débris en orbite) ────────────────────────────────
const dPositions = new Float32Array(DEBRIS_COUNT * 3);
for (let i = 0; i < DEBRIS_COUNT; i++) {
  const dAngle = Math.random() * Math.PI * 2;
  const dRadius = 3.5 + Math.random() * 6.5;
  const dy = (Math.random() - 0.5) * 3.5;
  
  dPositions[i * 3] = Math.cos(dAngle) * dRadius;
  dPositions[i * 3 + 1] = dy;
  dPositions[i * 3 + 2] = Math.sin(dAngle) * dRadius;
  
  debrisData.push({
    angle: dAngle,
    radius: dRadius,
    y: dy,
    speed: 0.8 + Math.random() * 1.5,
    fallSpeed: 0.15 + Math.random() * 0.25
  });
}
const dGeo = new THREE.BufferGeometry();
dGeo.setAttribute('position', new THREE.BufferAttribute(dPositions, 3));
const dMat = new THREE.PointsMaterial({
  color: 0xbb88ff,
  size: 0.22,
  transparent: true,
  opacity: 0.8,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
debrisParticles = new THREE.Points(dGeo, dMat);
scene.add(debrisParticles);

// ─── Nomai Escape Pod 1 (Capsule de Sauvetage 1) ─────────────────────────────
const podGroup = new THREE.Group();
const podPos = slabPositions[3].clone();
podPos.y += 0.85; // place on top of slab
podGroup.position.copy(podPos);
podGroup.rotation.set(0.4, 1.2, -0.2); // Tilted crash angle
scene.add(podGroup);

// Pod Body (Triangular pyramid / cone with 3 sides)
const podBody = new THREE.Mesh(
  new THREE.ConeGeometry(0.7, 1.5, 3),
  new THREE.MeshStandardMaterial({ color: 0x484640, roughness: 0.9 })
);
podBody.rotation.x = Math.PI; // invert so base is flat on ground
podBody.castShadow = true;
podGroup.add(podBody);

// Gold trims
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4b896, roughness: 0.3, metalness: 0.7 });
const podGold = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.15, 3), goldMat);
podGold.position.y = -0.2;
podGroup.add(podGold);

// Clinking blue beacon light
podLight = new THREE.PointLight(0x0088ff, 8, 8, 1.5);
podLight.position.set(0, 0.8, 0);
podGroup.add(podLight);

const podLightMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00aaff }));
podLightMesh.position.set(0, 0.8, 0);
podGroup.add(podLightMesh);

// Escape Pod collider
const podCollider = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.0, 1.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
podCollider.position.copy(podPos);
podCollider.userData = { isClickable: true, name: "Capsule de Sauvetage 1", description: "L'une des trois capsules d'évacuation Nomai lancées depuis le Vaisseau mère pris au piège dans Sombronces. Elle s'est écrasée ici dans les Shelters souterrains de Cravité." };
scene.add(podCollider);
clickables.push(podCollider);

// ─── Nomai Hanging City (La Cité Suspendue) ──────────────────────────────────
const hangingCityGroup = new THREE.Group();
hangingCityGroup.position.set(0, 5.0, -7.0); // Attached to the top crust
scene.add(hangingCityGroup);

const cityPillarMat = new THREE.MeshStandardMaterial({ color: 0x3d3845, roughness: 0.92 });

// Pillars hanging down from upper ceiling
for (let i = 0; i < 3; i++) {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.5, 8), cityPillarMat);
  pillar.position.set((i - 1) * 1.6, 0.8, (i % 2 === 0 ? 0.4 : -0.4));
  pillar.castShadow = true;
  hangingCityGroup.add(pillar);

  // Small dwellings (stacked stone cubes) on columns
  for (let j = 0; j < 3; j++) {
    const dwelling = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), cityPillarMat);
    dwelling.position.set((i - 1) * 1.6, -0.6 - j * 0.6, (i % 2 === 0 ? 0.4 : -0.4));
    dwelling.castShadow = true;
    hangingCityGroup.add(dwelling);
  }
}

// Blue Gravity Elevators (vertical columns of light)
const elevatorMat = new THREE.MeshStandardMaterial({
  color: 0x00aaff,
  transparent: true,
  opacity: 0.65,
  emissive: 0x00aaff,
  emissiveIntensity: 0.8,
  blending: THREE.AdditiveBlending
});
const elevator = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.0), elevatorMat);
elevator.position.set(0, -0.8, 0);
hangingCityGroup.add(elevator);

const cityLight = new THREE.PointLight(0x00aaff, 12, 10, 1.3);
cityLight.position.set(0, -0.8, 0);
hangingCityGroup.add(cityLight);

// Add small glowing purple crystal clusters around the Hanging City pillars!
addCrystalCluster(hangingCityGroup, new THREE.Vector3(-1.6, -1.8, 0.4), 2);
addCrystalCluster(hangingCityGroup, new THREE.Vector3(1.6, -1.8, -0.4), 3);

// Clickable collider
const cityCollider = new THREE.Mesh(new THREE.BoxGeometry(4.5, 4.8, 4.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
cityCollider.position.set(0, -0.5, -0.2);
cityCollider.userData = { isClickable: true, name: "La Cité Suspendue", description: "L'ancienne métropole souterraine des Nomai. Divisée en plusieurs quartiers (celui de l'eau, des écoles, du sanctuaire), elle est suspendue à la voûte céleste interne de Cravité, à l'abri de la chaleur et des chutes de lave extérieure." };
hangingCityGroup.add(cityCollider);
clickables.push(cityCollider);

// ─── Riebeck's Camp (Le Camp de Riebeck) ────────────────────────────────────
const riebeckCamp = new THREE.Group();
riebeckCamp.position.set(4.0, -5.4, 7.0); // Placed on one of the bottom crust slabs
scene.add(riebeckCamp);

// Camp site ground log / wood
const woodMat = new THREE.MeshStandardMaterial({ color: 0x24140c, roughness: 0.95 });
const sitLog = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2), woodMat);
sitLog.rotation.z = Math.PI / 2;
sitLog.position.set(-1.0, 0.18, -0.2);
riebeckCamp.add(sitLog);

// Riebeck's Tent
const tentMat = new THREE.MeshStandardMaterial({ color: 0x2e352b, roughness: 0.95 });
const tent = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.3, 4), tentMat);
tent.position.set(1.3, 0.65, -0.8);
tent.rotation.y = Math.PI / 4;
tent.castShadow = true;
riebeckCamp.add(tent);

// Archaeologist Backpack
const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.35, 0.16), new THREE.MeshStandardMaterial({ color: 0x3d3c26 }));
backpack.position.set(-0.6, 0.18, 0.8);
backpack.rotation.y = 0.5;
backpack.castShadow = true;
riebeckCamp.add(backpack);

// Add small purple crystals right next to Riebeck's camp log for cozy purple starlight!
addCrystalCluster(riebeckCamp, new THREE.Vector3(-1.8, 0.1, 0.5), 3);

// Campfire
const campfireGroup = new THREE.Group();
campfireGroup.position.set(0, 0.15, 0);
riebeckCamp.add(campfireGroup);

// Firewood & stones
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 });
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15), stoneMat);
  stone.position.set(Math.cos(angle) * 0.6, 0.05, Math.sin(angle) * 0.6);
  campfireGroup.add(stone);
}

for (let i = 0; i < 3; i++) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45), woodMat);
  log.rotation.x = Math.PI / 2;
  log.rotation.y = (i * Math.PI) / 3;
  log.position.y = 0.05;
  campfireGroup.add(log);
}

// Campfire Light
const fireLight = new THREE.PointLight(0xff7700, 16, 12, 1.4);
fireLight.position.set(0, 0.4, 0);
fireLight.castShadow = true;
campfireGroup.add(fireLight);

// Particles (flames/embers)
const PARTICLE_COUNT = 30;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
const pData = [];
for (let i = 0; i < PARTICLE_COUNT; i++) {
  const x = (Math.random() - 0.5) * 0.22;
  const z = (Math.random() - 0.5) * 0.22;
  const y = Math.random() * 1.2;
  pPositions[i * 3] = x;
  pPositions[i * 3 + 1] = y;
  pPositions[i * 3 + 2] = z;

  pData.push({
    x, z, y,
    speed: 0.35 + Math.random() * 0.45,
    maxHeight: 1.0 + Math.random() * 0.5
  });
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xffaa11,
  size: 0.24,
  transparent: true,
  opacity: 0.88,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const fireParticles = new THREE.Points(pGeo, pMat);
campfireGroup.add(fireParticles);

// Riebeck Character (taller stylized cylinder character)
const riebeckGroup = new THREE.Group();
riebeckGroup.position.set(-1.0, 0.28, -0.2);
riebeckGroup.rotation.y = Math.PI / 2.2;
riebeckCamp.add(riebeckGroup);

const riebeckBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x483a30, roughness: 0.9 }));
riebeckBody.position.y = 0.25;
riebeckBody.castShadow = true;
riebeckGroup.add(riebeckBody);

const riebeckHead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: 0xa0856f }));
riebeckHead.position.y = 0.58;
riebeckGroup.add(riebeckHead);

// Banjo (Riebeck's instrument)
const banjoGroup = new THREE.Group();
banjoGroup.position.set(0.0, 0.25, 0.16);
banjoGroup.rotation.set(0.4, 0.15, -0.55);

const banjoBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xd2b58c, roughness: 0.5 }));
banjoBody.rotation.x = Math.PI / 2;
banjoGroup.add(banjoBody);

const banjoNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28), new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.9 }));
banjoNeck.position.y = 0.16;
banjoGroup.add(banjoNeck);

riebeckGroup.add(banjoGroup);

// Clickable collider
const campCollider = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.5, 3.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
campCollider.position.set(0, 1.2, 0);
campCollider.userData = { isClickable: true, name: "Camp de Riebeck", description: "Le campement de Riebeck, l'archéologue passionné d'Âtrebois. Malgré sa peur panique du vide et de l'espace, il a surmonté ses angoisses pour camper ici au plus près de la technologie Nomai." };
riebeckCamp.add(campCollider);
clickables.push(campCollider);

// ─── Gravicannon (Le Gravicannon) ───────────────────────────────────────────
const gravicannonGroup = new THREE.Group();
gravicannonGroup.position.set(-8.0, -1.5, -6.0); // Built into one of the slabs
scene.add(gravicannonGroup);

// Cylindrical barrel structure
const barrelMat = new THREE.MeshStandardMaterial({ color: 0x3b3a36, roughness: 0.95 });
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 3.2, 10), barrelMat);
barrel.rotation.z = Math.PI / 4;
barrel.castShadow = true;
barrel.receiveShadow = true;
gravicannonGroup.add(barrel);

// Glowing turquoise accelerator rings
const ringMat = new THREE.MeshStandardMaterial({
  color: 0x00ffcc,
  transparent: true,
  opacity: 0.8,
  emissive: 0x00ffcc,
  emissiveIntensity: 0.6
});
const glowRing = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.25, 10, 1, true), ringMat);
glowRing.position.set(0, 1.0, 0);
glowRing.rotation.z = Math.PI / 4;
gravicannonGroup.add(glowRing);

// Clickable collider
const cannonCollider = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.0, 3.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
cannonCollider.position.set(0, 0, 0);
cannonCollider.userData = { isClickable: true, name: "Le Gravicannon", description: "Le canon à gravité Nomai. Construit pour rappeler et lancer des navettes spatiales en exploitant des forces gravitationnelles directionnelles émissives." };
gravicannonGroup.add(cannonCollider);
clickables.push(cannonCollider);

// ─── Floating CSS2D Labels ──────────────────────────────────────────────────
function addLabel(mesh, text, offsetY = 1.4) {
  const div = document.createElement('div');
  div.className = 'village-label';
  div.textContent = text;
  
  const label = new CSS2DObject(div);
  label.position.set(0, offsetY, 0);
  mesh.add(label);

  div.addEventListener('click', (e) => {
    e.stopPropagation();
    showDetails(mesh.userData.name, mesh.userData.description);
  });
}

addLabel(cityCollider, "La Cité Suspendue", 2.2);
addLabel(campCollider, "Camp de Riebeck", 1.8);
addLabel(cannonCollider, "Le Gravicannon", 2.0);
addLabel(podCollider, "Capsule de Sauvetage 1", 1.8);
addLabel(singularity, "Trou Noir Central", 2.4);

// Set interactive data directly on singularity too
singularity.userData = { isClickable: true, name: "Trou Noir Central", description: "Une singularité gravitationnelle béante au centre exact de Cravité. Tout objet tombant dedans est immédiatement téléporté au Trou Blanc, situé à l'autre extrémité du système." };
clickables.push(singularity);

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

// ─── Spatialized Audio ───────────────────────────────────────────────────────
const listener = new THREE.AudioListener();
camera.add(listener);

const banjoAudio = new THREE.PositionalAudio(listener);
banjoAudio.setRefDistance(1.8);
banjoAudio.setMaxDistance(18.0);
banjoAudio.setRolloffFactor(1.2);
banjoAudio.setLoop(true);
sitLog.add(banjoAudio);

const ambientAudio = new THREE.Audio(listener);
ambientAudio.setVolume(0.3);
ambientAudio.setLoop(true);

const audioLoader = new THREE.AudioLoader();

const unlockAudio = () => {
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  
  // Seismic rumble rumble ambiance
  // Riebeck's banjo track (WAV haute qualité)
  audioLoader.load('assets/audio/OW_TravelerTheme_banjo.wav', (buffer) => {
    banjoAudio.setBuffer(buffer);
    banjoAudio.setVolume(0.8);
    banjoAudio.play();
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

  // 1. Controls update
  controls.update();

  // 1.2. Animate accretion disks & black hole singularity pulsation
  if (accretionDisk1 && accretionDisk2 && singularity) {
    accretionDisk1.rotation.z = -elapsed * 0.45;
    accretionDisk2.rotation.z = elapsed * 0.6;
    
    const singScale = 1.0 + Math.sin(elapsed * 4.0) * 0.05;
    singularity.scale.set(singScale, singScale, singScale);
  }

  // 1.3. Animate volcanic moon Hollow's Lantern orbiting outside
  if (hollowLantern) {
    const moonOrbitAngle = elapsed * 0.25;
    const moonRadius = 15.0;
    hollowLantern.position.set(Math.cos(moonOrbitAngle) * moonRadius, Math.sin(moonOrbitAngle * 0.5) * 4.0, Math.sin(moonOrbitAngle) * moonRadius);
    hollowLantern.rotation.y = elapsed * 0.5;
  }

  // 1.4. Animate gravitational debris particles
  if (debrisParticles) {
    const dPositionsArray = debrisParticles.geometry.attributes.position.array;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      debrisData[i].angle += delta * debrisData[i].speed;
      debrisData[i].radius -= delta * debrisData[i].fallSpeed;
      if (debrisData[i].radius < 2.2) {
        debrisData[i].radius = 9.5 + Math.random() * 1.5;
        debrisData[i].angle = Math.random() * Math.PI * 2;
      }
      dPositionsArray[i * 3] = Math.cos(debrisData[i].angle) * debrisData[i].radius;
      dPositionsArray[i * 3 + 1] = debrisData[i].y;
      dPositionsArray[i * 3 + 2] = Math.sin(debrisData[i].angle) * debrisData[i].radius;
    }
    debrisParticles.geometry.attributes.position.needsUpdate = true;
  }

  // 1.5. Pulsate small purple glowing crystals emissive intensity (petit détail violet)
  const crystalIntensity = 1.5 + Math.sin(elapsed * 2.8) * 0.7;
  crystalMat.emissiveIntensity = crystalIntensity;

  // 1.6. Flashing Escape Pod 1 Beacon
  if (podLight) {
    podLight.intensity = Math.floor(elapsed * 2.5) % 2 === 0 ? 8.0 : 0.0;
  }

  // 3. Campfire particles (flames)
  const positions = fireParticles.geometry.attributes.position.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pData[i].y += pData[i].speed * delta;
    if (pData[i].y > pData[i].maxHeight) {
      pData[i].y = 0.05;
      pData[i].x = (Math.random() - 0.5) * 0.22;
      pData[i].z = (Math.random() - 0.5) * 0.22;
    }
    positions[i * 3] = pData[i].x;
    positions[i * 3 + 1] = pData[i].y;
    positions[i * 3 + 2] = pData[i].z;
  }
  fireParticles.geometry.attributes.position.needsUpdate = true;

  // 4. Campfire light flicker
  fireLight.intensity = 16 + Math.sin(elapsed * 18.0) * 2.8 + Math.cos(elapsed * 28.0) * 1.2;

  // 5. Sway Riebeck playing banjo
  if (riebeckGroup && riebeckHead) {
    riebeckGroup.rotation.z = Math.sin(elapsed * 1.3) * 0.04;
    riebeckHead.rotation.x = Math.cos(elapsed * 1.0) * 0.06;
  }

  // 6. Volumetric elevator light breathing
  elevator.material.opacity = 0.55 + Math.sin(elapsed * 3.5) * 0.15;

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