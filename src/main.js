import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sun } from './bodies/Sun.js';
import { HourglassTwins } from './bodies/HourglassTwins.js';
import { TimberHearth } from './bodies/TimberHearth.js';
import { BrittleHollow } from './bodies/BrittleHollow.js';
import { GiantsDeep } from './bodies/GiantsDeep.js';
import { DarkBramble } from './bodies/DarkBramble.js';
import { Interloper } from './bodies/Interloper.js';
import { SunStation } from './bodies/SunStation.js';
import { OrbitalProbeCannon } from './bodies/OrbitalProbeCannon.js';
import { WhiteHole } from './bodies/WhiteHole.js';
import { WhiteHoleStation } from './bodies/WhiteHoleStation.js';
import { CameraController } from './camera.js';
import { UI } from './ui.js';
import { AudioSystem } from './audio.js';
import { Onduloscope } from './onduloscope.js';
import { QuantumMoon } from './bodies/QuantumMoon.js';

// Pool de supernovas global pour éviter le Temporal Dead Zone (TDZ)
const supernovas = [];
const SUPERNOVA_COUNT = 6;

// ─── WebGL Renderer ─────────────────────────────────────────────────────────

const canvas = document.getElementById('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ─── CSS2D Label Renderer ───────────────────────────────────────────────────

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
Object.assign(labelRenderer.domElement.style, {
  position: 'fixed', top: '0', left: '0', pointerEvents: 'none', zIndex: '5',
});
document.body.appendChild(labelRenderer.domElement);

// ─── Scene ──────────────────────────────────────────────────────────────────

const scene = new THREE.Scene();
buildMilkyWaySky(scene);    // procedural equirectangular galaxy backdrop (scene.background)

// Minimal ambient — the sun is the unique light source
// Dark side of planets must be nearly black
scene.add(new THREE.AmbientLight(0x080818, 0.04));

const starPoints = buildStarfield(scene);
buildZodiacalDust(scene);   // diffuse cosmic dust concentrated near sun

// ─── Camera ─────────────────────────────────────────────────────────────────

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 2500);
camera.position.set(0, 180, 360);
camera.lookAt(0, 0, 0);

// ─── Celestial bodies ───────────────────────────────────────────────────────

const sun = new Sun(scene);
const twins = new HourglassTwins(scene);
const timberHearth = new TimberHearth(scene);
const brittleHollow = new BrittleHollow(scene);
const giantsDeep = new GiantsDeep(scene);
const darkBramble = new DarkBramble(scene);
const interloper = new Interloper(scene);
const sunStation = new SunStation(scene);
const orbitalProbeCannon = new OrbitalProbeCannon(giantsDeep.group, scene);
const whiteHole = new WhiteHole(scene);
const whiteHoleStation = new WhiteHoleStation(whiteHole.group);

const quantumMoon = new QuantumMoon(scene, [twins, timberHearth, brittleHollow, giantsDeep, darkBramble]);

const bodies = [
  sun, sunStation,
  twins, timberHearth, brittleHollow,
  giantsDeep, orbitalProbeCannon,
  darkBramble, interloper,
  whiteHole, whiteHoleStation,
  quantumMoon
];

const clickables = [];
for (const body of bodies) {
  if (body.clickMeshes?.length) clickables.push(...body.clickMeshes);
  else if (body.clickMesh) clickables.push(body.clickMesh);
}

// ─── Ombres dynamiques ───────────────────────────────────────────────────────
// Le Soleil (PointLight) est configuré pour projeter des ombres dans Sun.js.
// Chaque corps solide capte/projette une ombre ; les couches décoratives
// translucides (halos, brumes, nuages) sont volontairement exclues.
for (const mesh of clickables) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}
// Le Soleil est la source de lumière elle-même : il ne doit ni projeter
// ni recevoir sa propre ombre (son enveloppe engloutirait tout le reste).
sun.mesh.castShadow = false;
sun.mesh.receiveShadow = false;

// ─── Orbit dust rings (replace solid lines) ─────────────────────────────────

const orbitDust = addOrbitDust(scene);

// ─── Body registry (name → clickable mesh) ──────────────────────────────────

const bodyRegistry = new Map();
for (const body of bodies) {
  const meshes = body.clickMeshes?.length ? body.clickMeshes : (body.clickMesh ? [body.clickMesh] : []);
  for (const mesh of meshes) {
    if (mesh?.userData?.bodyName) bodyRegistry.set(mesh.userData.bodyName, mesh);
  }
}

// ─── Controllers ────────────────────────────────────────────────────────────

const cameraCtrl = new CameraController(camera, renderer, clickables);
new UI();

// Route focus-body events (from sidebar / labels) to the camera
document.addEventListener('focus-body', e => {
  const mesh = bodyRegistry.get(e.detail.name);
  if (mesh) cameraCtrl.focusOn(mesh);
});

