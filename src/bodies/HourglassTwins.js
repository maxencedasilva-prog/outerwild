import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { makeDetailedBumpMap, createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 40;
const ORBIT_SPEED  = 0.30;

const ROUGE_RADIUS = 2.5;
const NOIRE_RADIUS = 2.0;
const TWIN_DIST    = 4.8;   // half-distance from barycenter to each planet
const TWIN_SPEED   = 1.0;

const SAND_COUNT  = 700;    // particle count for the column
const COL_RADIUS  = 0.22;   // radius of the cylindrical column

export class HourglassTwins extends BaseBody {
  constructor(scene) {
    super(scene, 'Sablières Jumelles',
      'Système binaire — deux planètes en orbite mutuelle avec un flux continu de matière entre elles.',
      ROUGE_RADIUS);

    this._pivot = new THREE.Group();
    this.group.add(this._pivot);

    this._buildPlanets();
    this._buildSandColumn();
  }

  _buildPlanets() {
    const bump = makeDetailedBumpMap(128, 4);

    // Sablière Rouge (Ember Twin)
    const rData = {
      bodyName: 'Sablière Rouge',
      bodyDesc: 'Planète aride d\'aspect rougeâtre, recouverte de sable en perpétuel mouvement.',
      radius: ROUGE_RADIUS,
    };
    const rMat = new THREE.MeshStandardMaterial({ color: 0xc05818, roughness: 0.88, bumpMap: bump, bumpScale: 0.4 });
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    this.rougeMesh = new THREE.Mesh(new THREE.SphereGeometry(ROUGE_RADIUS, 40, 40), colliderMat);
    this.rougeMesh.position.set(-TWIN_DIST, 0, 0);
    this.rougeMesh.userData = rData;
    
    loadOBJModel('assets/models/Proxy_EmberTwin.obj', this.rougeMesh, rMat, ROUGE_RADIUS);

    // Pas d'enveloppe de sable sur la Sablière Rouge pour laisser son relief rocheux et ses canyons visibles

    const rLabel = createLabel('Sablière Rouge', rData);
    rLabel.position.set(0, ROUGE_RADIUS + 0.7, 0);
    this.rougeMesh.add(rLabel);
    this._pivot.add(this.rougeMesh);

    // Sablière Noire (Ash Twin)
    const nData = {
      bodyName: 'Sablière Noire',
      bodyDesc: 'Planète sombre et volcanique, réceptacle du flux de sable de sa jumelle.',
      radius: NOIRE_RADIUS,
    };
    const nMat = new THREE.MeshStandardMaterial({
      color: 0x1c0a04, roughness: 0.95,
      emissive: 0x280c02, emissiveIntensity: 0.4,
      bumpMap: bump, bumpScale: 0.3,
    });

    this.noireMesh = new THREE.Mesh(new THREE.SphereGeometry(NOIRE_RADIUS, 40, 40), colliderMat);
    this.noireMesh.position.set(TWIN_DIST, 0, 0);
    this.noireMesh.userData = nData;

    loadOBJModel('assets/models/Proxy_AshTwin.obj', this.noireMesh, nMat, NOIRE_RADIUS);

    // Enveloppe de sable dynamique (Ash Twin - Noire)
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe59f3c, roughness: 0.9, metalness: 0.1 });
    this.noireSandMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 32), sandMat);
    this.noireMesh.add(this.noireSandMesh);

    const nLabel = createLabel('Sablière Noire', nData);
    nLabel.position.set(0, NOIRE_RADIUS + 0.7, 0);
    this.noireMesh.add(nLabel);
    this._pivot.add(this.noireMesh);

    this.clickMesh   = this.rougeMesh;
    this.clickMeshes = [this.rougeMesh, this.noireMesh];
  }

  _buildSandColumn() {
    // ── Pre-compute per-particle data ──────────────────────────────────────
    this._sandProgress = new Float32Array(SAND_COUNT);
    this._sandTheta    = new Float32Array(SAND_COUNT); // angle around column axis
    this._sandR        = new Float32Array(SAND_COUNT); // distance from column center

    for (let i = 0; i < SAND_COUNT; i++) {
      this._sandProgress[i] = Math.random();
      this._sandTheta[i]    = Math.random() * Math.PI * 2;
      this._sandR[i]        = Math.random() * COL_RADIUS;
    }

    // ── Particle buffer ──────────────────────────────────────────────────
    const positions = new Float32Array(SAND_COUNT * 3);
    this._sandGeo = new THREE.BufferGeometry();
    this._sandGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this._pivot.add(new THREE.Points(this._sandGeo, new THREE.PointsMaterial({
      color: 0xf5b040,
      size: 0.13,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })));

    // ── Faint backbone cylinder (column spine) ───────────────────────────
    const dist = TWIN_DIST * 2;
    const colGeo = new THREE.CylinderGeometry(0.05, 0.05, dist, 6, 1);
    colGeo.rotateZ(Math.PI / 2);  // align along X axis (planet-to-planet)
    this._pivot.add(new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({
      color: 0xff9933,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })));
  }

  update(time, delta) {
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    this._pivot.rotation.y = time * TWIN_SPEED;

    this.rougeMesh.rotation.y =  time * 0.38;
    this.noireMesh.rotation.y = -time * 0.55;

    // Mise à jour de l'échelle des enveloppes de sable dynamiques (cycle de 105s)
    const progress = (time % 105.0) / 105.0;

    // Sablière Rouge n'a pas de sable à vider (canyons rocheux visibles en continu)

    // Sablière Noire se remplit (grossit de taille, ensevelit les tours)
    const nScale = NOIRE_RADIUS * (0.65 + progress * 0.41);
    this.noireSandMesh.scale.setScalar(nScale);

    this._updateColumn(delta);
  }

  _updateColumn(delta) {
    const arr   = this._sandGeo.attributes.position.array;
    const fromX = this.rougeMesh.position.x;  // -TWIN_DIST
    const toX   = this.noireMesh.position.x;  //  TWIN_DIST
    const SPEED = 0.24;

    for (let i = 0; i < SAND_COUNT; i++) {
      this._sandProgress[i] += SPEED * delta;
      if (this._sandProgress[i] > 1) this._sandProgress[i] -= 1;

      const t = this._sandProgress[i];

      // Cylindrical cross-section around the travel axis (X)
      // Rotate the column angle slowly as particles move → gives a helical flow
      const theta = this._sandTheta[i] + t * Math.PI * 2;
      const r     = this._sandR[i];

      // Tiny arc in Y so the column bows slightly between the two bodies
      const arc = Math.sin(t * Math.PI) * 0.18;

      arr[i * 3]     = fromX + (toX - fromX) * t;
      arr[i * 3 + 1] = arc + r * Math.cos(theta);
      arr[i * 3 + 2] = r * Math.sin(theta);
    }

    this._sandGeo.attributes.position.needsUpdate = true;
  }
}
