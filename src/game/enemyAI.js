// Fiendens sikting: regner ut riktig kastevinkel med ballistikk,
// og legger på tilfeldig feil som krymper litt for hver runde.
import { CONFIG } from '../config.js';

const DEG = Math.PI / 180;

/** Omtrent normalfordelt tall med standardavvik 1. */
function randn() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export class EnemyAI {
  constructor(enemyTreb, playerTreb) {
    this.treb = enemyTreb;
    this.target = playerTreb;
    this.turn = 0;
  }

  /** Returnerer { phi, aimOffset } – armvinkel (grader) og sikteretning (radianer). */
  planShot() {
    const e = CONFIG.enemy;
    const t = CONFIG.trebuchet;
    const g = CONFIG.physics.gravity;
    const v = e.launchSpeed;
    const target = this.target.position.clone();
    target.y += e.targetHeight;

    // Startpunktet avhenger av vinkelen, så vi itererer noen ganger.
    let phi = 45;
    let offset = 0;
    for (let i = 0; i < 4; i++) {
      this.treb.setAimOffset(offset);
      const { position } = this.treb.getLaunch(phi, v);
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const dy = target.y - position.y;
      const dist = Math.hypot(dx, dz);
      offset = wrapAngle(Math.atan2(-dx, -dz) - this.treb.baseYaw);

      const v2 = v * v;
      const disc = v2 * v2 - g * (g * dist * dist + 2 * dy * v2);
      const theta = disc < 0
        ? Math.PI / 4 // utenfor rekkevidde: kast så langt som mulig
        : Math.atan((v2 + (e.useHighArc ? 1 : -1) * Math.sqrt(disc)) / (g * dist));
      phi = 90 - theta / DEG;
    }

    // Tilfeldig feil, som blir mindre for hver runde.
    const factor = Math.max(e.minSpreadFactor, Math.pow(1 - e.accuracyGain, this.turn));
    phi += randn() * e.angleSpread * factor;
    offset += randn() * e.yawSpread * factor * DEG;
    phi = Math.min(t.armMaxAngle, Math.max(t.armMinAngle, phi));
    this.turn++;

    return { phi, aimOffset: offset };
  }
}
