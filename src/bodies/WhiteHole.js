import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, makeVolumetricHalo } from '../utils.js';

const RADIUS = 2.0;

export class WhiteHole extends BaseBody {
  constructor(scene) {
    super(scene, 'Trou Blanc',
      'Anomalie gravitationnelle repoussant toute matière. C\'est le point de sortie du Trou Noir de Cravité.',
      RADIUS);

    // Position statique éloignée du système solaire
    this.group.position.set(220, 30, -220);

    this._buildWhiteHole();
    this._buildWhiteHoleJets();
  }

  _buildWhiteHole() {
    // Noyau blanc pur
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 32), mat);
    this.mesh.userData = {
      bodyName: 'Trou Blanc',
      bodyDesc: 'Point de sortie de la distorsion gravitationnelle de Cravité.',
      radius: RADIUS
    };
    this.group.add(this.mesh);

    // Halos volumétriques bleutés/blancs scintillants
    this.group.add(makeVolumetricHalo(RADIUS * 1.5, 0x90d0ff, 2.2, 0.5));
    this.group.add(makeVolumetricHalo(RADIUS * 2.8, 0xffffff, 1.8, 0.22));

    // Lumière diffuse rayonnante
    this._light = new THREE.PointLight(0xe0f3ff, 250, 150, 1.2);
    this.group.add(this._light);

    const label = createLabel('Trou Blanc');
    label.position.set(0, RADIUS + 1.2, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  update(time, delta) {
    // Pulsation légère de la lumière et du noyau
    const scale = 1.0 + Math.sin(time * 3.5) * 0.03;
    this.mesh.scale.setScalar(scale);
    this._light.intensity = 250 + Math.sin(time * 5.0) * 20;

    this._updateWhiteHoleJets(delta);
  }

  _buildWhiteHoleJets() {
    this._jetCount = 200;
    this._jetProgress = new Float32Array(this._jetCount);
    this._jetSpeed = new Float32Array(this._jetCount);
    this._jetDirs = [];

    for (let i = 0; i < this._jetCount; i++) {
      this._jetProgress[i] = Math.random();
      this._jetSpeed[i] = 1.2 + Math.random() * 2.0;

      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      this._jetDirs.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi)
      ));
    }

    const positions = new Float32Array(this._jetCount * 3);
    const colors = new Float32Array(this._jetCount * 3);

    this._jetGeo = new THREE.BufferGeometry();
    this._jetGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._jetGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this._jetMat = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(this._jetGeo, this._jetMat);
    this.group.add(points);
  }

  _updateWhiteHoleJets(delta) {
    const arr = this._jetGeo.attributes.position.array;
    const col = this._jetGeo.attributes.color.array;

    for (let i = 0; i < this._jetCount; i++) {
      this._jetProgress[i] += this._jetSpeed[i] * delta * 0.45;
      if (this._jetProgress[i] > 1.0) {
        this._jetProgress[i] = 0;
      }

      const t = this._jetProgress[i];
      const dir = this._jetDirs[i];
      const currentR = RADIUS + t * RADIUS * 3.5;

      arr[i * 3]     = dir.x * currentR;
      arr[i * 3 + 1] = dir.y * currentR;
      arr[i * 3 + 2] = dir.z * currentR;

      // Dégradé de fondu (blanc au centre, bleu puis transparent aux bords)
      const fade = Math.max(0, 1 - t);
      col[i * 3]     = fade;       // R
      col[i * 3 + 1] = fade * 0.9 + 0.1 * fade; // G
      col[i * 3 + 2] = fade * 0.7 + 0.3 * fade; // B
    }

    this._jetGeo.attributes.position.needsUpdate = true;
    this._jetGeo.attributes.color.needsUpdate = true;
  }
}
