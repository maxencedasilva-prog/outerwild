import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, makeDetailedBumpMap, loadOBJModel } from '../utils.js';

const MOON_RADIUS = 0.7;

export class QuantumMoon extends BaseBody {
  constructor(scene, planets) {
    // Lune rocheuse mystérieuse
    super(scene, 'Lune Quantique',
      'Une lune mystérieuse soumise aux lois de la physique quantique, voyageant entre les planètes.',
      MOON_RADIUS);

    this.planets = planets;
    this.currentPlanetIndex = Math.floor(Math.random() * planets.length);
    this.orbitRadius = 7.0;
    this.orbitSpeed = 0.5;
    this.angle = Math.random() * Math.PI * 2;

    this._buildMoon();
    this.teleport();

    // Gestion de l'état quantique (téléportation lors d'un changement d'observation/focus)
    document.addEventListener('planet-focus', () => {
      if (Math.random() < 0.85) {
        this.teleport();
      }
    });
    document.addEventListener('planet-unfocus', () => {
      this.teleport();
    });
  }

  _buildMoon() {
    const bump = makeDetailedBumpMap(128, 4);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x484d52,         // Roche gris foncé quantique
      roughness: 0.9,
      metalness: 0.15,
      bumpMap: bump,
      bumpScale: 0.35
    });

    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 16, 16), colliderMat);
    this.mesh.userData = {
      bodyName: 'Lune Quantique',
      bodyDesc: 'Une lune mystérieuse voyageant instantanément entre les planètes du système solaire.',
      radius: MOON_RADIUS
    };
    this.group.add(this.mesh);

    // Charge le modèle d'Attlerock mais teinté de la couleur grise quantique
    loadOBJModel('assets/models/Proxy_THM.obj', this.mesh, mat, MOON_RADIUS);

    // Brouillard de nuage quantique translucide enveloppant la lune
    const fogMat = new THREE.MeshBasicMaterial({
      color: 0x8899aa,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.NormalBlending
    });
    const fog = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS * 1.48, 24, 24), fogMat);
    this.group.add(fog);

    // Label
    const label = createLabel('Lune Quantique');
    label.position.set(0, MOON_RADIUS + 0.6, 0);
    label.element.style.display = 'none';
    this.moonLabel = label;
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  teleport() {
    const prevIndex = this.currentPlanetIndex;
    let newIndex = Math.floor(Math.random() * this.planets.length);
    if (this.planets.length > 1 && newIndex === prevIndex) {
      newIndex = (newIndex + 1) % this.planets.length;
    }
    this.currentPlanetIndex = newIndex;

    const parentPlanet = this.planets[this.currentPlanetIndex];
    const parentRadius = parentPlanet.radius || 3.0;

    // Calcul des constantes orbitales variables pour chaque saut
    this.orbitRadius = parentRadius * 2.3 + Math.random() * parentRadius * 0.5;
    this.orbitSpeed  = 0.40 + Math.random() * 0.35;
    this.angle       = Math.random() * Math.PI * 2;
  }

  update(time, delta, audioSystem, camera) {
    const parentPlanet = this.planets[this.currentPlanetIndex];
    if (!parentPlanet) return;

    // Orbite circulaire autour de la planète hôte
    this.angle += this.orbitSpeed * delta;

    const parentPos = new THREE.Vector3();
    parentPlanet.group.getWorldPosition(parentPos);

    this.group.position.x = parentPos.x + Math.cos(this.angle) * this.orbitRadius;
    this.group.position.y = parentPos.y + Math.sin(this.angle * 0.5) * (this.orbitRadius * 0.12); // orbite légèrement inclinée
    this.group.position.z = parentPos.z + Math.sin(this.angle) * this.orbitRadius;

    // Rotation propre
    this.mesh.rotation.y = time * 0.18;

    // Visibilité du label basée sur la distance à la caméra (pour rester propre)
    if (camera) {
      const camPos = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      const moonPos = new THREE.Vector3();
      this.group.getWorldPosition(moonPos);
      const dist = camPos.distanceTo(moonPos);
      this.moonLabel.element.style.display = dist < 42 ? '' : 'none';
    }
  }
}
