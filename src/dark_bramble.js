import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// Helper for custom white glow texture
function makeWhiteGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.00, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.20, 'rgba(255,252,240,0.65)');
  g.addColorStop(0.55, 'rgba(240,240,240,0.14)');
  g.addColorStop(1.00, 'rgba(255,255,255,0.00)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const whiteGlowTex = makeWhiteGlowTexture();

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
scene.background = new THREE.Color(0x050308); // pitch-black purple void
scene.fog = new THREE.FogExp2(0x050308, 0.065); // extremely thick dark fog

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 8, 18);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 4;
controls.maxDistance = 40;
controls.target.set(0, 1.0, 0);

// ─── Lighting ───────────────────────────────────────────────────────────────
// Dim ambient background glow (reduced to 0.18 for claustrophobic darkness)
scene.add(new THREE.AmbientLight(0x181024, 0.18));

// Moonlight / Deep space background light (reduced to 0.22)
const spaceLight = new THREE.DirectionalLight(0x302544, 0.22);
spaceLight.position.set(-15, 30, -10);
scene.add(spaceLight);

// ─── Giant Thorny Vines (Les Ronces Géantes) ────────────────────────────────
const vineMat = new THREE.MeshStandardMaterial({ color: 0x221a14, roughness: 0.98 });
const thornMat = new THREE.MeshStandardMaterial({ color: 0x110c08, roughness: 0.95 });

function createVine(x, y, z, rx, ry, rz, length) {
  const vineGroup = new THREE.Group();
  vineGroup.position.set(x, y, z);
  vineGroup.rotation.set(rx, ry, rz);

  const mainBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, length, 8), vineMat);
  mainBranch.castShadow = true;
  mainBranch.receiveShadow = true;
  vineGroup.add(mainBranch);

  // Add thorns along the branch
  const numThorns = Math.floor(length / 2);
  for (let i = 0; i < numThorns; i++) {
    const thornY = (i / numThorns) * length - length / 2;
    const angle = i * 2.4;
    const tx = Math.cos(angle) * 0.26;
    const tz = Math.sin(angle) * 0.26;

    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 4), thornMat);
    thorn.position.set(tx, thornY, tz);
    thorn.rotation.set(Math.PI / 2, 0, angle);
    thorn.castShadow = true;
    vineGroup.add(thorn);
  }

  scene.add(vineGroup);
}

// Draw vines crossing in all directions
createVine(0, 0, 0, 0.3, 0.5, 1.3, 26);
createVine(4, 2, -5, -0.6, 0.9, 0.2, 32);
createVine(-6, -2, 6, 0.8, -0.4, -0.8, 28);
createVine(-1, 8, -2, 1.2, 0.1, 0.4, 20);

// ─── Feldspar's Camp (Le Camp de Feldspar) ──────────────────────────────────
const campGroup = new THREE.Group();
campGroup.position.set(0, -1.2, 2.5); // Placed relative to center
scene.add(campGroup);

const boneMat = new THREE.MeshStandardMaterial({ color: 0xe5dec9, roughness: 0.9 });

// ─── Drawing-Based Clamshell Skeleton (Squelette Mâchoires Dessin) ─────────────
const drawSkeleton = new THREE.Group();
campGroup.add(drawSkeleton);

// 1. Lower Jaw Dome (Dôme inférieur - forme le bol du campement)
const lowerDome = new THREE.Mesh(
  new THREE.SphereGeometry(2.4, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  boneMat
);
lowerDome.position.set(0, -0.7, 0.5);
lowerDome.scale.set(1.0, 0.6, 1.2);
lowerDome.receiveShadow = true;
drawSkeleton.add(lowerDome);

// Flat ground inside the lower jaw dome (sol plat de la même couleur que le squelette)
const floorGeo = new THREE.CircleGeometry(2.38, 32);
floorGeo.rotateX(-Math.PI / 2);
const floor = new THREE.Mesh(floorGeo, boneMat);
floor.position.set(0, -0.6, 0.5);
floor.scale.set(1.0, 1.0, 1.2);
floor.receiveShadow = true;
drawSkeleton.add(floor);


// 2. Upper Jaw Dome (Dôme supérieur - incliné vers le haut, forme le toit)
const upperDome = new THREE.Mesh(
  new THREE.SphereGeometry(2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  boneMat
);
upperDome.position.set(0, 0.8, -0.5);
upperDome.scale.set(1.0, 0.6, 1.2);
upperDome.rotation.x = -0.5; // Tilted open!
upperDome.castShadow = true;
drawSkeleton.add(upperDome);

// Eye sockets (cavités oculaires sombres sur les côtés du crâne)
const socketMat = new THREE.MeshStandardMaterial({ color: 0x151210, roughness: 0.9 });
const socketGeo = new THREE.CircleGeometry(0.32, 16);

const leftEyePos = new THREE.Vector3(-1.82, 0.6, 1.4).normalize();
const leftSocket = new THREE.Mesh(socketGeo, socketMat);
leftSocket.position.copy(leftEyePos).multiplyScalar(2.41);
leftSocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), leftEyePos);
upperDome.add(leftSocket);

