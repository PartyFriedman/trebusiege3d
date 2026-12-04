// Steinen som flyr. Har CCD så den ikke smetter gjennom blokker i høy fart.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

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
    this.physics.removeBody(this.body);
    this.scene.remove(this.mesh);
  }
}
