import { GameEngine } from './GameEngine.js';
import { AudioManager } from './AudioManager.js';
import { Progression } from './Progression.js';
import { MissionSystem } from './MissionSystem.js';
import { HUDController } from './HUDController.js';
import { TiltController } from './TiltController.js';

const $ = id => document.getElementById(id);
function showStartupError(error) {
  const message = $('startup-error-message');
  if (message) message.textContent = error?.message || String(error || 'Unknown startup error');
  $('startup-error')?.classList.remove('hidden');
  const start = $('start-drive'); if (start) start.disabled = true;
  console.error('CITY DRIVE 3D startup error:', error);
}
window.addEventListener('error', event => showStartupError(event.error || event.message));
window.addEventListener('unhandledrejection', event => showStartupError(event.reason));
let engine;
try { engine = new GameEngine($('world')); } catch (error) { showStartupError(error); throw error; }
const audio = new AudioManager(); engine.setAudio(audio);
const hud = new HUDController();
let toastTimer = 0, levelTimer = 0;
let lastDistance = 0, distanceXp = 0, cleanBonus = 0, uiTime = 0;
let lastCollisionCount = 0, impactTimer = 0;
let stuckSeconds = 0, gameOver = false;
let activePanel = '', panelWasPaused = false, savedCameraMode = 0, garageDrag = null;
let handbrakePointerId = null, hornPointerId = null;
let steeringTouch = 0;
const held = { left: false, right: false, accelerate: false, brake: false, handbrake: false };
const keys = { left: false, right: false, accelerate: false, brake: false, handbrake: false };

const showToast = message => {
  const node = $('toast'); node.textContent = message; node.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2300);
};

const progression = new Progression(level => {
  $('new-level').textContent = String(level).padStart(2, '0');
  $('level-up').classList.remove('hidden');
  clearTimeout(levelTimer); levelTimer = setTimeout(() => $('level-up').classList.add('hidden'), 3400);
  showToast(`LEVEL ${String(level).padStart(2, '0')} · NEW CITY ROUTES OPEN`);
});

const mission = new MissionSystem(engine.scene, handleMissionComplete);

const tilt = new TiltController(value => { steeringTouch = value; });
tilt.setSensitivity(engine.settings.sensitivity);
const touchDevice = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
let settingSound = 0.5, settingMusic = 0.16;

const fleet = [
  { id: 'vela', name: 'VELA GT', paint: '#c6eddf', unlocked: 1, acceleration: 8.8, topSpeed: 46, handling: 1.18, spec: 'BALANCED · AWD' },
  { id: 'monsoon', name: 'MONSOON RS', paint: '#f0a068', unlocked: 2, acceleration: 10.2, topSpeed: 52, handling: 1.1, spec: 'SPORT · 310 HP' },
  { id: 'solstice', name: 'SOLSTICE R', paint: '#8bb6e8', cost: 450, acceleration: 8.1, topSpeed: 49, handling: 1.28, spec: 'TOURING · RWD' },
  { id: 'nocturne', name: 'NOCTURNE X', paint: '#c4a1ed', unlocked: 4, acceleration: 11.5, topSpeed: 58, handling: 0.98, spec: 'HYPER · 420 HP' }
];
let owned = [];
try { owned = JSON.parse(localStorage.getItem('city-drive-owned') || '["vela"]'); } catch { owned = ['vela']; }
let selectedId = '';
try { selectedId = localStorage.getItem('city-drive-car') || ''; } catch { /* storage may be disabled */ }
let selectedCar = fleet.find(car => car.id === selectedId && owned.includes(car.id)) || fleet.find(car => owned.includes(car.id)) || fleet[0];
engine.vehicle.setPaint(selectedCar.paint);
engine.vehicle.performance = { acceleration: selectedCar.acceleration, topSpeed: selectedCar.topSpeed, handling: selectedCar.handling };

