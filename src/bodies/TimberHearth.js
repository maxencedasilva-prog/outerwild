import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { makeDetailedBumpMap, makeNoiseBumpMap, makeVolumetricHalo, createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 65;
const ORBIT_SPEED  = 0.22;
const RADIUS       = 3.0;

const MOON_DIST    = 6.5;
const MOON_RADIUS  = 0.82;
const MOON_SPEED   = 0.75;

const GEYSER_COUNT = 180;
const VENT_COUNT   = 6;

export class TimberHearth extends BaseBody {
  constructor(scene) {
    super(scene, 'Âtrebois',
      'Planète accueillante aux forêts denses. Plusieurs geysers jaillissent de sa surface.',
      RADIUS);

    this._moonPivot = new THREE.Group();
    this.group.add(this._moonPivot);

    this._buildPlanet();
    this._buildMoon();
    this._buildGeysers();
  }

  _buildPlanet() {
    const bump = makeDetailedBumpMap(256, 4);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.82,
      bumpMap: bump,
      bumpScale: 0.35,
    });

    // Sphère invisible servant de collideur pour le clic et le suivi caméra
    const colliderMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 48), colliderMat);
    this.mesh.userData = {
      bodyName: 'Âtrebois',
      bodyDesc: 'Planète verdoyante avec des forêts et des geysers actifs en surface.',
      radius: RADIUS,
    };
    this.group.add(this.mesh);

    // Chargement du modèle 3D réel avec coloration par sommets selon l'altitude
    loadOBJModel('assets/models/Proxy_TH.obj', this.mesh, mat, RADIUS, (obj) => {
      obj.traverse((child) => {
        if (child.isMesh) {
          const geometry = child.geometry;
          const positionAttr = geometry.attributes.position;
          if (!positionAttr) return;

          const vertexCount = positionAttr.count;
          const colors = new Float32Array(vertexCount * 3);

          // Calcule les distances min et max pour étalonner l'altitude
          let dMin = Infinity;
          let dMax = -Infinity;
          for (let i = 0; i < vertexCount; i++) {
            const x = positionAttr.getX(i);
            const y = positionAttr.getY(i);
            const z = positionAttr.getZ(i);
            const d = Math.sqrt(x*x + y*y + z*z);
            if (d < dMin) dMin = d;
            if (d > dMax) dMax = d;
          }

          // Définition de notre palette de couleurs d'Âtrebois (Timber Hearth)
          const colorWater = new THREE.Color(0x0a2a3a); // Cratères profonds / eau
          const colorSand  = new THREE.Color(0xab845b); // Transition berges / terre
          const colorGrass = new THREE.Color(0x356e20); // Plaines vertes / forêts
          const colorDarkGrass = new THREE.Color(0x1d470f); // Forêt dense
          const colorRock  = new THREE.Color(0x6e736e); // Falaises grises
          const colorPeak  = new THREE.Color(0x959995); // Sommets des montagnes

          const c = new THREE.Color();
          for (let i = 0; i < vertexCount; i++) {
            const x = positionAttr.getX(i);
            const y = positionAttr.getY(i);
            const z = positionAttr.getZ(i);
            const d = Math.sqrt(x*x + y*y + z*z);
            
            // t normalisé entre 0 (le plus bas) et 1 (le plus haut)
            const t = (d - dMin) / (dMax - dMin);

            if (t < 0.15) {
              c.copy(colorWater);
            } else if (t < 0.28) {
              const factor = (t - 0.15) / (0.28 - 0.15);
              c.copy(colorWater).lerp(colorSand, factor);
            } else if (t < 0.35) {
              const factor = (t - 0.28) / (0.35 - 0.28);
              c.copy(colorSand).lerp(colorGrass, factor);
            } else if (t < 0.65) {
              const factor = (t - 0.35) / (0.65 - 0.35);
              c.copy(colorGrass).lerp(colorDarkGrass, factor);
            } else if (t < 0.82) {
              const factor = (t - 0.65) / (0.82 - 0.65);
              c.copy(colorDarkGrass).lerp(colorRock, factor);
            } else {
              const factor = (t - 0.82) / (1.0 - 0.82);
              c.copy(colorRock).lerp(colorPeak, factor);
            }

            colors[i * 3]     = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
          }

          geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          geometry.attributes.color.needsUpdate = true;
        }
      });
    });

    // Atmosphère fine et bleutée (halo Fresnel — bord de sphère uniquement)
    this.group.add(makeVolumetricHalo(RADIUS * 1.05, 0x6fb8ff, 4.2, 0.35));

    // Label
    const label = createLabel('Âtrebois');
    label.position.set(0, RADIUS + 0.8, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  _buildMoon() {
    const bump = makeDetailedBumpMap(128, 5);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x888070,
      roughness: 0.95,
      bumpMap: bump,
      bumpScale: 0.5,
    });
    
    // Sphère invisible servant de collideur pour le clic et le suivi caméra
    const colliderMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 24, 24), colliderMat);
    this.moonMesh.position.x = MOON_DIST;
    this.moonMesh.userData = {
      bodyName: 'Rocaille',
      bodyDesc: 'Lune rocheuse et cratérisée d\'Âtrebois.',
      radius: MOON_RADIUS,
    };

    // Chargement du modèle 3D réel de la lune
    loadOBJModel('assets/models/Proxy_THM.obj', this.moonMesh, mat, MOON_RADIUS);

    const moonLabel = createLabel('Rocaille');
    moonLabel.position.set(0, MOON_RADIUS + 0.5, 0);
    moonLabel.element.style.display = 'none'; // shown only when camera is close
    this.moonLabel = moonLabel;
    this.moonMesh.add(moonLabel);
    this._moonPivot.add(this.moonMesh);
    this.clickMeshes.push(this.moonMesh);
  }

  _buildGeysers() {
    this._ventDirs = [];
    for (let i = 0; i < VENT_COUNT; i++) {
      const phi   = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      this._ventDirs.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
      ));
    }

    this._gProgress = new Float32Array(GEYSER_COUNT);
    this._gVel      = new Float32Array(GEYSER_COUNT);
    this._gVentIdx  = new Uint8Array(GEYSER_COUNT);

    for (let i = 0; i < GEYSER_COUNT; i++) {
      this._gProgress[i] = Math.random();
      this._gVel[i]      = 0.35 + Math.random() * 0.45;
      this._gVentIdx[i]  = i % VENT_COUNT;
    }

    const positions = new Float32Array(GEYSER_COUNT * 3);
    this._gGeo = new THREE.BufferGeometry();
    this._gGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.group.add(new THREE.Points(this._gGeo, new THREE.PointsMaterial({
      color: 0x90d0ff,
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })));
  }

  update(time, delta) {
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    this.mesh.rotation.y      = time * 0.28;
    this._moonPivot.rotation.y = time * MOON_SPEED;

    this._updateGeysers(delta);
  }

  _updateGeysers(delta) {
    const arr = this._gGeo.attributes.position.array;

    for (let i = 0; i < GEYSER_COUNT; i++) {
      this._gProgress[i] += this._gVel[i] * delta;
      if (this._gProgress[i] > 1) this._gProgress[i] = 0;

      const t   = this._gProgress[i];
      const dir = this._ventDirs[this._gVentIdx[i]];
      const h   = t * 4.0 * (1 - t * 0.6);
      const sp  = t * 0.25;

      arr[i * 3]     = dir.x * RADIUS + dir.x * h + (Math.random() - 0.5) * sp;
      arr[i * 3 + 1] = dir.y * RADIUS + dir.y * h + (Math.random() - 0.5) * sp;
      arr[i * 3 + 2] = dir.z * RADIUS + dir.z * h + (Math.random() - 0.5) * sp;
    }
    this._gGeo.attributes.position.needsUpdate = true;
  }
}