const rightEyePos = new THREE.Vector3(1.82, 0.6, 1.4).normalize();
const rightSocket = new THREE.Mesh(socketGeo, socketMat);
rightSocket.position.copy(rightEyePos).multiplyScalar(2.41);
rightSocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rightEyePos);
upperDome.add(rightSocket);


// 3. Teeth (Dents pointues sur les rebords)
// Lower teeth (pointing UP and INWARDS from lower dome/floor edge)
const numLowerTeeth = 10;
for (let i = 0; i < numLowerTeeth; i++) {
  const angle = -Math.PI / 2 + 0.15 + (i / (numLowerTeeth - 1)) * (Math.PI - 0.3);
  const toothGeo = new THREE.ConeGeometry(0.06, 0.5, 4);
  toothGeo.translate(0, 0.25, 0); // Origin at base
  const tooth = new THREE.Mesh(toothGeo, boneMat);
  
  const tx = Math.sin(angle) * 2.42;
  const tz = Math.cos(angle) * 2.42 * 1.2 + 0.5;
  tooth.position.set(tx, -0.65, tz); // base slightly below floor
  
  // Point upwards and inwards
  const targetDir = new THREE.Vector3(-tx, 1.2, -(tz - 0.5)).normalize();
  tooth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetDir);
  
  drawSkeleton.add(tooth);
}

// Upper teeth (pointing DOWN and INWARDS from upper dome edge)
const numUpperTeeth = 10;
for (let i = 0; i < numUpperTeeth; i++) {
  const angle = -Math.PI / 2 + 0.15 + (i / (numUpperTeeth - 1)) * (Math.PI - 0.3);
  const toothGeo = new THREE.ConeGeometry(0.06, 0.5, 4);
  toothGeo.translate(0, 0.25, 0); // Origin at base
  const tooth = new THREE.Mesh(toothGeo, boneMat);
  
  const localZ = Math.cos(angle) * 2.88;
  const tx = Math.sin(angle) * 2.4;
  const ty = localZ * Math.sin(0.5) + 0.8;
  const tz = localZ * Math.cos(0.5) - 0.5;
  tooth.position.set(tx, ty, tz);
  
  // Point downwards and inwards
  const targetDir = new THREE.Vector3(-tx, -1.2, -(tz - 0.5)).normalize();
  tooth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), targetDir);
  
  drawSkeleton.add(tooth);
}

// 4. Spine extending from the back of the dome
const spineGeo = new THREE.CylinderGeometry(0.12, 0.12, 5.0, 8);
const spine = new THREE.Mesh(spineGeo, boneMat);
spine.rotation.x = Math.PI / 2;
spine.position.set(0, -0.7, -3.0);
drawSkeleton.add(spine);

// 5. 3 pairs of ribs branching out from the spine
for (let i = 0; i < 3; i++) {
  const zPos = -1.5 - i * 1.5;
  const size = 2.0 - i * 0.3;
  
  // Left rib
  const ribGeo = new THREE.TorusGeometry(size, 0.08, 6, 12, Math.PI / 1.5);
  const leftRib = new THREE.Mesh(ribGeo, boneMat);
  leftRib.position.set(0, -0.7, zPos);
  leftRib.rotation.set(0, 0, Math.PI / 2.5);
  drawSkeleton.add(leftRib);

  // Right rib
  const rightRib = new THREE.Mesh(ribGeo, boneMat);
  rightRib.position.set(0, -0.7, zPos);
  rightRib.rotation.set(0, 0, -Math.PI / 2.5);
  drawSkeleton.add(rightRib);
}

