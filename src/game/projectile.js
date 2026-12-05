// Steinen som flyr. Har CCD så den ikke smetter gjennom blokker i høy fart.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { sound } from '../core/audio.js';

let sharedGeo = null;
let sharedMat = null;

export class Projectile {
  /**
   * @param {{ position: THREE.Vector3, velocity: THREE.Vector3 }} launch
   * @param {'player'|'enemy'} shooter
   */
  constructor(physics, scene, launch, shooter) {
    const s = CONFIG.stone;
    sharedGeo ??= new THREE.SphereGeometry(s.radius, 20, 14);
    sharedMat ??= new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.9 });

    this.physics = physics;
    this.scene = scene;
    this.shooter = shooter;
    this.age = 0;
    this.impacted = false;
    this.impactPoint = new THREE.Vector3();
    this.trebuchetHit = false;
    this.launchDir = launch.velocity.clone().setY(0).normalize();

    this.mesh = new THREE.Mesh(sharedGeo, sharedMat);
    this.mesh.castShadow = true;
    this.mesh.position.copy(launch.position);
    scene.add(this.mesh);

    const { body, collider } = physics.addBall({
      radius: s.radius,
      position: launch.position,
      velocity: launch.velocity,
      mass: s.mass,
      friction: s.friction,
      restitution: s.restitution,
      mesh: this.mesh,
    });
    this.body = body;
    this.handle = collider.handle;

    this._pos = new THREE.Vector3();
    this._vel = new THREE.Vector3();

    // Sus i lufta: midtpartiet av lydfilen gjentas så lenge steinen flyr.
    this.lastSpeed = launch.velocity.length(); // farten før siste fysikksteg (til treffelyder)
    this.lastHitAt = -1;
    this.whoosh = sound.play('whoosh', { position: launch.position, loop: true, loopStart: 0.15, loopEnd: 1.75 });
  }

  /** Kalles hvert bilde etter fysikksteget. */
  update(dt) {
    this.age += dt;
    this.lastSpeed = this.velocity.length();
    if (this.whoosh) {
      this.whoosh.setPosition(this.position);
      this.whoosh.setVolume(Math.min(1, this.lastSpeed / CONFIG.audio.whooshFullSpeed));
    }
  }

  /** Steinen traff noe (tag fra fysikken). Første treff markerer nedslaget; hvert treff kan gi lyd. */
  hit(tag) {
    if (!this.impacted) {
      this.impacted = true;
      this.impactPoint.copy(this.position);
      this.stopWhoosh();
    }
    const a = CONFIG.audio;
    if (this.lastSpeed < a.impactMinSpeed || this.age - this.lastHitAt < 0.2) return; // triller eller spretter i samme smell
    this.lastHitAt = this.age;
    sound.play(tag?.type === 'ground' ? 'hitGround' : 'hitWall', {
      position: this.position,
      volume: Math.min(1, this.lastSpeed / a.impactFullSpeed),
    });
  }

  stopWhoosh() {
    this.whoosh?.stop(0.15);
    this.whoosh = null;
  }

  get position() {
    const t = this.body.translation();
    return this._pos.set(t.x, t.y, t.z);
  }

  get velocity() {
    const v = this.body.linvel();
    return this._vel.set(v.x, v.y, v.z);
  }

  dispose() {
    this.stopWhoosh();
    this.physics.removeBody(this.body);
    this.scene.remove(this.mesh);
  }
}
