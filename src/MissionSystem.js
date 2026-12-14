import * as THREE from '../vendor/three.module.js';

const missions = [
  { id: 'explore', title: 'CITY EXPLORER', description: 'Discover new neighborhoods across Meridian.', reward: 120, kind: 'explore', target: 4 },
  { id: 'sprint', title: 'NEON SPRINT', description: 'Follow the GPS through four checkpoints, then return to the finish gate.', reward: 220, kind: 'sprint', target: 5, seconds: 110, points: [[0, -125], [190, -100], [215, 170], [-85, 220]], finish: [0, 0] },
  { id: 'speed', title: 'SPEED VECTOR', description: 'Hold 120 km/h for a total of 8 seconds.', reward: 180, kind: 'speed', target: 8 },
  { id: 'parking', title: 'PERFECT PARK', description: 'Pull into the marked bay and come to a complete stop.', reward: 160, kind: 'parking', target: 1, point: [-362.5, -250] },
  { id: 'traffic', title: 'TRAFFIC FLOW', description: 'Slip past six moving cars without touching another vehicle.', reward: 200, kind: 'traffic', target: 6 },
  { id: 'longhaul', title: 'LONG HAUL', description: 'Put 2,400 metres between you and the starting line.', reward: 200, kind: 'distance', target: 2400 }
];