// 6. Wavy tail lines at the very back
for (let i = 0; i < 4; i++) {
  const angle = (i / 3) * Math.PI - Math.PI / 2;
  const pts = [];
  const startPt = new THREE.Vector3(0, -0.7, -5.5);
  pts.push(startPt);
  
  for (let j = 1; j <= 4; j++) {
    const waveX = Math.sin(j * 1.5) * 0.4 + Math.sin(angle) * (j * 0.5);
    const waveY = -0.7 - (j * 0.15);
    const waveZ = -5.5 - (j * 1.0);
    pts.push(new THREE.Vector3(waveX, waveY, waveZ));
  }
  
  const curve = new THREE.CatmullRomCurve3(pts);
  const tailGeo = new THREE.TubeGeometry(curve, 8, 0.06, 4, false);
  const tail = new THREE.Mesh(tailGeo, boneMat);
  drawSkeleton.add(tail);
}

// ─── Campfire inside the lower dome bowl ────────────────────────────────────
const campfireGroup = new THREE.Group();
campfireGroup.position.set(0, -0.6, 0.5);
campGroup.add(campfireGroup);

// Firewood & stones
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x242424, roughness: 0.9 });
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15), stoneMat);
  stone.position.set(Math.cos(angle) * 0.7, 0.05, Math.sin(angle) * 0.7);
  campfireGroup.add(stone);
}

const woodMat = new THREE.MeshStandardMaterial({ color: 0x22120a, roughness: 0.95 });
for (let i = 0; i < 3; i++) {
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5), woodMat);
  log.rotation.x = Math.PI / 2;
  log.rotation.y = (i * Math.PI) / 3;
  log.position.y = 0.05;
  campfireGroup.add(log);
}

// Campfire fire light (classic orange-yellow)
const fireLight = new THREE.PointLight(0xff7700, 18, 12, 1.4);
fireLight.position.set(0, 0.4, 0);
fireLight.castShadow = true;
campfireGroup.add(fireLight);

// Campfire flames particle system (orange-yellow flames)
const PARTICLE_COUNT = 35;
const pPositions = new Float32Array(PARTICLE_COUNT * 3);
const pData = [];
for (let i = 0; i < PARTICLE_COUNT; i++) {
  const x = (Math.random() - 0.5) * 0.25;
  const z = (Math.random() - 0.5) * 0.25;
  const y = Math.random() * 1.3;
  pPositions[i * 3] = x;
  pPositions[i * 3 + 1] = y;
  pPositions[i * 3 + 2] = z;

  pData.push({
    x, z, y,
    speed: 0.35 + Math.random() * 0.45,
    maxHeight: 1.1 + Math.random() * 0.5
  });
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({
  color: 0xff8822, // Orange flames
  size: 0.24,
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const fireParticles = new THREE.Points(pGeo, pMat);
campfireGroup.add(fireParticles);

// Tent (Tente de Feldspar)
const tentMat = new THREE.MeshStandardMaterial({ color: 0x4f4337, roughness: 0.95 });
const tent = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 4), tentMat);
const tentGroup = new THREE.Group();
tentGroup.position.set(1.2, -0.6, 0.3); // Inside lower dome bowl
tentGroup.rotation.y = Math.PI / 4;
tent.castShadow = true;
tentGroup.add(tent);
campGroup.add(tentGroup);

// Feldspar character model sitting on a sitting log
const sitLog = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.2), woodMat);
sitLog.rotation.z = Math.PI / 2;
sitLog.position.set(-1.1, -0.6, 0.6); // Inside lower dome bowl
campGroup.add(sitLog);

const feldsparGroup = new THREE.Group();
feldsparGroup.position.set(-1.1, -0.5, 0.6);
feldsparGroup.rotation.y = Math.PI / 2; // Face fire
campGroup.add(feldsparGroup);

const feldsparBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x5a4838, roughness: 0.9 }));
feldsparBody.position.y = 0.2;
feldsparBody.castShadow = true;
feldsparGroup.add(feldsparBody);

const feldsparHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshStandardMaterial({ color: 0x9f886f }));
feldsparHead.position.y = 0.48;
feldsparGroup.add(feldsparHead);