// ─── Audio spatialisé ────────────────────────────────────────────────────────

const audioSystem = new AudioSystem(camera);

// Attache les pistes audio au mesh principal de chaque astre
for (const [bodyName, mesh] of bodyRegistry) {
  audioSystem.attachToMesh(bodyName, mesh);
}

// ─── Onduloscope (touche Y) ──────────────────────────────────────────────────

const onduloscope = new Onduloscope(camera, bodyRegistry, audioSystem);

// ─── Post-processing : Bloom sélectif ───────────────────────────────────────
// Seuls le Soleil, la lave de Lanterne Sombre et les étoiles lointaines
// doivent luire. Technique standard three.js : on assigne ces objets à un
// layer dédié, on les rend seuls (tout le reste passé en matériau noir) dans
// un composer de bloom, puis on recombine ce halo avec le rendu normal.
const BLOOM_LAYER = 1;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);

function enableBloom(object3D) {
  object3D.traverse(obj => obj.layers.enable(BLOOM_LAYER));
}
enableBloom(sun.group);            // astre + coronas + halos + éruptions
enableBloom(brittleHollow.moonMesh); // Lanterne Sombre — lave incandescente
enableBloom(whiteHole.group);      // Trou Blanc - rayonnement intense
starPoints.layers.enable(BLOOM_LAYER);

const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
const _materialCache = new Map();

function darkenNonBloomed(obj) {
  if (obj.material && bloomLayer.test(obj.layers) === false) {
    _materialCache.set(obj.uuid, obj.material);
    obj.material = darkMaterial;
  }
}
function restoreMaterial(obj) {
  if (_materialCache.has(obj.uuid)) {
    obj.material = _materialCache.get(obj.uuid);
    _materialCache.delete(obj.uuid);
  }
}

const renderScenePass = new RenderPass(scene, camera);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.15,  // strength
  0.55,  // radius
  0.10,  // threshold — bas, car le masquage par layer fait déjà le tri
);

const bloomComposer = new EffectComposer(renderer);
bloomComposer.renderToScreen = false;
bloomComposer.addPass(renderScenePass);
bloomComposer.addPass(bloomPass);

