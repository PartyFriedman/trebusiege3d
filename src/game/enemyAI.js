// Fiendens sikting: kjører den samme trebuchet-simuleringen på forhånd,
// finner slipp-tidspunktet som gir en bane som treffer deg, og legger på
// tilfeldig feil i timingen og sideveis. Feilen krymper litt for hver runde.
import { CONFIG } from '../config.js';
import { TrebuchetSim } from './trebuchetSim.js';

const DEG = Math.PI / 180;

/** Omtrent normalfordelt tall med standardavvik 1. */
function randn() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/**
 * Simulerer et kast fra spent stilling og returnerer slipp-tidspunktene der
 * banen treffer avstanden dist (i høyden dy over trebuchet-ens fot).
 * crossings[0] gir høy bue, den siste gir flat bane. best = lengste kast.
 */
export function findReleaseTimes(dist, dy, maxTime = 3) {
  const g = CONFIG.physics.gravity;
  const step = CONFIG.trebuchet.simStep;
  const sim = new TrebuchetSim();
  const crossings = [];
  let best = { time: 0, range: -Infinity };
  let prevErr = null;
  while (sim.time < maxTime && crossings.length < 2) {
    sim.step(step);
    if (sim.contact) { prevErr = null; continue; }
    const [z, y] = sim.endPos();
    const [vz, vy] = sim.endVel();
    const forward = -vz;
    const disc = vy * vy + 2 * g * (y - dy);
    if (forward <= 0 || disc < 0) { prevErr = null; continue; }
    const range = -z + forward * ((vy + Math.sqrt(disc)) / g);
    if (range > best.range) best = { time: sim.time, range };
    const err = range - dist;
    if (prevErr !== null && Math.sign(err) !== Math.sign(prevErr)) crossings.push(sim.time);
    prevErr = err;
  }
  return { crossings, best };
}

export class EnemyAI {
  constructor(enemyTreb, playerTreb) {
    this.treb = enemyTreb;
    this.target = playerTreb;
    this.turn = 0;
  }

  /** Returnerer { releaseTime, aimOffset } – slipp-tidspunkt (s etter utløsning) og sikteretning (rad). */
  planShot() {
    const e = CONFIG.enemy;
    const origin = this.treb.position;
    const target = this.target.position.clone();
    target.y += e.targetHeight;
    const dx = target.x - origin.x;
    const dz = target.z - origin.z;
    // Slyngen svinger i trebuchet-ens eget plan, som går gjennom foten, så retningen er eksakt.
    let aimOffset = wrapAngle(Math.atan2(-dx, -dz) - this.treb.baseYaw);

    const { crossings, best } = findReleaseTimes(Math.hypot(dx, dz), target.y - origin.y);
    let releaseTime;
    if (crossings.length === 0) releaseTime = best.time; // utenfor rekkevidde: kast så langt som mulig
    else releaseTime = e.useHighArc ? crossings[0] : crossings[crossings.length - 1];

    const factor = Math.max(e.minSpreadFactor, Math.pow(1 - e.accuracyGain, this.turn));
    releaseTime += randn() * e.releaseTimeSpread * factor;
    aimOffset += randn() * e.yawSpread * factor * DEG;
    this.turn++;
    return { releaseTime, aimOffset };
  }
}