export class MissionSystem {
  constructor(scene, onComplete) {
    this.scene = scene; this.onComplete = onComplete; this.index = 1; this.progress = 0; this.checkpoint = 0; this.elapsed = 0; this.completed = false; this.finishTime = 0;
    this.group = new THREE.Group(); this.scene.add(this.group);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.28, 10, 44), new THREE.MeshBasicMaterial({ color: '#8dffc5' }));
    ring.rotation.x = Math.PI / 2; this.group.add(ring);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 6.8, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#83ffbd', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })); post.position.y = 3.4; this.group.add(post);
    const markerLight = new THREE.PointLight('#80ffc0', 18, 24, 2); markerLight.position.y = 5; this.group.add(markerLight);
    this.marker = this.group;
    this.finishGate = new THREE.Group();
    const gateDark = new THREE.MeshStandardMaterial({ color: '#14231f', metalness: 0.35, roughness: 0.42 });
    const gateLight = new THREE.MeshStandardMaterial({ color: '#caffdf', emissive: '#6effb5', emissiveIntensity: 0.45, metalness: 0.18, roughness: 0.3 });
    for (const x of [-6, 6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 5.4, 0.42), gateLight);
      pillar.position.set(x, 2.7, 0); pillar.castShadow = true; this.finishGate.add(pillar);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.72, 0.48), gateDark);
    beam.position.y = 5.4; beam.castShadow = true; this.finishGate.add(beam);
    const checkerWhite = new THREE.MeshStandardMaterial({ color: '#f1fff8', emissive: '#a8ffd2', emissiveIntensity: 0.25 });
    const checkerBlack = new THREE.MeshStandardMaterial({ color: '#14231f', metalness: 0.2, roughness: 0.5 });
    for (let i = 0; i < 12; i++) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.36, 0.08), i % 2 ? checkerBlack : checkerWhite);
      tile.position.set(-5.5 + i, 5.4, 0.28); this.finishGate.add(tile);
      const groundTile = new THREE.Mesh(new THREE.BoxGeometry(1, 0.055, 1.45), i % 2 ? checkerBlack : checkerWhite);
      groundTile.position.set(-5.5 + i, 0.12, 0); this.finishGate.add(groundTile);
    }
    const finishLight = new THREE.PointLight('#93ffc4', 32, 36, 2);
    finishLight.position.set(0, 5.8, 0); this.finishGate.add(finishLight);
    this.finishGate.visible = false; this.scene.add(this.finishGate);
    this.updateMarker();
  }

  get current() { return missions[this.index]; }
  get navigationTarget() {
    return !this.completed && ['sprint', 'parking', 'speed'].includes(this.current.kind) ? this.marker.position : null;
  }
  get navigationLabel() {
    if (this.completed) return '';
    if (this.current.kind === 'sprint') return this.checkpoint < this.current.points.length ? `CHECKPOINT ${this.checkpoint + 1} / ${this.current.points.length}` : 'FINISH LINE';
    if (this.current.kind === 'parking') return 'PARKING BAY';
    if (this.current.kind === 'speed') return 'SPEED ZONE';
    return '';
  }
  cycle() { this.index = (this.index + 1) % missions.length; this.reset(); }
  reset() { this.progress = 0; this.checkpoint = 0; this.elapsed = 0; this.finishTime = 0; this.completed = false; this.nearTraffic = new Set(); this.lastX = null; this.lastZ = null; this.updateMarker(); }

  updateMarker() {
    const mission = this.current;
    this.marker.visible = false; this.finishGate.visible = false;
    if (this.completed) return;
    if (mission.kind === 'sprint') {
      const atFinish = this.checkpoint >= mission.points.length;
      const [x, z] = atFinish ? mission.finish : mission.points[this.checkpoint];
      this.marker.position.set(x, 0.18, z);
      this.marker.visible = !atFinish;
      this.finishGate.position.set(x, 0, z);
      this.finishGate.visible = atFinish;
    } else if (mission.kind === 'parking') {
      this.marker.position.set(mission.point[0], 0.18, mission.point[1]); this.marker.visible = true;
    } else if (mission.kind === 'speed') {
      this.marker.position.set(0, 0.18, -100); this.marker.visible = true;
    } else if (mission.kind === 'traffic') {
      this.marker.visible = false;
    } else if (mission.kind === 'explore' || mission.kind === 'longhaul') {
      this.marker.visible = false;
    }
  }

  update(dt, car, progression, callbacks, city) {
    const mission = this.current;
    if (this.completed) return;
    if (mission.kind === 'explore') {
      const gridX = Math.max(0, Math.min(2, Math.floor((car.root.position.x + 450) / 300)));
      const gridZ = Math.max(0, Math.min(2, Math.floor((car.root.position.z + 450) / 300)));
      const key = `${gridX}:${gridZ}`;
      if (progression.discover(key)) {
        this.progress = progression.discovered.size;
        if (callbacks.onDiscovery) callbacks.onDiscovery(key, gridX, gridZ);
      }
      this.progress = Math.min(progression.discovered.size, mission.target);
      if (this.progress >= mission.target) this.complete(mission, progression, callbacks);
    }
    if (mission.kind === 'sprint') {
      this.elapsed += dt;
      if (this.elapsed >= mission.seconds) { callbacks.onMissionFailed?.(); this.reset(); return; }
      if (this.checkpoint < mission.points.length) {
        const [x, z] = mission.points[this.checkpoint];
        if (Math.hypot(car.root.position.x - x, car.root.position.z - z) < 13) {
          this.checkpoint++;
          this.progress = this.checkpoint;
          this.updateMarker();
          callbacks.onCheckpoint?.(this.checkpoint, mission.points.length);
        }
      } else {
        const [x, z] = mission.finish;
        if (Math.hypot(car.root.position.x - x, car.root.position.z - z) < 13) {
          this.finishTime = this.elapsed;
          this.complete(mission, progression, callbacks);
        }
      }
    }
    if (mission.kind === 'speed') {
      if (Math.abs(car.speed) * 3.6 >= 120) this.progress = Math.min(mission.target, this.progress + dt);
      if (this.progress >= mission.target) this.complete(mission, progression, callbacks);
    }
    if (mission.kind === 'distance') {
      this.progress += Math.hypot(car.root.position.x - (this.lastX ?? car.root.position.x), car.root.position.z - (this.lastZ ?? car.root.position.z));
      if (this.progress >= mission.target) this.complete(mission, progression, callbacks);
    }
    if (mission.kind === 'parking') {
      const [x, z] = mission.point;
      if (Math.hypot(car.root.position.x - x, car.root.position.z - z) < 8 && Math.abs(car.speed) < 0.8) this.complete(mission, progression, callbacks);
    }
    if (mission.kind === 'traffic' && city && !car.collided && Math.abs(car.speed) > 5) {
      city.traffic.forEach((traffic, index) => {
        const distance = Math.hypot(car.root.position.x - traffic.group.position.x, car.root.position.z - traffic.group.position.z);
        if (distance < 8 && distance > 2.8 && !this.nearTraffic.has(index)) { this.nearTraffic.add(index); this.progress++; }
      });
      if (this.progress >= mission.target) this.complete(mission, progression, callbacks);
    }
    this.lastX = car.root.position.x; this.lastZ = car.root.position.z;
  }

  complete(mission, progression, callbacks) {
    this.completed = true; this.progress = mission.target; this.marker.visible = false; this.finishGate.visible = false;
    progression.addXp(mission.reward, mission.title); progression.addCredits(150);
    (callbacks.onComplete || this.onComplete)?.(mission);
  }

  get progressLabel() {
    const m = this.current;
    if (this.completed && m.kind === 'sprint') return 'FINISH LINE CROSSED · YOU WIN';
    if (m.kind === 'sprint') return this.checkpoint < m.points.length
      ? `${this.checkpoint} / ${m.points.length} checkpoints · ${Math.max(0, Math.ceil(m.seconds - this.elapsed))}s`
      : `${m.points.length} / ${m.points.length} checkpoints · finish line`;
    if (m.kind === 'speed') return `${Math.min(m.target, Math.floor(this.progress))} / ${m.target} seconds`;
    if (m.kind === 'distance') return `${Math.min(m.target, Math.floor(this.progress)).toLocaleString()} / ${m.target.toLocaleString()} m`;
    if (m.kind === 'parking') return this.progress ? 'PARKED · COMPLETE' : 'STOP IN THE BAY';
    if (m.kind === 'traffic') return `${Math.min(this.progress, m.target)} / ${m.target} close passes`;
    return `${Math.min(this.progress, m.target)} / ${m.target} zones`;
  }

  get progressPercent() { return Math.min(100, this.progress / this.current.target * 100); }
}
