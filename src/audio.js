import * as THREE from 'three';

// ── Chemins audio (WAV haute qualité issus de Outer Wilds Travelers) ──────────
const AUDIO_DEFS = {
  'Soleil':         { ambient: null, music: 'assets/audio/OW Traveler Theme 091118 AP FINAL TIME WITH PIANO EDIT.wav' },
  'Sablière Rouge': { ambient: null, music: 'assets/audio/OW_TravelerTheme_drums.wav' },
  'Sablière Noire': { ambient: null, music: 'assets/audio/OW_TravelerTheme_newtraveler 061021 AP.wav' },
  'Âtrebois':       { ambient: null, music: 'assets/audio/OW_TravelerTheme_whistling.wav' },
  'Cravité':        { ambient: null, music: 'assets/audio/OW_TravelerTheme_banjo.wav' },
  'Léviathe':       { ambient: null, music: 'assets/audio/OW_TravelerTheme_flute.wav' },
  'Sombronces':     { ambient: null, music: 'assets/audio/OW_TravelerTheme_harmonica.wav' },
  "L'Intrus":       { ambient: null, music: 'assets/audio/OW_TravelerTheme_piano.wav' },
};

// Paramètres de spatialisation par astre (refDistance = plein volume, maxDistance = silence)
const SPATIAL_PARAMS = {
  'Soleil':         { ref: 30, max: 500, rolloff: 1.2 },
  'Sablière Rouge': { ref: 10, max:  80, rolloff: 1.5 },
  'Sablière Noire': { ref: 10, max:  80, rolloff: 1.5 },
  'Âtrebois':       { ref: 12, max:  90, rolloff: 1.5 },
  'Cravité':        { ref: 12, max:  90, rolloff: 1.5 },
  'Léviathe':       { ref: 18, max: 110, rolloff: 1.4 },
  'Sombronces':     { ref: 14, max:  95, rolloff: 1.5 },
  "L'Intrus":       { ref: 10, max: 200, rolloff: 1.0 },  // comète : audible de loin
};

const SCOPE_FFT_SIZE = 256;   // résolution de la forme d'onde (oscilloscope)
const NOISE_DURATION  = 2;    // secondes de bruit blanc bouclé

export class AudioSystem {
  constructor(camera) {
    this.listener = new THREE.AudioListener();
    camera.add(this.listener);

    this._loader = new THREE.AudioLoader();
    this._sounds = new Map();  // bodyName → { ambient, music, ambientLoaded, musicLoaded, musicAnalyser }

    // ── Synthétiseur procédural (secours si fichiers absents) ──
    this.synth = new WebAudioSynth(this.listener.context);

    // ── Bruit blanc de synthèse (statique du récepteur, aucun fichier requis) ──
    this.noise = new THREE.Audio(this.listener);
    this.noise.setBuffer(this._makeNoiseBuffer(NOISE_DURATION));
    this.noise.setLoop(true);
    this.noise.setVolume(0);
    this._noiseAnalyser = this._makeAnalyser(this.noise);
    this._silentScope = new Uint8Array(SCOPE_FFT_SIZE).fill(128);

    // ── Thème principal (Outer Wilds - Musique du début / Écran titre) ──
    const audioEl = new Audio('https://archive.org/download/outer-wilds-ost/Outer%20Wilds%20OST%20%28.FLAC%29/02.%20Outer%20Wilds.mp3');
    audioEl.loop = true;
    audioEl.crossOrigin = 'anonymous';
    this.mainThemeElement = audioEl;

    this.mainTheme = new THREE.Audio(this.listener);
    this.mainTheme.setMediaElementSource(audioEl);
    this.mainTheme.setVolume(0); // Commencer à 0 pour fade in

    // ── Musique d'explosion solaire (End Times & Supernova) ──
    const expAudioEl = new Audio('Outer Wilds sun explosion  Fan made animation.mp3');
    expAudioEl.loop = false;
    expAudioEl.crossOrigin = 'anonymous';
    this.explosionMusicElement = expAudioEl;
    this.explosionMusicDuration = 0;

    expAudioEl.addEventListener('loadedmetadata', () => {
      this.explosionMusicDuration = expAudioEl.duration;
    });

    this.explosionMusic = new THREE.Audio(this.listener);
    this.explosionMusic.setMediaElementSource(expAudioEl);
    this.explosionMusic.setVolume(1.0);

    // Déblocage de l'AudioContext au premier geste utilisateur (politique des navigateurs)
    const unlock = () => {
      if (this.listener.context.state === 'suspended') {
        this.listener.context.resume();
      }
      this.synth.start(); // Lancement du séquenceur procédural
      
      // Lancement du thème principal
      audioEl.play().catch(err => console.warn("Lancement du thème principal échoué:", err));

      // Lancement et pause de la musique d'explosion pour débloquer l'audio
      expAudioEl.play().then(() => {
        expAudioEl.pause();
      }).catch(err => console.warn("Déblocage de l'audio d'explosion échoué:", err));

      // Lancement de toutes les musiques et ambiances déjà chargées en tâche de fond
      for (const [name, { ambient, ambientLoaded, music, musicLoaded }] of this._sounds) {
        if (ambientLoaded && !ambient.isPlaying) {
          ambient.play();
        }
        if (musicLoaded && !music.isPlaying) {
          music.play();
        }
      }

      document.removeEventListener('click',   unlock);
      document.removeEventListener('keydown', unlock);
      document.removeEventListener('touchstart', unlock);
    };
    document.addEventListener('click',      unlock, { once: true });
    document.addEventListener('keydown',    unlock, { once: true });
    document.addEventListener('touchstart', unlock, { once: true });
  }

