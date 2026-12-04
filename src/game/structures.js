// Byggverk av fysikkbokser: borgen og spillerens stormvegg på hjul.
// Murene legges i forbant (annenhver rad forskjøvet en halv blokk),
// så de raser mer naturlig enn rene søyler.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const GAP = 0.02; // liten fuge mellom blokkene, både visuelt og i fysikken (sideveis)

/** Én fysikkblokk som husker hvor den sto, så vi kan se om den har falt. */
export class Block {
  constructor(body, mesh, intactMat, fallenMat) {
    this.body = body;
    this.mesh = mesh;
    this.intactMat = intactMat;
    this.fallenMat = fallenMat;
    this.restPos = new THREE.Vector3();
    this.restQuat = new THREE.Quaternion();
    this.fallen = false;
  }

  markRest() {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.restPos.set(t.x, t.y, t.z);
    this.restQuat.set(r.x, r.y, r.z, r.w);
  }

  /** Returnerer true første gang blokken regnes som falt. */
  checkFallen() {
    if (this.fallen) return false;
    const d = CONFIG.damage;
    const t = this.body.translation();
    const dist = Math.hypot(t.x - this.restPos.x, t.y - this.restPos.y, t.z - this.restPos.z);
    const r = this.body.rotation();
    const q = this.restQuat;
    const dot = Math.min(1, Math.abs(r.x * q.x + r.y * q.y + r.z * q.z + r.w * q.w));
    const tilt = 2 * Math.acos(dot);
    if (dist > d.blockFallDistance || tilt > d.blockFallTilt * DEG) {
      this.fallen = true;
      this.mesh.material = this.fallenMat;
      return true;
    }
    return false;
  }

  speed() {
    const v = this.body.linvel();
    return Math.hypot(v.x, v.y, v.z);
  }
}

