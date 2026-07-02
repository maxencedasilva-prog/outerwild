import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

// ─── Glow texture (radial gradient on canvas) ────────────────────────────────

export function makeGlowTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0.00, 'rgba(255,235,110,1.0)');
  g.addColorStop(0.25, 'rgba(255,170, 40,0.55)');
  g.addColorStop(0.55, 'rgba(255, 90,  0,0.14)');
  g.addColorStop(1.00, 'rgba(255, 50,  0,0.00)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// ─── Multi-octave value noise bump map ───────────────────────────────────────

function _hash(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function _valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = _hash(ix,     iy);
  const b = _hash(ix + 1, iy);
  const c = _hash(ix,     iy + 1);
  const d = _hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Multi-octave value noise — better detail than random noise. */
export function makeDetailedBumpMap(size = 256, repeat = 4) {
  const data = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let val = 0, amp = 0.5, freq = 1, total = 0;
      for (let o = 0; o < 5; o++) {
        val   += _valueNoise(x / size * freq * 4, y / size * freq * 4) * amp;
        total += amp;
        amp   *= 0.5;
        freq  *= 2.1;
      }
      data[y * size + x] = (val / total) * 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/** Single-octave noise (faster, used for simple surfaces). */
export function makeNoiseBumpMap(size = 128, repeat = 4) {
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 255;
  const blurred = new Uint8Array(data.length);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        sum += data[((y + dy + size) % size) * size + ((x + dx + size) % size)]; n++;
      }
      blurred[y * size + x] = sum / n;
    }
  }
  const tex = new THREE.DataTexture(blurred, size, size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Volumetric halo via Fresnel rim effect.
 * Returns a THREE.Mesh — add it to the sun's group.
 */
export function makeVolumetricHalo(radius, color = 0xffaa22, rimPower = 2.2, opacity = 0.18) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor:   { value: new THREE.Color(color) },
      rimPower:    { value: rimPower },
      glowOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vWorldPos    = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position  = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3  glowColor;
      uniform float rimPower;
      uniform float glowOpacity;
      varying vec3  vWorldNormal;
      varying vec3  vWorldPos;
      void main() {
        vec3  viewDir = normalize(cameraPosition - vWorldPos);
        float rim     = 1.0 - abs(dot(normalize(vWorldNormal), viewDir));
        rim = pow(rim, rimPower);
        gl_FragColor  = vec4(glowColor, rim * glowOpacity);
      }
    `,
    transparent: true,
    blending:    THREE.AdditiveBlending,
    depthWrite:  false,
    side:        THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 32), mat);
}

// ─── CSS2D label ─────────────────────────────────────────────────────────────

export function createLabel(text) {
  const div = document.createElement('div');
  div.className = 'planet-label';
  div.textContent = text;
  div.dataset.bodyName = text;
  return new CSS2DObject(div);
}

const _objLoader = new OBJLoader();

/**
 * Charge un modèle OBJ, centre sa géométrie (pivot au centre du cadre englobant),
 * le met à l'échelle pour correspondre au rayon souhaité, applique le matériau,
 * et l'ajoute comme enfant du mesh parent.
 */
export function loadOBJModel(url, parentMesh, material, desiredRadius, callback) {
  _objLoader.load(
    url,
    (obj) => {
      // Calcul du cadre englobant (bounding box) pour recentrer et mettre à l'échelle
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      box.getSize(size);
      const center = new THREE.Vector3();
      box.getCenter(center);

      // Centre le modèle par rapport à son pivot local en décalant sa géométrie
      // (obj.position reste à 0,0,0 pour tourner sur l'axe du collideur)

      // Calcul du facteur d'échelle pour correspondre au rayon souhaité
      const maxDim = Math.max(size.x, size.y, size.z);
      const scaleFactor = (desiredRadius * 2) / maxDim;
      obj.scale.setScalar(scaleFactor);

      // Applique le matériau, active les ombres, copie les calques et décale la géométrie
      obj.traverse((child) => {
        if (child.isMesh) {
          // Décale la géométrie de chaque sous-mesh par le centre global inversé
          child.geometry.translate(-center.x, -center.y, -center.z);

          child.material = material;
          child.castShadow = true;
          child.receiveShadow = true;
          child.layers.mask = parentMesh.layers.mask; // copie les layers (ex: Bloom)
          if (parentMesh.userData) {
            child.userData = Object.assign({}, parentMesh.userData);
          }
        }
      });

      // Ajoute le modèle comme enfant du mesh parent (qui sert de collideur)
      parentMesh.add(obj);

      if (callback) callback(obj);
    },
    undefined,
    (err) => {
      console.error(`Erreur lors du chargement du modèle OBJ depuis ${url}:`, err);
    }
  );
}
