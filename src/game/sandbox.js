// Sandkassemodus: bare din trebuchet, et åpent jorde og blokkstabler.
// Ingen fiende, ingen liv, ingen turer – ubegrenset med skudd.
//
//   aim ─trykk─▶ throw ─trykk─▶ flight ─treff─▶ impact ─ro─▶ between ─▶ aim …
//   (sikt, utløs)  (slipp slyngen)
//
// Duell-modusen ligger urørt i game.js. Velg modus med CONFIG.sandbox.enabled.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Trebuchet } from './trebuchet.js';
import { Projectile } from './projectile.js';
import { addGround } from './world.js';
import { buildSandboxStacks, removeBlocks, blocksSettled } from './structures.js';
import { CameraController } from '../core/cameraController.js';
import { TouchInput } from '../core/input.js';
import { TrajectoryPreview } from './trajectory.js';
import { HINT_AIM, HINT_RELEASE, describeLaunch } from './game.js';
import { RubbleSound } from './rubbleSound.js';

const DEG = Math.PI / 180;

export class SandboxGame {
  constructor({ physics, scene, camera, ui, canvas }) {
    this.physics = physics;
    this.scene = scene;
    this.ui = ui;
    this.cam = new CameraController(camera);
    this.trajectory = new TrajectoryPreview(scene, physics);

    addGround(physics);
    if (CONFIG.sandbox.distanceMarkers) addDistanceMarkers(scene);
    this.treb = new Trebuchet(scene, physics, {
      position: new THREE.Vector3(0, 0, 0),
      facingYaw: 0,
      side: 'player',
      woodColor: CONFIG.trebuchet.playerWoodColor,
      aimLine: CONFIG.player.showAimLine,
    });

    this.blocks = [];
    this.projectile = null;
    this.shots = 0;
    this.state = 'none';
    this.stateTime = 0;
    this.buildStacks();
    this.rubble = new RubbleSound(() => this.blocks);

    physics.onCollision = (h1, h2) => this.onCollision(h1, h2);
    this.input = new TouchInput(canvas, {
      onPress: () => this.onPress(),
      onTap: () => this.onTap(),
      onDrag: (dx) => this.aimBy(-dx * CONFIG.player.aimSensitivity),
      onAimKey: (deg) => this.aimBy(deg),
    });

    ui.setSandboxMode(() => this.reset());
    this.startAim(true);
  }

  setState(s) {
    this.state = s;
    this.stateTime = 0;
  }

  buildStacks() {
    this.blocks = buildSandboxStacks(this.physics, this.scene).blocks;
    this.physics.simulate(CONFIG.physics.settleSteps);
    this.physics.sync();
    for (const b of this.blocks) b.markRest();
  }

  /** Bygg stablene på nytt og gå tilbake til sikting. */
  reset() {
    if (this.projectile) {
      this.projectile.dispose();
      this.projectile = null;
    }
    removeBlocks(this.physics, this.scene, this.blocks);
    this.buildStacks();
    this.shots = 0;
    this.ui.message('Nullstilt', 1.2);
    this.startAim();
  }

  startAim(first = false) {
    this.setState('aim');
    this.treb.prepare();
    this.treb.setAimLineVisible(true);
    this.cam.setMode(this.cam.behindTrebuchet(this.treb, CONFIG.camera.aimSpeed));
    if (first) this.cam.snap();
    this.input.enabled = true;
    this.showLiveShot(null);
    this.ui.setHint(HINT_AIM);
  }

  // ------------------------------------------------------------ Input

  /** Fingeren treffer skjermen: under kastet slippes slyngen umiddelbart. */
  onPress() {
    if (this.state !== 'throw' || !this.treb.canRelease) return;
    this.fire(this.treb.release());
  }

  /** Kort trykk mens trebuchet-en er spent: utløs motvekten. */
  onTap() {
    if (this.state !== 'aim' || !this.treb.canTrigger) return;
    this.treb.trigger();
    this.setState('throw');
    this.ui.setHint(HINT_RELEASE);
    if (CONFIG.camera.useThrowView) this.cam.setMode(this.cam.throwView(this.treb));
  }

