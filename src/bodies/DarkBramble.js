import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 155;
const ORBIT_SPEED  = 0.08;
const RADIUS       = 4.2;
const VINE_COUNT   = 16;

export class DarkBramble extends BaseBody {
  constructor(scene) {
    super(scene, 'Sombronces',
      'Corps céleste enveloppé d\'un brouillard impénétrable et hérissé de ronces géantes emmêlées.',
      RADIUS);

    this._buildBody();
    this._buildFogLayers();
    this._buildVines();

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  _buildBody() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x080410,
      roughness: 1.0,
      emissive: 0x050210,
      emissiveIntensity: 0.5,
    });
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 32), colliderMat);
    this.mesh.userData = {
      bodyName: 'Sombronces',
      bodyDesc: 'Corps céleste noyé dans un brouillard violet dense, entrelacé de ronces géantes.',
      radius: RADIUS,
    };
    this.group.add(this.mesh);

    loadOBJModel('assets/models/Proxy_DB.obj', this.mesh, mat, RADIUS);

    const label = createLabel('Sombronces');
    label.position.set(0, RADIUS + 1.0, 0);
    this.group.add(label);
  }

  _buildFogLayers() {
    this._fogSpheres = [];
    const fogData = [
      { r: 1.04, color: 0x180930, opacity: 0.35 },
      { r: 1.11, color: 0x120720, opacity: 0.22 },
      { r: 1.19, color: 0x0c0518, opacity: 0.13 },
    ];
    for (const { r, color, opacity } of fogData) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * r, 24, 24),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
      this._fogSpheres.push(m);
      this.group.add(m);
    }
  }

  _buildVines() {
    for (let i = 0; i < VINE_COUNT; i++) {
      const phi0   = Math.acos(2 * Math.random() - 1);
      const theta0 = Math.random() * Math.PI * 2;
      const start  = new THREE.Vector3(
        Math.sin(phi0) * Math.cos(theta0),
        Math.sin(phi0) * Math.sin(theta0),
        Math.cos(phi0),
      ).multiplyScalar(RADIUS);

      const pts = [start.clone()];
      let cur   = start.clone();
      const segs = 4 + Math.floor(Math.random() * 5);

      for (let j = 0; j < segs; j++) {
        const t = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        cur = cur.clone().add(t.multiplyScalar(1.8 + Math.random() * 2.5));
        cur.normalize().multiplyScalar(RADIUS * (0.88 + Math.random() * 0.35));
        pts.push(cur.clone());
      }

      const curve   = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.045 + Math.random() * 0.08, 5, false);
      const mat     = new THREE.MeshStandardMaterial({
        color: 0x180a2c, roughness: 1.0, emissive: 0x0c051a, emissiveIntensity: 0.3,
      });
      this.group.add(new THREE.Mesh(tubeGeo, mat));
    }

    // Thorns
    for (let i = 0; i < 30; i++) {
      const phi   = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const dir   = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
      );
      const mesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.8 + Math.random() * 0.6, 5),
        new THREE.MeshStandardMaterial({ color: 0x1a0a30, roughness: 1.0 }),
      );
      mesh.position.copy(dir).multiplyScalar(RADIUS);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.group.add(mesh);
    }
  }

  update(time) {
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    this.mesh.rotation.y      = time * 0.07;
    this._fogSpheres[0].rotation.y =  time * 0.06;
    this._fogSpheres[1].rotation.y = -time * 0.04;
    this._fogSpheres[2].rotation.y =  time * 0.03;
  }
}
