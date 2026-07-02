import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, makeDetailedBumpMap, loadOBJModel } from '../utils.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const ORBIT_RADIUS   = 90;
const ORBIT_SPEED    = 0.16;
const RADIUS         = 3.2;

const SHELL_COUNT    = 55;   // InstancedMesh instance count — 1 draw call for all fragments

const MOON_DIST      = 9.0;
const MOON_RADIUS    = 1.1;
const MOON_SPEED     = 0.55;

const FIREBALL_COUNT = 4;

export class BrittleHollow extends BaseBody {
  constructor(scene) {
    super(scene, 'Cravité',
      'Planète rocheuse dont la croûte se désintègre et s\'effondre vers un noyau d\'un noir absolu.',
      RADIUS);

    this._moonPivot = new THREE.Group();
    this.group.add(this._moonPivot);

    this._dummy = new THREE.Object3D();

    this._buildVoidCore();
    this._buildAccretionDisc();
    this._buildShell();
    this._buildMoon();
    this._buildFireballs();
  }

  // ── Noyau noir absolu ───────────────────────────────────────────────────────
  // MeshBasicMaterial ignore tout éclairage : noire total même en pleine lumière.
  _buildVoidCore() {
    // Sphère invisible servant de collideur et de repère de ciblage/caméra (taille réelle RADIUS)
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    this.coreMesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 32), colliderMat);
    this.coreMesh.userData = { bodyName: 'Cravité', radius: RADIUS };
    this.group.add(this.coreMesh);

    // Le trou noir central (noir total, aucune lumière)
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.voidCore = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * 0.52, 32, 32), voidMat);
    this.coreMesh.add(this.voidCore);

    const label = createLabel('Cravité');
    label.position.set(0, RADIUS + 0.8, 0);
    this.group.add(label);

    this.clickMesh   = this.coreMesh;
    this.clickMeshes = [this.coreMesh];
  }

  // ── Coque de fragments réels découpés depuis Proxy_BH.fbx ──────────────────
  _buildShell() {
    const bump = makeDetailedBumpMap(128, 3);
    const crustMat = new THREE.MeshStandardMaterial({
      color: 0x5a483e,
      roughness: 0.95,
      bumpMap: bump,
      bumpScale: 0.25,
    });

    this._frags = [];
    this._nextDetach = 5.0;

    const loader = new FBXLoader();
    loader.load('Proxies/Proxy_BH.fbx', (fbx) => {
      const box = new THREE.Box3().setFromObject(fbx);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z);
      
      this._scaleFactor = (RADIUS * 2) / maxDim;

      const meshes = [];
      fbx.traverse(child => {
        if (child.isMesh) {
          meshes.push(child);
        }
      });

      console.log(`Cravité FBX loaded: ${meshes.length} meshes found.`);

      for (const mesh of meshes) {
        mesh.updateMatrixWorld(true);
        const localMatrix = new THREE.Matrix4().copy(fbx.matrixWorld).invert().multiply(mesh.matrixWorld);

        const pos = new THREE.Vector3();
        const rot = new THREE.Quaternion();
        const scl = new THREE.Vector3();
        localMatrix.decompose(pos, rot, scl);

        pos.sub(center);
        pos.multiplyScalar(this._scaleFactor);
        scl.multiplyScalar(this._scaleFactor);

        mesh.position.copy(pos);
        mesh.quaternion.copy(rot);
        mesh.scale.copy(scl);
        mesh.material = crustMat;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        mesh.userData = { bodyName: 'Cravité', radius: RADIUS };

        this.coreMesh.add(mesh);
        this.clickMeshes.push(mesh);

        this._frags.push({
          mesh,
          orgPos: pos.clone(),
          orgRot: rot.clone(),
          orgScl: scl.clone(),
          dir: pos.clone().normalize(),
          state: 'shell',
          fallT: 0,
          fallDur: 5.0 + Math.random() * 3.5,
          rotSpeedX: (Math.random() - 0.5) * 1.5,
          rotSpeedY: (Math.random() - 0.5) * 1.5
        });
      }
    });
  }

  _detachRandom(audioSystem) {
    if (!this._frags || this._frags.length === 0) return;
    const pool = [];
    for (let i = 0; i < this._frags.length; i++) {
      if (this._frags[i].state === 'shell') pool.push(i);
    }
    if (!pool.length) return;
    const idx = pool[Math.floor(Math.random() * pool.length)];
    const frag = this._frags[idx];
    frag.state = 'falling';
    frag.fallT = 0;

    if (audioSystem) {
      audioSystem.playCrackSound(frag.mesh);
    }
  }

  // ── Lune ───────────────────────────────────────────────────────────────────
  _buildMoon() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffcc44, emissive: 0xff8800, emissiveIntensity: 0.9, roughness: 0.25,
    });
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 24, 24), colliderMat);
    this.moonMesh.position.x = MOON_DIST;
    this.moonMesh.userData = { bodyName: 'Lanterne Sombre', radius: MOON_RADIUS };

    this.moonMesh.add(new THREE.Mesh(
      new THREE.SphereGeometry(MOON_RADIUS * 1.6, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true, opacity: 0.14, depthWrite: false }),
    ));
    this.moonMesh.add(new THREE.PointLight(0xff8800, 25, 35, 2));

    // Chargement du modèle 3D réel de la lune volcanique
    loadOBJModel('assets/models/Proxy_VM.obj', this.moonMesh, mat, MOON_RADIUS);

    const moonLabel = createLabel('Lanterne Sombre');
    moonLabel.position.set(0, MOON_RADIUS + 0.6, 0);
    moonLabel.element.style.display = 'none';
    this.moonLabel = moonLabel;
    this.moonMesh.add(moonLabel);

    this._moonPivot.add(this.moonMesh);
    this.clickMeshes.push(this.moonMesh);
  }

  // ── Boules de feu ──────────────────────────────────────────────────────────
  _buildFireballs() {
    this._fireballs = [];

    // Génération de la lueur volcanique orange/rouge
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,140,0,1)');
    grad.addColorStop(0.3, 'rgba(255,69,0,0.8)');
    grad.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(canvas);
    glowTex.needsUpdate = true;

    for (let i = 0; i < FIREBALL_COUNT; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4500, transparent: true, opacity: 0.95 }),
      );

      // Sprite de lueur additif pour un effet volcanique premium
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.1, 1.1, 1.0);
      mesh.add(sprite);

      const tailPos = new Float32Array(8 * 3);
      const tailGeo = new THREE.BufferGeometry();
      tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
      const tail = new THREE.Points(tailGeo, new THREE.PointsMaterial({
        color: 0xff5500, size: 0.16, transparent: true, opacity: 0.78,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      this._fireballs.push({
        mesh,
        tail,
        tailPos,
        tailGeo,
        progress: i / FIREBALL_COUNT,
        speed: 0.22 + Math.random() * 0.12, // légèrement plus lent pour la visibilité
        curveScale: 1.2 + Math.random() * 1.5, // courbure aléatoire
        angleOffset: Math.random() * Math.PI * 2, // angle aléatoire de courbure
      });
      this.group.add(mesh);
      this.group.add(tail);
    }
  }

  _moonLocalPos() {
    const w = new THREE.Vector3();
    this.moonMesh.getWorldPosition(w);
    return this.group.worldToLocal(w);
  }

  // ── Boucle principale ──────────────────────────────────────────────────────
  update(time, delta, audioSystem) {
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    this.coreMesh.rotation.y   = time * 0.12;
    this._moonPivot.rotation.y = time * MOON_SPEED;

    this._updateFragments(delta, time, audioSystem);
    this._updateAccretionDisc(delta);
    this._updateFireballs(delta);
  }

  _updateFragments(delta, time, audioSystem) {
    if (!this._frags || this._frags.length === 0) return;
    if (!this._scaleFactor) return;

    const cycleTime = time % 105.0;

    // Détection de reset de la boucle temporelle
    if (cycleTime < 1.0) {
      for (const f of this._frags) {
        if (f.state !== 'shell') {
          f.state = 'shell';
          f.fallT = 0;
          f.mesh.visible = true;
          f.mesh.position.copy(f.orgPos);
          f.mesh.quaternion.copy(f.orgRot);
          f.mesh.scale.copy(f.orgScl);
        }
      }
      this._nextDetach = 5.0;
    }

    // Compteur pour détacher un fragment
    this._nextDetach -= delta;
    if (this._nextDetach <= 0) {
      // Détacher un morceau de la croûte toutes les 1.8 à 3.0 secondes
      this._nextDetach = 1.8 + Math.random() * 1.2;
      this._detachRandom(audioSystem);
    }

    for (const f of this._frags) {
      if (f.state === 'falling') {
        f.fallT += delta / f.fallDur;
        if (f.fallT >= 1.0) {
          f.state = 'gone';
          f.mesh.visible = false;
        } else {
          const t = f.fallT;
          f.mesh.position.lerpVectors(f.orgPos, new THREE.Vector3(0, 0, 0), t);
          f.mesh.scale.copy(f.orgScl).multiplyScalar(1 - t);
          f.mesh.rotateX(f.rotSpeedX * delta);
          f.mesh.rotateY(f.rotSpeedY * delta);
        }
      }
    }
  }

  _updateFireballs(delta) {
    const origin = this._moonLocalPos();
    const target = new THREE.Vector3(0, 0, 0);

    const dir = new THREE.Vector3().subVectors(target, origin).normalize();

    for (const fb of this._fireballs) {
      fb.progress += fb.speed * delta;
      if (fb.progress >= 1) fb.progress = 0;
      const t = fb.progress;

      // Calcul dynamique du vecteur de courbure perpendiculaire
      let curveDir = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
      if (curveDir.lengthSq() < 0.001) {
        curveDir = new THREE.Vector3(1, 0, 0).cross(dir).normalize();
      }
      curveDir.applyAxisAngle(dir, fb.angleOffset);

      // Interpolation parabolique de la position
      const p = new THREE.Vector3().lerpVectors(origin, target, t);
      const arcHeight = Math.sin(t * Math.PI) * fb.curveScale;
      p.addScaledVector(curveDir, arcHeight);

      fb.mesh.position.copy(p);
      fb.mesh.scale.setScalar(1 - t * 0.55);

      const arr = fb.tailPos;
      for (let j = 0; j < 8; j++) {
        const tBack = Math.max(0, t - j * 0.04);
        const pBack = new THREE.Vector3().lerpVectors(origin, target, tBack);
        const arcHeightBack = Math.sin(tBack * Math.PI) * fb.curveScale;
        pBack.addScaledVector(curveDir, arcHeightBack);

        arr[j * 3]     = pBack.x + (Math.random() - 0.5) * 0.08;
        arr[j * 3 + 1] = pBack.y + (Math.random() - 0.5) * 0.08;
        arr[j * 3 + 2] = pBack.z + (Math.random() - 0.5) * 0.08;
      }
      fb.tailGeo.attributes.position.needsUpdate = true;
    }
  }

  _buildAccretionDisc() {
    this._adCount = 300;
    this._adProgress = new Float32Array(this._adCount);
    this._adSpeed = new Float32Array(this._adCount);
    this._adAngles = new Float32Array(this._adCount);
    this._adRadii = new Float32Array(this._adCount);

    for (let i = 0; i < this._adCount; i++) {
      this._adProgress[i] = Math.random();
      this._adSpeed[i] = 0.5 + Math.random() * 1.5;
      this._adAngles[i] = Math.random() * Math.PI * 2;
      this._adRadii[i] = RADIUS * (0.6 + Math.pow(Math.random(), 2) * 1.8);
    }

    const positions = new Float32Array(this._adCount * 3);
    const colors = new Float32Array(this._adCount * 3);

    this._adGeo = new THREE.BufferGeometry();
    this._adGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._adGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this._adMat = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(this._adGeo, this._adMat);
    this.coreMesh.add(points);
  }

  _updateAccretionDisc(delta) {
    const arr = this._adGeo.attributes.position.array;
    const col = this._adGeo.attributes.color.array;

    for (let i = 0; i < this._adCount; i++) {
      this._adProgress[i] -= this._adSpeed[i] * delta * 0.14;
      if (this._adProgress[i] < 0) {
        this._adProgress[i] = 1.0;
        this._adAngles[i] = Math.random() * Math.PI * 2;
      }

      const t = this._adProgress[i];
      const r = RADIUS * (0.6 + t * 1.8);
      const angSpeed = (3.5 / (r / RADIUS)) * delta;
      this._adAngles[i] += angSpeed;

      const angle = this._adAngles[i];
      const y = Math.sin(angle * 2.0 + r * 1.5) * 0.08;

      arr[i * 3]     = Math.cos(angle) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(angle) * r;

      const rRatio = (r / RADIUS - 0.6) / 1.8;
      col[i * 3]     = 0.1 + (1 - rRatio) * 0.3;
      col[i * 3 + 1] = 0.5 + (1 - rRatio) * 0.5;
      col[i * 3 + 2] = 1.0;
    }

    this._adGeo.attributes.position.needsUpdate = true;
    this._adGeo.attributes.color.needsUpdate = true;
  }
}

function _rndDir() {
  const theta = Math.random() * Math.PI * 2;
  const phi   = Math.acos(2 * Math.random() - 1);
  return new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta),
  );
}
