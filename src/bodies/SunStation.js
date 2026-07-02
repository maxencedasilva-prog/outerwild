import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 12.0;
const ORBIT_SPEED  = 1.4;
const RADIUS        = 0.5;

export class SunStation extends BaseBody {
  constructor(scene) {
    super(scene, 'Station Solaire',
      'Station spatiale Nomai en orbite ultra-basse autour du Soleil, conçue pour forcer sa supernova.',
      RADIUS);

    this._buildStation();
  }

  _buildStation() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x483d30,         // Bronze sombre métallique
      roughness: 0.65,
      metalness: 0.85,
      emissive: 0xcc6600,      // Lueurs Nomai dorées
      emissiveIntensity: 0.75
    });

    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    // La sphère parente sert de collideur invisible pour le clic et le ciblage
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 16, 16), colliderMat);
    this.mesh.userData = {
      bodyName: 'Station Solaire',
      bodyDesc: 'Station spatiale Nomai en orbite ultra-basse autour du Soleil.',
      radius: RADIUS
    };
    this.group.add(this.mesh);

    // Chargement du modèle 3D de la station
    loadOBJModel('assets/models/Proxy_SS.obj', this.mesh, mat, RADIUS);

    const label = createLabel('Station Solaire');
    label.position.set(0, RADIUS + 0.6, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  update(time) {
    // Orbite circulaire rapide autour du Soleil
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    // Rotation de la station sur elle-même
    this.mesh.rotation.y = time * 0.9;
  }
}
