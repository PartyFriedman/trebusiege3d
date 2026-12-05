// Raselyd: spilles når flere blokker faller nedover samtidig, fra midten av raset.
// Lyden er sterkere jo flere blokker som faller.
import { CONFIG } from '../config.js';
import { sound } from '../core/audio.js';

export class RubbleSound {
  /** @param {() => Iterable<import('./structures.js').Block>} getBlocks */
  constructor(getBlocks) {
    this.getBlocks = getBlocks;
    this.cooldown = 0;
    this._center = { x: 0, y: 0, z: 0 };
  }

  update(dt) {
    this.cooldown -= dt;
    if (this.cooldown > 0) return;
    const a = CONFIG.audio;
    const c = this._center;
    c.x = c.y = c.z = 0;
    let n = 0;
    for (const b of this.getBlocks()) {
      if (b.body.isSleeping() || b.body.linvel().y > -a.collapseFallSpeed) continue;
      const t = b.body.translation();
      c.x += t.x; c.y += t.y; c.z += t.z;
      n++;
    }
    if (n < a.collapseMinBlocks) return;
    c.x /= n; c.y /= n; c.z /= n;
    sound.play('collapse', { position: c, volume: Math.min(1, 0.3 + 0.1 * n) });
    this.cooldown = a.collapseCooldown;
  }
}
