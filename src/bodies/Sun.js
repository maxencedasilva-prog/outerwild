import * as THREE from 'three';
import { BaseBody }          from './BaseBody.js';
import { makeGlowTexture, makeVolumetricHalo, createLabel } from '../utils.js';

const RADIUS = 8;

// ─── Granule / convection FBM shader ────────────────────────────────────────

const VERT = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUv          = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldPos    = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position  = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = `
  uniform float time;
  uniform float supernovaBlend; // 0 = normal, 1 = red giant, 2 = collapse, 3 = explosion
  varying vec2  vUv;
  varying vec3  vWorldNormal;
  varying vec3  vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i),             hash(i + vec2(1.0,0.0)), u.x),
      mix(hash(i + vec2(0,1)), hash(i + vec2(1.0,1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p, int oct) {
    float v = 0.0, a = 0.5, t = 0.0;
    for (int i = 0; i < 6; i++) {
      if (i >= oct) break;
      v += vnoise(p + float(i) * vec2(1.7, 9.2)) * a;
      t += a; a *= 0.5; p *= 2.1;
    }
    return v / t;
  }

  void main() {
    float tSlow = time * 0.025;
    float tFast = time * 0.05;

    // Domain warping to create realistic plasma fluid flows and boiling convection cells
    vec2 warp1 = vec2(
      fbm(vUv * 3.0 + vec2(tSlow, tSlow * 0.5), 3),
      fbm(vUv * 3.0 + vec2(-tSlow * 0.5, tSlow), 3)
    );
    
    vec2 warp2 = vec2(
      fbm((vUv + warp1 * 0.35) * 5.0 - vec2(tSlow * 0.7, tSlow * 0.3), 3),
      fbm((vUv + warp1 * 0.35) * 5.0 + vec2(tSlow * 0.2, -tSlow * 0.8), 3)
    );
    
    vec2 warpedUv = vUv + warp2 * 0.25;

    // Large convection cells
    float cells   = fbm(warpedUv * 5.0, 3);
    // Fine granule pattern on top
    float granule = fbm(warpedUv * 16.0 + cells * 0.3 + vec2(0.0, tFast), 4);

    // Color palette
    vec3 dark    = vec3(0.92, 0.48, 0.04);  // intergranular lanes
    vec3 bright  = vec3(1.00, 0.90, 0.42);  // granule tops
    vec3 hot     = vec3(1.00, 1.00, 0.82);  // hottest spots

    // Red giant colors
    vec3 giantDark = vec3(0.35, 0.05, 0.02);
    vec3 giantBright = vec3(0.85, 0.18, 0.05);

    // Explosion colors (glowing neon blue/white)
    vec3 expoDark = vec3(0.02, 0.18, 1.0);
    vec3 expoBright = vec3(0.72, 0.94, 1.0);
    vec3 expoWhite = vec3(1.0, 1.0, 1.0);

    vec3 baseDark = mix(dark, giantDark, clamp(supernovaBlend, 0.0, 1.0));
    vec3 baseBright = mix(bright, giantBright, clamp(supernovaBlend, 0.0, 1.0));

    if (supernovaBlend > 1.0) {
      float tExpo = clamp(supernovaBlend - 1.0, 0.0, 2.0); // 0 to 2
      baseDark = mix(giantDark, expoDark, clamp(tExpo, 0.0, 1.0));
      baseBright = mix(giantBright, expoBright, clamp(tExpo, 0.0, 1.0));
      baseBright = mix(baseBright, expoWhite, smoothstep(1.15, 2.0, tExpo) * 0.55);
      hot = mix(hot, expoWhite, clamp(tExpo, 0.0, 1.0));
    }

    vec3 col = mix(baseDark, baseBright, cells);
    col      = mix(col,  hot,    granule * 0.38);

    // Limb darkening (physically accurate for a stellar surface)
    vec3  viewDir = normalize(cameraPosition - vWorldPos);
    float mu      = max(dot(normalize(vWorldNormal), viewDir), 0.0);
    float limb    = 0.55 + 0.45 * pow(mu, 0.4);
    col *= limb;

    // Interior Fresnel rim glow to merge the solar edge with the transparent corona
    float rim = 1.0 - mu;
    rim = pow(rim, 3.5);
    vec3 glowCol = mix(vec3(1.0, 0.5, 0.1), vec3(1.0, 0.9, 0.4), supernovaBlend);
    if (supernovaBlend > 1.0) {
      glowCol = mix(vec3(1.0, 0.25, 0.0), vec3(0.18, 0.72, 1.0), clamp(supernovaBlend - 1.0, 0.0, 1.0));
      glowCol = mix(glowCol, vec3(0.78, 0.94, 1.0), smoothstep(2.2, 3.0, supernovaBlend));
    }
    col += glowCol * rim * 0.85;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ─────────────────────────────────────────────────────────────────────────────

export class Sun extends BaseBody {
  constructor(scene) {
    super(scene, 'Soleil', 'Astre central du système solaire — source de toute lumière et chaleur.', RADIUS);
    this._build();
  }

  _build() {
    // ── Surface shader (granules + limb darkening) ──
    this._surfaceUniforms = { 
      time: { value: 0 },
      supernovaBlend: { value: 0.0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms:       this._surfaceUniforms,
      vertexShader:   VERT,
      fragmentShader: FRAG,
    });

    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 64, 64), mat);
    this.mesh.userData = {
      bodyName: 'Soleil',
      bodyDesc: 'Astre central du système solaire — source de toute lumière et chaleur.',
      radius:   RADIUS,
    };
    this.group.add(this.mesh);

    // ── Close corona layers (additive, no lighting) ──
    this._coronas = [];
    for (const { r, color, opacity } of [
      { r: 1.10, color: 0xffcc22, opacity: 0.20 },
      { r: 1.24, color: 0xff8800, opacity: 0.10 },
      { r: 1.42, color: 0xff5500, opacity: 0.05 },
    ]) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * r, 32, 32),
        new THREE.MeshBasicMaterial({
          color, transparent: true, opacity,
          depthWrite: false, blending: THREE.AdditiveBlending,
        }),
      );
      this._coronas.push(m);
      this.group.add(m);
    }

    // ── Volumetric halo (Fresnel rim shader — 3 layers, -40% radius, warm only) ──
    const haloLayers = [
      { r: RADIUS * 1.14, color: 0xffee55, power: 3.5, opacity: 0.22 },
      { r: RADIUS * 1.68, color: 0xffcc22, power: 2.8, opacity: 0.10 },
      { r: RADIUS * 2.52, color: 0xffaa22, power: 2.2, opacity: 0.05 },
    ];
    for (const { r, color, power, opacity } of haloLayers) {
      this.group.add(makeVolumetricHalo(r, color, power, opacity));
    }

    // ── Far glow sprites (canvas texture) ──
    const glowTex = makeGlowTexture(256);
    for (const [scale, op] of [[33, 0.42], [57, 0.15]]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, transparent: true, opacity: op,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      s.scale.set(scale, scale, 1);
      this.group.add(s);
    }

    // ── Point light (projette des ombres — éclipses dynamiques) ──
    this._light = new THREE.PointLight(0xfff8e0, 2200, 900, 1.0);
    this._light.castShadow = true;
    this._light.shadow.mapSize.set(1024, 1024);
    this._light.shadow.camera.near = 2;
    this._light.shadow.camera.far  = 340;
    this._light.shadow.bias        = -0.0015;
    this.group.add(this._light);

    // ── Solar eruptions ──
    this._buildEruptions();
    this._buildSupernovaShell();

    // ── Label ──
    const label = createLabel('Soleil');
    label.position.set(0, RADIUS + 2.5, 0);
    this.group.add(label);

    this.clickMesh   = this.mesh;
    this.clickMeshes = [this.mesh];
  }

  _buildEruptions() {
    this._eruptions = [];

    for (let i = 0; i < 7; i++) {
      // Random vent on solar surface
      const phi   = Math.random() * Math.PI * 2;
      const theta = (0.2 + Math.random() * 0.6) * Math.PI;
      const vent  = new THREE.Vector3(
        Math.sin(theta) * Math.cos(phi),
        Math.cos(theta),
        Math.sin(theta) * Math.sin(phi),
      ).normalize();

      // Tangent for arc sweep direction
      const up      = new THREE.Vector3(0, 1, 0);
      const tangent = up.clone().cross(vent).normalize();
      if (tangent.lengthSq() < 0.01) tangent.set(1, 0, 0);

      const COUNT    = 60;
      const positions = new Float32Array(COUNT * 3);
      const geo       = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.PointsMaterial({
        color: new THREE.Color().setHSL(0.07 + Math.random() * 0.04, 1.0, 0.55),
        size: 0.24, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });

      const pts = new THREE.Points(geo, mat);
      this.group.add(pts);

      const progress = new Float32Array(COUNT);
      for (let j = 0; j < COUNT; j++) progress[j] = j / COUNT;

      this._eruptions.push({
        vent, tangent, progress, positions, geo, mat,
        phaseOffset: Math.random() * Math.PI * 2,
        arcHeight:   RADIUS * (0.5 + Math.random() * 0.6),
        arcSweep:    2.0 + Math.random() * 2.0,
      });
    }
  }

  _setCoronaColors(colors, opacities) {
    for (let i = 0; i < this._coronas.length; i++) {
      this._coronas[i].material.color.setHex(colors[i] ?? colors[colors.length - 1]);
      this._coronas[i].material.opacity = opacities[i] ?? opacities[opacities.length - 1];
    }
  }

  update(time, delta) {
    // Surface animation
    this._surfaceUniforms.time.value = time;
    this.mesh.rotation.y = time * 0.035;

    // Alternating multi-directional corona rotation to add three-dimensional depth
    if (this._coronas && this._coronas.length >= 3) {
      this._coronas[0].rotation.y = time * 0.025;
      this._coronas[0].rotation.z = time * 0.012;
      this._coronas[1].rotation.y = -time * 0.018;
      this._coronas[1].rotation.x = time * 0.008;
      this._coronas[2].rotation.y = time * 0.012;
      this._coronas[2].rotation.z = -time * 0.015;
    }

    // Eruptions
    this._updateEruptions(time, delta);

    // Phase de Supernova
    const cycleTime = time % 105.0;
    this._updateSupernova(cycleTime, delta);
  }

  _updateEruptions(time, delta) {
    for (const e of this._eruptions) {
      // Eruption is active in waves
      const active  = Math.sin(time * 0.22 + e.phaseOffset) > 0.25;
      const opacity = active ? 0.72 : 0.0;
      e.mat.opacity = e.mat.opacity + (opacity - e.mat.opacity) * Math.min(1, delta * 3);

      if (active) {
        const arr = e.positions;
        const SPEED = 0.18;

        for (let i = 0; i < 60; i++) {
          e.progress[i] += SPEED * delta;
          if (e.progress[i] > 1) e.progress[i] = 0;

          const t      = e.progress[i];
          const height = Math.sin(t * Math.PI) * e.arcHeight;
          const sweep  = Math.sin(t * Math.PI * 0.9) * e.arcSweep * (1 - t * 0.4);

          const p = e.vent.clone()
            .multiplyScalar(RADIUS + height)
            .addScaledVector(e.tangent, sweep);

          arr[i * 3]     = p.x + (Math.random() - 0.5) * 0.12;
          arr[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.12;
          arr[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.12;
        }
        e.geo.attributes.position.needsUpdate = true;
      }
    }
  }

  _buildSupernovaShell() {
    this._snCount = 600;
    this._snProgress = new Float32Array(this._snCount);
    this._snDirs = [];

    for (let i = 0; i < this._snCount; i++) {
      this._snProgress[i] = 0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      this._snDirs.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi)
      ));
    }

    const positions = new Float32Array(this._snCount * 3);
    const colors = new Float32Array(this._snCount * 3);
    this._snGeo = new THREE.BufferGeometry();
    this._snGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this._snGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this._snMat = new THREE.PointsMaterial({
      size: 0.8,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this._snPoints = new THREE.Points(this._snGeo, this._snMat);
    this._snPoints.visible = false;
    this.group.add(this._snPoints);
  }

  _updateSupernova(cycleTime, delta) {
    // Phase 1 : Normale (0s - 70s)
    if (cycleTime < 70.0) {
      this._snPoints.visible = false;
      this._surfaceUniforms.supernovaBlend.value = 0.0;
      
      const s = 1.0 + Math.sin(cycleTime * 1.8) * 0.010 + Math.sin(cycleTime * 3.3) * 0.004;
      this.mesh.scale.setScalar(s);
      
      this._setCoronaColors([0xffcc22, 0xff8800, 0xff5500], [0.20, 0.10, 0.05]);
      for (const corona of this._coronas) corona.scale.setScalar(1 + Math.sin(cycleTime * 2.1) * 0.016);
      this._light.color.setHex(0xfff8e0);
      this._light.intensity = 2200 + Math.sin(cycleTime * 4.7) * 80 + Math.sin(cycleTime * 11.3) * 40;
    }
    // Phase 2 : Géante Rouge (70s - 90s)
    else if (cycleTime >= 70.0 && cycleTime < 90.0) {
      const t = (cycleTime - 70.0) / 20.0;
      this._surfaceUniforms.supernovaBlend.value = t;

      const s = 1.0 + t * 1.8; // Dilatation jusqu'à 2.8x
      this.mesh.scale.setScalar(s);
      this._setCoronaColors([0xff7a22, 0xff3d12, 0xaa1208], [0.22, 0.12, 0.07]);
      for (const corona of this._coronas) corona.scale.setScalar(s * (1 + Math.sin(cycleTime * 2.1) * 0.016));
      this._light.intensity = 2200 + t * 1800;
      this._light.color.setHex(0xffc36a); // Augmente la luminosité
    }
    // Phase 3 : Instabilité (90s - 100s)
    else if (cycleTime >= 90.0 && cycleTime < 100.0) {
      this._surfaceUniforms.supernovaBlend.value = 1.0;
      
      const shake = Math.sin(cycleTime * 24.0) * 0.06;
      const s = 2.8 + shake;
      this.mesh.scale.setScalar(s);
      this._setCoronaColors([0xff5a18, 0xff2008, 0x9a0604], [0.24, 0.13, 0.08]);
      for (const corona of this._coronas) corona.scale.setScalar(s);
      
      this._light.color.setHex(0xff7a35);
      this._light.intensity = 4000 + Math.sin(cycleTime * 22.0) * 800;
    }
    // Phase 4 : Effondrement / Collapse (100s - 102s)
    else if (cycleTime >= 100.0 && cycleTime < 102.0) {
      const t = (cycleTime - 100.0) / 2.0;
      this._surfaceUniforms.supernovaBlend.value = 1.0 + t; // va vers 2.0

      const s = 2.8 - t * 2.6; // s'effondre à 0.2
      this.mesh.scale.setScalar(s);
      this._setCoronaColors([0x82d8ff, 0x338dff, 0x155dff], [0.16, 0.08, 0.04]);
      for (const corona of this._coronas) corona.scale.setScalar(s);
      this._light.intensity = 4000 - t * 3800;
      this._light.color.setHex(0x9fdcff); // baisse à 200
    }
    // Phase 5 : Explosion de Supernova (102s - 105s)
    else if (cycleTime >= 102.0) {
      const t = (cycleTime - 102.0) / 3.0; // 0 à 1
      this._surfaceUniforms.supernovaBlend.value = 2.0 + t; // va vers 3.0

      // Expansion rapide de la sphère de feu bleue
      const s = 0.2 + t * 85.0; // s'étend à 85x (rayon > 600)
      this.mesh.scale.setScalar(s);
      for (const corona of this._coronas) {
        corona.scale.setScalar(s);
        corona.material.color.setHex(0x45c7ff);
        corona.material.opacity = 0.20 * Math.max(0, 1.0 - t * 0.45);
      }
      
      this._light.color.setHex(0x7fdcff);
      this._light.intensity = 36000 * (1.0 - t * 0.72); // flash bleu aveuglant puis baisse

      // Onde de particules en expansion
      this._snPoints.visible = true;
      const arr = this._snGeo.attributes.position.array;
      const col = this._snGeo.attributes.color.array;      
      const expSpeed = 260; // vitesse d'expansion de l'enveloppe

      for (let i = 0; i < this._snCount; i++) {
        const pDist = t * expSpeed * (0.8 + (i % 5) * 0.05); // dispersion
        const dir = this._snDirs[i];

        arr[i * 3]     = dir.x * pDist;
        arr[i * 3 + 1] = dir.y * pDist;
        arr[i * 3 + 2] = dir.z * pDist;

        // Dégradé temporel (cyan/bleu intense devenant transparent)
        const fade = Math.max(0, 1.0 - t * 1.15);
        col[i * 3]     = fade * (0.18 + t * 0.28); // R
        col[i * 3 + 1] = fade * (0.72 + t * 0.22); // G
        col[i * 3 + 2] = fade; // B
      }
      this._snGeo.attributes.position.needsUpdate = true;
      this._snGeo.attributes.color.needsUpdate = true;
    }
  }
}
