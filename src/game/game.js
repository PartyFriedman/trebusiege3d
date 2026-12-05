// Spillflyten (turbasert tilstandsmaskin):
//
//   playerAim ─trykk─▶ playerThrow ─trykk─▶ flight ─treff─▶ impact ─ro─▶ between ─▶ enemyAim
//   (sikt, utløs)      (slyngen pisker, slipp)                                          │
//       ▲                                                                                │
//       └──── between ◀─ro─ impact ◀─treff─ flight ◀─automatisk slipp─────────────────────┘
//
// Etter hver «impact» sjekkes det om noen er ødelagt → gameOver.
import { CONFIG } from '../config.js';
import { buildWorld } from './world.js';
import { Projectile } from './projectile.js';
import { EnemyAI } from './enemyAI.js';
import { CameraController } from '../core/cameraController.js';
import { TouchInput } from '../core/input.js';
import { TrajectoryPreview } from './trajectory.js';
import { blocksSettled } from './structures.js';
import { RubbleSound } from './rubbleSound.js';
import * as THREE from 'three';

const DEG = Math.PI / 180;
export const HINT_AIM = 'Trykk for å utløse · Dra sideveis for å sikte';
export const HINT_RELEASE = 'Trykk for å slippe slyngen!';

/** «Slipp 34° · 27 m/s» – utgangsvinkel og fart for et kast. */
export function describeLaunch({ velocity: v }) {
  const elevation = Math.atan2(v.y, Math.hypot(v.x, v.z)) / DEG;
  return `Slipp ${Math.round(elevation)}° · ${Math.round(v.length())} m/s`;
}

export class Game {
  constructor({ physics, scene, camera, ui, canvas }) {
    this.physics = physics;
    this.scene = scene;
    this.ui = ui;
    this.cam = new CameraController(camera);
    this.trajectory = new TrajectoryPreview(scene, physics);

    Object.assign(this, buildWorld(physics, scene));
    this.ai = new EnemyAI(this.enemyTreb, this.playerTreb);
    this.rubble = new RubbleSound(() => this.allBlocks);

    this.projectile = null;
    this.state = 'none';
    this.stateTime = 0;
    this._enemyLookAt = this.enemyTreb.position.clone().add(new THREE.Vector3(0, 4, 0));

    physics.onCollision = (h1, h2) => this.onCollision(h1, h2);
    this.input = new TouchInput(canvas, {
      onPress: () => this.onPress(),
      onTap: () => this.onTap(),
      onDrag: (dx) => this.aimBy(-dx * CONFIG.player.aimSensitivity),
      onAimKey: (deg) => this.aimBy(deg),
    });

    this.refreshHud();
    this.startPlayerTurn(true);
  }

  setState(s) {
    this.state = s;
    this.stateTime = 0;
  }

  // ------------------------------------------------------------ Turer

  startPlayerTurn(first = false) {
    this.setState('playerAim');
    this.playerTreb.prepare();
    this.playerTreb.setAimLineVisible(true);
    this.cam.setMode(this.cam.behindTrebuchet(this.playerTreb, CONFIG.camera.aimSpeed));
    if (first) this.cam.snap();
    this.input.enabled = true;
    this.ui.setHint(HINT_AIM);
    this.ui.message('Din tur!', 1.6);
  }

  startEnemyTurn() {
    this.setState('enemyAim');
    this.enemyFiring = false;
    this.enemyTreb.prepare();
    this.cam.setMode(this.cam.playerSideView(this.playerTreb, () => this._enemyLookAt));
    this.ui.message('Fienden sikter …', 1.6);
  }

  // ------------------------------------------------------------ Input

  /** Fingeren treffer skjermen: under kastet slippes slyngen umiddelbart (presis timing). */
  onPress() {
    if (this.state !== 'playerThrow' || !this.playerTreb.canRelease) return;
    this.fire(this.playerTreb.release(), 'player');
  }

  /** Et kort trykk mens trebuchet-en er spent: utløs motvekten. */
  onTap() {
    if (this.state !== 'playerAim' || !this.playerTreb.canTrigger) return;
    this.playerTreb.trigger();
    this.setState('playerThrow');
    this.ui.setHint(HINT_RELEASE);
    if (CONFIG.camera.useThrowView) this.cam.setMode(this.cam.throwView(this.playerTreb));
  }

  aimBy(deg) {
    if (this.state !== 'playerAim') return;
    const max = CONFIG.player.maxAimAngle * DEG;
    const next = this.playerTreb.aimOffset + deg * DEG;
    this.playerTreb.setAimOffset(Math.max(-max, Math.min(max, next)));
  }

  // ------------------------------------------------------------ Skudd

  /** Vis vinkel, fart og projisert bane for et slipp nå (treb = null skjuler alt). */
  showLiveShot(treb) {
    const shot = treb ? treb.liveShot() : null;
    this.ui.setLiveShot(shot);
    this.trajectory.update(shot ? treb.previewLaunch() : null, this.cam.camera);
  }

  /** launch = { position, velocity } fra trebuchet-ens slipp. */
  fire(launch, shooter) {
    this.projectile = new Projectile(this.physics, this.scene, launch, shooter);
    this.targetHpBefore = (shooter === 'player' ? this.enemyHealth : this.playerHealth).hp;
    this.input.enabled = false;
    this.playerTreb.setAimLineVisible(false);
    this.ui.setHint(null);
    this.showLiveShot(null);
    this.setState('flight');
    if (shooter === 'player') {
      this.ui.message(describeLaunch(launch), 1.6);
      this.cam.setMode(this.cam.followStone(this.projectile));
    } else {
      const p = this.projectile;
      this.cam.setMode(this.cam.playerSideView(this.playerTreb, () => p.position));
    }
  }