function syncInputs() {
  const touchSteer = (held.right || keys.right ? 1 : 0) - (held.left || keys.left ? 1 : 0);
  const tiltActive = engine.settings.steering === 'tilt' && tilt.enabled;
  const steer = touchSteer || (tiltActive ? steeringTouch : 0);
  engine.vehicle.setInputs({
    left: !tiltActive && !!(held.left || keys.left),
    right: !tiltActive && !!(held.right || keys.right),
    steering: tiltActive ? steer : null,
    accelerate: held.accelerate || keys.accelerate,
    brake: held.brake || keys.brake,
  });
  engine.vehicle.handbrake = held.handbrake || keys.handbrake;
}

function clearDriveInputs() {
  for (const name of Object.keys(held)) held[name] = false;
  for (const name of Object.keys(keys)) keys[name] = false;
  syncInputs();
  audio.horn(false);
}

function showGameOver(reason) {
  if (gameOver) return;
  gameOver = true;
  engine.setPaused(true);
  clearDriveInputs();
  audio.updateEngine(850, false, 0, false);
  $('pause-screen').classList.add('hidden');
  $('panel-screen').classList.add('hidden');
  $('win-screen').classList.add('hidden');
  $('gameover-reason').textContent = reason;
  $('gameover-distance').textContent = `${(engine.vehicle.distance / 1000).toFixed(1)} KM`;
  $('gameover-level').textContent = String(progression.level).padStart(2, '0');
  $('gameover-screen').classList.remove('hidden');
}

function showRaceWin(completed) {
  if (gameOver) return;
  clearDriveInputs();
  engine.setPaused(true);
  audio.updateEngine(850, false, 0, false);
  $('pause-screen').classList.add('hidden');
  $('panel-screen').classList.add('hidden');
  const seconds = Math.floor(mission.finishTime);
  $('win-time').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  $('win-reward').textContent = `+${completed.reward} XP · +150 CR`;
  $('win-screen').classList.remove('hidden');
}

function handleMissionComplete(completed) {
  if (completed.kind === 'sprint') showRaceWin(completed);
  else showToast(`${completed.title} COMPLETE · +${completed.reward} XP · +150 CR`);
}

function resetDrive(returnToMenu = false) {
  gameOver = false; stuckSeconds = 0;
  clearDriveInputs();
  engine.vehicle.reset();
  lastDistance = 0; distanceXp = 0; cleanBonus = 0;
  lastCollisionCount = engine.vehicle.collisionCount;
  mission.reset();
  activePanel = '';
  $('pause-screen').classList.add('hidden');
  $('panel-screen').classList.add('hidden');
  $('gameover-screen').classList.add('hidden');
  $('win-screen').classList.add('hidden');
  $('pause-button').classList.remove('active');
  if (returnToMenu) {
    engine.active = false; engine.setPaused(false); engine.cameraController.mode = 0;
    $('hud').classList.add('hidden'); $('start-screen').classList.remove('hidden');
  } else {
    engine.start();
  }
  hud.update(engine, progression, mission);
}

engine.onStep = dt => {
  if (gameOver) return;
  const car = engine.vehicle;
  if (car.collisionCount > lastCollisionCount) {
    lastCollisionCount = car.collisionCount;
    $('impact-flash').classList.add('impact');
    clearTimeout(impactTimer); impactTimer = setTimeout(() => $('impact-flash').classList.remove('impact'), 240);
    showGameOver('CRASH DETECTED · VEHICLE COLLISION');
    return;
  }
  if (car.boundaryHit) { showGameOver('OUT OF BOUNDS · YOU LEFT MERIDIAN'); return; }
  const delta = Math.max(0, car.distance - lastDistance); lastDistance = car.distance;
  if (car.controls.accelerate && Math.abs(car.speed) < 0.8 && delta < 0.025) stuckSeconds += dt;
  else stuckSeconds = 0;
  if (stuckSeconds >= 7) { showGameOver('VEHICLE STUCK · NO MOVEMENT DETECTED'); return; }
  progression.recordDistance(delta, car.collided);
  if (car.collided) { cleanBonus = 0; distanceXp = 0; }
  else {
    distanceXp += delta; cleanBonus += delta;
    if (distanceXp >= 120) { const chunks = Math.floor(distanceXp / 120); progression.addXp(chunks * 10, 'distance driven'); distanceXp -= chunks * 120; }
    if (cleanBonus >= 350) { const chunks = Math.floor(cleanBonus / 350); progression.addXp(chunks * 18, 'clean driving'); showToast(`CLEAN DRIVE · +${chunks * 18} XP`); cleanBonus -= chunks * 350; }
  }
  mission.update(dt, car, progression, {
    onDiscovery: (_key, x, z) => showToast(`NEW DISTRICT DISCOVERED · ${[['HARBOR','OLD TOWN','NORTH'],['WEST MARKET','DOWNTOWN','EAST QUARTER'],['GARDEN ROW','CIVIC CENTER','SKYLINE']][z][x]}`),
    onCheckpoint: (checkpoint, total) => showToast(checkpoint === total ? 'ALL CHECKPOINTS CLEAR · RETURN TO THE FINISH' : `CHECKPOINT ${checkpoint} / ${total} · ROUTE UPDATED`),
    onMissionFailed: () => showToast('TIME EXPIRED · ROUTE RESET'),
    onComplete: handleMissionComplete
  }, engine.city);
  uiTime += dt;
  if (uiTime >= 0.09) { hud.update(engine, progression, mission); uiTime = 0; }
  syncInputs();
};

