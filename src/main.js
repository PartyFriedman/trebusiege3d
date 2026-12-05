// Oppstart: laster fysikkmotoren, lager scenen og kjører spill-løkka.
import * as THREE from 'three';
import './ui/style.css';
import { Physics } from './core/physics.js';
import { createScene } from './core/scene.js';
import { CONFIG } from './config.js';
import { Game } from './game/game.js';
import { SandboxGame } from './game/sandbox.js';
import { UI } from './ui/ui.js';
import { sound } from './core/audio.js';

const ui = new UI();

// Vis feil på skjermen – nyttig når man tester på mobil uten utviklerverktøy.
window.addEventListener('error', (e) => ui.showError(e.message));
window.addEventListener('unhandledrejection', (e) => ui.showError(String(e.reason)));

async function main() {
  sound.init(); // lydene lastes mens fysikken starter; låses opp ved første trykk
  const physics = await Physics.create();
  const canvas = document.getElementById('game');
  const { renderer, scene, camera } = createScene(canvas);
  const GameMode = CONFIG.sandbox.enabled ? SandboxGame : Game;
  const game = new GameMode({ physics, scene, camera, ui, canvas });
  ui.hideLoading();

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1); // unngå store hopp etter fanebytte
    game.update(dt);
    sound.updateListener(camera);
    renderer.render(scene, camera);
  });
}

main().catch((err) => {
  console.error(err);
  ui.showError(err.message || String(err));
});
