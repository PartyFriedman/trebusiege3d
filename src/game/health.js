// Liv for én side. Livet regnes ut fra hvor mange blokker som har falt,
// pluss direkte treff på trebuchet-en.
export class SideHealth {
  /**
   * @param {{ hp: number, damagePerBlock: number, damagePerTrebuchetHit: number }} cfg
   * @param {import('./structures.js').Block[]} blocks
   */
  constructor(cfg, blocks) {
    this.maxHp = cfg.hp;
    this.damagePerBlock = cfg.damagePerBlock;
    this.damagePerTrebuchetHit = cfg.damagePerTrebuchetHit;
    this.blocks = blocks;
    this.fallenCount = 0;
    this.trebuchetHits = 0;
  }

  /** Lagre hvileposisjonen til alle blokkene (etter at de har satt seg). */
  markRest() {
    for (const b of this.blocks) b.markRest();
  }

  update() {
    for (const b of this.blocks) {
      if (b.checkFallen()) this.fallenCount++;
    }
  }

  get hp() {
    const dmg = this.fallenCount * this.damagePerBlock + this.trebuchetHits * this.damagePerTrebuchetHit;
    return Math.max(0, this.maxHp - dmg);
  }

  get isDestroyed() {
    return this.hp <= 0;
  }
}
