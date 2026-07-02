import * as THREE from 'three';

// Marge de tolérance angulaire : le signal se renforce dès qu'on s'approche
// de la direction d'une planète, pas seulement au pixel exact du centre.
const TOLERANCE_FACTOR = 4.5;                          // × rayon apparent de l'astre
const BASE_TOLERANCE   = THREE.MathUtils.degToRad(1.2); // cône minimum (astres lointains/petits)
const DISTANCE_SCALE   = 1;                             // 1 unité de scène = 1 km (échelle fictive)

export class Onduloscope {
  constructor(camera, bodyRegistry, audioSystem) {
    this._camera       = camera;
    this._bodyRegistry = bodyRegistry;   // Map<bodyName, mesh>
    this._audio        = audioSystem;
    this._active       = false;

    this._forward = new THREE.Vector3();
    this._toBody  = new THREE.Vector3();
    this._bodyPos = new THREE.Vector3();

    // Références UI
    this._uiRoot      = document.getElementById('onduloscope');
    this._vignette    = document.getElementById('vignette');
    this._sigLabel    = document.getElementById('ondo-signal');
    this._distLabel   = document.getElementById('ondo-distance');
    this._scopeCanvas = document.getElementById('ondo-scope');
    this._scopeCtx    = this._scopeCanvas ? this._scopeCanvas.getContext('2d') : null;
    this._btnToggle   = document.getElementById('btn-onduloscope');

    this._targetBody  = null;
    this._noiseLevel  = 0;   // 0..1, lissé — force de la friture
    this._signalLevel = 0;   // 0..1, lissé — force du signal capté

    window.addEventListener('keydown', e => {
      if (e.key === 'y' || e.key === 'Y' || e.code === 'KeyY') this._toggle();
    });

    if (this._btnToggle) {
      this._btnToggle.addEventListener('click', () => this._toggle());
    }
    window.addEventListener('resize', () => this._fitCanvas());
    this._fitCanvas();
  }

  _fitCanvas() {
    if (!this._scopeCanvas) return;
    const rect = this._scopeCanvas.getBoundingClientRect();
    const dpr  = window.devicePixelRatio || 1;
    this._scopeCanvas.width  = Math.max(1, Math.round(rect.width  * dpr));
    this._scopeCanvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  _toggle() {
    this._active = !this._active;
    this._uiRoot.classList.toggle('active', this._active);
    this._vignette.classList.toggle('active', this._active);
    if (this._btnToggle) {
      this._btnToggle.classList.toggle('active', this._active);
    }

    if (this._active) {
      this._audio.startNoise();
    } else {
      this._audio.setMusicTarget(null, 0, 1);
      this._audio.setNoiseVolume(0, 1);
      this._audio.stopNoise();
      this._targetBody  = null;
      this._noiseLevel  = 0;
      this._signalLevel = 0;
      this._updateSignalLabel(null);
      this._updateDistanceLabel(null);
      this._clearScope();
    }
  }

  update(delta) {
    if (!this._active) return;

    const best = this._findBestAlignment();
    const bodyName = best ? best.name : null;

    // Lissage exponentiel : la friture retombe/monte progressivement, jamais en escalier
    const signalGoal = best ? best.strength : 0;
    const noiseGoal   = 1 - signalGoal;
    this._signalLevel += (signalGoal - this._signalLevel) * Math.min(1, delta * 3.2);
    this._noiseLevel  += (noiseGoal  - this._noiseLevel)  * Math.min(1, delta * 2.4);

    if (bodyName !== this._targetBody) {
      this._targetBody = bodyName;
      this._updateSignalLabel(bodyName);
    }
    this._updateDistanceLabel(best);

    // Le signal musical ne s'entend vraiment qu'une fois bien aligné (>15% de force)
    const musicVolume = bodyName ? Math.max(0, (this._signalLevel - 0.15) / 0.85) : 0;
    this._audio.setMusicTarget(bodyName, musicVolume, delta);
    this._audio.setNoiseVolume(this._noiseLevel * 0.55, delta);

    this._drawScope();
  }

  // Angle entre la direction caméra et chaque astre, comparé à une marge de
  // tolérance dérivée de sa taille apparente (plus l'astre est proche/gros,
  // plus la marge est large — pas besoin de viser le centre exact).
  _findBestAlignment() {
    this._camera.getWorldDirection(this._forward);

    let best = null;
    for (const [name, mesh] of this._bodyRegistry) {
      if (!this._audio.hasMusic(name)) continue; // pas de signal préparé pour cet astre

      mesh.getWorldPosition(this._bodyPos);
      this._toBody.copy(this._bodyPos).sub(this._camera.position);
      const distance = this._toBody.length();
      if (distance < 0.001) continue;
      this._toBody.divideScalar(distance);

      const angle         = this._forward.angleTo(this._toBody);
      const radius         = mesh.userData.radius || 1;
      const angularRadius  = Math.atan2(radius, distance);
      const tolerance      = angularRadius * TOLERANCE_FACTOR + BASE_TOLERANCE;
      if (angle >= tolerance) continue;

      const strength = 1 - angle / tolerance; // 1 = plein centre, 0 = bord du cône
      if (!best || strength > best.strength) best = { name, distance, strength };
    }
    return best;
  }

  _updateSignalLabel(bodyName) {
    if (!this._sigLabel) return;
    if (bodyName) {
      this._sigLabel.textContent = `Signal : ${bodyName}`;
      this._sigLabel.classList.add('has-signal');
    } else {
      this._sigLabel.textContent = 'En écoute…';
      this._sigLabel.classList.remove('has-signal');
    }
  }

  _updateDistanceLabel(best) {
    if (!this._distLabel) return;
    if (best) {
      const km = best.distance * DISTANCE_SCALE;
      this._distLabel.textContent = `Distance : ${km.toFixed(1)} km`;
      this._distLabel.style.display = 'block';
    } else {
      this._distLabel.style.display = 'none';
    }
  }

  _clearScope() {
    if (!this._scopeCtx) return;
    this._scopeCtx.clearRect(0, 0, this._scopeCanvas.width, this._scopeCanvas.height);
  }

  // Trace une onde = mélange pondéré entre la friture (bruit blanc) et le
  // signal réel de la planète visée, chacun pesé par son niveau lissé.
  _drawScope() {
    if (!this._scopeCtx) return;
    const ctx = this._scopeCtx;
    const w = this._scopeCanvas.width;
    const h = this._scopeCanvas.height;

    const noiseData  = this._audio.getNoiseWaveform();
    const signalData = this._targetBody ? this._audio.getMusicWaveform(this._targetBody) : null;

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(1, h * 0.025);
    ctx.strokeStyle = this._signalLevel > 0.35
      ? `rgba(150, 235, 255, ${0.55 + this._signalLevel * 0.45})`
      : `rgba(120, 190, 255, ${0.30 + this._noiseLevel * 0.35})`;

    ctx.beginPath();
    const len = noiseData.length;
    for (let i = 0; i < len; i++) {
      const nSample = (noiseData[i] - 128) / 128;
      const sSample = signalData ? (signalData[i] - 128) / 128 : 0;
      const mixed   = nSample * this._noiseLevel * 0.6 + sSample * this._signalLevel;
      const x = (i / (len - 1)) * w;
      const y = h / 2 + mixed * h * 0.42;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