  aimBy(deg) {
    if (this.state !== 'aim') return;
    const max = CONFIG.player.maxAimAngle * DEG;
    const next = this.treb.aimOffset + deg * DEG;
    this.treb.setAimOffset(Math.max(-max, Math.min(max, next)));
  }

  // ------------------------------------------------------------ Skudd

  /** Vis vinkel, fart og projisert bane for et slipp nå (treb = null skjuler alt). */
  showLiveShot(treb) {
    const shot = treb ? treb.liveShot() : null;
    this.ui.setLiveShot(shot);
    this.trajectory.update(shot ? treb.previewLaunch() : null, this.cam.camera);
  }

  fire(launch) {
    this.projectile = new Projectile(this.physics, this.scene, launch, 'player');
    this.shots++;
    this.fallenBefore = this.fallenCount();
    this.input.enabled = false;
    this.treb.setAimLineVisible(false);
    this.ui.setHint(null);
    this.showLiveShot(null);
    this.ui.message(describeLaunch(launch), 1.6);
    this.setState('flight');
    this.cam.setMode(this.cam.followStone(this.projectile));
  }

  onCollision(h1, h2) {
    const p = this.projectile;
    if (!p) return;
    const other = h1 === p.handle ? h2 : h2 === p.handle ? h1 : null;
    if (other === null) return;
    const tag = this.physics.tags.get(other);
    if (tag?.type === 'trebuchet') return; // egen ramme ved tidlig slipp
    p.hit(tag);
  }

  fallenCount() {
    let n = 0;
    for (const b of this.blocks) if (b.fallen) n++;
    return n;
  }

  // ------------------------------------------------------------ Løkke

  update(dt) {
    this.stateTime += dt;
    this.physics.step(dt);
    this.physics.sync();
    this.projectile?.update(dt);
    this.rubble.update(dt);
    for (const b of this.blocks) b.checkFallen();
    this.ui.setSandboxStats(this.shots, this.fallenCount(), this.blocks.length);
    this.treb.update(dt);

    const turn = CONFIG.turn;
    switch (this.state) {
      case 'throw':
        this.showLiveShot(this.treb);
        if (!this.treb.canRelease) {
          this.ui.message('Ikke sluppet – spenner på nytt', 1.6);
          this.startAim(); // trebuchet-en spenner seg selv på nytt
        }
        break;

      case 'flight': {
        const p = this.projectile;
        const pos = p.position;
        const lost = pos.y < -5 || Math.abs(pos.x) > 150 || Math.abs(pos.z) > 200;
        if (p.impacted || lost || p.age > CONFIG.stone.maxFlightTime) {
          if (!p.impacted) p.impactPoint.copy(pos);
          else this.cam.kick();
          p.stopWhoosh();
          this.setState('impact');
          this.cam.setMode(this.cam.watchImpact(p.impactPoint, p.launchDir.clone().negate()));
        }
        break;
      }

      case 'impact':
        if (this.stateTime > turn.impactMinTime &&
            (blocksSettled(this.blocks, turn.settleSpeed) || this.stateTime > turn.impactMaxTime)) {
          const knocked = this.fallenCount() - this.fallenBefore;
          const text = knocked === 0 ? 'Bom!' : knocked === 1 ? '1 blokk veltet' : `${knocked} blokker veltet`;
          this.ui.message(text, 1.6);
          this.projectile.dispose();
          this.projectile = null;
          this.cam.setMode(this.cam.behindTrebuchet(this.treb, CONFIG.camera.returnSpeed));
          this.setState('between');
        }
        break;

      case 'between':
        if (this.stateTime > turn.pauseBetweenTurns) this.startAim();
        break;
    }

    this.cam.update(dt);
  }
}

/** Svake tverrstreker på bakken hver 10. meter, så det er lettere å bedømme avstand. */
function addDistanceMarkers(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 });
  const geo = new THREE.PlaneGeometry(40, 0.15);
  for (let d = 10; d <= 90; d += 10) {
    const line = new THREE.Mesh(geo, mat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.02, -d);
    scene.add(line);
  }
}