const geoCache = new Map();
function boxGeo(x, y, z) {
  const key = `${x.toFixed(3)}|${y.toFixed(3)}|${z.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(x, y, z));
  return geoCache.get(key);
}

function makeMaterials(color, fallenColor) {
  return {
    intact: new THREE.MeshStandardMaterial({ color, roughness: 0.9 }),
    fallen: new THREE.MeshStandardMaterial({ color: fallenColor, roughness: 0.95 }),
  };
}

/** Lag én dynamisk blokk. size = [x, y, z] i blokkens lokale akser, yRot = rotasjon rundt y. */
function makeBlock(ctx, size, pos, yRot) {
  const [sx, sy, sz] = size;
  const mesh = new THREE.Mesh(boxGeo(sx - GAP, sy - GAP, sz - GAP), ctx.mats.intact);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  ctx.scene.add(mesh);
  const quaternion = new THREE.Quaternion().setFromAxisAngle(UP, yRot);
  mesh.position.copy(pos);
  mesh.quaternion.copy(quaternion);
  const body = ctx.physics.addDynamicBox({
    size: [sx - GAP, sy, sz - GAP],
    position: pos,
    quaternion,
    density: ctx.density,
    friction: ctx.friction,
    restitution: ctx.restitution,
    mesh,
    tag: ctx.tag,
  });
  return new Block(body, mesh, ctx.mats.intact, ctx.mats.fallen);
}

/**
 * Mur i forbant.
 * origin: startpunktet (bunnen, midt i murens tykkelse). axis 'x' går mot +x, 'z' går mot −z.
 */
function buildWall(ctx, { origin, axis, count, rows, size, baseY = 0 }) {
  const [l, h, d] = size;
  const along = axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1);
  const yRot = axis === 'x' ? 0 : Math.PI / 2; // lokal x peker langs muren
  const blocks = [];
  for (let r = 0; r < rows; r++) {
    const y = baseY + r * h + h / 2;
    const pieces = []; // [senter langs muren, lengde]
    if (r % 2 === 0) {
      for (let i = 0; i < count; i++) pieces.push([(i + 0.5) * l, l]);
    } else {
      pieces.push([l / 4, l / 2]);
      for (let i = 0; i < count - 1; i++) pieces.push([l / 2 + (i + 0.5) * l, l]);
      pieces.push([count * l - l / 4, l / 2]);
    }
    for (const [off, len] of pieces) {
      const pos = origin.clone().addScaledVector(along, off);
      pos.y = y;
      blocks.push(makeBlock(ctx, [len, h, d], pos, yRot));
    }
  }
  return blocks;
}

/** Borgen. frontZ = z-koordinaten til frontmurens forside (mot spilleren). */
export function buildCastle(physics, scene, frontZ) {
  const c = CONFIG.castle;
  const [bl, bh, bd] = c.blockSize;
  const ctx = {
    physics,
    scene,
    mats: makeMaterials(c.color, c.fallenColor),
    density: c.blockMass / (bl * bh * bd),
    friction: c.friction,
    restitution: c.restitution,
    tag: { type: 'block', side: 'enemy' },
  };
  const blocks = [];
  const wallLen = c.wallLength * bl;

  // Frontmur
  blocks.push(...buildWall(ctx, {
    origin: new THREE.Vector3(-wallLen / 2, 0, frontZ - bd / 2),
    axis: 'x', count: c.wallLength, rows: c.wallRows, size: c.blockSize,
  }));

  // Murtinder på toppen av frontmuren
  const m = c.merlonSize;
  for (let i = 0; i < c.wallLength; i += 2) {
    blocks.push(makeBlock(ctx, [m, m, m],
      new THREE.Vector3(-wallLen / 2 + (i + 0.5) * bl, c.wallRows * bh + m / 2, frontZ - bd / 2), 0));
  }

  // Tårn i hjørnene
  const [tl, th, td] = c.towerBlockSize;
  for (const sx of [-1, 1]) {
    const x = sx * (wallLen / 2 + tl / 2);
    for (let r = 0; r < c.towerRows; r++) {
      blocks.push(makeBlock(ctx, [tl, th, td], new THREE.Vector3(x, r * th + th / 2, frontZ - td / 2), 0));
    }
  }

  // Sidemurer bakover fra tårnene
  for (const sx of [-1, 1]) {
    blocks.push(...buildWall(ctx, {
      origin: new THREE.Vector3(sx * (wallLen / 2 + tl / 2), 0, frontZ - td),
      axis: 'z', count: c.sideWallLength, rows: c.sideWallRows, size: c.blockSize,
    }));
  }

  return { blocks };
}

/** Blokkstablene i sandkassemodus, slik de er beskrevet i CONFIG.sandbox.stacks. */
export function buildSandboxStacks(physics, scene) {
  const s = CONFIG.sandbox;
  const [bl, bh, bd] = s.blockSize;
  const ctx = {
    physics,
    scene,
    mats: makeMaterials(s.color, s.fallenColor),
    density: s.blockMass / (bl * bh * bd),
    friction: s.friction,
    restitution: s.restitution,
    tag: { type: 'block', side: 'sandbox' },
  };
  const blocks = [];
  for (const st of s.stacks) {
    const z = -st.distance;
    const x0 = st.offsetX ?? 0;
    if (st.type === 'wall') {
      blocks.push(...buildWall(ctx, {
        origin: new THREE.Vector3(x0 - (st.width * bl) / 2, 0, z),
        axis: 'x', count: st.width, rows: st.height, size: s.blockSize,
      }));
    } else if (st.type === 'tower') {
      for (let r = 0; r < st.height; r++) {
        blocks.push(makeBlock(ctx, [bl, bh, bl], new THREE.Vector3(x0, r * bh + bh / 2, z), 0));
      }
    } else if (st.type === 'pyramid') {
      for (let r = 0; r < st.width; r++) {
        const count = st.width - r;
        for (let i = 0; i < count; i++) {
          const x = x0 - (count * bl) / 2 + (i + 0.5) * bl;
          blocks.push(makeBlock(ctx, s.blockSize, new THREE.Vector3(x, r * bh + bh / 2, z), 0));
        }
      }
    }
  }
  return { blocks };
}

/** Fjern blokker fra både fysikken og scenen. */
export function removeBlocks(physics, scene, blocks) {
  for (const b of blocks) {
    physics.removeBody(b.body);
    scene.remove(b.mesh);
  }
}

/** true når ingen av blokkene beveger seg fortere enn grensen (eller sover). */
export function blocksSettled(blocks, speedLimit) {
  for (const b of blocks) {
    if (!b.body.isSleeping() && b.speed() > speedLimit) return false;
  }
  return true;
}

/** Spillerens stormvegg: en statisk vogn med stablede planker. centerZ = vognas midtpunkt. */
export function buildShield(physics, scene, centerZ) {
  const s = CONFIG.shield;
  const [pl, ph, pd] = s.plankSize;
  const ctx = {
    physics,
    scene,
    mats: makeMaterials(s.color, s.fallenColor),
    density: s.plankMass / (pl * ph * pd),
    friction: s.friction,
    restitution: s.restitution,
    tag: { type: 'block', side: 'player' },
  };
  const len = s.length * pl;

  // Vogn (statisk)
  const cartMat = new THREE.MeshStandardMaterial({ color: CONFIG.trebuchet.playerWoodColor, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: CONFIG.trebuchet.ironColor, roughness: 0.6 });
  const cartW = len + 0.6;
  const cartD = pd + 1.0;
  const cartT = 0.35;
  const cart = new THREE.Mesh(new THREE.BoxGeometry(cartW, cartT, cartD), cartMat);
  cart.position.set(0, s.cartHeight - cartT / 2, centerZ);
  cart.castShadow = cart.receiveShadow = true;
  scene.add(cart);
  physics.addFixedBox([cartW / 2, cartT / 2, cartD / 2], cart.position, { type: 'cart', side: 'player' });

  const wheelGeo = new THREE.CylinderGeometry(s.wheelRadius, s.wheelRadius, 0.25, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, ironMat);
      w.position.set(sx * (cartW / 2 - 0.5), s.wheelRadius, centerZ + sz * (cartD / 2 - 0.1));
      w.castShadow = true;
      scene.add(w);
    }
  }

  const blocks = buildWall(ctx, {
    origin: new THREE.Vector3(-len / 2, 0, centerZ),
    axis: 'x', count: s.length, rows: s.rows, size: s.plankSize, baseY: s.cartHeight,
  });
  return { blocks };
}
