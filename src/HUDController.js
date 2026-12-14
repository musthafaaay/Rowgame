const regionNames = [
  ['HARBOR DISTRICT', 'OLD TOWN', 'NORTH HEIGHTS'],
  ['WEST MARKET', 'DOWNTOWN · EAST', 'EAST QUARTER'],
  ['GARDEN ROW', 'CIVIC CENTER', 'SKYLINE DISTRICT']
];

export class HUDController {
  constructor() {
    this.el = id => document.getElementById(id);
    this.lastDraw = 0;
    this.map = this.el('minimap'); this.ctx = this.map.getContext('2d');
  }

  update(engine, progression, mission, now = performance.now()) {
    const car = engine.vehicle;
    const kmh = Math.round(Math.abs(car.speed) * 3.6);
    this.el('speed-value').textContent = String(kmh).padStart(2, '0');
    this.el('speed-arc').style.strokeDashoffset = String(358 - 358 * Math.min(kmh / 240, 1));
    this.el('rpm-value').textContent = (car.rpm / 1000).toFixed(1);
    this.el('rpm-bar').style.width = `${Math.min(100, (car.rpm - 700) / 6200 * 100)}%`;
    this.el('rpm-bar').classList.toggle('rpm-hot', car.rpm > 5900);
    this.el('gear-value').textContent = !engine.active ? 'P' : car.reverse ? 'R' : 'D';
    this.el('engine-state').textContent = car.fuel < 10 ? 'LOW FUEL' : engine.active && !engine.paused ? 'RUNNING' : engine.paused ? 'PAUSED' : 'READY';
    this.el('fuel-value').textContent = `⛽ ${Math.round(car.fuel)}%`;
    this.el('fuel-value').classList.toggle('fuel-low', car.fuel < 12);
    this.el('level-value').textContent = String(progression.level).padStart(2, '0');
    this.el('start-level').textContent = String(progression.level).padStart(2, '0');
    this.el('xp-value').textContent = `${progression.xp} / ${progression.nextLevelXp} XP`;
    this.el('xp-bar').style.width = `${progression.xp / progression.nextLevelXp * 100}%`;
    const gx = Math.max(0, Math.min(2, Math.floor((car.root.position.x + 450) / 300)));
    const gz = Math.max(0, Math.min(2, Math.floor((car.root.position.z + 450) / 300)));
    const district = regionNames[gz][gx];
    this.el('district-name').textContent = district;
    this.el('location-label').textContent = district;
    this.el('mission-title').textContent = mission.current.title;
    this.el('mission-description').textContent = mission.completed ? 'Drive complete. Choose another route to keep earning.' : mission.current.description;
    this.el('mission-progress').textContent = mission.progressLabel;
    this.el('mission-reward').textContent = mission.completed ? 'COMPLETE' : `+${mission.current.reward} XP`;
    this.el('mission-bar').style.width = `${mission.completed ? 100 : mission.progressPercent}%`;
    const target = mission.navigationTarget;
    this.el('mission-navigation').classList.toggle('hidden', !target);
    if (target) {
      const dx = target.x - car.root.position.x;
      const dz = target.z - car.root.position.z;
      const relative = Math.atan2(Math.sin(Math.atan2(dx, -dz) + car.yaw), Math.cos(Math.atan2(dx, -dz) + car.yaw));
      const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
      const arrowIndex = Math.round(((relative + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
      const distance = Math.abs(dx) + Math.abs(dz);
      this.el('nav-arrow').textContent = arrows[arrowIndex];
      this.el('nav-target').textContent = mission.navigationLabel;
      this.el('nav-direction').textContent = Math.abs(relative) < Math.PI / 8 ? 'STRAIGHT AHEAD' : Math.abs(relative) > Math.PI * 0.82 ? 'TURN AROUND' : relative > 0 ? 'TURN RIGHT' : 'TURN LEFT';
      this.el('nav-distance').textContent = distance >= 1000 ? `${(distance / 1000).toFixed(1)} KM` : `${Math.ceil(distance)} M`;
    }
    if (now - this.lastDraw > 90) { this.drawMap(car, mission); this.lastDraw = now; }
  }

  drawMap(car, mission) {
    const { ctx, map } = this; const w = map.width, h = map.height, scale = 0.155;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(8,17,19,.9)'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(236,239,222,.12)'; ctx.lineWidth = 1;
    for (let x = -500; x <= 500; x += 100) {
      const screenX = w / 2 + (x - car.root.position.x) * scale;
      ctx.beginPath(); ctx.moveTo(screenX, 0); ctx.lineTo(screenX, h); ctx.stroke();
    }
    for (let z = -500; z <= 500; z += 100) {
      const screenY = h / 2 + (z - car.root.position.z) * scale;
      ctx.beginPath(); ctx.moveTo(0, screenY); ctx.lineTo(w, screenY); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(145,167,158,.38)'; ctx.lineWidth = 3.4;
    for (let x = -500; x <= 500; x += 100) { const sx = w / 2 + (x - car.root.position.x) * scale; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, h); ctx.stroke(); }
    for (let z = -500; z <= 500; z += 100) { const sy = h / 2 + (z - car.root.position.z) * scale; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(w, sy); ctx.stroke(); }
    const target = mission.navigationTarget;
    if (target) {
      const road = value => Math.round(value / 100) * 100;
      const roadX = road(car.root.position.x), roadZ = road(car.root.position.z);
      const targetRoadX = road(target.x), targetRoadZ = road(target.z);
      const route = [
        [car.root.position.x, car.root.position.z],
        [roadX, car.root.position.z],
        [roadX, roadZ],
        [targetRoadX, roadZ],
        [targetRoadX, targetRoadZ],
        [target.x, target.z]
      ];
      ctx.save(); ctx.beginPath();
      route.forEach(([x, z], index) => {
        const px = w / 2 + (x - car.root.position.x) * scale;
        const py = h / 2 + (z - car.root.position.z) * scale;
        if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = 'rgba(141,255,197,.92)'; ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.setLineDash([6, 4]); ctx.lineDashOffset = -(performance.now() / 110) % 10; ctx.shadowColor = '#61ffc0'; ctx.shadowBlur = 7; ctx.stroke(); ctx.restore();

      const mx = w / 2 + (target.x - car.root.position.x) * scale;
      const my = h / 2 + (target.z - car.root.position.z) * scale;
      const isFinish = mission.navigationLabel === 'FINISH LINE';
      ctx.beginPath();
      if (isFinish) ctx.rect(mx - 5, my - 5, 10, 10); else ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isFinish ? '#ffe29b' : '#8dffc5'; ctx.fill();
      ctx.beginPath(); ctx.arc(mx, my, 8, 0, Math.PI * 2); ctx.strokeStyle = isFinish ? 'rgba(255,226,155,.55)' : 'rgba(141,255,197,.45)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-car.yaw);
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 5); ctx.lineTo(0, 3); ctx.lineTo(-5, 5); ctx.closePath();
    ctx.fillStyle = '#effff8'; ctx.shadowColor = '#73ffc0'; ctx.shadowBlur = 8; ctx.fill(); ctx.restore();
  }
}