function pauseGame(value = !engine.paused) {
  if (!engine.active || activePanel || gameOver) return;
  engine.setPaused(value);
  $('pause-screen').classList.toggle('hidden', !value);
  $('pause-button').classList.toggle('active', value);
  if (value) {
    held.accelerate = held.brake = held.left = held.right = held.handbrake = false;
    keys.accelerate = keys.brake = keys.left = keys.right = keys.handbrake = false;
    syncInputs();
    audio.updateEngine(850, false, 0, false); audio.horn(false);
  }
}

function startGame() {
  audio.start();
  gameOver = false;
  engine.start();
  $('start-screen').classList.add('hidden'); $('hud').classList.remove('hidden'); $('gameover-screen').classList.add('hidden');
  $('win-screen').classList.add('hidden');
  if (touchDevice) document.body.classList.add('touch-device');
  engine.cameraController.update(1);
  showToast(mission.current.kind === 'sprint' ? 'GPS ROUTE ACTIVE · FOLLOW THE CHECKPOINTS' : 'MERIDIAN IS YOURS · FIND YOUR OWN ROUTE');
}

function setDay(value) {
  engine.setDay(value);
  $('day-toggle').innerHTML = value ? '◐ <span>DAY</span>' : '☾ <span>NIGHT</span>';
  $('day-toggle').classList.toggle('active', !value);
}

function setWeather(value) {
  engine.setWeather(value);
  $('weather-toggle').innerHTML = value ? '☂ <span>RAIN</span>' : '☀ <span>DRY</span>';
  $('weather-toggle').classList.toggle('active', value);
}

function panelShell(kicker, title, copy, body) {
  return `<div class="panel-kicker">${kicker}</div><h2 class="panel-title">${title}</h2><p class="panel-copy">${copy}</p>${body}`;
}

