// Touch/mus-input: skiller mellom korte trykk (slipp steinen) og sideveis drag (sikt).
// Vinkelen fanges i det fingeren treffer skjermen (onPress), så timingen blir presis
// selv om vi først vet at det var et trykk når fingeren slippes.
import { CONFIG } from '../config.js';

export class TouchInput {
  /**
   * @param {HTMLElement} el
   * @param {{ onPress?: Function, onTap?: Function, onDrag?: (dxPixels:number)=>void, onAimKey?: (deg:number)=>void }} handlers
   */
  constructor(el, handlers) {
    this.el = el;
    this.h = handlers;
    this.enabled = false;
    this.pointerId = null;

    el.addEventListener('pointerdown', (e) => this._down(e));
    el.addEventListener('pointermove', (e) => this._move(e));
    el.addEventListener('pointerup', (e) => this._up(e));
    el.addEventListener('pointercancel', (e) => this._cancel(e));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // Hindre zoom/scroll-gester på iOS
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

    // Tastatur for testing på PC: mellomrom = slipp, piltaster = sikt
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.h.onPress?.();
        this.h.onTap?.();
      } else if (e.code === 'ArrowLeft') {
        this.h.onAimKey?.(CONFIG.input.keyAimStep);
      } else if (e.code === 'ArrowRight') {
        this.h.onAimKey?.(-CONFIG.input.keyAimStep);
      }
    });
  }

  _down(e) {
    if (!this.enabled || this.pointerId !== null) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* noen nettlesere nekter capture – da går det fint uten */
    }
    this.startX = this.lastX = e.clientX;
    this.startTime = performance.now();
    this.dragging = false;
    this.h.onPress?.();
  }

  _move(e) {
    if (e.pointerId !== this.pointerId) return;
    if (!this.dragging && Math.abs(e.clientX - this.startX) > CONFIG.input.tapMaxMove) {
      this.dragging = true;
    }
    if (this.dragging && this.enabled) this.h.onDrag?.(e.clientX - this.lastX);
    this.lastX = e.clientX;
  }

  _up(e) {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    const isTap =
      !this.dragging && performance.now() - this.startTime <= CONFIG.input.tapMaxDuration;
    if (isTap && this.enabled) this.h.onTap?.();
  }

  _cancel(e) {
    if (e.pointerId === this.pointerId) this.pointerId = null;
  }
}
