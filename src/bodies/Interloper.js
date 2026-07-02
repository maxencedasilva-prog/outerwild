import * as THREE from 'three';
import { BaseBody } from './BaseBody.js';
import { createLabel, loadOBJModel } from '../utils.js';

const SEMI_MAJOR   = 110;
const ECCENTRICITY = 0.82;
const SEMI_MINOR   = SEMI_MAJOR * Math.sqrt(1 - ECCENTRICITY * ECCENTRICITY);
const BASE_SPEED   = 0.07;
const RADIUS       = 0.95;
const TAIL_COUNT   = 500;

export class Interloper extends BaseBody {
  constructor(scene) {
    super(scene, "L'Intrus",
      "Comète de glace décrivant une orbite très elliptique à travers le système solaire.",
      RADIUS);

    this._scene = scene;
    this._angle = 0;

    this._buildComet();
    this._buildSolarWindTail();
    this._buildDustComa();

    this.clickMesh   = this.coreMesh;
    this.clickMeshes = [this.coreMesh];
  }

  _buildComet() {
    // Enveloppe de glace extérieure semi-transparente
    const mat = new THREE.MeshStandardMaterial({
      color: 0xb8d8f8, roughness: 0.15,
      emissive: 0x4080c0, emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.75,
    });
    const colliderMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

    this.coreMesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 24, 24), colliderMat);
    this.coreMesh.userData = {
      bodyName: "L'Intrus",
      bodyDesc: 'Comète de glace sur une trajectoire très elliptique. Sa traînée de glace est soufflée par le vent solaire.',
      radius: RADIUS,
    };
    this.group.add(this.coreMesh);

    // Modèle de l'enveloppe glacée
    loadOBJModel('assets/models/Proxy_IP.obj', this.coreMesh, mat, RADIUS);

    // Modèle du noyau interne de matière fantôme (Proxy_CO.obj)
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00ffcc, roughness: 0.1,
      emissive: 0x00ff88, emissiveIntensity: 0.8,
    });
    loadOBJModel('assets/models/Proxy_CO.obj', this.coreMesh, coreMat, RADIUS * 0.55);

    const label = createLabel("L'Intrus");
    label.position.set(0, RADIUS + 0.7, 0);
    this.group.add(label);
  }

  _buildSolarWindTail() {
    // Each particle drifts in the direction away from the sun (solar wind)
    this._tailParticles = [];
    this._tailPositions = new Float32Array(TAIL_COUNT * 3);

    for (let i = 0; i < TAIL_COUNT; i++) {
      this._tailParticles.push({
        pos:    new THREE.Vector3(),
        vel:    new THREE.Vector3(),
        age:    Math.random() * 8,   // pre-age → trail visible on first frame
        maxAge: 4 + Math.random() * 5,
      });
    }

    this._tailGeo = new THREE.BufferGeometry();
    this._tailGeo.setAttribute('position', new THREE.BufferAttribute(this._tailPositions, 3));

    // Custom shader for circular discs with per-particle fade via distance from comet
    // (PointsMaterial doesn't support per-vertex alpha without a shader)
    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        varying float vDist;
        uniform vec3 cometPos;
        void main() {
          vDist = length(position - cometPos);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(380.0 / -mvPos.z, 1.0, 8.0);
          gl_Position  = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying float vDist;
        uniform float maxDist;
        void main() {
          float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (r > 1.0) discard;
          float disc  = (1.0 - r);
          float fade  = clamp(1.0 - vDist / maxDist, 0.0, 1.0);
          fade = pow(fade, 0.6);
          gl_FragColor = vec4(0.60, 0.82, 1.0, disc * fade * 0.55);
        }
      `,
      uniforms: {
        cometPos: { value: new THREE.Vector3() },
        maxDist:  { value: 35.0 },
      },
      transparent: true,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    });

    this._tailMat    = mat;
    this._tailPoints = new THREE.Points(this._tailGeo, mat);
    this._scene.add(this._tailPoints);
  }

  _buildDustComa() {
    // Diffuse spherical coma around the nucleus
    const COUNT = 120;
    const comaPos = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const r = 0.5 + Math.random() * 2.0;
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      comaPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      comaPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      comaPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(comaPos, 3));
    this.group.add(new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0x80b8ff, size: 0.22, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })));
  }

  _orbitPos(angle) {
    return new THREE.Vector3(SEMI_MAJOR * Math.cos(angle), 0, SEMI_MINOR * Math.sin(angle));
  }

  _orbitalSpeed(angle) {
    const x = SEMI_MAJOR * Math.cos(angle);
    const z = SEMI_MINOR * Math.sin(angle);
    const dist    = Math.sqrt(x * x + z * z);
    const avgDist = (SEMI_MAJOR + SEMI_MINOR) * 0.5;
    return BASE_SPEED * (avgDist / dist) * 0.55;
  }

  update(time, delta) {
    this._angle += this._orbitalSpeed(this._angle) * delta;
    const pos = this._orbitPos(this._angle);
    this.group.position.copy(pos);
    this.coreMesh.rotation.y = time * 0.45;

    this._updateTail(pos, delta);
  }

  _updateTail(cometPos, delta) {
    // Solar wind blows tail directly away from sun (sun is at origin)
    const distToSun = cometPos.length();
    const windDir   = cometPos.clone().normalize();   // away from sun

    // Tail is longer/faster when closer to sun (perihelion effect)
    const strength = Math.max(0.4, 3.5 - distToSun / 40);

    for (const p of this._tailParticles) {
      p.age += delta;

      if (p.age >= p.maxAge) {
        // Respawn at comet nucleus with slight spread
        p.pos.copy(cometPos).add(new THREE.Vector3(
          (Math.random() - 0.5) * RADIUS * 2,
          (Math.random() - 0.5) * RADIUS * 0.8,
          (Math.random() - 0.5) * RADIUS * 2,
        ));
        // Velocity: mostly away from sun, with spread and slight lateral kick
        const speed = (4 + Math.random() * 6) * strength;
        p.vel
          .copy(windDir).multiplyScalar(speed)
          .addScaledVector(
            new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
            speed * 0.25,
          );
        p.age    = 0;
        p.maxAge = 4 + Math.random() * 5;
      }

      p.pos.addScaledVector(p.vel, delta);
    }

    // Write to buffer
    const arr = this._tailPositions;
    for (let i = 0; i < TAIL_COUNT; i++) {
      arr[i * 3]     = this._tailParticles[i].pos.x;
      arr[i * 3 + 1] = this._tailParticles[i].pos.y;
      arr[i * 3 + 2] = this._tailParticles[i].pos.z;
    }
    this._tailGeo.attributes.position.needsUpdate = true;

    // Update shader uniforms so fade is centered on comet
    this._tailMat.uniforms.cometPos.value.copy(cometPos);
  }
}