function settingsMarkup() {
  const graphics = engine.settings.graphics;
  const steering = engine.settings.steering;
  const camera = engine.cameraController.mode;
  const tiltStatus = tilt.enabled ? 'MOTION ACTIVE · TAP TO RECALIBRATE' : tilt.supported ? 'Allow motion access on this device' : 'Motion sensors unavailable · use touch controls';
  return panelShell('DRIVE SETUP', 'SETTINGS', 'Tune the city and controls to suit your setup.', `
    <div class="setting-row"><div><strong>GRAPHICS</strong><small>Rendering and shadow quality</small></div><div class="segmented" data-setting-group="graphics">${['low','medium','high'].map(x => `<button data-setting="graphics" data-value="${x}" class="${graphics === x ? 'selected' : ''}">${x.toUpperCase()}</button>`).join('')}</div></div>
    <div class="setting-row"><div><strong>STEERING</strong><small>Touch buttons or phone tilt</small></div><div class="segmented" data-setting-group="steering"><button data-setting="steering" data-value="touch" class="${steering === 'touch' ? 'selected' : ''}">TOUCH</button><button data-setting="steering" data-value="tilt" class="${steering === 'tilt' ? 'selected' : ''}">TILT</button></div></div>
    <div class="setting-row"><div><strong>TILT CONTROLS</strong><small id="tilt-status">${tiltStatus}</small></div><button id="tilt-start" class="setting-action">${tilt.enabled ? 'RECALIBRATE' : 'START TILT CONTROLS'}</button></div>
    <div class="setting-row range-row"><div><strong>SENSITIVITY</strong><small>Steering response</small></div><input id="sensitivity-range" type="range" min="0.45" max="1.65" step="0.05" value="${engine.settings.sensitivity}" aria-label="Steering sensitivity"></div>
    <div class="setting-row"><div><strong>TIME OF DAY</strong><small>Set the city lighting</small></div><div class="segmented"><button data-setting="day" data-value="day" class="${!engine.settings.night ? 'selected' : ''}">DAY</button><button data-setting="day" data-value="night" class="${engine.settings.night ? 'selected' : ''}">NIGHT</button></div></div>
    <div class="setting-row"><div><strong>WEATHER</strong><small>Rain and wet streets</small></div><div class="segmented"><button data-setting="weather" data-value="dry" class="${!engine.settings.rain ? 'selected' : ''}">DRY</button><button data-setting="weather" data-value="rain" class="${engine.settings.rain ? 'selected' : ''}">RAIN</button></div></div>
    <div class="setting-row"><div><strong>CAMERA</strong><small>Choose your driving view</small></div><div class="segmented">${['CHASE','COCKPIT','FRONT'].map((name,i) => `<button data-setting="camera" data-value="${i}" class="${camera === i ? 'selected' : ''}">${name}</button>`).join('')}</div></div>
    <div class="setting-row"><div><strong>CONTROL LAYOUT</strong><small>Choose your on-screen spacing</small></div><div class="segmented"><button data-setting="layout" data-value="standard" class="${engine.settings.layout !== 'compact' ? 'selected' : ''}">STANDARD</button><button data-setting="layout" data-value="compact" class="${engine.settings.layout === 'compact' ? 'selected' : ''}">COMPACT</button></div></div>
    <div class="setting-row range-row"><div><strong>SOUND</strong><small>Engine, horn and city ambience</small></div><input id="sound-range" type="range" min="0" max="1" step="0.05" value="${settingSound}" aria-label="Sound volume"></div>
    <div class="setting-row range-row"><div><strong>MUSIC</strong><small>Ambient audio level</small></div><input id="music-range" type="range" min="0" max="1" step="0.05" value="${settingMusic}" aria-label="Music volume"></div>
    <div class="settings-foot">${touchDevice ? 'Touch pedals · on-screen steering · keyboard support' : 'WASD or arrow keys · Space handbrake · C camera · H horn · R reverse'}</div>`);
}

function carUnlocked(car) { return owned.includes(car.id) || progression.level >= (car.unlocked || Infinity); }

function garageMarkup() {
  const cards = fleet.map(car => {
    const isOwned = owned.includes(car.id), unlocked = carUnlocked(car);
    const access = isOwned ? (selectedCar.id === car.id ? 'SELECTED' : 'DRIVE') : unlocked ? 'UNLOCK' : car.cost ? `${car.cost} CR` : `LVL ${car.unlocked}`;
    return `<button class="car-card ${selectedCar.id === car.id ? 'selected' : ''} ${!unlocked ? 'locked' : ''}" data-car="${car.id}"><span class="car-swatch" style="--paint:${car.paint}"></span><span class="car-specs"><b>${car.name}</b><small>${car.spec} · ${Math.round(car.topSpeed * 3.6)} KM/H</small></span><span class="car-access">${access}</span></button>`;
  }).join('');
  return panelShell('YOUR COLLECTION', 'THE GARAGE', 'A little more power changes the whole city. Drag the car in the scene to inspect it.', `
    <div class="setting-row"><div><strong>CITY CREDITS</strong><small>Earned from driving missions</small></div><span class="garage-balance">◈ ${progression.credits} CR</span></div>
    <div class="setting-row"><div><strong>FUEL</strong><small>${Math.round(engine.vehicle.fuel)}% remaining</small></div><button id="refuel-button" class="setting-action" ${engine.vehicle.fuel >= 99 || progression.credits < 25 ? 'disabled' : ''}>${engine.vehicle.fuel >= 99 ? 'TANK FULL' : 'REFUEL · 25 CR'}</button></div>
    <div id="car-turntable" class="car-list">${cards}</div>
    <div class="garage-note">Cars unlock with driver levels or city credits. Your selected ride updates in the live 3D scene.</div>`);
}