const mixPass = new ShaderPass(
  new THREE.ShaderMaterial({
    uniforms: {
      baseTexture: { value: null },
      bloomTexture: { value: bloomComposer.renderTarget2.texture },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D baseTexture;
      uniform sampler2D bloomTexture;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv);
      }
    `,
  }),
  'baseTexture',
);
mixPass.needsSwap = true;

const finalComposer = new EffectComposer(renderer);
finalComposer.addPass(renderScenePass);
finalComposer.addPass(mixPass);
finalComposer.addPass(new OutputPass());

// Le fond (skybox Voie Lactée) ne doit pas alimenter le seuil du bloom —
// masqué pendant la passe de bloom, restauré pour le rendu final.
const _skyBackground = scene.background;

function renderWithSelectiveBloom() {
  scene.background = null;
  scene.traverse(darkenNonBloomed);
  bloomComposer.render();
  scene.traverse(restoreMaterial);
  scene.background = _skyBackground;

  finalComposer.render();
}

// ─── Resize ─────────────────────────────────────────────────────────────────

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  labelRenderer.setSize(window.innerWidth, window.innerHeight);
  bloomComposer.setSize(window.innerWidth, window.innerHeight);
  finalComposer.setSize(window.innerWidth, window.innerHeight);
});

// ─── Moon label proximity definitions ───────────────────────────────────────
// Moon labels are hidden by default; revealed when camera is close to parent.
const moonLabelDefs = [
  { el: timberHearth.moonLabel.element, parentMesh: timberHearth.mesh, threshold: 38 },
  { el: brittleHollow.moonLabel.element, parentMesh: brittleHollow.coreMesh, threshold: 42 },
];

const _wp = new THREE.Vector3();

// ─── Animation loop ─────────────────────────────────────────────────────────

const clock = new THREE.Clock();

(function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;

  // Gestion du cycle temporel et du flash de réinitialisation de la boucle
  const cycleTime = elapsed % 105.0;
  const flashEl = document.getElementById('flash');
  if (flashEl) {
    if (cycleTime >= 103.5) {
      flashEl.classList.remove('fade-out');
      flashEl.classList.add('active');
    } else if (cycleTime < 0.5) {
      if (flashEl.classList.contains('active')) {
        flashEl.classList.remove('active');
        flashEl.classList.add('fade-out');

        // Réinitialisation de la caméra à sa position de départ lors de la fin de la boucle
        cameraCtrl.unfocus();
        camera.position.set(0, 180, 360);
        cameraCtrl.controls.target.set(0, 0, 0);
        cameraCtrl.controls.update();
      }
    } else if (cycleTime > 3.0) {
      flashEl.classList.remove('fade-out');
    }
  }

  for (const body of bodies) body.update(elapsed, delta, audioSystem, camera);
  cameraCtrl.update(delta);
  onduloscope.update(delta);
  audioSystem.update(delta, onduloscope._active, !!onduloscope._targetBody, cycleTime);

  // Animation des supernovas dans le ciel étoilé
  updateSupernovas(delta);

  // Show moon labels only when camera is within threshold of the parent planet
  for (const { el, parentMesh, threshold } of moonLabelDefs) {
    parentMesh.getWorldPosition(_wp);
    el.style.display = camera.position.distanceTo(_wp) < threshold ? '' : 'none';
  }

  // Animation des anneaux de poussière orbitale (vitesse Keplerienne)
  if (orbitDust) {
    for (const ring of orbitDust.circularRings) {
      ring.rotation.y = elapsed * ring.userData.speed;
    }
  }

  renderWithSelectiveBloom();
  labelRenderer.render(scene, camera);
})();

// ─── Starfield & Supernovas ──────────────────────────────────────────────────

function makeWhiteGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildStarfield(scene) {
  // 1. Étoiles fixes multicolores (jaune, vert, rouge, bleu, bleu foncé, blanc)
  const count = 5500;
  const pos   = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const colorsPalette = [
    new THREE.Color(0xffd260), // jaune
    new THREE.Color(0xffffff), // blanc (à la place du vert)
    new THREE.Color(0xff6060), // rouge
    new THREE.Color(0x60b0ff), // bleu
    new THREE.Color(0x1830b0), // bleu foncé
    new THREE.Color(0xffffff), // blanc
  ];

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r     = 900 + Math.random() * 600;
    pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pos[i * 3 + 2] = r * Math.cos(phi);

    const color = colorsPalette[Math.floor(Math.random() * colorsPalette.length)];
    colors[i * 3]     = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    vertexColors: true,
    size: 0.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
  }));
  scene.add(points);

  // 2. Initialisation du pool de supernovas (Mesh + Sprite 3D)
  const glowTex = makeWhiteGlowTexture();
  for (let i = 0; i < SUPERNOVA_COUNT; i++) {
    const group = new THREE.Group();

    // Noyau de la supernova (Sphere)
    const sphereGeo = new THREE.SphereGeometry(0.7, 8, 8);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(sphere);

    // Halo lumineux (Sprite)
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(2.8, 2.8, 1.0);
    group.add(sprite);

    scene.add(group);
    group.visible = false;

    supernovas.push({
      group,
      sphere,
      sphereMat,
      sprite,
      spriteMat,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      baseColor: null,
    });
  }

  return points;
}

function updateSupernovas(delta) {
  // Chance de déclencher une nouvelle supernova
  const idleSupernovas = supernovas.filter(s => s.state === 'idle');
  if (idleSupernovas.length > 0 && Math.random() < 0.02) {
    const sn = idleSupernovas[Math.floor(Math.random() * idleSupernovas.length)];

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 850 + Math.random() * 450;

    sn.group.position.set(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    );

    // Couleur de départ (jaune, bleu, violet, blanc)
    const startColors = [0xffd56b, 0x6eb8ff, 0xffedd4, 0xc18eff];
    sn.baseColor = new THREE.Color(startColors[Math.floor(Math.random() * startColors.length)]);

    sn.state = 'brightening';
    sn.stateTimer = 0;
    sn.stateDuration = 1.0 + Math.random() * 1.5; // Échauffement: 1 à 2.5s
    sn.group.visible = true;
    sn.group.scale.setScalar(0.1);
  }

  for (const sn of supernovas) {
    if (sn.state === 'idle') continue;

    sn.stateTimer += delta;

    if (sn.state === 'brightening') {
      const progress = Math.min(1.0, sn.stateTimer / sn.stateDuration);

      const scale = 0.1 + progress * 5.9; // Grossit jusqu'à 6x
      sn.group.scale.setScalar(scale);

      // Transition couleur vers blanc-cyan (0x8effff)
      const cyan = new THREE.Color(0x8effff);
      const currentColor = sn.baseColor.clone().lerp(cyan, progress);
      sn.sphereMat.color.copy(currentColor);
      sn.spriteMat.color.copy(currentColor);

      sn.sphereMat.opacity = progress;
      sn.spriteMat.opacity = progress * 0.85;

      if (sn.stateTimer >= sn.stateDuration) {
        sn.state = 'exploding';
        sn.stateTimer = 0;
        sn.stateDuration = 0.5 + Math.random() * 0.4; // Explosion rapide: 0.5 à 0.9s
      }
    } else if (sn.state === 'exploding') {
      const progress = Math.min(1.0, sn.stateTimer / sn.stateDuration);

      // Expansion rapide de la bulle: de 6x à 50x
      const scale = 6.0 + progress * 44.0;
      sn.group.scale.setScalar(scale);

      // Transition couleur vers orange-rouge (0xff4411)
      const orangeRed = new THREE.Color(0xff4411);
      const cyan = new THREE.Color(0x8effff);
      const currentColor = cyan.clone().lerp(orangeRed, progress);
      sn.sphereMat.color.copy(currentColor);
      sn.spriteMat.color.copy(currentColor);

      // Fondu vers la transparence
      sn.sphereMat.opacity = 1.0 - progress;
      sn.spriteMat.opacity = (1.0 - progress) * 0.85;

      if (sn.stateTimer >= sn.stateDuration) {
        sn.state = 'dead';
        sn.stateTimer = 0;
        sn.stateDuration = 3.0 + Math.random() * 4.0; // Reste morte 3 à 7s
        sn.group.visible = false;
      }
    } else if (sn.state === 'dead') {
      if (sn.stateTimer >= sn.stateDuration) {
        sn.state = 'idle';
        sn.stateTimer = 0;
      }
    }
  }
}

function buildMilkyWaySky(scene) {
  scene.background = new THREE.Color(0x000000);
}

// ─── Zodiacal dust (interplanetary medium, concentrated near sun) ────────────

function buildZodiacalDust(scene) {
  const COUNT = 5000;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);

  for (let i = 0; i < COUNT; i++) {
    // Power distribution → dense near sun, sparse outward
    const r = 5 + Math.pow(Math.random(), 0.3) * 220;
    const angle = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * r * 0.12; // flatten toward ecliptic

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    // Warm orange near sun, faint cold far away (mimics scattered sunlight)
    const t = Math.max(0, 1 - r / 180);
    colors[i * 3] = 0.06 + t * 0.55;
    colors[i * 3 + 1] = 0.04 + t * 0.22;
    colors[i * 3 + 2] = 0.01 + t * 0.04;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.28, vertexColors: true,
    transparent: true, opacity: 0.22,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  })));
}

// ─── Orbit dust rings (particle cloud instead of solid lines) ─────────────

function addOrbitDust(scene) {
  // Circular orbits with Keplerian angular speeds (inner rings orbit faster)
  const circleOrbits = [
    { r: 40, color: [0.32, 0.12, 0.04], count: 700, speed: 0.12 },  // Twins
    { r: 65, color: [0.10, 0.22, 0.06], count: 900, speed: 0.058 },  // Timber Hearth
    { r: 90, color: [0.25, 0.14, 0.07], count: 950, speed: 0.035 },  // Brittle Hollow
    { r: 120, color: [0.07, 0.20, 0.10], count: 1050, speed: 0.023 },  // Giant's Deep
    { r: 155, color: [0.07, 0.04, 0.18], count: 1150, speed: 0.015 },  // Dark Bramble
  ];

  const circularRings = [];

  for (const { r, color, count, speed } of circleOrbits) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * (Math.PI * 2 / count) * 3;
      const rOff = (Math.random() - 0.5) * 2.8;
      const y = (Math.random() - 0.5) * 1.0;
      const bright = 0.4 + Math.random() * 0.6;

      positions[i * 3] = Math.cos(angle) * (r + rOff);
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * (r + rOff);

      colors[i * 3] = color[0] * bright;
      colors[i * 3 + 1] = color[1] * bright;
      colors[i * 3 + 2] = color[2] * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.18, vertexColors: true,
      transparent: true, opacity: 0.38,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    points.userData = { speed };
    scene.add(points);
    circularRings.push(points);
  }

  // Interloper ellipse dust
  const A = 110, B = 110 * Math.sqrt(1 - 0.82 * 0.82);
  const ePts = new Float32Array(800 * 3);
  for (let i = 0; i < 800; i++) {
    const angle = (i / 800) * Math.PI * 2;
    const rOff = (Math.random() - 0.5) * 2.0;
    const t = angle / (Math.PI * 2);
    const boost = Math.max(0, 1 - Math.sqrt((A * Math.cos(angle)) ** 2 + (B * Math.sin(angle)) ** 2) / A);

    ePts[i * 3] = A * Math.cos(angle) + (Math.random() - 0.5) * 2;
    ePts[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
    ePts[i * 3 + 2] = B * Math.sin(angle) + (Math.random() - 0.5) * 2;
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePts, 3));
  const interloperRing = new THREE.Points(eGeo, new THREE.PointsMaterial({
    color: 0x223344, size: 0.18,
    transparent: true, opacity: 0.30,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  scene.add(interloperRing);

  return { circularRings, interloperRing };
}
