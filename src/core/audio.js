// Lydeffekter med Web Audio: lydene lastes én gang, spilles med 3D-plassering
// (svakere langt unna, panorert venstre/høyre) og «lytteren» følger kameraet.
// Mobilnettlesere slipper ikke ut lyd før brukeren har trykket på skjermen,
// så lydmotoren låses opp ved første trykk. Uten nettleser (Node-tester) er alt stille.
import { CONFIG } from '../config.js';

const FILES = {
  winch: new URL('../sounds/01_vinsj.mp3', import.meta.url).href,
  release: new URL('../sounds/02_utlosning.mp3', import.meta.url).href,
  sling: new URL('../sounds/03_slynge.mp3', import.meta.url).href,
  whoosh: new URL('../sounds/04_stein_sus.mp3', import.meta.url).href,
  hitWall: new URL('../sounds/05_treff_mur.mp3', import.meta.url).href,
  collapse: new URL('../sounds/06_blokker_raser.mp3', import.meta.url).href,
  hitGround: new URL('../sounds/07_bom_bakke.mp3', import.meta.url).href,
  armCreak: new URL('../sounds/08_arm_pendel.mp3', import.meta.url).href,
};

/** En lyd som spilles. stop() toner den ut; setVolume/setPosition kan endres underveis. */
class Voice {
  constructor(ctx, source, gain, panner, baseVolume) {
    this.ctx = ctx;
    this.source = source;
    this.gain = gain;
    this.panner = panner;
    this.baseVolume = baseVolume;
    this.stopped = false;
    source.onended = () => { this.stopped = true; };
  }

  setVolume(v) {
    if (this.stopped) return;
    this.gain.gain.setTargetAtTime(this.baseVolume * v, this.ctx.currentTime, 0.05);
  }

  setPosition(p) {
    if (this.panner && !this.stopped) setXYZ(this.panner, 'position', p.x, p.y, p.z, this.ctx.currentTime);
  }

  stop(fade = 0.1) {
    if (this.stopped) return;
    this.stopped = true;
    const t = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(this.gain.gain.value, t);
    this.gain.gain.linearRampToValueAtTime(0, t + fade);
    this.source.stop(t + fade + 0.02);
  }
}

/** Sett posisjon/retning på en PannerNode eller AudioListener (eldre Safari mangler positionX osv.). */
function setXYZ(node, kind, x, y, z, t) {
  if (node[kind + 'X']) {
    node[kind + 'X'].setValueAtTime(x, t);
    node[kind + 'Y'].setValueAtTime(y, t);
    node[kind + 'Z'].setValueAtTime(z, t);
  } else if (kind === 'position') {
    node.setPosition(x, y, z);
  }
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
  }

  /** Start lydmotoren og last inn lydene (kalles én gang ved oppstart i nettleseren). */
  init() {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!CONFIG.audio.enabled || !AC || this.ctx) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = CONFIG.audio.masterVolume;
    this.master.connect(this.ctx.destination);

    for (const [name, url] of Object.entries(FILES)) {
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => this.ctx.decodeAudioData(data))
        .then((buf) => this.buffers.set(name, buf))
        .catch((err) => console.warn(`Kunne ikke laste lyden ${name}:`, err));
    }

    // Låses opp (og vekkes igjen etter f.eks. en telefonsamtale) ved trykk.
    const resume = () => { if (this.ctx.state !== 'running') this.ctx.resume(); };
    for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, resume, true);
  }

  /**
   * Spill en lyd. Returnerer en Voice (eller null hvis lyden ikke er klar).
   * @param {keyof FILES} name
   * @param {{ position?: {x,y,z}, volume?: number, loop?: boolean, loopStart?: number, loopEnd?: number }} opts
   *   position = null gir en lyd uten avstand (rett i ørene).
   */
  play(name, { position = null, volume = 1, loop = false, loopStart = 0, loopEnd = 0 } = {}) {
    const buffer = this.buffers.get(name);
    if (!this.ctx || !buffer || this.ctx.state !== 'running') return null;
    const ctx = this.ctx;
    const a = CONFIG.audio;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    if (loop) {
      source.loopStart = loopStart;
      source.loopEnd = loopEnd || buffer.duration;
    }
    const baseVolume = a.volumes[name] ?? 1;
    const gain = ctx.createGain();
    gain.gain.value = baseVolume * volume;
    source.connect(gain);

    let panner = null;
    if (position) {
      panner = ctx.createPanner();
      panner.panningModel = 'equalpower'; // billig nok for mobil
      panner.distanceModel = 'inverse';
      panner.refDistance = a.refDistance;
      panner.rolloffFactor = a.rolloff;
      setXYZ(panner, 'position', position.x, position.y, position.z, ctx.currentTime);
      gain.connect(panner);
      panner.connect(this.master);
    } else {
      gain.connect(this.master);
    }
    source.start();
    return new Voice(ctx, source, gain, panner, baseVolume);
  }

  /** Flytt «ørene» til kameraet (kalles hvert bilde). */
  updateListener(camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const p = camera.position;
    const e = camera.matrixWorld.elements; // kolonne 2 = bakover, kolonne 1 = opp
    const t = this.ctx.currentTime;
    setXYZ(l, 'position', p.x, p.y, p.z, t);
    if (l.forwardX) {
      l.forwardX.setValueAtTime(-e[8], t);
      l.forwardY.setValueAtTime(-e[9], t);
      l.forwardZ.setValueAtTime(-e[10], t);
      l.upX.setValueAtTime(e[4], t);
      l.upY.setValueAtTime(e[5], t);
      l.upZ.setValueAtTime(e[6], t);
    } else {
      l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
  }
}

/** Felles lydmotor for hele spillet. */
export const sound = new SoundEngine();