  // Buffer de bruit blanc généré par code — silencieux à la demande de l'utilisateur
  _makeNoiseBuffer(seconds) {
    const ctx    = this.listener.context;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data   = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = 0;
    return buffer;
  }

  // AnalyserNode natif branché en dérivation sur la sortie d'un THREE.Audio,
  // sans perturber son routage normal vers les haut-parleurs.
  _makeAnalyser(sound) {
    const analyser = this.listener.context.createAnalyser();
    analyser.fftSize = SCOPE_FFT_SIZE;
    sound.getOutput().connect(analyser);
    return { node: analyser, data: new Uint8Array(analyser.fftSize) };
  }

  // ── Contrôle du bruit blanc (piloté par l'Onduloscope) ──────────────────────
  startNoise() {
    if (this.listener.context.state === 'suspended') this.listener.context.resume();
    if (!this.noise.isPlaying) this.noise.play();
  }

  stopNoise() {
    if (this.noise.isPlaying) this.noise.pause();
  }

  setNoiseVolume(target, delta) {
    const current = this.noise.getVolume();
    const next    = current + (target - current) * Math.min(1, delta * 3);
    this.noise.setVolume(Math.max(0, next));
  }

  update(delta, isOnduloscopeActive, isAligned, cycleTime) {
    if (!this.mainTheme) return;

    let targetVol = (isOnduloscopeActive && isAligned) ? 0.0 : 0.85;
    let mainThemeSpeed = (isOnduloscopeActive && isAligned) ? 3.5 : 1.8;

    // Gestion de la musique d'explosion solaire (se lance 11s avant la fin du cycle de 105s, soit à 94s)
    if (cycleTime !== undefined && this.explosionMusicElement) {
      const targetPos = cycleTime - 94.0;

      if (targetPos < 0) {
        // La musique n'a pas encore commencé
        if (!this.explosionMusicElement.paused) {
          this.explosionMusicElement.pause();
        }
        this.explosionMusicElement.currentTime = 0;
      } else {
        // La musique doit jouer (pendant les 11 dernières secondes) et on coupe le thème principal
        targetVol = 0.0;
        mainThemeSpeed = 4.0; // coupe rapidement le thème principal

        if (this.explosionMusicElement.paused) {
          this.explosionMusicElement.play().catch(err => console.warn("Explosion music play blocked:", err));
          this.explosionMusicElement.currentTime = targetPos;
        } else {
          // Resynchronisation si dérive > 0.4s
          if (Math.abs(this.explosionMusicElement.currentTime - targetPos) > 0.4) {
            this.explosionMusicElement.currentTime = targetPos;
          }
        }
      }
    }

    const currentVol = this.mainTheme.getVolume();
    const nextVol = currentVol + (targetVol - currentVol) * Math.min(1, delta * mainThemeSpeed);
    this.mainTheme.setVolume(Math.max(0, nextVol));
  }

  // ── Formes d'onde pour l'oscilloscope ────────────────────────────────────────
  getNoiseWaveform() {
    this._noiseAnalyser.node.getByteTimeDomainData(this._noiseAnalyser.data);
    return this._noiseAnalyser.data;
  }

  hasMusic(bodyName) {
    return this._sounds.has(bodyName);
  }

  getMusicWaveform(bodyName) {
    const entry = this._sounds.get(bodyName);
    if (!entry?.musicAnalyser) return this._silentScope;
    entry.musicAnalyser.node.getByteTimeDomainData(entry.musicAnalyser.data);
    return entry.musicAnalyser.data;
  }

