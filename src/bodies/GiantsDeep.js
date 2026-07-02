import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, makeVolumetricHalo, loadOBJModel } from '../utils.js';

const ORBIT_RADIUS  = 120;
const ORBIT_SPEED   = 0.115;
const RADIUS        = 5.2;
const CLOUD_R       = RADIUS * 1.08;  // cloud sphere radius

// 4 cyclones at fixed surface positions (lat, lon in radians)
const CYCLONE_DEFS = [
  { lat:  0.42, lon: 0.00 },
  { lat: -0.28, lon: 2.05 },
  { lat:  0.60, lon: 3.80 },
  { lat: -0.50, lon: 5.10 },
];

export class GiantsDeep extends BaseBody {
  constructor(scene) {
    super(scene, 'Léviathe',
      'Géante océanique balayée par des cyclones permanents sous une épaisse atmosphère verte.',
      RADIUS);

    this._buildPlanet();
    this._buildAtmosphere();
    this._buildCyclones();

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  _buildPlanet() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x0e3a22, roughness: 0.25, metalness: 0.08 });
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 48), colliderMat);
    this.mesh.userData = {
      bodyName: 'Léviathe',
      bodyDesc: 'Immense planète océanique recouverte d\'une atmosphère nuageuse verte et de cyclones géants.',
      radius: RADIUS,
    };
    this.group.add(this.mesh);

    loadOBJModel('assets/models/Proxy_GD.obj', this.mesh, mat, RADIUS);

    const label = createLabel('Léviathe', this.mesh.userData);
    label.position.set(0, RADIUS + 1.2, 0);
    this.group.add(label);
  }

  _buildAtmosphere() {
    this._cloudSphere = new THREE.Mesh(
      new THREE.SphereGeometry(CLOUD_R, 32, 32),
      new THREE.MeshStandardMaterial({
        color: 0x2e7a44, transparent: true, opacity: 0.44,
        depthWrite: false, roughness: 1.0,
      }),
    );
    this.group.add(this._cloudSphere);

    // Atmosphère épaisse et verte (halo Fresnel multi-couches — bien plus
    // opaque/large que celle d'Âtrebois pour rendre l'épaisseur du gaz)
    this.group.add(makeVolumetricHalo(RADIUS * 1.20, 0x2ecc71, 1.7, 0.55));
    this.group.add(makeVolumetricHalo(RADIUS * 1.42, 0x1f9e58, 1.3, 0.28));
    this.group.add(makeVolumetricHalo(RADIUS * 1.70, 0x137a3f, 1.1, 0.12));
  }

  _buildCyclones() {
    this._cyclones = [];

    for (const { lat, lon } of CYCLONE_DEFS) {
      // World position on cloud sphere surface
      const sx = Math.cos(lat) * Math.cos(lon) * CLOUD_R;
      const sy = Math.sin(lat) * CLOUD_R;
      const sz = Math.cos(lat) * Math.sin(lon) * CLOUD_R;
      const surfaceNormal = new THREE.Vector3(sx, sy, sz).normalize();

      // Each cyclone group is centered at the surface point, oriented with
      // local +Z pointing outward from the sphere.
      const cGroup = new THREE.Group();
      cGroup.position.set(sx, sy, sz);

      // Orient so local Z = surface normal (outward)
      cGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), surfaceNormal);

      // ── 3 concentric torus rings (flat against surface = XY plane) ──
      for (let j = 0; j < 3; j++) {
        const tGeo = new THREE.TorusGeometry(1.1 - j * 0.28, 0.16 - j * 0.03, 8, 32);
        const hue  = 0.38 + j * 0.04;
        const tMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL(hue, 0.75, 0.55 + j * 0.07),
          transparent: true,
          opacity: 0.60 - j * 0.13,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        cGroup.add(new THREE.Mesh(tGeo, tMat));
      }

      // ── Cone funnel (open, tip pointing outward along +Z) ──────────────
      // ConeGeometry: apex at +Y, base at -Y → rotate X by -PI/2 → apex at +Z
      const coneGeo = new THREE.ConeGeometry(0.65, 2.2, 8, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xaaeebb,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = -Math.PI / 2;  // apex now along +Z (outward)
      cone.position.z  = 0.5;           // lift base slightly off surface
      cGroup.add(cone);

      // ── Particle swirl ring around the cone ──────────────────────────
      const SWIRL = 60;
      const swirlPos = new Float32Array(SWIRL * 3);
      for (let j = 0; j < SWIRL; j++) {
        const angle = (j / SWIRL) * Math.PI * 2 + Math.random() * 0.2;
        const r     = 0.85 + Math.random() * 0.55;
        const z     = (Math.random() - 0.5) * 0.4;
        swirlPos[j * 3]     = Math.cos(angle) * r;
        swirlPos[j * 3 + 1] = Math.sin(angle) * r;
        swirlPos[j * 3 + 2] = z;
      }
      const swirlGeo = new THREE.BufferGeometry();
      swirlGeo.setAttribute('position', new THREE.BufferAttribute(swirlPos, 3));
      const swirl = new THREE.Points(swirlGeo, new THREE.PointsMaterial({
        color: 0xbbeecc,
        size: 0.14,
        transparent: true,
        opacity: 0.70,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      cGroup.add(swirl);

      // ── Bright eye at center ─────────────────────────────────────────
      const eyeGeo = new THREE.CircleGeometry(0.22, 12);
      const eyeMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.45,
        blending: THREE.AdditiveBlending, depthWrite: false,
        side: THREE.DoubleSide,
      });
      cGroup.add(new THREE.Mesh(eyeGeo, eyeMat));

      this._cloudSphere.add(cGroup);

      this._cyclones.push({
        group:      cGroup,
        swirl,
        cone,
        spinDir:    Math.random() < 0.5 ? 1 : -1,
        spinSpeed:  0.55 + Math.random() * 0.65,
        driftSpeed: 0.035 + Math.random() * 0.04,
        driftPhase: Math.random() * Math.PI * 2,
        baseLat:    lat,
        baseLon:    lon,
      });
    }
  }

  update(time, delta) {
    this.group.position.x = Math.cos(time * ORBIT_SPEED) * ORBIT_RADIUS;
    this.group.position.z = Math.sin(time * ORBIT_SPEED) * ORBIT_RADIUS;

    this.mesh.rotation.y         = time * 0.12;
    this._cloudSphere.rotation.y = time * 0.09;

    for (const cy of this._cyclones) {
      // Spin the rings and swirl
      cy.group.rotateOnAxis(new THREE.Vector3(0, 0, 1), cy.spinDir * cy.spinSpeed * delta);
      cy.swirl.rotation.z -= cy.spinDir * cy.spinSpeed * 1.6 * delta;

      // Drift slowly along the cloud surface
      const lon = cy.baseLon + Math.sin(time * cy.driftSpeed + cy.driftPhase) * 0.45;
      const lat = cy.baseLat + Math.cos(time * cy.driftSpeed * 0.7 + cy.driftPhase) * 0.18;

      const sx = Math.cos(lat) * Math.cos(lon) * CLOUD_R;
      const sy = Math.sin(lat) * CLOUD_R;
      const sz = Math.cos(lat) * Math.sin(lon) * CLOUD_R;
      cy.group.position.set(sx, sy, sz);

      // Keep oriented with normal outward
      const normal = new THREE.Vector3(sx, sy, sz).normalize();
      cy.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    }
  }
}