function profileMarkup() {
  return panelShell('MERIDIAN DRIVER RECORD', `LEVEL ${String(progression.level).padStart(2, '0')}`, 'A little more road. A little more of the city becomes yours.', `
    <div class="profile-stats">
      <div class="profile-stat"><small>EXPERIENCE</small><b>${progression.xp} <i>/ ${progression.nextLevelXp} XP</i></b><div class="xp-track"><i style="width:${progression.xp / progression.nextLevelXp * 100}%"></i></div></div>
      <div class="profile-stat"><small>LIFETIME DISTANCE</small><b>${(progression.totalDistance / 1000).toFixed(1)} <i>KM</i></b></div>
      <div class="profile-stat"><small>CITY CREDITS</small><b>${progression.credits} <i>CR</i></b></div>
      <div class="profile-stat"><small>NEIGHBORHOODS FOUND</small><b>${progression.discovered.size} <i>/ 9</i></b></div>
    </div>
    <div class="garage-note">CURRENT RIDE · ${selectedCar.name}</div>`);
}

function openPanel(name) {
  if (activePanel) return;
  activePanel = name; panelWasPaused = engine.paused;
  if (engine.active) engine.setPaused(true);
  $('pause-screen').classList.add('hidden');
  $('panel-content').innerHTML = name === 'garage' ? garageMarkup() : name === 'profile' ? profileMarkup() : settingsMarkup();
  $('panel-screen').classList.remove('hidden');
  if (name === 'garage') {
    savedCameraMode = engine.cameraController.mode;
    engine.camera.position.set(engine.vehicle.root.position.x + 4.2, 3.4, engine.vehicle.root.position.z + 7.8);
    engine.camera.lookAt(engine.vehicle.root.position.x, 0.95, engine.vehicle.root.position.z);
  }
}

function closePanel() {
  if (!activePanel) return;
  if (activePanel === 'garage') {
    engine.vehicle.yaw = engine.vehicle.root.rotation.y;
    engine.cameraController.mode = savedCameraMode;
  }
  activePanel = '';
  $('panel-screen').classList.add('hidden');
  if (engine.active) engine.setPaused(panelWasPaused);
  if (engine.active && !panelWasPaused) engine.cameraController.update(0.3);
  if (panelWasPaused) $('pause-screen').classList.remove('hidden');
}

function selectCar(id) {
  const car = fleet.find(item => item.id === id); if (!car) return;
  if (!owned.includes(car.id)) {
    if (progression.level >= (car.unlocked || Infinity)) {
      owned.push(car.id);
    } else if (car.cost && progression.credits >= car.cost) {
      progression.credits -= car.cost; progression.save(); owned.push(car.id);
      showToast(`${car.name} ADDED TO YOUR COLLECTION`);
    } else {
      showToast(car.cost ? `NEED ${car.cost - progression.credits} MORE CITY CREDITS` : `REACH DRIVER LEVEL ${car.unlocked} TO UNLOCK`); return;
    }
    try { localStorage.setItem('city-drive-owned', JSON.stringify(owned)); } catch { /* storage may be disabled */ }
  }
  selectedCar = car;
  try { localStorage.setItem('city-drive-car', car.id); } catch { /* storage may be disabled */ }
  engine.vehicle.setPaint(car.paint);
  engine.vehicle.performance = { acceleration: car.acceleration, topSpeed: car.topSpeed, handling: car.handling };
  $('panel-content').innerHTML = garageMarkup();
}

