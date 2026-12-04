// Trebuchet bygget av enkle former. Armen roterer rundt x-aksen.
//
// Vinkelkonvensjon («armvinkel» φ, i grader):
//   0°  = langarmen peker rett bakover (vannrett)
//   90° = langarmen peker rett opp
//   180°= langarmen peker rett fremover
// Tuppens fartsretning er vinkelrett på armen, så steinen slippes med
// elevasjon = 90° − φ. Lav φ gir bratt kast, høy φ gir flatt kast.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const DEG = Math.PI / 180;

export class Trebuchet {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../core/physics.js').Physics} physics
   * @param {{ position: THREE.Vector3, facingYaw: number, side: 'player'|'enemy', woodColor: number, aimLine?: boolean }} opts
   */
  constructor(scene, physics, { position, facingYaw, side, woodColor, aimLine = false }) {
    const c = CONFIG.trebuchet;
    this.side = side;
    this.baseYaw = facingYaw;
    this.aimOffset = 0;
    this.angle = c.armMinAngle;
    this.state = 'hold';
    this.swingTime = 0;

    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.rotation.y = facingYaw;
    scene.add(this.group);

    const wood = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.85 });
    const iron = new THREE.MeshStandardMaterial({ color: c.ironColor, roughness: 0.6, metalness: 0.3 });
    const add = (geo, mat, x, y, z, parent = this.group) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const h = c.pivotHeight;
    const baseW = 2.0;
    const baseLen = 3.6;
    const baseY = 0.6;

    // Understell: to langbjelker og to tverrbjelker
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.3, baseLen), wood, (sx * baseW) / 2, baseY, 0);
    for (const sz of [-1, 1]) add(new THREE.BoxGeometry(baseW + 0.3, 0.25, 0.3), wood, 0, baseY, sz * (baseLen / 2 - 0.2));

    // Hjul
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.2, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) add(wheelGeo, iron, sx * (baseW / 2 + 0.25), 0.45, sz * (baseLen / 2 - 0.5));
    }

    // A-rammer: to skrå stolper på hver side som møtes ved akselen
    const postBottomY = baseY + 0.15;
    const postSpread = 1.1;
    const postLen = Math.hypot(h - postBottomY, postSpread);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = add(
          new THREE.BoxGeometry(0.22, postLen, 0.22), wood,
          (sx * baseW) / 2, (h + postBottomY) / 2, (sz * postSpread) / 2,
        );
        post.rotation.x = Math.atan2(-sz * postSpread, h - postBottomY);
      }
    }

    // Aksel
    const axle = new THREE.CylinderGeometry(0.12, 0.12, baseW + 0.4, 12);
    axle.rotateZ(Math.PI / 2);
    add(axle, iron, 0, h, 0);

    // Arm (roterer), motvekt og slyngetupp
    this.armPivot = new THREE.Group();
    this.armPivot.position.set(0, h, 0);
    this.group.add(this.armPivot);
    const L = c.armLength;
    const S = c.armShortLength;
    add(new THREE.BoxGeometry(0.22, 0.22, L + S), wood, 0, 0, (L - S) / 2, this.armPivot);
    add(new THREE.BoxGeometry(0.9, 0.9, 0.9), iron, 0, -0.35, -S, this.armPivot);
    this.tip = new THREE.Object3D();
    this.tip.position.set(0, 0, L);
    this.armPivot.add(this.tip);

    // Steinen som ligger i slyngen før slipp (kun visuell)
    this.slingStone = new THREE.Mesh(
      new THREE.SphereGeometry(CONFIG.stone.radius, 20, 14),
      new THREE.MeshStandardMaterial({ color: CONFIG.stone.color, roughness: 0.9 }),
    );
    this.slingStone.castShadow = true;
    this.tip.add(this.slingStone);

    // Siktelinje på bakken
    if (aimLine) {
      this.aimLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.02, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
      );
      this.aimLine.position.set(0, 0.04, -14);
      this.group.add(this.aimLine);
    }

    // Statisk treffboks rundt rammen (armen er ikke med) – brukes for direkte treff.
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), facingYaw);
    physics.addFixedBox(
      [baseW / 2 + 0.35, h / 2, baseLen / 2],
      new THREE.Vector3(position.x, position.y + h / 2, position.z),
      { type: 'trebuchet', side },
      { quaternion: { x: q.x, y: q.y, z: q.z, w: q.w } },
    );

    this._applyArm();
  }

  get position() {
    return this.group.position;
  }

  /** Elevasjonsvinkelen steinen ville fått ved nåværende armvinkel. */
  get launchElevation() {
    return 90 - this.angle;
  }

  get canFire() {
    return this.state === 'swing';
  }

  setAimOffset(rad) {
    this.aimOffset = rad;
    this.group.rotation.y = this.baseYaw + rad;
  }

  setAimLineVisible(v) {
    if (this.aimLine) this.aimLine.visible = v;
  }

  /** Trekk armen tilbake, legg i ny stein, og start svingingen (eller vent). */
  prepare(startSwinging) {
    const c = CONFIG.trebuchet;
    this.slingStone.visible = true;
    this.afterReload = startSwinging ? 'swing' : 'hold';
    this.reloadSpeed = Math.max(1, (this.angle - c.armMinAngle) / c.reloadTime);
    this.state = 'reload';
  }

  /** Svinger armen automatisk opp til phi og kaller onRelease der (brukes av fienden). */
  autoFire(phi, onRelease) {
    this.autoTarget = phi;
    this.onAutoRelease = onRelease;
    this.state = 'auto';
  }

  /**
   * Regner ut startposisjon og -fart for steinen ved armvinkel phi,
   * uten å endre armens synlige posisjon.
   */
  getLaunch(phi, speed) {
    const prev = this.armPivot.rotation.x;
    this.armPivot.rotation.x = -phi * DEG;
    this.group.updateMatrixWorld(true);
    const position = this.tip.getWorldPosition(new THREE.Vector3());
    this.armPivot.rotation.x = prev;
    this.group.updateMatrixWorld(true);
    const velocity = new THREE.Vector3(0, Math.cos(phi * DEG), -Math.sin(phi * DEG))
      .applyQuaternion(this.group.quaternion)
      .multiplyScalar(speed);
    return { position, velocity };
  }

  /** Slipp steinen ved armvinkel phi. Returnerer startposisjon og -fart. */
  release(phi, speed) {
    this.angle = phi;
    this._applyArm();
    const launch = this.getLaunch(phi, speed);
    this.slingStone.visible = false;
    this.state = 'follow';
    return launch;
  }

  update(dt) {
    const c = CONFIG.trebuchet;
    switch (this.state) {
      case 'reload':
        this.angle -= this.reloadSpeed * dt;
        if (this.angle <= c.armMinAngle) {
          this.angle = c.armMinAngle;
          this.state = this.afterReload;
          this.swingTime = 0;
        }
        break;
      case 'swing': {
        // Pendel mellom min og maks vinkel, starter i bakerste stilling.
        this.swingTime += dt;
        const mid = (c.armMinAngle + c.armMaxAngle) / 2;
        const amp = (c.armMaxAngle - c.armMinAngle) / 2;
        this.angle = mid - amp * Math.cos(2 * Math.PI * CONFIG.player.armSwingSpeed * this.swingTime);
        break;
      }
      case 'auto':
        this.angle += CONFIG.enemy.armSpeed * dt;
        if (this.angle >= this.autoTarget) {
          this.angle = this.autoTarget;
          const cb = this.onAutoRelease;
          this.onAutoRelease = null;
          cb?.();
        }
        break;
      case 'follow':
        this.angle = Math.min(c.followThroughAngle, this.angle + c.followThroughSpeed * dt);
        break;
    }
    this._applyArm();
  }

  _applyArm() {
    this.armPivot.rotation.x = -this.angle * DEG;
  }
}
