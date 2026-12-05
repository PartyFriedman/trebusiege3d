// Tynn innpakning rundt Rapier: fast tidssteg, kobling mellom fysikkropp og
// Three.js-mesh, og kollisjonshendelser med «merkelapper» (tags) på colliderne.
import RAPIER from '@dimforge/rapier3d-compat';
import { CONFIG } from '../config.js';

export class Physics {
  static async create() {
    await RAPIER.init();
    return new Physics();
  }

  constructor() {
    const p = CONFIG.physics;
    this.world = new RAPIER.World({ x: 0, y: -p.gravity, z: 0 });
    this.world.timestep = p.timeStep;
    this.world.numSolverIterations = p.solverIterations;
    this.eventQueue = new RAPIER.EventQueue(true);
    this.accumulator = 0;
    this.links = [];        // { body, mesh } som synkroniseres hvert bilde
    this.tags = new Map();  // collider-handle -> { type, side }
    this.onCollision = null; // (handle1, handle2) => void
  }

  /** Statisk (urørlig) boks. halfExtents = [hx, hy, hz]. */
  addFixedBox(halfExtents, position, tag = null, { friction = 0.8, quaternion = null } = {}) {
    const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(position.x, position.y, position.z);
    if (quaternion) desc.setRotation(quaternion);
    const body = this.world.createRigidBody(desc);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(...halfExtents).setFriction(friction),
      body,
    );
    if (tag) this.tags.set(collider.handle, tag);
    return body;
  }

  /** Dynamisk boks som følger fysikken. size = [x, y, z]. */
  addDynamicBox({ size, position, quaternion, density, friction, restitution, mesh, tag }) {
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w })
      .setLinearDamping(0.05)
      .setAngularDamping(0.1);
    const body = this.world.createRigidBody(desc);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
        .setDensity(density)
        .setFriction(friction)
        .setRestitution(restitution),
      body,
    );
    if (tag) this.tags.set(collider.handle, tag);
    if (mesh) this.links.push({ body, mesh });
    return body;
  }

  /** Rask kule (steinen) med CCD, så den ikke går gjennom tynne blokker. */
  addBall({ radius, position, velocity, mass, friction, restitution, mesh }) {
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setLinvel(velocity.x, velocity.y, velocity.z)
      .setAngularDamping(0.8)
      .setCcdEnabled(true);
    const body = this.world.createRigidBody(desc);
    const density = mass / ((4 / 3) * Math.PI * radius ** 3);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.ball(radius)
        .setDensity(density)
        .setFriction(friction)
        .setRestitution(restitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );
    if (mesh) this.links.push({ body, mesh });
    return { body, collider };
  }

  removeBody(body) {
    this.links = this.links.filter((l) => l.body !== body);
    this.world.removeRigidBody(body);
  }

  /** Kjør fysikken med fast tidssteg uansett bildefrekvens. */
  step(dt) {
    const ts = CONFIG.physics.timeStep;
    const maxSteps = CONFIG.physics.maxSubSteps;
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= ts && steps < maxSteps) {
      this.world.step(this.eventQueue);
      this.eventQueue.drainCollisionEvents((h1, h2, started) => {
        if (started && this.onCollision) this.onCollision(h1, h2);
      });
      this.accumulator -= ts;
      steps++;
    }
    // Henger vi for mye etter, dropper vi resten i stedet for å «spiral of death».
    if (this.accumulator > ts) this.accumulator = ts;
    return steps;
  }

  /**
   * Strålesøk fra origin i retning dir (enhetsvektor) inntil maxDist.
   * Returnerer { distance, normal, tag } for nærmeste treff, eller null.
   * ignore(tag) kan returnere true for collidere som skal hoppes over.
   */
  castRay(origin, dir, maxDist, ignore = null) {
    const ray = new RAPIER.Ray(origin, dir);
    const predicate = ignore ? (collider) => !ignore(this.tags.get(collider.handle)) : undefined;
    const hit = this.world.castRayAndGetNormal(ray, maxDist, true, undefined, undefined, undefined, undefined, predicate);
    if (!hit) return null;
    return { distance: hit.timeOfImpact, normal: hit.normal, tag: this.tags.get(hit.collider.handle) };
  }

  /**
   * Før en kule med radius radius fra origin langs dir (enhetsvektor) inntil maxDist.
   * Returnerer avstanden til første berøring, eller null. Fanger også streifetreff mot kanter.
   */
  castBall(origin, dir, maxDist, radius, ignore = null) {
    this._ball ??= new Map();
    if (!this._ball.has(radius)) this._ball.set(radius, new RAPIER.Ball(radius));
    const predicate = ignore ? (collider) => !ignore(this.tags.get(collider.handle)) : undefined;
    const hit = this.world.castShape(
      origin, { x: 0, y: 0, z: 0, w: 1 }, dir, this._ball.get(radius),
      0, maxDist, false, undefined, undefined, undefined, undefined, predicate,
    );
    return hit ? hit.time_of_impact : null;
  }

  /** Kjør et antall steg uten hendelser (brukes ved oppstart). */
  simulate(steps) {
    for (let i = 0; i < steps; i++) this.world.step();
  }

  /** Kopier posisjon og rotasjon fra fysikkroppene til meshene. */
  sync() {
    for (const { body, mesh } of this.links) {
      const t = body.translation();
      const r = body.rotation();
      mesh.position.set(t.x, t.y, t.z);
      mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }
}