function enableTiltFromButton() {
  if (!tilt.supported) { showToast('MOTION SENSOR NOT AVAILABLE · TOUCH STEERING IS READY'); return; }
  tilt.enable().then(() => {
    engine.settings.steering = 'tilt';
    $('tilt-status').textContent = 'MOTION ACTIVE · TILT NOW TO CALIBRATE';
    $('tilt-start').textContent = 'RECALIBRATE';
    document.querySelectorAll('[data-setting="steering"]').forEach(btn => btn.classList.toggle('selected', btn.dataset.value === 'tilt'));
    $('tilt-button').classList.add('active');
    showToast('TILT STEERING ENABLED · HOLD LEVEL TO CALIBRATE');
  }).catch(error => showToast(error.message));
}

$('start-drive').addEventListener('click', startGame);
$('pause-button').addEventListener('click', () => pauseGame(true));
$('resume-button').addEventListener('click', () => pauseGame(false));
$('restart-button').addEventListener('click', () => { resetDrive(false); showToast('DRIVE RESET · MERIDIAN AWAITS'); });
$('retry-button').addEventListener('click', () => { resetDrive(false); showToast('NEW DRIVE · WATCH THE ROAD'); });
$('menu-button').addEventListener('click', () => { resetDrive(true); showToast('BACK IN THE GARAGE · TAKE ANOTHER RUN'); });
$('win-replay').addEventListener('click', () => { resetDrive(false); showToast('GPS ROUTE RESET · GOOD LUCK'); });
$('win-continue').addEventListener('click', () => { $('win-screen').classList.add('hidden'); engine.setPaused(false); showToast('RACE WON · FREE DRIVE CONTINUES'); });
$('camera-button').addEventListener('click', () => showToast(`CAMERA · ${engine.cameraController.cycle()}`));
$('reverse-button').addEventListener('click', () => {
  if (Math.abs(engine.vehicle.speed) > 2) { showToast('SLOW DOWN BEFORE CHANGING GEAR'); return; }
  engine.vehicle.reverse = !engine.vehicle.reverse;
  audio.gearShift();
  $('reverse-button').classList.toggle('active', engine.vehicle.reverse);
  showToast(engine.vehicle.reverse ? 'REVERSE GEAR · HOLD THROTTLE TO BACK UP' : 'DRIVE GEAR');
});
$('handbrake-button').addEventListener('pointerdown', event => { event.preventDefault(); handbrakePointerId = event.pointerId; $('handbrake-button').setPointerCapture?.(event.pointerId); held.handbrake = true; $('handbrake-button').classList.add('active'); syncInputs(); });
const releaseHandbrake = event => { if (handbrakePointerId !== null && event.pointerId === handbrakePointerId) { handbrakePointerId = null; held.handbrake = false; $('handbrake-button').classList.remove('active'); syncInputs(); } };
$('handbrake-button').addEventListener('pointerup', releaseHandbrake); $('handbrake-button').addEventListener('pointercancel', releaseHandbrake);
$('horn-button').addEventListener('pointerdown', event => { event.preventDefault(); hornPointerId = event.pointerId; $('horn-button').setPointerCapture?.(event.pointerId); audio.start(); audio.horn(true); $('horn-button').classList.add('active'); });
const releaseHorn = event => { if (hornPointerId !== null && event.pointerId === hornPointerId) { hornPointerId = null; audio.horn(false); $('horn-button').classList.remove('active'); } };
$('horn-button').addEventListener('pointerup', releaseHorn); $('horn-button').addEventListener('pointercancel', releaseHorn);
$('tilt-button').addEventListener('click', () => {
  if (!tilt.enabled) { openPanel('settings'); return; }
  engine.settings.steering = engine.settings.steering === 'tilt' ? 'touch' : 'tilt';
  $('tilt-button').classList.toggle('active', engine.settings.steering === 'tilt');
  showToast(`STEERING · ${engine.settings.steering.toUpperCase()}`);
});
$('weather-toggle').addEventListener('click', () => setWeather(!engine.settings.rain));
$('day-toggle').addEventListener('click', () => setDay(engine.settings.night));
$('mission-cycle').addEventListener('click', () => { mission.cycle(); showToast(`NEW ROUTE · ${mission.current.title}`); });
$('panel-close').addEventListener('click', closePanel);
$('panel-screen').addEventListener('click', event => { if (event.target === $('panel-screen')) closePanel(); });
document.querySelectorAll('[data-panel]').forEach(button => button.addEventListener('click', () => openPanel(button.dataset.panel)));

