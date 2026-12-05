// Motvekts-trebuchet bygget av enkle former, drevet av TrebuchetSim.
//
// Tilstander:
//   cocked    – spent: armen vinsjet ned, steinen ligger i rennen
//   throwing  – utløst: motvekten faller, slyngen pisker (sakte film når banen peker fremover)
//   released  – steinen er sluppet; armen svinger over toppen og pendler ut
//   reloading – armen vinsjes ned igjen og ny stein legges i
//
// Lokale akser: x = sideveis, y = opp, z = bakover (trebuchet-en skyter mot −z).
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { TrebuchetSim } from './trebuchetSim.js';
import { sound } from '../core/audio.js';

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Tynn sylinder (tau) med foten i origo langs +y; strekkes med setRope(). */
function makeRope(material, radius = 0.03) {
  const geo = new THREE.CylinderGeometry(radius, radius, 1, 6);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

function setRope(rope, from, to) {
  const dir = _b.copy(to).sub(from);
  const len = dir.length();
  rope.position.copy(from);
  if (len > 1e-6) rope.quaternion.setFromUnitVectors(Y_AXIS, dir.divideScalar(len));
  rope.scale.set(1, Math.max(len, 1e-4), 1);
}

export class Trebuchet {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../core/physics.js').Physics} physics
   * @param {{ position: THREE.Vector3, facingYaw: number, side: string, woodColor: number, aimLine?: boolean }} opts
   */
  constructor(scene, physics, { position, facingYaw, side, woodColor, aimLine = false }) {
    const c = CONFIG.trebuchet;
    this.side = side;
    this.baseYaw = facingYaw;
    this.aimOffset = 0;
    this.sim = new TrebuchetSim();
    this.state = 'cocked';
    this.simAccum = 0;
    this._resetTimeScale();
    this.autoReleaseAt = null;
    this.onAutoRelease = null;

    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.rotation.y = facingYaw;
    scene.add(this.group);

    const mats = {
      wood: new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.85 }),
      iron: new THREE.MeshStandardMaterial({ color: c.ironColor, roughness: 0.6, metalness: 0.3 }),
      weight: new THREE.MeshStandardMaterial({ color: c.counterweightColor, roughness: 0.95 }),
      rope: new THREE.MeshStandardMaterial({ color: c.ropeColor, roughness: 1 }),
      pouch: new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 }),
    };
    this._buildFrame(mats);
    this._buildMovingParts(mats);

    if (aimLine) {
      this.aimLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.02, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
      );
      this.aimLine.position.set(0, 0.04, -15);
      this.group.add(this.aimLine);
    }

    // Statisk treffboks rundt rammen (armen og slyngen er ikke med) – brukes for direkte treff.
    const q = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, facingYaw);
    physics.addFixedBox(
      [1.3, c.pivotHeight / 2, 2.6],
      new THREE.Vector3(position.x, position.y + c.pivotHeight / 2, position.z),
      { type: 'trebuchet', side },
      { quaternion: { x: q.x, y: q.y, z: q.z, w: q.w } },
    );

    this._applyPose();
  }

  // ------------------------------------------------------------ Modell

  _add(geo, mat, x, y, z, parent = this.group) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /** Stag mellom to punkter (lokale koordinater). */
  _beam(mat, from, to, thickness) {
    const len = from.distanceTo(to);
    const m = this._add(new THREE.BoxGeometry(thickness, len, thickness), mat, 0, 0, 0);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y_AXIS, _a.copy(to).sub(from).normalize());
    return m;
  }

  _buildFrame(m) {
    const c = CONFIG.trebuchet;
    const H = c.pivotHeight;
    const side = 1.1;     // halv bredde mellom sidene i rammen
    const front = -2.6;   // understellet strekker seg fra front …
    const rear = 6.2;     // … til bak (der vinsjen står)

    // Understell: to langsviller og tverrsviller i endene
    for (const sx of [-1, 1]) {
      this._add(new THREE.BoxGeometry(0.3, 0.3, rear - front), m.wood, sx * side, 0.15, (front + rear) / 2);
    }
    for (const z of [front + 0.2, rear - 0.2]) {
      this._add(new THREE.BoxGeometry(side * 2 + 0.3, 0.25, 0.3), m.wood, 0, 0.15, z);
    }

    // Tårn: loddrett stolpe og to skråstag på hver side (som en A-ramme)
    for (const sx of [-1, 1]) {
      const x = sx * side;
      this._beam(m.wood, new THREE.Vector3(x, 0.3, 0), new THREE.Vector3(x, H + 0.15, 0), 0.28);
      this._beam(m.wood, new THREE.Vector3(x, 0.3, -2.4), new THREE.Vector3(x, H - 0.4, -0.05), 0.22);
      this._beam(m.wood, new THREE.Vector3(x, 0.3, 2.4), new THREE.Vector3(x, H - 0.4, 0.05), 0.22);
    }
    // Tverrbjelke mellom tårnene (under motvektens svingbane)
    this._add(new THREE.BoxGeometry(side * 2, 0.22, 0.22), m.wood, 0, 0.3 + 0.11, 0);

    // Aksel
    const axle = new THREE.CylinderGeometry(0.13, 0.13, side * 2 + 0.5, 12);
    axle.rotateZ(Math.PI / 2);
    this._add(axle, m.iron, 0, H, 0);

    // Renne (glidebane) som steinen ligger i før kastet
    this._add(new THREE.BoxGeometry(0.9, 0.04, 6.4), m.wood, 0, 0.02, 2.4);
    for (const sx of [-1, 1]) this._add(new THREE.BoxGeometry(0.08, 0.16, 6.4), m.wood, sx * 0.55, 0.08, 2.4);

    // Vinsj bak
    this.winchPos = new THREE.Vector3(0, 0.75, rear - 0.5);
    const drum = new THREE.CylinderGeometry(0.3, 0.3, 1.5, 14);
    drum.rotateZ(Math.PI / 2);
    this._add(drum, m.wood, 0, this.winchPos.y, this.winchPos.z);
    for (const sx of [-1, 1]) {
      this._add(new THREE.BoxGeometry(0.2, 0.6, 0.3), m.wood, sx * 0.85, 0.6, this.winchPos.z);
      const wheel = new THREE.CylinderGeometry(0.55, 0.55, 0.08, 16);
      wheel.rotateZ(Math.PI / 2);
      this._add(wheel, m.wood, sx * 0.98, this.winchPos.y, this.winchPos.z);
    }
  }

  _buildMovingParts(m) {
    const c = CONFIG.trebuchet;
    const L = c.armLength;
    const S = c.armShortLength;

    // Arm (dreier om akselen)
    this.armPivot = new THREE.Group();
    this.armPivot.position.set(0, c.pivotHeight, 0);
    this.group.add(this.armPivot);
    this._add(new THREE.BoxGeometry(0.3, 0.32, L + S), m.wood, 0, 0, (L - S) / 2, this.armPivot);
    this._add(new THREE.BoxGeometry(0.12, 0.12, 0.3), m.iron, 0, 0.18, L - 0.1, this.armPivot); // krok

    // Motvekt: kasse som henger i et hengsel på den korte enden
    this.cwHinge = new THREE.Group();
    this.group.add(this.cwHinge);
    const hang = c.counterweightHangLength;
    for (const sx of [-1, 1]) {
      this._add(new THREE.BoxGeometry(0.08, 0.08, hang - 0.4), m.iron, sx * 0.55, 0, (hang - 0.4) / 2, this.cwHinge);
    }
    // Kassa: x = bredde, z = langs opphenget, y = tykkelse
    this._add(new THREE.BoxGeometry(1.45, 1.2, 1.1), m.weight, 0, 0, hang, this.cwHinge);

    // Slynge: tau fra armtuppen til pungen, med stein
    this.slingRope = makeRope(m.rope);
    this.group.add(this.slingRope);
    this.pouch = this._add(new THREE.SphereGeometry(c.pouchRadius, 10, 8), m.pouch, 0, 0, 0);
    this.stone = this._add(
      new THREE.SphereGeometry(CONFIG.stone.radius, 20, 14),
      new THREE.MeshStandardMaterial({ color: CONFIG.stone.color, roughness: 0.9 }),
      0, 0, 0,
    );

    // Vinsjtau som holder armen nede mens den er spent
    this.winchRope = makeRope(m.rope, 0.035);
    this.group.add(this.winchRope);
  }

  _applyPose() {
    const s = this.sim;
    const [th, ps] = s.q;
    this.armPivot.rotation.x = -th;
    const [sz, sy] = s.shortEndPos();
    this.cwHinge.position.set(0, sy, sz);
    this.cwHinge.rotation.x = -ps;

    const [tz, ty] = s.tipPos();
    const [ez, ey] = s.endPos();
    const tip = new THREE.Vector3(0, ty, tz);
    const end = new THREE.Vector3(0, ey, ez);
    setRope(this.slingRope, tip, end);
    this.pouch.position.copy(end);
    this.stone.position.copy(end);
    this.stone.visible = s.loaded;

    const holding = this.state === 'cocked' || this.state === 'reloading';
    this.winchRope.visible = holding;
    if (holding) setRope(this.winchRope, this.winchPos, tip);
  }

  // ------------------------------------------------------------ Styring

  get position() {
    return this.group.position;
  }

  get canTrigger() {
    return this.state === 'cocked';
  }

  get canRelease() {
    return this.state === 'throwing';
  }

  setAimOffset(rad) {
    this.aimOffset = rad;
    this.group.rotation.y = this.baseYaw + rad;
  }

  setAimLineVisible(v) {
    if (this.aimLine) this.aimLine.visible = v;
  }

  /** Vinsj armen ned og legg i ny stein (gjør ingenting hvis den allerede er spent). */
  prepare() {
    this.autoReleaseAt = null;
    this.onAutoRelease = null;
    if (this.state === 'cocked' || this.state === 'reloading') return;
    this.state = 'reloading';
    this.reloadT = 0;
    this.reloadFrom = this.sim.q.slice();
    const to = TrebuchetSim.cockedPose();
    // Korteste vei for hver vinkel (slyngen kan ha snurret flere runder)
    this.reloadTo = to.map((a, i) => this.reloadFrom[i] + wrapAngle(a - this.reloadFrom[i]));
    this.sim.v = [0, 0, 0];
    this.sim.loaded = true;
    this.winchSound = this._play('winch');
  }

  /** Spill en lyd fra trebuchet-ens aksel. */
  _play(name, volume = 1) {
    const p = this.group.position;
    return sound.play(name, { position: { x: p.x, y: p.y + CONFIG.trebuchet.pivotHeight, z: p.z }, volume });
  }

  /** Utløs motvekten. */
  trigger() {
    if (this.state !== 'cocked') return;
    this.sim.cock();
    this.state = 'throwing';
    this.simAccum = 0;
    this._resetTimeScale();
    this.slingSounded = false;
    this._play('release');
  }

  _resetTimeScale() {
    this.timeScale = 1;       // nåværende fart på simuleringen (1 = sanntid)
    this.slowActive = false;  // er vi i sakte film?
    this.landPrev = null;     // forrige landingsavstand på flat bakke
    this.landRate = 0;        // hvor fort landingspunktet flytter seg (m per simulert sekund)
  }

  /** Utløs og slipp automatisk ved simulert tid releaseTime (brukes av fienden). */
  autoFire(releaseTime, onRelease) {
    this.trigger();
    this.autoReleaseAt = releaseTime;
    this.onAutoRelease = onRelease;
  }

  /** Steinens posisjon og fart i verden hvis slyngen slippes akkurat nå (uten å slippe). */
  previewLaunch() {
    const [z, y] = this.sim.endPos();
    const [vz, vy] = this.sim.endVel();
    this.group.updateMatrixWorld(true);
    return {
      position: this.group.localToWorld(new THREE.Vector3(0, y, z)),
      velocity: new THREE.Vector3(0, vy, vz).applyQuaternion(this.group.quaternion),
    };
  }

  /** Slipp slyngen fra kroken nå. Returnerer steinens posisjon og fart i verden. */
  release() {
    const launch = this.previewLaunch();
    this.sim.release();
    this.state = 'released';
    this.autoReleaseAt = null;
    this._play('armCreak');
    return launch;
  }

  /** Steinens utgangsvinkel og fart hvis du slipper akkurat nå (null hvis det ikke gir mening). */
  liveShot() {
    if (this.state !== 'throwing' || this.sim.contact) return null;
    const [vz, vy] = this.sim.endVel();
    const forward = -vz;
    if (forward <= 0) return null;
    return {
      elevation: (Math.atan2(vy, forward) * 180) / Math.PI,
      speed: Math.hypot(vz, vy),
    };
  }

  update(dt) {
    const c = CONFIG.trebuchet;
    if (this.state === 'reloading') {
      this.reloadT += dt;
      const k = Math.min(1, this.reloadT / c.reloadTime);
      const e = k * k * (3 - 2 * k);
      this.sim.q = this.reloadFrom.map((a, i) => a + (this.reloadTo[i] - a) * e);
      if (k >= 1) {
        this.sim.cock();
        this.state = 'cocked';
        this.winchSound?.stop(0.3); // vinsjelyden er lengre enn selve vinsjingen
      }
    } else if (this.state === 'throwing' || this.state === 'released') {
      this._simulate(dt);
    }
    this._applyPose();
  }

  /** Hvor langt foran akselen steinen ville landet på flat bakke hvis den ble sluppet nå. */
  _flatLanding() {
    const [z, y] = this.sim.endPos();
    const [vz, vy] = this.sim.endVel();
    const g = CONFIG.physics.gravity;
    const t = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y))) / g;
    return -(z + vz * t);
  }

  /**
   * Sakte film fra banen peker fremover til slyngen slippes. Farten tilpasses
   * så landingspunktet aldri farer fortere enn markerMaxSpeed over bakken.
   */
  _updateTimeScale(dt) {
    const c = CONFIG.trebuchet;
    let target = 1;
    if (this.liveShot()) {
      target = c.throwTimeScale;
      if (this.landRate > 0) {
        target = Math.min(target, Math.max(c.minTimeScale, c.markerMaxSpeed / this.landRate));
      }
    }
    if (target < 1 && !this.slowActive) this.timeScale = target; // brems med en gang banen dukker opp
    else this.timeScale += (target - this.timeScale) * Math.min(1, dt * (target < this.timeScale ? 25 : 6));
    this.slowActive = target < 1;
  }

  _simulate(dt) {
    const c = CONFIG.trebuchet;
    this._updateTimeScale(dt);
    this.simAccum += dt * this.timeScale;
    const simStart = this.sim.time;

    let steps = 0;
    while (this.simAccum >= c.simStep && steps < 2000) {
      this.sim.step(c.simStep);
      this.simAccum -= c.simStep;
      steps++;
      if (this.state === 'throwing' && this.autoReleaseAt !== null && this.sim.time >= this.autoReleaseAt) {
        const cb = this.onAutoRelease;
        this.onAutoRelease = null;
        const launch = this.release();
        cb?.(launch);
      }
    }
    if (this.simAccum > c.simStep) this.simAccum = 0; // henger vi etter, hopper vi over resten

    // Mål hvor fort landingspunktet flytter seg (brukes til farten i neste bilde).
    if (this.state === 'throwing' && !this.sim.contact) {
      const land = this._flatLanding();
      const simDt = this.sim.time - simStart;
      if (this.landPrev !== null && simDt > 0) this.landRate = Math.abs(land - this.landPrev) / simDt;
      this.landPrev = land;
    } else {
      this.landPrev = null;
    }

    // Svisj når steinen letter fra rennen og slyngen begynner å piske rundt.
    if (!this.sim.contact && !this.slingSounded) {
      this.slingSounded = true;
      this._play('sling');
    }

    // Ble steinen aldri sluppet: spenn på nytt.
    if (this.state === 'throwing' && this.sim.time > c.autoRecockTime) this.prepare();
  }
}
