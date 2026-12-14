import * as THREE from '../vendor/three.module.js';
import { CityEnvironment } from './CityEnvironment.js';
import { VehicleController } from './VehicleController.js';
import { CameraController } from './CameraController.js';

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#9ab6bd');
    this.scene.fog = new THREE.Fog('#9ab6bd', 190, 580);
    this.camera = new THREE.PerspectiveCamera(53, 1, 0.1, 950);
    this.settings = { graphics: 'medium', night: false, rain: false, sensitivity: 1, steering: 'touch' };
    this.city = new CityEnvironment(this.scene);
    this.vehicle = new VehicleController(this.scene);
    this.cameraController = new CameraController(this.camera, this.vehicle);
    this.active = false; this.paused = false;
    this.resize();
    this.setGraphics('medium');
    window.addEventListener('resize', () => this.resize());
    this.lastFrame = performance.now();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  animate(now) {
    requestAnimationFrame(this.animate);
    const dt = Math.min((now - this.lastFrame) / 1000, 0.05); this.lastFrame = now;
    if (this.active && !this.paused) {
      this.city.update(dt, this.vehicle.root.position);
      this.vehicle.update(dt, this.city, this.settings, this.audio);
      this.onStep?.(dt);
      this.cameraController.update(dt);
    } else if (!this.active) {
      this.vehicle.root.rotation.y = Math.sin(now * 0.00008) * 0.055;
      this.camera.position.lerp(new THREE.Vector3(7.8, 4.4, 10.2), 0.012);
      this.camera.lookAt(0, 1.1, 0);
    }
    this.renderer.render(this.scene, this.camera);
  }

  setAudio(audio) { this.audio = audio; }
  start() { this.active = true; this.paused = false; this.vehicle.root.rotation.y = this.vehicle.yaw; }
  setPaused(value) { this.paused = value; }
  setWeather(value) { this.settings.rain = value; this.city.setWeather(value); }
  setDay(value) { this.settings.night = !value; this.city.setDaylight(value, this.scene); }

  setGraphics(value) {
    this.settings.graphics = value;
    const dpr = window.devicePixelRatio || 1;
    const ratio = value === 'low' ? Math.min(dpr, 1) : value === 'high' ? Math.min(dpr, 2) : Math.min(dpr, 1.45);
    this.renderer.setPixelRatio(ratio);
    this.renderer.shadowMap.enabled = value !== 'low';
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }

  resize() {
    const width = Math.max(1, this.canvas.clientWidth), height = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
  }
}
