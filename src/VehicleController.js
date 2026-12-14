import * as THREE from '../vendor/three.module.js';

const clamp = THREE.MathUtils.clamp;

export class VehicleController {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.position.set(0, 0, 0);
    this.root.rotation.order = 'YXZ';
    scene.add(this.root);
    this.speed = 0;
    this.yaw = 0;
    this.steer = 0;
    this.slip = 0;
    this.rpm = 850;
    this.fuel = 82;
    this.handbrake = false;
    this.reverse = false;
    this.collided = false;
    this.boundaryHit = false;
    this.distance = 0;
    this.collisionCount = 0;
    this.controls = { left: false, right: false, brake: false, accelerate: false, steering: null };
    this.performance = { acceleration: 8.8, topSpeed: 46, handling: 1.18 };
    this.wheels = [];
    this.bodyMaterial = new THREE.MeshPhysicalMaterial({ color: '#c6eddf', metalness: 0.72, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.16 });
    this.buildModel();
  }

  buildModel() {
    const shell = new THREE.Group();
    this.root.add(shell);
    this.shell = shell;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.65, 4.15), this.bodyMaterial);
    body.position.y = 0.69;
    body.castShadow = true;
    shell.add(body);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 4.28), new THREE.MeshStandardMaterial({ color: '#171e21', metalness: 0.45, roughness: 0.48 }));
    lower.position.y = 0.43;
    lower.castShadow = true;
    shell.add(lower);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.25), this.bodyMaterial);
    hood.position.set(0, 1.02, -1.2);
    shell.add(hood);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 1.62), new THREE.MeshStandardMaterial({ color: '#202d31', metalness: 0.32, roughness: 0.27 }));
    roof.position.set(0, 1.64, 0.05);
    roof.castShadow = true;
    shell.add(roof);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.58, 2.0), new THREE.MeshPhysicalMaterial({ color: '#18313a', roughness: 0.19, metalness: 0.25, transparent: true, opacity: 0.76, clearcoat: 0.9 }));
    cabin.position.set(0, 1.33, 0.06);
    cabin.castShadow = true;
    shell.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.66), new THREE.MeshStandardMaterial({ color: '#a4c4c7', metalness: 0.12, roughness: 0.17, transparent: true, opacity: 0.62 }));
    glass.position.set(0, 1.38, -0.78);
    glass.rotation.x = -0.37;
    shell.add(glass);
    const rearGlass = glass.clone();
    rearGlass.position.z = 0.88;
    rearGlass.rotation.x = 0.37;
    shell.add(rearGlass);

    const dark = new THREE.MeshStandardMaterial({ color: '#101719', metalness: 0.45, roughness: 0.38 });
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.05), dark);
    grille.position.set(0, 0.62, -2.11);
    shell.add(grille);
    const lampMat = new THREE.MeshStandardMaterial({ color: '#d8fff5', emissive: '#84ffd7', emissiveIntensity: 2.1 });
    this.headlamps = [];
    for (const x of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.045), lampMat);
      lamp.position.set(x, 0.86, -2.12);
      shell.add(lamp);
      const spot = new THREE.SpotLight('#d6fff2', 28, 65, Math.PI / 7, 0.6, 1.15);
      spot.position.set(x * 0.75, 0.84, -2.03);
      spot.target.position.set(x * 0.8, 0, -25);
      shell.add(spot, spot.target);
      this.headlamps.push(spot);
    }
    this.brakeMats = [];
    for (const x of [-0.74, 0.74]) {
      const mat = new THREE.MeshStandardMaterial({ color: '#661b1d', emissive: '#ff292b', emissiveIntensity: 0.22 });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.14, 0.04), mat);
      lamp.position.set(x, 0.82, 2.12);
      shell.add(lamp);
      this.brakeMats.push(mat);
    }
    for (const x of [-1.09, 1.09]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.27), this.bodyMaterial);
      mirror.position.set(x, 1.3, -0.5);
      shell.add(mirror);
    }

    const tire = new THREE.MeshStandardMaterial({ color: '#101416', roughness: 0.86 });
    const rim = new THREE.MeshStandardMaterial({ color: '#b4c7c3', metalness: 0.88, roughness: 0.23 });
    const hub = new THREE.MeshStandardMaterial({ color: '#283639', metalness: 0.75, roughness: 0.35 });
    for (const x of [-1.05, 1.05]) for (const z of [-1.38, 1.38]) {
      const steeringPivot = new THREE.Group();
      steeringPivot.position.set(x, 0.48, z);
      shell.add(steeringPivot);
      const wheelRoll = new THREE.Group();
      steeringPivot.add(wheelRoll);
      const tireMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 24), tire);
      tireMesh.rotation.z = Math.PI / 2;
      tireMesh.castShadow = true;
      wheelRoll.add(tireMesh);
      const rimMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.29, 12), rim);
      rimMesh.rotation.z = Math.PI / 2;
      wheelRoll.add(rimMesh);
      const center = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.3, 12), hub);
      center.rotation.z = Math.PI / 2;
      wheelRoll.add(center);
      this.wheels.push({ steeringPivot, wheelRoll, tire: tireMesh, front: z < 0 });
    }

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.55, 24), new THREE.MeshBasicMaterial({ color: '#020607', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1, 1.6, 1);
    shadow.position.y = 0.07;
    shell.add(shadow);
  }

  setPaint(color) { this.bodyMaterial.color.set(color); }

  setInputs(inputs) { this.controls = { ...this.controls, ...inputs }; }

  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }

  update(dt, city, settings, audio) {
    const oldX = this.root.position.x;
    const oldZ = this.root.position.z;
    const steerInput = Number.isFinite(this.controls.steering) ? clamp(this.controls.steering, -1, 1) : (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
    this.steer = THREE.MathUtils.damp(this.steer, steerInput, 7.8, dt);
    const throttle = this.controls.accelerate ? 1 : 0;
    const brake = this.controls.brake ? 1 : 0;
    this.collided = false;
    this.boundaryHit = false;

    if (this.reverse) {
      if (Math.abs(this.speed) < 1.2 && throttle) this.speed = Math.min(this.speed, 0);
      if (throttle && this.fuel > 0) this.speed -= 4.9 * dt;
    } else if (throttle && this.fuel > 0) {
      this.speed += (this.performance.acceleration - Math.max(this.speed, 0) * 0.075) * dt;
    }
    if (brake) this.speed = THREE.MathUtils.damp(this.speed, 0, this.speed > 0 ? 8.8 : 2.8, dt);
    else if (!throttle) this.speed = THREE.MathUtils.damp(this.speed, 0, this.handbrake ? 4.8 : 0.52, dt);
    this.speed = clamp(this.speed, -10, this.performance.topSpeed);

    const speedFactor = clamp(Math.abs(this.speed) / 2.6, 0, 1);
    const yawRate = (0.16 + speedFactor * this.performance.handling) * this.steer * (this.handbrake ? 1.48 : 1);
    this.yaw -= yawRate * dt * (this.speed < -0.5 ? -0.75 : 1);
    this.slip = THREE.MathUtils.damp(this.slip, this.handbrake ? this.steer * this.speed * 0.12 : this.steer * this.speed * 0.018, this.handbrake ? 1.3 : 3.2, dt);
    const forward = this.forward;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const lateralSpeed = this.slip;
    this.root.position.x += (forward.x * this.speed + right.x * lateralSpeed) * dt;
    this.root.position.z += (forward.z * this.speed + right.z * lateralSpeed) * dt;
    this.root.rotation.y = this.yaw;

    const hit = city.collides(this.root.position.x, this.root.position.z, 1.35, 2.25);
    if (hit) {
      this.root.position.x = oldX;
      this.root.position.z = oldZ;
      this.speed *= -0.16;
      this.slip *= 0.1;
      this.collided = true;
      this.collisionCount++;
      audio?.collision();
    }
    const oldBoundary = Math.abs(this.root.position.x) > 515 || Math.abs(this.root.position.z) > 515;
    if (oldBoundary) {
      this.root.position.set(oldX, 0, oldZ);
      this.speed *= 0.5;
      this.collided = true;
      this.boundaryHit = true;
    }

    const moved = Math.hypot(this.root.position.x - oldX, this.root.position.z - oldZ);
    this.distance += moved;
    this.fuel = Math.max(0, this.fuel - (0.000018 + Math.abs(this.speed) * 0.0000022) * dt * 60);
    const targetRpm = throttle ? 1100 + clamp(Math.abs(this.speed), 0, 42) * 115 + (this.reverse ? 100 : 0) : 790 + clamp(Math.abs(this.speed), 0, 30) * 22;
    this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 2.5, dt);
    this.rpm = clamp(this.rpm, 700, 6900);
    const wheelSpin = this.speed * dt / 0.43;
    const suspensionClock = performance.now() * 0.004;
    this.wheels.forEach((item, index) => {
      item.steeringPivot.position.y = 0.48 + Math.sin(suspensionClock + index * 1.7) * Math.min(Math.abs(this.speed) * 0.00075, 0.035);
      item.wheelRoll.rotation.x += wheelSpin;
      item.steeringPivot.rotation.y = item.front ? -this.steer * 0.42 : 0;
    });
    this.shell.rotation.z = THREE.MathUtils.damp(this.shell.rotation.z, -this.steer * speedFactor * 0.035, 5, dt);
    this.shell.position.y = 0.015 + Math.sin(performance.now() * 0.005) * Math.min(Math.abs(this.speed) * 0.0004, 0.018);
    const braking = brake || this.handbrake || (throttle && this.reverse === (this.speed > 0));
    for (const mat of this.brakeMats) mat.emissiveIntensity = braking ? 3.4 : 0.22;
    for (const lamp of this.headlamps) lamp.visible = settings.night;
    audio?.updateEngine(this.rpm, throttle, Math.abs(this.speed), this.handbrake && Math.abs(this.speed) > 12 && Math.abs(this.steer) > 0.2);
  }

  reset() {
    this.root.position.set(0, 0, 0);
    this.yaw = 0;
    this.steer = 0;
    this.root.rotation.set(0, 0, 0);
    this.speed = 0;
    this.slip = 0;
    this.fuel = 82;
    this.reverse = false;
    this.handbrake = false;
    this.distance = 0;
    this.wheels.forEach(item => { item.steeringPivot.rotation.y = 0; item.steeringPivot.position.y = 0.48; item.wheelRoll.rotation.x = 0; });
    this.controls = { left: false, right: false, brake: false, accelerate: false, steering: null };
  }
}
