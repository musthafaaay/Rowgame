import * as THREE from '../vendor/three.module.js';

export class CameraController {
  constructor(camera, vehicle) {
    this.camera = camera;
    this.vehicle = vehicle;
    this.mode = 0;
    this.names = ['CHASE', 'COCKPIT', 'FRONT'];
    this.look = new THREE.Vector3();
    this.desired = new THREE.Vector3();
  }

  cycle() { this.mode = (this.mode + 1) % this.names.length; return this.names[this.mode]; }

  update(dt) {
    const car = this.vehicle;
    const forward = car.forward;
    if (this.mode === 0) {
      this.desired.set(car.root.position.x - forward.x * 10, 4.6, car.root.position.z - forward.z * 10);
      this.look.set(car.root.position.x + forward.x * 2.8, 1.05, car.root.position.z + forward.z * 2.8);
      this.camera.position.lerp(this.desired, 1 - Math.exp(-dt * 3.5));
    } else if (this.mode === 1) {
      this.desired.set(car.root.position.x, 1.47, car.root.position.z);
      this.look.set(car.root.position.x + forward.x * 22, 1.15, car.root.position.z + forward.z * 22);
      this.camera.position.lerp(this.desired, 1 - Math.exp(-dt * 6));
    } else {
      this.desired.set(car.root.position.x + forward.x * 2.45, 1.16, car.root.position.z + forward.z * 2.45);
      this.look.set(car.root.position.x + forward.x * 28, 1.05, car.root.position.z + forward.z * 28);
      this.camera.position.lerp(this.desired, 1 - Math.exp(-dt * 5));
    }
    this.camera.lookAt(this.look);
  }
}
