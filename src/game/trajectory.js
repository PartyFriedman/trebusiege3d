// Projisert bane: viser hvor steinen vil fly hvis du slipper slyngen akkurat nå.
// Banen regnes ut på samme måte som Rapier integrerer (semi-implisitt Euler med
// fysikkens tidssteg), og stopper ved første hinder (mur, blokk eller bakke).
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const RAY_STEP = 0.03; // sekunder mellom hver strålesøk-bit langs banen

export class TrajectoryPreview {
  constructor(scene, physics) {
    const t = CONFIG.trajectory;
    this.physics = physics;
    this.maxDots = Math.ceil(t.maxTime / t.dotSpacing) + 1;

    this.dots = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.9 }),
      this.maxDots,
    );
    this.dots.frustumCulled = false;
    this.dots.count = 0;
    scene.add(this.dots);

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.1, 32),
      new THREE.MeshBasicMaterial({ color: t.markerColor, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.marker.visible = false;
    scene.add(this.marker);

    this._m = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._prev = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
  }

  hide() {
    this.dots.count = 0;
    this.marker.visible = false;
  }

  /** Posisjon etter tid t, slik Rapier ville regnet den (semi-implisitt Euler). */
  _at(launch, t, out) {
    const g = CONFIG.physics.gravity;
    const dt = CONFIG.physics.timeStep;
    return out.copy(launch.position).addScaledVector(launch.velocity, t).setY(
      launch.position.y + launch.velocity.y * t - 0.5 * g * t * (t + dt),
    );
  }

  /**
   * @param {{ position: THREE.Vector3, velocity: THREE.Vector3 } | null} launch – slipp nå, eller null for å skjule
   * @param {THREE.Camera} camera – prikkene skaleres med avstanden, så de synes langt unna
   */
  update(launch, camera) {
    const t = CONFIG.trajectory;
    if (!t.enabled || !launch) return this.hide();

    // 1) Før en kule på størrelse med steinen langs banen til den berører noe
    //    (ser bort fra trebuchet-ens egen ramme).
    const ignore = (tag) => tag?.type === 'trebuchet';
    const radius = CONFIG.stone.radius;
    const prev = this._prev.copy(launch.position);
    let hitTime = t.maxTime;
    let hitPoint = null;
    let hitNormal = null;
    for (let time = RAY_STEP; time <= t.maxTime; time += RAY_STEP) {
      const cur = this._at(launch, time, this._p);
      const dir = this._dir.copy(cur).sub(prev);
      const len = dir.length();
      const dist = len > 1e-6 ? this.physics.castBall(prev, dir.divideScalar(len), len, radius, ignore) : null;
      if (dist !== null) {
        hitTime = time - RAY_STEP + RAY_STEP * (dist / len);
        // Markøren legges på flaten steinen treffer: kort stråle fra kulens sentrum.
        const center = prev.clone().addScaledVector(dir, dist);
        const surface =
          this.physics.castRay(center, dir, radius * 3, ignore) ??
          this.physics.castRay(center, { x: 0, y: -1, z: 0 }, radius * 3, ignore);
        if (surface) {
          const n = surface.normal;
          hitNormal = new THREE.Vector3(n.x, n.y, n.z);
          hitPoint = center.addScaledVector(hitNormal, -radius); // berøringspunktet på flaten
        } else {
          hitNormal = dir.clone().negate();
          hitPoint = center;
        }
        break;
      }
      prev.copy(cur);
    }

    // 2) Prikker langs den synlige delen av banen.
    const showUntil = hitTime * Math.min(1, t.visibleFraction);
    let n = 0;
    for (let time = t.dotSpacing; time < showUntil && n < this.maxDots; time += t.dotSpacing) {
      const p = this._at(launch, time, this._p);
      const size = Math.max(t.dotSize, camera.position.distanceTo(p) * t.dotSizePerMeter);
      this._m.compose(p, this._q.identity(), this._s.setScalar(size));
      this.dots.setMatrixAt(n++, this._m);
    }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;

    // 3) Treffmarkør (bare når hele banen vises).
    if (hitPoint && t.visibleFraction >= 1) {
      this.marker.visible = true;
      this.marker.position.copy(hitPoint).addScaledVector(hitNormal, 0.06);
      this.marker.quaternion.setFromUnitVectors(Z_AXIS, hitNormal);
      const size = Math.max(1, camera.position.distanceTo(hitPoint) * t.markerSizePerMeter);
      this.marker.scale.setScalar(size);
    } else {
      this.marker.visible = false;
    }
  }
}
