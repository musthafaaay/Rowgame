import * as THREE from '../vendor/three.module.js';

const half = 500;
const step = 100;
const citySeed = (x, z) => { const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return n - Math.floor(n); };

function windowTexture(base, glow = '#b4ddd3') {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, 128, 256);
  for (let y = 8; y < 256; y += 22) {
    ctx.fillStyle = 'rgba(4,12,16,.55)'; ctx.fillRect(0, y + 15, 128, 4);
    for (let x = 8; x < 128; x += 20) {
      const lit = ((x * 7 + y * 3) % 11) > 5;
      ctx.fillStyle = lit ? glow : '#1c343b'; ctx.globalAlpha = lit ? 0.82 : 0.72;
      ctx.fillRect(x, y, 12, 13);
    }
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}

export class CityEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.traffic = [];
    this.daylight = 0.82;
    this.wet = false;
    this.createMaterials();
    this.createEnvironment();
    this.buildGroundAndRoads();
    this.buildBlocks();
    this.buildStreetFurniture();
    this.buildRoundabouts();
    this.buildFlyover();
    this.buildTraffic();
    this.buildRain();
    this.createLighting();
  }

  createMaterials() {
    this.groundMat = new THREE.MeshStandardMaterial({ color: '#697477', roughness: 0.96 });
    this.roadMat = new THREE.MeshStandardMaterial({ color: '#252d31', roughness: 0.82, metalness: 0.03 });
    this.sidewalkMat = new THREE.MeshStandardMaterial({ color: '#98a09d', roughness: 0.88 });
    this.whiteLineMat = new THREE.MeshStandardMaterial({ color: '#e9e6d7', roughness: 0.7, emissive: '#242723', emissiveIntensity: 0.12 });
    this.yellowLineMat = new THREE.MeshStandardMaterial({ color: '#d6aa58', roughness: 0.65 });
    this.roadMeshes = [];
    this.windowMats = [
      new THREE.MeshStandardMaterial({ map: windowTexture('#435459'), roughness: 0.45, metalness: 0.16 }),
      new THREE.MeshStandardMaterial({ map: windowTexture('#67645e', '#f7c98a'), roughness: 0.52, metalness: 0.08 }),
      new THREE.MeshStandardMaterial({ map: windowTexture('#7f7770', '#e7b580'), roughness: 0.62, metalness: 0.02 })
    ];
    this.treeMaterials = { trunk: new THREE.MeshStandardMaterial({ color: '#51473b', roughness: 1 }), leaves: new THREE.MeshStandardMaterial({ color: '#436e5d', roughness: 0.9 }) };
  }

  createEnvironment() {
    const makeMap = (top, horizon, ground, windowGlow) => {
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, top); gradient.addColorStop(0.47, horizon); gradient.addColorStop(0.53, '#5a6560'); gradient.addColorStop(1, ground);
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = windowGlow;
      for (let x = 4; x < 512; x += 17) {
        const h = 8 + ((x * 17) % 24); ctx.fillRect(x, 119 - h, 11, h);
        ctx.fillRect(x + 4, 137, 3, 2);
      }
      const texture = new THREE.CanvasTexture(canvas); texture.mapping = THREE.EquirectangularReflectionMapping; texture.colorSpace = THREE.SRGBColorSpace; texture.needsUpdate = true;
      return texture;
    };
    this.environmentMaps = {
      day: makeMap('#d9e5df', '#a1b9b8', '#293538', 'rgba(255,236,190,.13)'),
      night: makeMap('#111c2a', '#43505e', '#101719', 'rgba(255,205,135,.52)')
    };
    this.scene.environment = this.environmentMaps.day;
    this.scene.environmentIntensity = 0.62;
  }

  buildGroundAndRoads() {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1120, 1120), this.groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14; ground.receiveShadow = true; this.scene.add(ground);
    const roadGeometryZ = new THREE.BoxGeometry(22, 0.16, 1020);
    const roadGeometryX = new THREE.BoxGeometry(1020, 0.16, 22);
    const sidewalks = new THREE.BoxGeometry(78, 0.2, 78);
    const roadDataZ = [], roadDataX = [], blockData = [];
    for (let i = -5; i <= 5; i++) {
      roadDataZ.push([i * step, 0]); roadDataX.push([0, i * step]);
    }
    this.addInstances(roadGeometryZ, this.roadMat, roadDataZ.map(([x]) => [x, -0.01, 0, 1, 1, 1]));
    this.addInstances(roadGeometryX, this.roadMat, roadDataX.map(([, z]) => [0, -0.01, z, 1, 1, 1]));

    const dashedZ = [], dashedX = [], centerZ = [], centerX = [];
    for (let road = -5; road <= 5; road++) {
      for (let p = -490; p < 490; p += 18) {
        if (Math.abs(p % 100) < 15) continue;
        for (const offset of [-3.65, 3.65]) {
          dashedZ.push([road * step + offset, 0.09, p]);
          dashedX.push([p, 0.09, road * step + offset]);
        }
        centerZ.push([road * step - 0.32, 0.09, p], [road * step + 0.32, 0.09, p]);
        centerX.push([p, 0.09, road * step - 0.32], [p, 0.09, road * step + 0.32]);
      }
    }
    this.addInstances(new THREE.BoxGeometry(0.13, 0.025, 7.5), this.whiteLineMat, dashedZ.map(([x, y, z]) => [x, y, z, 1, 1, 1]));
    this.addInstances(new THREE.BoxGeometry(7.5, 0.025, 0.13), this.whiteLineMat, dashedX.map(([x, y, z]) => [x, y, z, 1, 1, 1]));
    this.addInstances(new THREE.BoxGeometry(0.16, 0.02, 7.5), this.yellowLineMat, centerZ.map(([x, y, z]) => [x, y, z, 1, 1, 1]));
    this.addInstances(new THREE.BoxGeometry(7.5, 0.02, 0.16), this.yellowLineMat, centerX.map(([x, y, z]) => [x, y, z, 1, 1, 1]));

    const stripeZ = [], stripeX = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const cx = x * step, cz = z * step;
      blockData.push([cx + 50, 0, cz + 50]);
      if (x < 5 && z < 5) {
        for (let n = 0; n < 9; n++) {
          stripeZ.push([cx + 11 + n * 1.5, 0.1, cz + 10]); stripeZ.push([cx + 11 + n * 1.5, 0.1, cz + 90]);
          stripeX.push([cx + 10, 0.1, cz + 11 + n * 1.5]); stripeX.push([cx + 90, 0.1, cz + 11 + n * 1.5]);
        }
      }
    }
    this.addInstances(sidewalks, this.sidewalkMat, blockData.map(([x, y, z]) => [x, y - 0.02, z, 1, 1, 1]));
    this.addInstances(new THREE.BoxGeometry(0.72, 0.035, 4.5), this.whiteLineMat, stripeZ.map(([x, y, z]) => [x, y, z, 1, 1, 1]));
    this.addInstances(new THREE.BoxGeometry(4.5, 0.035, 0.72), this.whiteLineMat, stripeX.map(([x, y, z]) => [x, y, z, 1, 1, 1]));
  }

  buildBlocks() {
    const instanceSpecs = [[], [], []];
    const treePositions = [];
    const parkingLines = [];
    const parkingCaps = [];
    for (let ix = -5; ix < 5; ix++) for (let iz = -5; iz < 5; iz++) {
      const centerX = ix * step + 50, centerZ = iz * step + 50;
      const seed = citySeed(ix, iz);
      const isPark = seed > 0.84 || (Math.abs(ix) > 3 && Math.abs(iz) > 3 && seed > 0.63);
      if (isPark) {
        const isParking = seed > 0.93;
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(62, 0.16, 62), new THREE.MeshStandardMaterial({ color: isParking ? '#333c3e' : '#476553', roughness: 0.95 }));
        lawn.position.set(centerX, 0.12, centerZ); lawn.receiveShadow = true; this.scene.add(lawn);
        if (isParking) {
          for (let x = -25; x <= 25; x += 5) parkingLines.push([centerX + x, 0.23, centerZ, 1, 1, 1]);
          parkingCaps.push([centerX, 0.23, centerZ - 13, 45, 1, 1], [centerX, 0.23, centerZ + 13, 45, 1, 1]);
        } else {
          for (let j = 0; j < 13; j++) treePositions.push([centerX + (citySeed(ix + j * 11, iz) - 0.5) * 54, 0, centerZ + (citySeed(iz - j * 7, ix) - 0.5) * 54]);
        }
        continue;
      }
      const count = seed > 0.62 ? 1 : 2;
      for (let b = 0; b < count; b++) {
        const sx = citySeed(ix + 19 + b * 3, iz - 21);
        const sz = citySeed(ix - 43, iz + b * 7 + 4);
        const w = count === 1 ? 48 + sx * 9 : 27 + sx * 14;
        const d = count === 1 ? 49 + sz * 7 : 31 + sz * 12;
        const x = count === 1 ? centerX : centerX + (b ? 18 : -18);
        const z = count === 1 ? centerZ : centerZ + (b ? 14 : -14);
        let h = 13 + citySeed(ix + 91 + b, iz + 31) * 27;
        if (Math.abs(ix) < 3 && Math.abs(iz) < 3) h = 26 + citySeed(ix + b * 3, iz + 5) * 72;
        const style = h > 48 ? 0 : (h > 25 ? 1 : 2);
        instanceSpecs[style].push([x, h / 2 + 0.26, z, w, h, d]);
        this.colliders.push({ x, z, hx: w / 2 + 1.4, hz: d / 2 + 1.4 });
      }
    }
    for (let style = 0; style < 3; style++) {
      const specs = instanceSpecs[style];
      if (specs.length) this.addInstances(new THREE.BoxGeometry(1, 1, 1), this.windowMats[style], specs.map(([x, y, z, sx, sy, sz]) => [x, y, z, sx, sy, sz]), true);
    }
    this.addInstances(new THREE.BoxGeometry(0.12, 0.035, 24), this.whiteLineMat, parkingLines);
    this.addInstances(new THREE.BoxGeometry(1, 0.035, 0.12), this.whiteLineMat, parkingCaps);
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 3.2, 7);
    const leafGeo = new THREE.IcosahedronGeometry(2.35, 1);
    this.addInstances(trunkGeo, this.treeMaterials.trunk, treePositions.map(([x, , z]) => [x, 1.6, z, 0.8, 1, 0.8]), true);
    this.addInstances(leafGeo, this.treeMaterials.leaves, treePositions.map(([x, , z]) => [x, 4, z, 0.86, 1, 0.86]), true);
  }

  buildStreetFurniture() {
    const poles = [], heads = [], lamps = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const px = x * step, pz = z * step;
      for (const sign of [-1, 1]) {
        poles.push([px + sign * 12.8, 4.5, pz - 11.8, 0.2, 9, 0.2]);
        heads.push([px + sign * 12.8, 8.9, pz - 13.1, 1.35, 0.17, 0.28]);
        lamps.push([px + sign * 12.8, 8.65, pz - 13.1, 1, 1, 1]);
      }
    }
    const metal = new THREE.MeshStandardMaterial({ color: '#394a4c', metalness: 0.68, roughness: 0.42 });
    const glow = new THREE.MeshStandardMaterial({ color: '#f5dda0', emissive: '#f4bd6e', emissiveIntensity: 0.2 });
    this.lampMaterials = [glow];
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), metal, poles);
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), metal, heads);
    this.addInstances(new THREE.BoxGeometry(0.82, 0.08, 0.22), glow, lamps);
    const signPosts = [];
    for (let i = -4; i <= 4; i++) {
      signPosts.push([i * 100 + 9.2, 2.2, 15, 0.2, 4.4, 0.2], [15, 2.2, i * 100 + 9.2, 0.2, 4.4, 0.2]);
    }
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), metal, signPosts);

    const signalBodies = [], redLenses = [], amberLenses = [], greenLenses = [];
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) {
      const cx = x * 100, cz = z * 100;
      for (const corner of [[-1, -1], [1, 1]]) {
        const px = cx + corner[0] * 11.5, pz = cz + corner[1] * 11.5;
        signalBodies.push([px, 5.4, pz, 0.5, 1.45, 0.42]);
        redLenses.push([px, 5.82, pz + 0.23, 0.21, 0.21, 0.08]);
        amberLenses.push([px, 5.42, pz + 0.23, 0.21, 0.21, 0.08]);
        greenLenses.push([px, 5.02, pz + 0.23, 0.21, 0.21, 0.08]);
      }
    }
    const signalDark = new THREE.MeshStandardMaterial({ color: '#172022', roughness: 0.48, metalness: 0.32 });
    const red = new THREE.MeshStandardMaterial({ color: '#6e302c', emissive: '#fa5949', emissiveIntensity: 1.7 });
    const amber = new THREE.MeshStandardMaterial({ color: '#61532c', emissive: '#f9c15e', emissiveIntensity: 0.35 });
    const green = new THREE.MeshStandardMaterial({ color: '#285345', emissive: '#66f1a8', emissiveIntensity: 0.35 });
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), signalDark, signalBodies);
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), red, redLenses);
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), amber, amberLenses);
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), green, greenLenses);
    this.signalMaterials = [red, amber, green];
  }

  buildFlyover() {
    const road = new THREE.MeshStandardMaterial({ color: '#303a3d', roughness: 0.74, metalness: 0.03 });
    const edge = new THREE.MeshStandardMaterial({ color: '#59696a', roughness: 0.48, metalness: 0.5 });
    const flyover = new THREE.Group(); flyover.position.z = -400; this.scene.add(flyover);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(420, 0.62, 13), road); deck.position.y = 10.1; deck.receiveShadow = true; deck.castShadow = true; flyover.add(deck);
    const marks = new THREE.Mesh(new THREE.BoxGeometry(412, 0.045, 0.15), this.whiteLineMat); marks.position.set(0, 10.44, 0); flyover.add(marks);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(420, 0.8, 0.3), edge); rail.position.set(0, 10.75, side * 6.45); flyover.add(rail);
    }
    for (const sign of [-1, 1]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(190, 0.55, 13), road);
      ramp.position.set(sign * 300, 5.05, 0); ramp.rotation.z = -sign * 0.052; ramp.receiveShadow = true; ramp.castShadow = true; flyover.add(ramp);
    }
    const piers = [];
    for (let x = -180; x <= 180; x += 60) for (const side of [-1, 1]) {
      piers.push([x, 5, side * 7.8, 1.15, 10, 1.15]);
      this.colliders.push({ x, z: -400 + side * 7.8, hx: 0.8, hz: 0.8 });
    }
    this.addInstances(new THREE.BoxGeometry(1, 1, 1), edge, piers, true).position.z = -400;
  }

  buildRoundabouts() {
    this.roundabouts = [];
    const positions = [[200, 200], [-200, 100], [400, -200]];
    const asphalt = new THREE.MeshStandardMaterial({ color: '#374145', roughness: 0.7 });
    const grass = new THREE.MeshStandardMaterial({ color: '#6c9276', roughness: 0.96 });
    const stone = new THREE.MeshStandardMaterial({ color: '#bbc1b7', roughness: 0.88 });
    for (const [x, z] of positions) {
      this.roundabouts.push({ x, z, radius: 4.2 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.16, 6, 48), new THREE.MeshBasicMaterial({ color: '#e8e5d4' }));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.11, z); this.scene.add(ring);
      const island = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.3, 0.48, 32), stone);
      island.position.set(x, 0.29, z); island.receiveShadow = true; island.castShadow = true; this.scene.add(island);
      const turf = new THREE.Mesh(new THREE.CircleGeometry(3.75, 32), grass);
      turf.rotation.x = -Math.PI / 2; turf.position.set(x, 0.54, z); this.scene.add(turf);
      const planter = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.12, 6, 32), asphalt);
      planter.rotation.x = Math.PI / 2; planter.position.set(x, 0.57, z); this.scene.add(planter);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 2.4, 8), this.treeMaterials.trunk);
      trunk.position.set(x, 1.7, z); trunk.castShadow = true; this.scene.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 1), this.treeMaterials.leaves);
      crown.position.set(x, 3.25, z); crown.castShadow = true; this.scene.add(crown);
      this.colliders.push({ x, z, hx: 0, hz: 0, radius: 4.2 });
    }
  }

  buildTraffic() {
    const colors = ['#e8a651', '#76b9ae', '#d9d8ce', '#a45d56', '#6682a0', '#d8e2dc'];
    const bodyGeo = new THREE.BoxGeometry(1.78, 0.78, 3.9);
    const cabinGeo = new THREE.BoxGeometry(1.5, 0.55, 1.9);
    this.trafficMaterials = colors.map(color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.5, clearcoat: 0.75 }));
    for (let i = 0; i < 18; i++) {
      const group = new THREE.Group(); this.scene.add(group);
      const body = new THREE.Mesh(bodyGeo, this.trafficMaterials[i % colors.length]); body.position.y = 0.74; body.castShadow = true; group.add(body);
      const cabin = new THREE.Mesh(cabinGeo, new THREE.MeshStandardMaterial({ color: '#283b40', roughness: 0.2, metalness: 0.2 })); cabin.position.set(0, 1.33, 0.03); group.add(cabin);
      const vertical = i % 2 === 0;
      const lane = (i % 4 < 2 ? -1 : 1) * 4.5;
      const roadIndex = ((i * 3) % 9) - 4;
      const progress = ((i * 79) % 960) - 480;
      group.position.set(vertical ? roadIndex * 100 + lane : progress, 0, vertical ? progress : roadIndex * 100 + lane);
      const direction = i % 2 ? 1 : -1;
      group.rotation.y = vertical ? (direction > 0 ? Math.PI : 0) : (direction > 0 ? -Math.PI / 2 : Math.PI / 2);
      this.traffic.push({ group, vertical, lane, roadIndex: roadIndex * 100, direction, speed: 7.5 + (i % 4) * 1.7, bodyGeo });
    }
  }

  buildRain() {
    const count = 520;
    this.rainPositions = new Float32Array(count * 6);
    this.rainOffsets = Array.from({ length: count }, (_, i) => ({ x: ((i * 97) % 48) - 24, y: (i * 31) % 30, z: ((i * 67) % 48) - 24 }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#9bc8ce', transparent: true, opacity: 0.33 }));
    this.rain.visible = false; this.scene.add(this.rain);
  }

  createLighting() {
    this.hemi = new THREE.HemisphereLight('#d4e9e5', '#58605b', 1.55); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff0d6', 3.1); this.sun.position.set(-110, 150, 90); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536); this.sun.shadow.camera.left = -150; this.sun.shadow.camera.right = 150; this.sun.shadow.camera.top = 150; this.sun.shadow.camera.bottom = -150; this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 330; this.sun.shadow.bias = -0.00022; this.sun.shadow.normalBias = 0.025; this.scene.add(this.sun);
  }

  addInstances(geometry, material, transforms, castShadow = false) {
    if (!transforms.length) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    const obj = new THREE.Object3D();
    transforms.forEach((t, i) => { obj.position.set(t[0], t[1], t[2]); obj.scale.set(t[3] ?? 1, t[4] ?? 1, t[5] ?? 1); obj.updateMatrix(); mesh.setMatrixAt(i, obj.matrix); });
    mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(mesh);
    return mesh;
  }

  collides(x, z, hx, hz) {
    for (const box of this.colliders) if (Math.abs(x - box.x) < hx + box.hx && Math.abs(z - box.z) < hz + box.hz) return true;
    for (const circle of this.roundabouts || []) if (Math.hypot(x - circle.x, z - circle.z) < circle.radius + Math.min(hx, hz) * 0.55) return true;
    for (const car of this.traffic) if (Math.abs(x - car.group.position.x) < 2.45 && Math.abs(z - car.group.position.z) < 3.1) return true;
    return false;
  }

  update(dt, playerPosition) {
    for (const car of this.traffic) {
      const axis = car.vertical ? 'z' : 'x';
      car.group.position[axis] += car.direction * car.speed * dt;
      if (car.group.position[axis] > half - 14) car.group.position[axis] = -half + 14;
      if (car.group.position[axis] < -half + 14) car.group.position[axis] = half - 14;
    }
    if (this.wet) {
      let n = 0;
      for (const drop of this.rainOffsets) {
        const x = playerPosition.x + drop.x, y = playerPosition.y + drop.y, z = playerPosition.z + drop.z;
        this.rainPositions[n++] = x; this.rainPositions[n++] = y; this.rainPositions[n++] = z;
        this.rainPositions[n++] = x - 0.42; this.rainPositions[n++] = y - 1.15; this.rainPositions[n++] = z - 0.08;
        drop.y -= dt * 28; if (drop.y < -1) drop.y = 26 + (drop.y % 26 + 26) % 26;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
  }

  setWeather(enabled) {
    this.wet = enabled; this.rain.visible = enabled;
    this.roadMat.roughness = enabled ? 0.28 : 0.82;
    this.roadMat.color.set(enabled ? '#1d292e' : '#252d31');
  }

  setDaylight(isDay, scene) {
    this.daylight = isDay ? 1 : 0;
    this.hemi.intensity = isDay ? 1.55 : 0.35;
    this.sun.intensity = isDay ? 3.1 : 0.14;
    this.sun.color.set(isDay ? '#fff0d6' : '#7292bd');
    scene.background.set(isDay ? '#9ab6bd' : '#111b2a');
    scene.fog.color.set(isDay ? '#9ab6bd' : '#111b2a');
    scene.environment = this.environmentMaps[isDay ? 'day' : 'night'];
    scene.fog.near = isDay ? 190 : 125; scene.fog.far = isDay ? 580 : 440;
    this.lampMaterials[0].emissiveIntensity = isDay ? 0.2 : 2.7;
    this.lampMaterials[0].color.set(isDay ? '#f5dda0' : '#fff3c1');
  }
}