$('panel-content').addEventListener('click', event => {
  if (event.target.id === 'refuel-button') {
    if (progression.credits < 25 || engine.vehicle.fuel >= 99) { showToast('NEED 25 CITY CREDITS TO REFUEL'); return; }
    progression.credits -= 25; progression.save(); engine.vehicle.fuel = 100; audio.gearShift(); showToast('TANK FULL · READY TO DRIVE');
    $('panel-content').innerHTML = garageMarkup(); return;
  }
  const carButton = event.target.closest('[data-car]');
  if (carButton) { selectCar(carButton.dataset.car); return; }
  const button = event.target.closest('[data-setting]');
  if (!button) return;
  const { setting, value } = button.dataset;
  if (setting === 'graphics') {
    engine.setGraphics(value);
  } else if (setting === 'steering') {
    if (value === 'tilt' && !tilt.enabled) { enableTiltFromButton(); return; }
    engine.settings.steering = value;
    $('tilt-button').classList.toggle('active', value === 'tilt');
  } else if (setting === 'day') setDay(value === 'day');
  else if (setting === 'weather') setWeather(value === 'rain');
  else if (setting === 'camera') engine.cameraController.mode = Number(value);
  else if (setting === 'layout') { engine.settings.layout = value; $('hud').classList.toggle('compact', value === 'compact'); }
  document.querySelectorAll(`[data-setting="${setting}"]`).forEach(item => item.classList.toggle('selected', item.dataset.value === value));
});

$('panel-content').addEventListener('input', event => {
  if (event.target.id === 'sensitivity-range') {
    engine.settings.sensitivity = Number(event.target.value); tilt.setSensitivity(engine.settings.sensitivity);
  } else if (event.target.id === 'sound-range') {
    settingSound = Number(event.target.value); audio.setVolume(settingSound);
  } else if (event.target.id === 'music-range') {
    settingMusic = Number(event.target.value); audio.setMusic(settingMusic);
  }
});
$('panel-content').addEventListener('click', event => { if (event.target.id === 'tilt-start') enableTiltFromButton(); });
$('panel-content').addEventListener('pointerdown', event => {
  if (event.target.closest('#car-turntable')) { garageDrag = { x: event.clientX, yaw: engine.vehicle.root.rotation.y }; }
});
$('panel-content').addEventListener('pointermove', event => {
  if (garageDrag && activePanel === 'garage') engine.vehicle.root.rotation.y = garageDrag.yaw + (event.clientX - garageDrag.x) * 0.012;
});
window.addEventListener('pointerup', () => { garageDrag = null; });

document.querySelectorAll('[data-control]').forEach(button => {
  const name = button.dataset.control;
  button.addEventListener('pointerdown', event => {
    event.preventDefault(); button.setPointerCapture?.(event.pointerId);
    held[name] = true; button.classList.add('pressed'); syncInputs();
  });
  const release = () => { held[name] = false; button.classList.remove('pressed'); syncInputs(); };
  button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
});

const keyMap = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'accelerate', KeyW: 'accelerate', ArrowDown: 'brake', KeyS: 'brake',
  Space: 'handbrake'
};
window.addEventListener('keydown', event => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(event.code)) event.preventDefault();
  if (event.code === 'Escape') { if (activePanel) closePanel(); else if (engine.active) pauseGame(); return; }
  if (event.repeat || activePanel) return;
  const input = keyMap[event.code]; if (input) { keys[input] = true; syncInputs(); }
  if (event.code === 'KeyC') $('camera-button').click();
  if (event.code === 'KeyR') $('reverse-button').click();
  if (event.code === 'KeyH') { audio.start(); audio.horn(true); }
});
window.addEventListener('keyup', event => {
  const input = keyMap[event.code]; if (input) { keys[input] = false; syncInputs(); }
  if (event.code === 'KeyH') audio.horn(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && engine.active && !engine.paused) pauseGame(true); });

hud.update(engine, progression, mission);