  // Appeler pour chaque planète après la création de son mesh
  attachToMesh(bodyName, mesh) {
    const def    = AUDIO_DEFS[bodyName];
    const params = SPATIAL_PARAMS[bodyName];
    if (!def || !params) return;

    // ── Son d'ambiance (joue en boucle, spatialisation automatique) ──
    const ambient = this._makePositional(params, 0.7, true);
    mesh.add(ambient);

    // ── Signal musical (muet par défaut, activé par l'onduloscope) ──
    const music = this._makePositional(params, 0, true);
    music.setRolloffFactor(params.rolloff * 0.6);  // signal plus large que l'ambiance
    music.setMaxDistance(params.max * 2.5);
    mesh.add(music);

    const musicAnalyser = this._makeAnalyser(music);

    const entry = { ambient, music, ambientLoaded: false, musicLoaded: false, musicAnalyser };
    this._sounds.set(bodyName, entry);

    // Chargement non-bloquant du son d'ambiance
    if (def.ambient) {
      this._load(def.ambient, ambient,
        () => {
          entry.ambientLoaded = true;
          ambient.play();
        },
        () => {
          entry.ambientLoaded = true;
          this.synth.registerAmbient(bodyName, ambient.gain);
        }
      );
    } else {
      entry.ambientLoaded = true;
    }

    // Chargement non-bloquant du signal musical
    if (def.music) {
      this._load(def.music, music,
        () => {
          entry.musicLoaded = true;
          if (this.listener.context.state === 'running') {
            music.play();
          }
        },
        () => {
          entry.musicLoaded = true;
          this.synth.registerInstrument(bodyName, music.gain);
        }
      );
    } else {
      entry.musicLoaded = true;
    }
  }

  // Fade du signal musical d'un astre ciblé (appelé par l'onduloscope chaque frame)
  setMusicTarget(targetName, targetVolume, delta) {
    const FADE_IN  = 1.8;  // vitesse de montée (unités/s)
    const FADE_OUT = 3.5;  // vitesse de descente

    for (const [name, { music, musicLoaded }] of this._sounds) {
      if (!musicLoaded) continue;

      const isTarget = name === targetName;
      const goal     = isTarget ? targetVolume : 0;
      const current  = music.getVolume();
      const speed    = goal > current ? FADE_IN : FADE_OUT;
      const next     = current + (goal - current) * Math.min(1, delta * speed);

      music.setVolume(Math.max(0, next));

      // Si le contexte audio est actif, on s'assure que la musique tourne en continu en tâche de fond
      if (this.listener.context.state === 'running' && !music.isPlaying) {
        music.play();
      }
    }
  }

  // Génère un effet sonore spatialisé de craquement/séisme de croûte terrestre (Web Audio procédural)
  playCrackSound(mesh) {
    const ctx = this.listener.context;
    
    // Créer un son positionnel temporaire dans Three.js
    const pAudio = new THREE.PositionalAudio(this.listener);
    pAudio.setRefDistance(15);
    pAudio.setMaxDistance(220);
    pAudio.setRolloffFactor(1.4);
    mesh.add(pAudio);

    const destGain = pAudio.gain;
    const duration = 2.0 + Math.random() * 0.8;
    const time = ctx.currentTime;

    // 1. Bruit marron de friction rocheuse
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = data[i];
      data[i] *= 3.8;
    }

    const noiseNode = ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // 2. Filtre passe-bas résonant glissant vers l'infra-basse
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, time);
    filter.frequency.exponentialRampToValueAtTime(30, time + duration);
    filter.Q.value = 5.0;

    // 3. Sub-bass pour le séisme physique sourd
    const subOsc = ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(48 + Math.random() * 8, time);
    subOsc.frequency.linearRampToValueAtTime(22, time + duration);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.45, time);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    // Enveloppe de gain principale
    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(0.0, time);
    mainGain.gain.linearRampToValueAtTime(0.55, time + 0.04);
    mainGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    // LFO pour simuler les secousses terrestres (14 Hz)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 14.0;
    lfoGain.gain.value = 35.0;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Connexions
    noiseNode.connect(filter);
    filter.connect(mainGain);
    
    subOsc.connect(subGain);
    subGain.connect(mainGain);
    
    mainGain.connect(destGain);

    // Démarrage
    lfo.start(time);
    noiseNode.start(time);
    subOsc.start(time);

    lfo.stop(time + duration);
    noiseNode.stop(time + duration);
    subOsc.stop(time + duration);

    // Nettoyage automatique
    setTimeout(() => {
      mesh.remove(pAudio);
      pAudio.disconnect();
    }, duration * 1000 + 200);
  }

  _makePositional(params, volume, loop) {
    const s = new THREE.PositionalAudio(this.listener);
    s.setRefDistance(params.ref);
    s.setMaxDistance(params.max);
    s.setRolloffFactor(params.rolloff);
    s.setLoop(loop);
    s.setVolume(volume);
    return s;
  }

  _load(path, sound, onReady, onError) {
    this._loader.load(
      path,
      buffer => { sound.setBuffer(buffer); onReady(); },
      undefined,
      err => { if (onError) onError(); }
    );
  }
}

