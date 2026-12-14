import * as THREE from '../vendor/three.module.js';

const missions = [
  { id: 'explore', title: 'CITY EXPLORER', description: 'Discover new neighborhoods across Meridian.', reward: 120, kind: 'explore', target: 4 },
  { id: 'sprint', title: 'NEON SPRINT', description: 'Tag every luminous checkpoint before the timer runs out.', reward: 220, kind: 'sprint', target: 4, seconds: 110, points: [[0, -125], [190, -100], [215, 170], [-85, 220]] },
  { id: 'speed', title: 'SPEED VECTOR', description: 'Hold 120 km/h for a total of 8 seconds.', reward: 180, kind: 'speed', target: 8 },
  { id: 'parking', title: 'PERFECT PARK', description: 'Pull into the marked bay and come to a complete stop.', reward: 160, kind: 'parking', target: 1, point: [-362.5, -250] },
  { id: 'traffic', title: 'TRAFFIC FLOW', description: 'Slip past six moving cars without touching another vehicle.', reward: 200, kind: 'traffic', target: 6 },
  { id: 'longhaul', title: 'LONG HAUL', description: 'Put 2,400 metres between you and the starting line.', reward: 200, kind: 'distance', target: 2400 }
];

export class MissionSystem {
  constructor(scene, onComplete) {
    this.scene = scene; this.onComplete = onComplete; this.index = 0; this.progress = 0; this.checkpoint = 0; this.elapsed = 0; this.completed = false;
    this.group = new THREE.Group(); this.scene.add(this.group);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.3, 0.28, 10, 44), new THREE.MeshBasicMaterial({ color: '#8dffc5' }));
    ring.rotation.x = Math.PI / 2; this.group.add(ring);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 6.8, 8, 1, true), new THREE.MeshBasicMaterial({ color: '#83ffbd', transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })); post.position.y = 3.4; this.group.add(post);
    const markerLight = new THREE.PointLight('#80ffc0', 18, 24, 2); markerLight.position.y = 5; this.group.add(markerLight);
    this.marker = this.group;
    this.updateMarker();
  }

  get current() { return missions[this.index]; }
  cycle() { this.index = (this.index + 1) % missions.length; this.reset(); }
  reset() { this.progress = 0; this.checkpoint = 0; this.elapsed = 0; this.completed = false; this.nearTraffic = new Set(); this.updateMarker(); }

  updateMarker() {
    const mission = this.current;
    if (mission.kind === 'sprint' && !this.completed) {
      const [x, z] = mission.points[this.checkpoint] || [0, 0]; this.marker.position.set(x, 0.18, z); this.marker.visible = true;
    } else if (mission.kind === 'parking') {
      this.marker.position.set(mission.point[0], 0.18, mission.point[1]); this.marker.visible = !this.completed;
    } else if (mission.kind === 'traffic') {
      this.marker.visible = false;
    } else if (mission.kind === 'explore' || mission.kind === 'longhaul') {
      this.marker.visible = false;
    } else if (mission.kind === 'speed') {
      this.marker.position.set(0, 0.18, -100); this.marker.visible = !this.completed;
    } else this.marker.visible = false;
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
      const [x, z] = mission.points[this.checkpoint];
      if (Math.hypot(car.root.position.x - x, car.root.position.z - z) < 13) {
        this.checkpoint++;
        this.progress = this.checkpoint;
        if (this.checkpoint >= mission.target) this.complete(mission, progression, callbacks);
        else this.updateMarker();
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
    this.completed = true; this.progress = mission.target; this.marker.visible = false;
    progression.addXp(mission.reward, mission.title); progression.addCredits(150);
    (callbacks.onComplete || this.onComplete)?.(mission);
  }

  get progressLabel() {
    const m = this.current;
    if (m.kind === 'sprint') return `${Math.min(this.checkpoint, m.target)} / ${m.target} checkpoints · ${Math.max(0, Math.ceil(m.seconds - this.elapsed))}s`;
    if (m.kind === 'speed') return `${Math.min(m.target, Math.floor(this.progress))} / ${m.target} seconds`;
    if (m.kind === 'distance') return `${Math.min(m.target, Math.floor(this.progress)).toLocaleString()} / ${m.target.toLocaleString()} m`;
    if (m.kind === 'parking') return this.progress ? 'PARKED · COMPLETE' : 'STOP IN THE BAY';
    if (m.kind === 'traffic') return `${Math.min(this.progress, m.target)} / ${m.target} close passes`;
    return `${Math.min(this.progress, m.target)} / ${m.target} zones`;
  }

  get progressPercent() { return Math.min(100, this.progress / this.current.target * 100); }
}