// Harmonica
const harmonica = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 }));
harmonica.position.set(0.0, 0.46, 0.1);
feldsparGroup.add(harmonica);

// Clickable collider
const campCollider = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.5, 5.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
campCollider.position.set(0, 1.5, 0.5);
campCollider.userData = { isClickable: true, name: "Camp de Feldspar", description: "Le campement improvisé de Feldspar, le légendaire et téméraire astronaute d'Âtrebois. Il a monté son abri directement au cœur du squelette fossilisé." };
campGroup.add(campCollider);

const clickables = [campCollider];

// ─── Giant Anglerfish (Le Coelacanthe Géant) ────────────────────────────────
const anglerfishGroup = new THREE.Group();
anglerfishGroup.position.set(8, 2.5, -8);
scene.add(anglerfishGroup);

// Ellipsoid Body
const fishMat = new THREE.MeshStandardMaterial({ color: 0x3d352e, roughness: 0.95 });
const body = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), fishMat);
body.scale.set(1.0, 0.85, 1.5);
body.castShadow = true;
anglerfishGroup.add(body);

// Large terrifying mouth / jaw
const jaw = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), fishMat);
jaw.scale.set(0.9, 0.5, 0.9);
jaw.position.set(0, -0.6, 0.8);
jaw.rotation.x = 0.35;
anglerfishGroup.add(jaw);

// 24 terrifying needle teeth
const teethMat = new THREE.MeshStandardMaterial({ color: 0xe0dacf, roughness: 0.3 });
// Upper jaw teeth
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI;
  const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.38, 4), teethMat);
  tooth.scale.set(1, 1, 1.5);
  const tx = Math.cos(angle) * 0.9;
  const ty = 0.2 + Math.sin(angle) * 0.1;
  const tz = 1.1 + Math.sin(angle) * 0.2;
  tooth.position.set(tx, ty, tz);
  tooth.rotation.set(Math.PI / 1.3 + (Math.random() - 0.5) * 0.2, 0, -angle + Math.PI / 2);
  anglerfishGroup.add(tooth);
}
// Lower jaw teeth
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI;
  const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.38, 4), teethMat);
  tooth.scale.set(1, 1, 1.5);
  const tx = Math.cos(angle) * 0.9;
  const ty = -0.6 - Math.sin(angle) * 0.1;
  const tz = 1.0 + Math.sin(angle) * 0.2;
  tooth.position.set(tx, ty, tz);
  tooth.rotation.set(-Math.PI / 1.3 + (Math.random() - 0.5) * 0.2, 0, angle - Math.PI / 2);
  anglerfishGroup.add(tooth);
}

// Blank white glowing blind eyes
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
leftEye.position.set(-0.7, 0.4, 0.8);
anglerfishGroup.add(leftEye);

const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
rightEye.position.set(0.7, 0.4, 0.8);
anglerfishGroup.add(rightEye);

// Lure Stalk (antenne)
const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.6), new THREE.MeshStandardMaterial({ color: 0x221a14 }));
stalk.position.set(0, 1.3, 0.6);
stalk.rotation.x = Math.PI / 3;
anglerfishGroup.add(stalk);

// Glowing Lure Bulb (bulbe émissif)
const lureLight = new THREE.PointLight(0xfff0b0, 14, 10, 1.5);
lureLight.position.set(0, 1.9, 1.7);
anglerfishGroup.add(lureLight);

const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfffae0, fog: false }));
bulb.position.set(0, 1.9, 1.7);
anglerfishGroup.add(bulb);

// Clickable collider
const fishCollider = new THREE.Mesh(new THREE.BoxGeometry(4.0, 3.2, 5.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
fishCollider.position.set(8, 2.5, -8);
fishCollider.userData = { isClickable: true, name: "Coelacanthe Géant", description: "Une anguille aveugle colossale hantant le brouillard de Sombronces. Bien qu'elles ne voient rien, elles chassent à l'ouïe grâce à des récepteurs acoustiques ultra-sensibles. Il est crucial de rester silencieux." };
scene.add(fishCollider);
clickables.push(fishCollider);

// ─── Hiding Second Anglerfish (L'Anguille Rôdeuse) ───────────────────────────
const stalkerFish = new THREE.Group();
stalkerFish.position.set(-14, 6, -12);
stalkerFish.rotation.set(0.2, 2.2, 0);
scene.add(stalkerFish);

const sBody = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 8), fishMat);
sBody.scale.set(1.0, 0.85, 1.5);
stalkerFish.add(sBody);

const sStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2), new THREE.MeshStandardMaterial({ color: 0x221a14 }));
sStalk.position.set(0, 1.0, 0.4);
sStalk.rotation.x = Math.PI / 3;
stalkerFish.add(sStalk);

const sBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5533 }));
sBulb.position.set(0, 1.4, 1.2);
stalkerFish.add(sBulb);

const sLureLight = new THREE.PointLight(0xff3b00, 6, 8, 1.6); // creepy red light
sLureLight.position.set(0, 1.4, 1.2);
stalkerFish.add(sLureLight);

// ─── Bramble Nodes (Nœuds Dimensionnels) ────────────────────────────────────
function createBrambleNode(x, y, z, size, colorHex) {
  const nodeGeo = new THREE.SphereGeometry(size, 16, 16);
  const nodeMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const node = new THREE.Mesh(nodeGeo, nodeMat);
  node.position.set(x, y, z);
  
  // Inner glowing core
  const core = new THREE.Mesh(new THREE.SphereGeometry(size * 0.28, 8, 8), new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.8
  }));
  node.add(core);

  // Clickable collider
  node.userData = { isClickable: true, name: "Nœud Dimensionnel", description: "Une distorsion spatio-temporelle créée par les graines de Sombronces. Ce portail de brouillard brumeux possède une taille intérieure infiniment plus vaste que son apparence extérieure." };
  scene.add(node);
  clickables.push(node);
  return node;
}

const node1 = createBrambleNode(-9, -2, -5, 1.5, 0xffbb44);
const node2 = createBrambleNode(6, -3, 8, 1.8, 0xff5544);

// ─── Glowing Seed Portals (Graines de Sombronces - Lumières Blanches) ─────────
const seeds = [];

