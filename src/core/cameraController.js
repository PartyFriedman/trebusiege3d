// Kamerastyring med myke overganger. Hver «modus» regner ut ønsket posisjon og
// blikkpunkt; kameraet glir dit med eksponentiell utjevning.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const UP = new THREE.Vector3(0, 1, 0);
const DEG = Math.PI / 180;

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.pos = camera.position.clone();
    this.target = new THREE.Vector3();
    this.desPos = new THREE.Vector3();
    this.desTarget = new THREE.Vector3();
    this.mode = null;
  }

  setMode(mode) {
    this.mode = mode;
  }

  /** Hopp rett til ønsket posisjon (brukes ved oppstart). */
  snap() {
    if (!this.mode) return;
    this.mode.compute(this.desPos, this.desTarget);
    this.pos.copy(this.desPos);
    this.target.copy(this.desTarget);
    this._apply();
  }

  update(dt) {
    if (!this.mode) return;
    this.mode.compute(this.desPos, this.desTarget);
    this.pos.lerp(this.desPos, 1 - Math.exp(-this.mode.posSpeed * dt));
    this.target.lerp(this.desTarget, 1 - Math.exp(-this.mode.lookSpeed * dt));
    this._apply();
  }

  _apply() {
    this.pos.y = Math.max(this.pos.y, CONFIG.camera.minHeight);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.target);
  }

  // ------------------------------------------------------------ Moduser

  /** Bak trebuchet-en, dreier med siktingen. */
  behindTrebuchet(treb, speed) {
    const c = CONFIG.camera;
    const off = new THREE.Vector3(...c.playerOffset);
    const look = new THREE.Vector3(...c.playerLookAt);
    return {
      posSpeed: speed,
      lookSpeed: speed,
      compute: (p, t) => {
        const yaw = c.rotateWithAim ? treb.aimOffset : 0;
        p.copy(off).applyAxisAngle(UP, treb.baseYaw + yaw).add(treb.position);
        t.copy(look).applyAxisAngle(UP, treb.baseYaw + yaw).add(treb.position);
      },
    };
  }

  /** Sideprofil av trebuchet-en under kastet, så hele slyngebanen synes (målet til høyre). */
  throwView(treb) {
    const c = CONFIG.camera;
    const off = new THREE.Vector3(...c.throwViewOffset);
    const look = new THREE.Vector3(...c.throwViewLookAt);
    return {
      posSpeed: c.throwViewSpeed,
      lookSpeed: c.throwViewSpeed,
      compute: (p, t) => {
        const yaw = treb.baseYaw + treb.aimOffset;
        p.copy(off).applyAxisAngle(UP, yaw).add(treb.position);
        t.copy(look).applyAxisAngle(UP, yaw).add(treb.position);
      },
    };
  }

  /** Følger steinen bakfra i banen. */
  followStone(stone) {
    const c = CONFIG.camera;
    const dir = new THREE.Vector3();
    return {
      posSpeed: c.followSpeed,
      lookSpeed: c.followLookSpeed,
      compute: (p, t) => {
        const pos = stone.position;
        const vel = stone.velocity;
        dir.set(vel.x, 0, vel.z);
        if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
        dir.normalize();
        p.copy(pos).addScaledVector(dir, -c.followDistance);
        p.y += c.followHeight;
        t.copy(pos).addScaledVector(vel, c.followLookAhead);
      },
    };
  }

  /** Viser treffpunktet på skrå fra skytterens side. towardShooter = horisontal retning. */
  watchImpact(point, towardShooter) {
    const c = CONFIG.camera;
    const dir = towardShooter.clone().setY(0).normalize().applyAxisAngle(UP, c.watchAngle * DEG);
    const camPos = point.clone().addScaledVector(dir, c.watchDistance);
    camPos.y = point.y + c.watchHeight;
    const look = point.clone();
    return {
      posSpeed: c.watchSpeed,
      lookSpeed: c.watchSpeed * 1.5,
      compute: (p, t) => {
        p.copy(camPos);
        t.copy(look);
      },
    };
  }

  /**
   * Står fast ved spillerens side (offset fra trebuchet-en) og ser mot det
   * getTarget() returnerer. Brukes i fiendens tur.
   */
  playerSideView(playerTreb, getTarget, offset = CONFIG.camera.enemyViewOffset, posSpeed = CONFIG.camera.returnSpeed) {
    const c = CONFIG.camera;
    const camPos = new THREE.Vector3(...offset).add(playerTreb.position);
    return {
      posSpeed,
      lookSpeed: c.enemyViewLookSpeed,
      compute: (p, t) => {
        p.copy(camPos);
        t.copy(getTarget());
      },
    };
  }
}