// ─── Séquenceur & Synthétiseur Web Audio procédural de secours ─────────────────

class WebAudioSynth {
  constructor(context) {
    this.ctx = context;
    this.instruments = new Map();
    this.ambients = new Map();
    this.tempo = 84;
    this.beatDuration = 60 / this.tempo;
    this.step = 0;
    this.timer = null;
    this.nextNoteTime = 0;
  }

  start() {
    // Désactivé à la demande de l'utilisateur pour éviter tout son de synthèse et grésillement
  }

  scheduler() {
    // Désactivé
  }

  registerInstrument(bodyName, gainNode) {
    this.instruments.set(bodyName, gainNode);
  }

  registerAmbient(bodyName, gainNode) {
    this.ambients.set(bodyName, gainNode);
    this._startAmbient(bodyName, gainNode);
  }

  midiToFreq(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  scheduleNotes(step, time) {
    const chordIndex = Math.floor(step / 8) % 4;
    // Progression de G majeur : G - C - G - D
    const chord = [
      [55, 59, 62, 67], // G
      [52, 55, 60, 64], // C
      [55, 59, 62, 67], // G
      [50, 57, 62, 66]  // D
    ][chordIndex];

    for (const [bodyName, gainNode] of this.instruments) {
      if (bodyName === 'Âtrebois') {
        // Banjo plays arpeggio
        if (step % 2 === 0) {
          const noteIndex = (step / 2) % 4;
          const note = chord[noteIndex] + 12;
          this._playBanjo(gainNode, this.midiToFreq(note), time);
        }
      }
      else if (bodyName === 'Cravité') {
        // Flute plays long notes
        if (step % 4 === 0) {
          const noteIndex = (step / 4) % 2;
          const note = chord[noteIndex === 0 ? 0 : 2] + 24;
          this._playFlute(gainNode, this.midiToFreq(note), time);
        }
      }
      else if (bodyName === "L'Intrus") {
        // Whistle plays a high lonely note
        if (step === 2 || step === 10 || step === 18 || step === 26) {
          const note = chord[3] + 24;
          this._playWhistle(gainNode, this.midiToFreq(note), time);
        }
      }
      else if (bodyName === 'Léviathe') {
        // Keyboard Pad plays low notes
        if (step % 8 === 0) {
          this._playPad(gainNode, this.midiToFreq(chord[0] - 12), time);
          this._playPad(gainNode, this.midiToFreq(chord[2]), time);
        }
      }
      else if (bodyName === 'Sablière Rouge' || bodyName === 'Sablière Noire') {
        // Shaker plays on every 8th note
        this._playShaker(gainNode, time);
      }
    }
  }

  _playBanjo(gainNode, freq, time) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(300, time);
    filter.frequency.exponentialRampToValueAtTime(100, time + 0.15);

    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(gainNode);

    osc.start(time);
    osc.stop(time + 0.3);
  }

  _playFlute(gainNode, freq, time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 6.2;
    lfoGain.gain.value = 4.0;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 1.2);

    osc.connect(gain);
    gain.connect(gainNode);

    lfo.start(time);
    osc.start(time);
    lfo.stop(time + 1.3);
    osc.stop(time + 1.3);
  }

  _playWhistle(gainNode, freq, time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    osc.frequency.setValueAtTime(freq * 0.98, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.05);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.18, time + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.9);

    osc.connect(gain);
    gain.connect(gainNode);

    osc.start(time);
    osc.stop(time + 1.0);
  }

  _playShaker(gainNode, time) {
    const bufferSize = this.ctx.sampleRate * 0.06;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 5000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(gainNode);

    noiseNode.start(time);
  }

  _playPad(gainNode, freq, time) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.20, time + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 2.2);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(gainNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + 2.5);
    osc2.stop(time + 2.5);
  }

  _startAmbient(bodyName, gainNode) {
    // Désactivé à la demande de l'utilisateur pour éviter tout bourdonnement de synthèse
  }
}
