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

  setAngle(deg) {
    const el = this.el.angle;
    if (deg === null) {
      el.style.visibility = 'hidden';
      return;
    }
    el.style.visibility = 'visible';
    el.textContent = `Vinkel ${Math.round(deg)}°`;
  }

  setHint(visible) {
    this.el.hint.style.visibility = visible ? 'visible' : 'hidden';
  }

  showGameOver(playerWon) {
    this.el.overlayTitle.textContent = playerWon ? 'Seier!' : 'Tap!';
    this.el.overlayText.textContent = playerWon
      ? 'Borgen er lagt i ruiner.'
      : 'Forsvaret ditt er knust.';
    this.el.overlay.classList.remove('hidden');
  }

  hideLoading() {
    this.el.loading.style.display = 'none';
  }

  showError(msg) {
    this.el.loading.style.display = 'flex';
    this.el.loading.textContent = `Feil: ${msg}`;
  }
}