  onCollision(h1, h2) {
    const p = this.projectile;
    if (!p) return;
    let other;
    if (h1 === p.handle) other = h2;
    else if (h2 === p.handle) other = h1;
    else return;

    const tag = this.physics.tags.get(other);
    if (tag?.type === 'trebuchet' && tag.side === p.shooter) return; // egen ramme ved tidlig slipp
    p.hit(tag);
    if (tag?.type === 'trebuchet' && tag.side !== p.shooter && !p.trebuchetHit) {
      p.trebuchetHit = true;
      (tag.side === 'player' ? this.playerHealth : this.enemyHealth).trebuchetHits++;
      this.ui.message('Direkte treff på trebuchet-en!', 1.8);
    }
  }

  beginImpact() {
    const p = this.projectile;
    if (!p.impacted) p.impactPoint.copy(p.position);
    else this.cam.kick();
    p.stopWhoosh();
    this.setState('impact');
    if (p.shooter === 'player') {
      this.cam.setMode(this.cam.watchImpact(p.impactPoint, p.launchDir.clone().negate()));
    } else {
      const point = p.impactPoint.clone();
      this.cam.setMode(this.cam.playerSideView(
        this.playerTreb, () => point, CONFIG.camera.enemyImpactOffset, CONFIG.camera.watchSpeed));
    }
  }

  resolveTurn() {
    const shooter = this.projectile.shooter;
    const targetHealth = shooter === 'player' ? this.enemyHealth : this.playerHealth;
    const dmg = Math.round(this.targetHpBefore - targetHealth.hp);
    this.projectile.dispose();
    this.projectile = null;

    if (this.checkGameOver()) return;

    if (shooter === 'player') {
      this.ui.message(dmg > 0 ? `Treff! −${dmg} liv` : 'Bom!', 1.8);
      this.nextTurn = 'enemy';
      this.cam.setMode(this.cam.playerSideView(this.playerTreb, () => this._enemyLookAt));
    } else {
      this.ui.message(dmg > 0 ? `Du ble truffet! −${dmg} liv` : 'Fienden bommet!', 1.8);
      this.nextTurn = 'player';
      this.cam.setMode(this.cam.behindTrebuchet(this.playerTreb, CONFIG.camera.returnSpeed));
    }
    this.setState('between');
  }

  checkGameOver() {
    const lost = this.playerHealth.isDestroyed;
    const won = this.enemyHealth.isDestroyed;
    if (!lost && !won) return false;
    this.setState('over');
    this.input.enabled = false;
    this.ui.setHint(null);
    this.showLiveShot(null);
    const playerWon = won; // ødelegges begge samtidig, vinner spilleren
    const loserPos = playerWon ? new THREE.Vector3(0, 2, -CONFIG.world.castleDistance) : new THREE.Vector3(0, 1, -2);
    this.cam.setMode(this.cam.watchImpact(loserPos, new THREE.Vector3(0, 0, playerWon ? 1 : -1)));
    setTimeout(() => this.ui.showGameOver(playerWon), 1200);
    return true;
  }

  // ------------------------------------------------------------ Løkke

  update(dt) {
    this.stateTime += dt;
    this.physics.step(dt);
    this.physics.sync();
    this.projectile?.update(dt);
    this.rubble.update(dt);
    this.playerHealth.update();
    this.enemyHealth.update();
    this.refreshHud();
    this.playerTreb.update(dt);
    this.enemyTreb.update(dt);

    const turn = CONFIG.turn;
    switch (this.state) {
      case 'playerThrow':
        this.showLiveShot(this.playerTreb);
        // Slapp du aldri, spennes trebuchet-en på nytt og du kan prøve igjen.
        if (!this.playerTreb.canRelease) {
          this.setState('playerAim');
          this.showLiveShot(null);
          this.ui.setHint(HINT_AIM);
          this.ui.message('Ikke sluppet – spenner på nytt', 1.6);
          this.cam.setMode(this.cam.behindTrebuchet(this.playerTreb, CONFIG.camera.returnSpeed));
        }
        break;

      case 'enemyAim':
        if (!this.enemyFiring && this.stateTime > CONFIG.enemy.thinkTime && this.enemyTreb.canTrigger) {
          this.enemyFiring = true;
          const shot = this.ai.planShot();
          this.enemyTreb.setAimOffset(shot.aimOffset);
          this.enemyTreb.autoFire(shot.releaseTime, (launch) => this.fire(launch, 'enemy'));
        }
        break;

      case 'flight': {
        const p = this.projectile;
        const pos = p.position;
        const lost = pos.y < -5 || Math.abs(pos.x) > 150 || Math.abs(pos.z) > 200;
        if (p.impacted || lost || p.age > CONFIG.stone.maxFlightTime) this.beginImpact();
        break;
      }

      case 'impact':
        if (this.stateTime > turn.impactMinTime &&
            (this.isSettled() || this.stateTime > turn.impactMaxTime)) {
          this.resolveTurn();
        }
        break;

      case 'between':
        if (this.checkGameOver()) break; // blokker kan rase sent
        if (this.stateTime > turn.pauseBetweenTurns) {
          if (this.nextTurn === 'enemy') this.startEnemyTurn();
          else this.startPlayerTurn();
        }
        break;
    }

    this.cam.update(dt);
  }

  isSettled() {
    return blocksSettled(this.allBlocks, CONFIG.turn.settleSpeed);
  }

  refreshHud() {
    this.ui.setHealth('player', this.playerHealth.hp, this.playerHealth.maxHp);
    this.ui.setHealth('enemy', this.enemyHealth.hp, this.enemyHealth.maxHp);
  }
}
