// Enkelt HUD i HTML over 3D-scenen: livsstolper, meldinger, vinkel og sluttskjerm.
export class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      hp: { player: $('hp-player'), enemy: $('hp-enemy') },
      hpText: { player: $('hp-player-text'), enemy: $('hp-enemy-text') },
      message: $('message'),
      angle: $('angle'),
      hint: $('hint'),
      overlay: $('overlay'),
      overlayTitle: $('overlay-title'),
      overlayText: $('overlay-text'),
      restart: $('restart'),
      loading: $('loading'),
    };
    this._last = { player: -1, enemy: -1 };
    this._msgTimer = null;
    this.el.restart.addEventListener('click', () => location.reload());
  }

  setHealth(side, hp, max) {
    const v = Math.ceil(hp);
    if (this._last[side] === v) return;
    this._last[side] = v;
    this.el.hp[side].style.width = `${(100 * hp) / max}%`;
    this.el.hpText[side].textContent = v;
  }

  message(text, seconds = 0) {
    const el = this.el.message;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this._msgTimer);
    if (seconds > 0) this._msgTimer = setTimeout(() => el.classList.remove('show'), seconds * 1000);
  }

  /** Vis steinens utgangsvinkel og fart hvis du slipper nå. shot = { elevation, speed } eller null. */
  setLiveShot(shot) {
    const el = this.el.angle;
    if (!shot) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = 'visible';
    el.textContent = `Vinkel ${Math.round(shot.elevation)}° · ${Math.round(shot.speed)} m/s`;
  }

  /** Vis en hjelpetekst nederst, eller skjul den med null. */
  setHint(text) {
    const el = this.el.hint;
    el.style.visibility = text ? 'visible' : 'hidden';
    if (text) el.textContent = text;
  }

  showGameOver(playerWon) {
    this.el.overlayTitle.textContent = playerWon ? 'Seier!' : 'Tap!';
    this.el.overlayText.textContent = playerWon
      ? 'Borgen er lagt i ruiner.'
      : 'Forsvaret ditt er knust.';
    this.el.overlay.classList.remove('hidden');
  }

  /** Bytt HUD til sandkasse: skjul livsstolpene, vis statistikk og nullstill-knapp. */
  setSandboxMode(onReset) {
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('sandbox-hud').classList.remove('hidden');
    this._statsEl = document.getElementById('sandbox-stats');
    this._statsText = '';
    const btn = document.getElementById('reset');
    btn.addEventListener('click', () => {
      btn.blur(); // ellers trykker mellomrom på knappen igjen ved neste skudd på PC
      onReset();
    });
  }

  setSandboxStats(shots, fallen, total) {
    const text = `Skudd: ${shots} · Veltet: ${fallen}/${total}`;
    if (text === this._statsText) return;
    this._statsText = text;
    this._statsEl.textContent = text;
  }

  hideLoading() {
    this.el.loading.style.display = 'none';
  }

  showError(msg) {
    this.el.loading.style.display = 'flex';
    this.el.loading.textContent = `Feil: ${msg}`;
  }
}