function createSeed(x, y, z) {
  const seedGroup = new THREE.Group();
  seedGroup.position.set(x, y, z);
  scene.add(seedGroup);

  // 1. Organic root/branch cage wrapping the core
  const cageGroup = new THREE.Group();
  seedGroup.add(cageGroup);

  const branchMat = new THREE.MeshStandardMaterial({ color: 0x1c100a, roughness: 0.98 });

  // Generate 16 random branch paths winding on the sphere surface
  for (let i = 0; i < 16; i++) {
    const radius = 0.55;
    const pts = [];
    const phiStart = Math.random() * Math.PI * 2;
    const thetaStart = Math.random() * Math.PI;

    for (let j = 0; j < 6; j++) {
      const phi = phiStart + (j / 5) * (Math.random() * 1.5 + 1.0);
      const theta = thetaStart + (Math.sin((j / 5) * Math.PI) * 0.45);
      
      const x = Math.sin(theta) * Math.cos(phi) * radius;
      const y = Math.sin(theta) * Math.sin(phi) * radius;
      const z = Math.cos(theta) * radius;
      pts.push(new THREE.Vector3(x, y, z));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 8, 0.032, 4, false);
    const branch = new THREE.Mesh(tubeGeo, branchMat);
    cageGroup.add(branch);
  }

  // Add 16 small outwards-pointing thorns
  for (let i = 0; i < 16; i++) {
    const phi = Math.random() * Math.PI * 2;
    const theta = Math.acos(2 * Math.random() - 1);
    const x = Math.sin(theta) * Math.cos(phi) * 0.53;
    const y = Math.sin(theta) * Math.sin(phi) * 0.53;
    const z = Math.cos(theta) * 0.53;

    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.12, 4), branchMat);
    thorn.position.set(x, y, z);
    thorn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize());
    cageGroup.add(thorn);
  }

  // 2. Intense glowing white light (PointLight)
  const light = new THREE.PointLight(0xffffff, 14, 12, 1.4);
  seedGroup.add(light);

  // 3. Central bulb (fog: false ensures it stays bright white)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  seedGroup.add(bulb);

  // 4. Glow sprite (fog: false prevents it from washing out to flat grey)
  const spriteMat = new THREE.SpriteMaterial({
    map: whiteGlowTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(2.4, 2.4, 1);
  seedGroup.add(sprite);

  // Clickable collider
  const collider = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
  collider.position.copy(seedGroup.position);
  collider.userData = { isClickable: true, name: "Graine de Sombronces", description: "Une graine de Sombronces géante. Elle contient un espace interne distordu beaucoup plus grand que son apparence extérieure, d'où émane une lueur blanche intense." };
  scene.add(collider);
  clickables.push(collider);

  addLabel(collider, "Graine de Sombronces", 1.2);
  
  seeds.push({ group: seedGroup, light, sprite });
}

// Spawn 3 seeds at different maze points
createSeed(-8, 3, -12);
createSeed(9, -2, -2);
createSeed(-2, 5, 8);

// ─── Glowing Seed Spores (Poussières/Spores Lumineuses) ─────────────────────
const SPORE_COUNT = 150;
const sporeGeo = new THREE.BufferGeometry();
const sporePositions = new Float32Array(SPORE_COUNT * 3);
const sporeData = [];
for (let i = 0; i < SPORE_COUNT; i++) {
  const x = (Math.random() - 0.5) * 40;
  const y = (Math.random() - 0.5) * 30;
  const z = (Math.random() - 0.5) * 40;
  sporePositions[i * 3] = x;
  sporePositions[i * 3 + 1] = y;
  sporePositions[i * 3 + 2] = z;
  sporeData.push({
    x, y, z,
    vx: (Math.random() - 0.5) * 0.1,
    vy: (Math.random() - 0.5) * 0.1,
    vz: (Math.random() - 0.5) * 0.1,
  });
}
sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
const sporeMat = new THREE.PointsMaterial({
  color: 0xffeebb,
  size: 0.15,
  transparent: true,
  opacity: 0.6,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const sporeParticles = new THREE.Points(sporeGeo, sporeMat);
scene.add(sporeParticles);

// ─── Nomai Escape Pod 3 (Capsule de Sauvetage 3) ───────────────────────────
const podGroup = new THREE.Group();
podGroup.position.set(-6, -4, 4);
podGroup.rotation.set(0.6, -0.4, 0.2);
scene.add(podGroup);

const podMat = new THREE.MeshStandardMaterial({ color: 0x6e6e72, metalness: 0.8, roughness: 0.3 });
const podBody = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.8, 3), podMat);
podBody.castShadow = true;
podGroup.add(podBody);

// Blinking danger beacon (red warning signal)
const beaconLight = new THREE.PointLight(0xff0000, 15, 10, 1.2);
beaconLight.position.set(0, 0.6, 0);
podGroup.add(beaconLight);

const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
beaconMesh.position.set(0, 0.6, 0);
podGroup.add(beaconMesh);

// Clickable collider
const podCollider = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 2.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
podCollider.position.copy(podGroup.position);
podCollider.userData = { isClickable: true, name: "Capsule de Sauvetage 3", description: "La capsule de sauvetage Nomai crashée au fond des ronces. C'est ici que le troisième groupe de survivants s'est réfugié lors du naufrage du Vaisseau, tentant désespérément de suivre un signal radio avant de succomber au froid et à l'obscurité." };
scene.add(podCollider);
clickables.push(podCollider);

// ─── Floating CSS2D Labels ──────────────────────────────────────────────────
function addLabel(mesh, text, offsetY = 2.4) {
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

addLabel(campCollider, "Camp de Feldspar", 2.2);
addLabel(fishCollider, "Coelacanthe Géant", 2.6);
addLabel(node1, "Nœud de Sombronces", 1.8);
addLabel(node2, "Nœud de Sombronces", 2.2);
addLabel(podCollider, "Capsule de Sauvetage 3", 1.8);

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

const harmonicaAudio = new THREE.PositionalAudio(listener);
const ambientAudio = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

// Attach harmonica to Feldspar's camp collider
campCollider.add(harmonicaAudio);
harmonicaAudio.setRefDistance(2.0);
harmonicaAudio.setMaxDistance(22);
harmonicaAudio.setRolloffFactor(1.3);
harmonicaAudio.setLoop(true);

ambientAudio.setVolume(0.5);
ambientAudio.setLoop(true);

const unlockAudio = () => {
  if (listener.context.state === 'suspended') {
    listener.context.resume();
  }
  
  // Feldspar's harmonica track (WAV haute qualité)
  audioLoader.load('assets/audio/OW_TravelerTheme_harmonica.wav', (buffer) => {
    harmonicaAudio.setBuffer(buffer);
    harmonicaAudio.setVolume(0.8);
    harmonicaAudio.play();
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

  // 2. Animate Campfire Embers/Flames
  const positions = fireParticles.geometry.attributes.position.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    pData[i].y += pData[i].speed * delta;
    if (pData[i].y > pData[i].maxHeight) {
      pData[i].y = 0.1;
      pData[i].x = (Math.random() - 0.5) * 0.2;
      pData[i].z = (Math.random() - 0.5) * 0.2;
    }
    positions[i * 3] = pData[i].x;
    positions[i * 3 + 1] = pData[i].y;
    positions[i * 3 + 2] = pData[i].z;
  }
  fireParticles.geometry.attributes.position.needsUpdate = true;

  // 3. Campfire Light Flicker
  fireLight.intensity = 15 + Math.sin(elapsed * 15.0) * 2.5 + Math.cos(elapsed * 25.0) * 1.5;

  // 4. Animate Feldspar playing harmonica (sway torso slightly)
  if (feldsparGroup && feldsparHead) {
    feldsparGroup.rotation.z = Math.sin(elapsed * 1.6) * 0.05;
    feldsparHead.rotation.x = Math.sin(elapsed * 0.8) * 0.05;
  }

  // 5. Drift Anglerfish in the fog
  const fishX = 8.0 + Math.sin(elapsed * 0.25) * 2.2;
  const fishY = 2.5 + Math.cos(elapsed * 0.2) * 1.2;
  const fishZ = -8.0 + Math.sin(elapsed * 0.15) * 2.2;
  
  anglerfishGroup.position.set(fishX, fishY, fishZ);
  // Wobble rotation
  anglerfishGroup.rotation.y = Math.sin(elapsed * 0.2) * 0.3;
  anglerfishGroup.rotation.z = Math.cos(elapsed * 0.2) * 0.06;

  // Sync click collider position
  fishCollider.position.set(fishX, fishY, fishZ);

  // Flicker anglerfish lure light intensity
  lureLight.intensity = 12 + Math.sin(elapsed * 8.0) * 2.0;

  // 6. Slowly rotate Bramble Nodes
  node1.rotation.y = elapsed * 0.2;
  node1.rotation.x = elapsed * 0.15;
  
  node2.rotation.y = -elapsed * 0.15;
  node2.rotation.z = elapsed * 0.25;

  // 7. Move seed spores drifting in fog
  const sporePos = sporeParticles.geometry.attributes.position.array;
  for (let i = 0; i < SPORE_COUNT; i++) {
    sporePos[i * 3] += sporeData[i].vx * delta * 5.0;
    sporePos[i * 3 + 1] += sporeData[i].vy * delta * 5.0;
    sporePos[i * 3 + 2] += sporeData[i].vz * delta * 5.0;

    // Wrap boundaries
    if (Math.abs(sporePos[i * 3]) > 20) sporePos[i * 3] *= -0.95;
    if (Math.abs(sporePos[i * 3 + 1]) > 15) sporePos[i * 3 + 1] *= -0.95;
    if (Math.abs(sporePos[i * 3 + 2]) > 20) sporePos[i * 3 + 2] *= -0.95;
  }
  sporeParticles.geometry.attributes.position.needsUpdate = true;

  // 8. Blink Escape Pod beacon
  const podPulse = Math.sin(elapsed * 4.5) > 0;
  beaconLight.intensity = podPulse ? 16 : 0;
  beaconMesh.material.color.setHex(podPulse ? 0xff0000 : 0x330000);

  // 9. Drift stalker fish in background
  const stalkerX = -14.0 + Math.sin(elapsed * 0.18) * 1.5;
  const stalkerY = 6.0 + Math.cos(elapsed * 0.15) * 1.0;
  stalkerFish.position.set(stalkerX, stalkerY, -12);
  sLureLight.intensity = 6 + Math.sin(elapsed * 12.0) * 1.5;

  // 10. Pulsate seed portals (white lights)
  for (const s of seeds) {
    s.light.intensity = 12 + Math.sin(elapsed * 6.0) * 3.0;
    const sScale = 2.4 + Math.sin(elapsed * 4.0) * 0.25;
    s.sprite.scale.set(sScale, sScale, 1);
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
