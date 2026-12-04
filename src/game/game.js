// Spillflyten (turbasert tilstandsmaskin):
//
//   playerAim ─trykk─▶ flight ─treff─▶ impact ─ro─▶ between ─▶ enemyAim
//       ▲                                                          │
//       └──── between ◀─ro─ impact ◀─treff─ flight ◀─slipp─────────┘
//
// Etter hver «impact» sjekkes det om noen er ødelagt → gameOver.
import { CONFIG } from '../config.js';
import { buildWorld } from './world.js';
import { Projectile } from './projectile.js';
import { EnemyAI } from './enemyAI.js';
import { CameraController } from '../core/cameraController.js';
import { TouchInput } from '../core/input.js';
import * as THREE from 'three';

const DEG = Math.PI / 180;

export class Game {
  constructor({ physics, scene, camera, ui, canvas }) {
    this.physics = physics;
    this.scene = scene;
    this.ui = ui;
    this.cam = new CameraController(camera);

    Object.assign(this, buildWorld(physics, scene));
    this.ai = new EnemyAI(this.enemyTreb, this.playerTreb);

    this.projectile = null;
    this.state = 'none';
    this.stateTime = 0;
    this.pressAngle = null;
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
    this.playerTreb.prepare(true);
    this.playerTreb.setAimLineVisible(true);
    this.cam.setMode(this.cam.behindTrebuchet(this.playerTreb, CONFIG.camera.aimSpeed));
    if (first) this.cam.snap();
    this.pressAngle = null;
    this.input.enabled = true;
    this.ui.setHint(true);
    this.ui.message('Din tur!', 1.6);
  }

  startEnemyTurn() {
    this.setState('enemyAim');
    this.enemyFiring = false;
    this.enemyTreb.prepare(false);
    this.cam.setMode(this.cam.playerSideView(this.playerTreb, () => this._enemyLookAt));
    this.ui.message('Fienden sikter …', 1.6);
  }

  // ------------------------------------------------------------ Input

  onPress() {
    if (this.state !== 'playerAim' || !this.playerTreb.canFire) return;
    this.pressAngle = this.playerTreb.angle; // vinkelen i øyeblikket fingeren treffer
  }

  onTap() {
    if (this.state !== 'playerAim' || !this.playerTreb.canFire || this.pressAngle === null) return;
    this.fire(this.playerTreb, this.pressAngle, CONFIG.player.launchSpeed, 'player');
  }

  aimBy(deg) {
    if (this.state !== 'playerAim') return;
    const max = CONFIG.player.maxAimAngle * DEG;
    const next = this.playerTreb.aimOffset + deg * DEG;
    this.playerTreb.setAimOffset(Math.max(-max, Math.min(max, next)));
  }

  // ------------------------------------------------------------ Skudd

  fire(treb, phi, speed, shooter) {
    const launch = treb.release(phi, speed);
    this.projectile = new Projectile(this.physics, this.scene, launch, shooter);
    this.targetHpBefore = (shooter === 'player' ? this.enemyHealth : this.playerHealth).hp;
    this.input.enabled = false;
    this.playerTreb.setAimLineVisible(false);
    this.ui.setHint(false);
    this.ui.setAngle(null);
    this.setState('flight');
    if (shooter === 'player') {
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

    if (!p.impacted) {
      p.impacted = true;
      p.impactPoint.copy(p.position);
    }
    const tag = this.physics.tags.get(other);
    if (tag?.type === 'trebuchet' && tag.side !== p.shooter && !p.trebuchetHit) {
      p.trebuchetHit = true;
      (tag.side === 'player' ? this.playerHealth : this.enemyHealth).trebuchetHits++;
      this.ui.message('Direkte treff på trebuchet-en!', 1.8);
    }
  }

  beginImpact() {
    const p = this.projectile;
    if (!p.impacted) p.impactPoint.copy(p.position);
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
    this.ui.setHint(false);
    this.ui.setAngle(null);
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
    this.playerHealth.update();
    this.enemyHealth.update();
    this.refreshHud();
    this.playerTreb.update(dt);
    this.enemyTreb.update(dt);

    const turn = CONFIG.turn;
    switch (this.state) {
      case 'playerAim':
        this.ui.setAngle(this.playerTreb.canFire ? this.playerTreb.launchElevation : null);
        break;

      case 'enemyAim':
        if (!this.enemyFiring && this.stateTime > CONFIG.enemy.thinkTime) {
          this.enemyFiring = true;
          const shot = this.ai.planShot();
          this.enemyTreb.setAimOffset(shot.aimOffset);
          this.enemyTreb.autoFire(shot.phi, () =>
            this.fire(this.enemyTreb, shot.phi, CONFIG.enemy.launchSpeed, 'enemy'));
        }
        break;

      case 'flight': {
        const p = this.projectile;
        p.age += dt;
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
    const limit = CONFIG.turn.settleSpeed;
    for (const b of this.allBlocks) {
      if (!b.body.isSleeping() && b.speed() > limit) return false;
    }
    return true;
  }

  refreshHud() {
    this.ui.setHealth('player', this.playerHealth.hp, this.playerHealth.maxHp);
    this.ui.setHealth('enemy', this.enemyHealth.hp, this.enemyHealth.maxHp);
  }
}
