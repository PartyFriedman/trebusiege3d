// Renderer, kamera, lys og bakke. Tilpasser synsvinkelen til portrett/landskap.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

export function createScene(canvas) {
  const g = CONFIG.graphics;
  const w = CONFIG.world;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: g.antialias });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.pixelRatioMax));
  renderer.shadowMap.enabled = g.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(w.skyColor);
  scene.fog = new THREE.Fog(w.skyColor, w.fogNear, w.fogFar);

  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.1, 600);

  // Lys
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5a3a, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  const mid = new THREE.Vector3(0, 0, -w.castleDistance / 2);
  sun.position.copy(mid).add(new THREE.Vector3(25, 45, 40));
  sun.target.position.copy(mid);
  scene.add(sun, sun.target);
  if (g.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(g.shadowMapSize, g.shadowMapSize);
    const s = sun.shadow.camera;
    s.left = -50; s.right = 50; s.top = 55; s.bottom = -55;
    s.near = 1; s.far = 200;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
  }

  // Bakke
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(w.groundSize, w.groundSize),
    new THREE.MeshStandardMaterial({ color: w.groundColor, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Vei mellom spilleren og borgen – gir dybdefølelse (ikke i sandkassen, der er det åpent jorde)
  if (!CONFIG.sandbox.enabled) {
    const roadLen = w.castleDistance + 20;
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(6, roadLen),
      new THREE.MeshStandardMaterial({ color: w.roadColor, roughness: 1 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 10 - roadLen / 2);
    road.receiveShadow = true;
    scene.add(road);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height);
    const aspect = width / height;
    camera.aspect = aspect;
    // Sørg for minst minHorizontalFov i bredden (viktig i portrettmodus).
    const minH = (CONFIG.camera.minHorizontalFov * Math.PI) / 180;
    const vFromH = (2 * Math.atan(Math.tan(minH / 2) / aspect) * 180) / Math.PI;
    camera.fov = Math.max(CONFIG.camera.fov, vFromH);
    camera.userData.baseFov = camera.fov; // kamerastyringen legger ekstra vidvinkel oppå denne
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  return { renderer, scene, camera };
}
