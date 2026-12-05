// Bygger hele banen: bakke, begge trebuchetene, stormveggen, borgen og plattformen.
// Uavhengig av DOM, så den også kan kjøres i tester uten nettleser.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Trebuchet } from './trebuchet.js';
import { buildCastle, buildShield } from './structures.js';
import { SideHealth } from './health.js';

/** Bakken (statisk fysikk – selve grafikken lages i core/scene.js). */
export function addGround(physics) {
  const w = CONFIG.world;
  physics.addFixedBox(
    [w.groundSize / 2, 0.5, w.groundSize / 2],
    new THREE.Vector3(0, -0.5, 0),
    { type: 'ground' },
    { friction: w.groundFriction },
  );
}

/** Duell-banen. */
export function buildWorld(physics, scene) {
  const w = CONFIG.world;
  const e = CONFIG.enemy;
  const t = CONFIG.trebuchet;

  addGround(physics);

  // Spilleren: trebuchet i origo, sikter mot −z, med stormvegg foran
  const playerTreb = new Trebuchet(scene, physics, {
    position: new THREE.Vector3(0, 0, 0),
    facingYaw: 0,
    side: 'player',
    woodColor: t.playerWoodColor,
    aimLine: CONFIG.player.showAimLine,
  });
  const shield = buildShield(physics, scene, -CONFIG.shield.distance);

  // Fienden: borg med trebuchet på en plattform bak frontmuren
  const castle = buildCastle(physics, scene, -w.castleDistance);
  const pz = -w.castleDistance - e.distanceBehindWall;
  const ph = e.platformHeight;
  // Plattformen dekker hele trebuchet-en: fra fronten (2.6 m foran akselen) til vinsjen (6.2 m bak).
  const platformDepth = 9.2;
  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(4, ph, platformDepth),
    new THREE.MeshStandardMaterial({ color: e.platformColor, roughness: 0.95 }),
  );
  platform.position.set(0, ph / 2, pz - 1.8);
  platform.castShadow = platform.receiveShadow = true;
  scene.add(platform);
  physics.addFixedBox([2, ph / 2, platformDepth / 2], platform.position, { type: 'platform', side: 'enemy' });

  const enemyTreb = new Trebuchet(scene, physics, {
    position: new THREE.Vector3(0, ph, pz),
    facingYaw: Math.PI,
    side: 'enemy',
    woodColor: t.enemyWoodColor,
  });

  const playerHealth = new SideHealth(CONFIG.player, shield.blocks);
  const enemyHealth = new SideHealth(CONFIG.enemy, castle.blocks);

  // La byggverkene sette seg før vi lagrer hvileposisjonene.
  physics.simulate(CONFIG.physics.settleSteps);
  physics.sync();
  playerHealth.markRest();
  enemyHealth.markRest();

  return {
    playerTreb,
    enemyTreb,
    playerHealth,
    enemyHealth,
    allBlocks: [...shield.blocks, ...castle.blocks],
  };
}
