import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 6.2;
const ORBIT_SPEED  = 0.5;
const RADIUS        = 0.45;

export class WhiteHoleStation extends BaseBody {
  constructor(parentGroup) {
    // parentGroup est whiteHole.group
    super(parentGroup, 'Station du Trou Blanc',
      'Station de recherche Nomai construite près du Trou Blanc pour étudier la distorsion gravitationnelle.',
      RADIUS);

    this._buildStation();
  }

  _buildStation() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3e4554,         // Métal bleu-gris
      roughness: 0.65,
      metalness: 0.8,
      emissive: 0x0088ff,      // Lueurs bleues Nomai
      emissiveIntensity: 0.7
    });

    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    // La sphère parente sert de collideur invisible pour le clic et le ciblage
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 16, 16), colliderMat);
    this.mesh.userData = {
      bodyName: 'Station du Trou Blanc',
      bodyDesc: 'Station de recherche Nomai construite près du Trou Blanc.',
      radius: RADIUS
    };
    this.group.add(this.mesh);

    // Chargement du modèle 3D de la station
    loadOBJModel('assets/models/Proxy_WHS.obj', this.mesh, mat, RADIUS);

    const label = createLabel('Station du Trou Blanc');
    label.position.set(0, RADIUS + 0.5, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  update(time) {
    // Orbite circulaire autour du Trou Blanc
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    // Rotation lente sur elle-même
    this.mesh.rotation.y = time * 0.38;
  }
}
