import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS = 8.5;
const ORBIT_SPEED  = 0.7;
const RADIUS        = 0.6;

export class OrbitalProbeCannon extends BaseBody {
  constructor(parentGroup, scene) {
    // parentGroup est giantsDeep.group afin d'orbiter autour de Léviathe
    super(parentGroup, 'Lance-Sondes Orbital',
      'Ancien canon spatial Nomai conçu pour lancer la sonde de recherche de l\'Œil de l\'Univers.',
      RADIUS);

    this.scene = scene;
    this._buildCannon();
    this._buildProbe();
  }

  _buildCannon() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x304838,         // Vert/bronze métallique
      roughness: 0.65,
      metalness: 0.8,
      emissive: 0x1f9e58,      // Lueurs Nomai vertes
      emissiveIntensity: 0.7
    });

    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    // La sphère parente sert de collideur invisible pour le clic et le ciblage
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 16, 16), colliderMat);
    this.mesh.userData = {
      bodyName: 'Lance-Sondes Orbital',
      bodyDesc: 'Canon spatial Nomai en orbite autour de Léviathe.',
      radius: RADIUS
    };
    this.group.add(this.mesh);

    // Chargement du modèle 3D de la station
    loadOBJModel('assets/models/Proxy_OPC.obj', this.mesh, mat, RADIUS);

    const label = createLabel('Lance-Sondes Orbital');
    label.position.set(0, RADIUS + 0.6, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  _buildProbe() {
    // Sonde : sphère bleue incandescente
    const probeGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const probeMat = new THREE.MeshBasicMaterial({
      color: 0x00aaff,
      transparent: true,
      opacity: 0.95
    });
    this.probeMesh = new THREE.Mesh(probeGeo, probeMat);
    
    // Ajout d'une lueur lumineuse à la sonde
    const canvas = document.createElement('canvas');
    canvas.width = 32; canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(0,192,255,1)');
    grad.addColorStop(0.4, 'rgba(0,100,255,0.8)');
    grad.addColorStop(1, 'rgba(0,0,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    const glowTex = new THREE.CanvasTexture(canvas);
    
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.7, 0.7, 1.0);
    this.probeMesh.add(sprite);
    
    this.scene.add(this.probeMesh);
    this.probeMesh.visible = false;

    // Traînée de particules de la sonde
    this.trailCount = 20;
    this.trailPos = new Float32Array(this.trailCount * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3));
    this.trailMat = new THREE.PointsMaterial({
      color: 0x66ccff,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    this.trailPoints = new THREE.Points(this.trailGeo, this.trailMat);
    this.scene.add(this.trailPoints);
    this.trailPoints.visible = false;

    this.probeState = 'idle'; // 'idle', 'flying'
    this.probePos = new THREE.Vector3();
    this.probeDir = new THREE.Vector3();
    this.probeSpeed = 110.0;
    this.probeHistory = [];
  }

  fireProbe() {
    this.probeState = 'flying';
    this.probeMesh.visible = true;
    this.trailPoints.visible = true;
    this.probeHistory = [];

    // Position de départ : coordonnées mondiales du canon
    const cannonWorldPos = new THREE.Vector3();
    this.mesh.getWorldPosition(cannonWorldPos);
    this.probePos.copy(cannonWorldPos);
    this.probeMesh.position.copy(this.probePos);

    // Direction de lancement opposée à Léviathe (avec décalage aléatoire pour la variété)
    const giantsDeepWorldPos = new THREE.Vector3();
    this.group.parent.getWorldPosition(giantsDeepWorldPos);

    const dir = new THREE.Vector3().subVectors(cannonWorldPos, giantsDeepWorldPos).normalize();
    const randOffset = new THREE.Vector3(
      (Math.random() - 0.5) * 0.45,
      (Math.random() - 0.5) * 0.45,
      (Math.random() - 0.5) * 0.45
    );
    this.probeDir.copy(dir).add(randOffset).normalize();
  }

  update(time, delta) {
    // Orbite circulaire autour de Léviathe
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    // Rotation lente sur elle-même
    this.mesh.rotation.y = time * 0.45;

    const cycleTime = time % 105.0;

    // Déclenchement du tir au tout début du cycle
    if (cycleTime < 0.6) {
      if (this.probeState === 'idle') {
        this.fireProbe();
      }
    } else if (cycleTime > 103.5) {
      // Fin de boucle : reset de la sonde
      this.probeState = 'idle';
      this.probeMesh.visible = false;
      this.trailPoints.visible = false;
    }

    // Mise à jour de la trajectoire de la sonde
    if (this.probeState === 'flying') {
      const moveStep = this.probeDir.clone().multiplyScalar(this.probeSpeed * delta);
      this.probePos.add(moveStep);
      this.probeMesh.position.copy(this.probePos);

      // Historisation pour la traînée
      this.probeHistory.push(this.probePos.clone());
      if (this.probeHistory.length > this.trailCount) {
        this.probeHistory.shift();
      }

      // Mise à jour des positions des particules de traînée
      const arr = this.trailGeo.attributes.position.array;
      for (let i = 0; i < this.trailCount; i++) {
        const histPos = this.probeHistory[this.probeHistory.length - 1 - i] || this.probePos;
        arr[i * 3]     = histPos.x + (Math.random() - 0.5) * 0.12;
        arr[i * 3 + 1] = histPos.y + (Math.random() - 0.5) * 0.12;
        arr[i * 3 + 2] = histPos.z + (Math.random() - 0.5) * 0.12;
      }
      this.trailGeo.attributes.position.needsUpdate = true;
    }
  }
}
