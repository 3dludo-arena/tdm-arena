import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ================== CONFIG ==================
const TOTAL_FIGHTERS = 25;
const ARENA_HALF = 78;
const ROOM_CENTER_X = 240;
const ROOM_HALF = 14;
const MAX_LIVES = 3;
const MAX_HP = 100;

const PLAYER_NAMES = [
  'Shadow_US', 'Kai_JP', 'Lucas_BR', 'Rohan_IN', 'Ahmed_AE', 'Elena_RU',
  'Minho_KR', 'Max_DE', 'Chloe_FR', 'Rizky_ID', 'Liam_CA', 'Noah_AU',
  'SniperRaj', 'Vortex_UK', 'Zane_US', 'Yuki_JP', 'Mateo_BR', 'Omar_AE',
  'Dmitri_RU', 'Jisoo_KR', 'Lukas_DE', 'Aarav_IN', 'Leo_FR', 'Jack_AU'
];

const UNIQUE_COLORS = [
  0xef4444, 0x3b82f6, 0x10b981, 0xa855f7, 0xec4899, 0x14b8a6,
  0xf97316, 0x6366f1, 0x84cc16, 0x06b6d4, 0xeab308, 0xf43f5e,
  0x22d3ee, 0xc084fc, 0x4ade80, 0xfb7185, 0x60a5fa, 0xfbbf24,
  0x34d399, 0x818cf8, 0xfb923c, 0x2dd4bf, 0xe879f9, 0xa3e635
];

const WEAPONS = {
  akm: { name: 'M416', damage: 15, fireRate: 0.10, magSize: 30, totalAmmo: 250, reloadTime: 0.55, range: 115, spread: 0.015 },
  pistol: { name: 'Pistol', damage: 9, fireRate: 0.24, magSize: 10, totalAmmo: 50, reloadTime: 0.45, range: 70, spread: 0.025 },
  sniper: { name: 'Sniper', damage: 34, fireRate: 1.05, magSize: 5, totalAmmo: 25, reloadTime: 0.95, range: 220, spread: 0.002 }
};

// ================== DOM ==================
const canvas = document.getElementById('game-canvas');
const disclaimerScreen = document.getElementById('disclaimer-screen');
const enterBtn = document.getElementById('enter-btn');
const profileModal = document.getElementById('profile-modal');
const playerNameInput = document.getElementById('player-name-input');
const playerCountrySelect = document.getElementById('player-country-select');
const saveProfileBtn = document.getElementById('save-profile-btn');
const profileBadge = document.getElementById('profile-badge');
const profileDisplayName = document.getElementById('profile-display-name');
const profileDisplayCountry = document.getElementById('profile-display-country');
const statMatchesEl = document.getElementById('stat-matches');
const statKillsEl = document.getElementById('stat-kills');
const statHighestEl = document.getElementById('stat-highest');
const statKdEl = document.getElementById('stat-kd');
const modeScreen = document.getElementById('mode-screen');
const modeFriendsBtn = document.getElementById('mode-friends');
const modeRushBtn = document.getElementById('mode-rush');
const waitingHud = document.getElementById('waiting-hud');
const waitingTimerEl = document.getElementById('waiting-timer');
const scopeOverlay = document.getElementById('scope-overlay');
const scope2xOverlay = document.getElementById('scope-2x-overlay');
const endScreen = document.getElementById('end-screen');
const hud = document.getElementById('hud');
const crosshair = document.getElementById('crosshair');
const hitMarker = document.getElementById('hit-marker');
const shieldBadge = document.getElementById('shield-badge');
const respawnBanner = document.getElementById('respawn-banner');
const respawnTimerEl = document.getElementById('respawn-timer');
const aliveCountEl = document.getElementById('alive-count');
const killCountEl = document.getElementById('kill-count');
const livesCountEl = document.getElementById('lives-count');
const fpsCountEl = document.getElementById('fps-count');
const camModeEl = document.getElementById('cam-mode');
const hpBarEl = document.getElementById('hp-bar');
const hpTextEl = document.getElementById('hp-text');
const medkitCountEl = document.getElementById('medkit-count');
const slotAkmEl = document.getElementById('slot-akm');
const slotPistolEl = document.getElementById('slot-pistol');
const slotSniperEl = document.getElementById('slot-sniper');
const slotAkmAmmoEl = document.getElementById('slot-akm-ammo');
const slotPistolAmmoEl = document.getElementById('slot-pistol-ammo');
const slotSniperAmmoEl = document.getElementById('slot-sniper-ammo');
const weaponNameEl = document.getElementById('weapon-name');
const ammoDisplayEl = document.getElementById('ammo-display');
const killFeedEl = document.getElementById('kill-feed');
const endTitleEl = document.getElementById('end-title');
const leaderboardBodyEl = document.getElementById('leaderboard-body');
const mobileControlsEl = document.getElementById('mobile-controls');

// ================== STATE ==================
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let joyX = 0;
let joyY = 0;
let smoothJoyX = 0;
let smoothJoyY = 0;
let targetYaw = 0;
let targetPitch = 0.12;

let playerProfile = JSON.parse(localStorage.getItem('tdm_profile') || 'null');
let gameState = 'disclaimer';
let waitingTimeLeft = 12;
let waitingInterval = null;
let isFPS = false;
let isScopeOpen = false;
let fighters = [];
let player = null;
let eliminationOrder = [];
let tracers = [];
let fpsGunRig = null;

const sniperAudio = new Audio('./sniper%20sound.mp3');

function updateProfileUI() {
  if (!playerProfile) return;
  playerProfile.matches = playerProfile.matches || 0;
  playerProfile.totalKills = playerProfile.totalKills || 0;
  playerProfile.totalDeaths = playerProfile.totalDeaths || 0;
  playerProfile.highestKills = playerProfile.highestKills || 0;

  if (profileDisplayName) profileDisplayName.textContent = playerProfile.name;
  if (profileDisplayCountry) profileDisplayCountry.textContent = playerProfile.country;
  if (statMatchesEl) statMatchesEl.textContent = playerProfile.matches;
  if (statKillsEl) statKillsEl.textContent = playerProfile.totalKills;
  if (statHighestEl) statHighestEl.textContent = playerProfile.highestKills;

  const kd = playerProfile.matches > 0
    ? (playerProfile.totalKills / playerProfile.matches).toFixed(2)
    : '0.00';
  if (statKdEl) statKdEl.textContent = kd;
}

function openModeScreen() {
  clearInterval(waitingInterval);
  disclaimerScreen.classList.add('hidden');
  profileModal.classList.add('hidden');
  waitingHud.classList.add('hidden');
  scopeOverlay.classList.add('hidden');
  scope2xOverlay.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.add('hidden');
  crosshair.classList.add('hidden');
  if (mobileControlsEl) mobileControlsEl.classList.add('hidden');
  modeScreen.classList.remove('hidden');
  isScopeOpen = false;
  if (fpsGunRig) fpsGunRig.visible = false;
  document.exitPointerLock?.();
  gameState = 'mode';
}

function openProfileOrMode() {
  disclaimerScreen.classList.add('hidden');
  if (!playerProfile) {
    profileModal.classList.remove('hidden');
    gameState = 'profile';
  } else {
    updateProfileUI();
    openModeScreen();
  }
}

// Skip disclaimer if coming back from Friends Room (no auto-timer)
if (new URLSearchParams(window.location.search).get('mode') === 'select') {
  updateProfileUI();
  openModeScreen();
}

enterBtn.addEventListener('click', openProfileOrMode);

saveProfileBtn.addEventListener('click', () => {
  const name = (playerNameInput.value || '').trim() || 'Player';
  const country = playerCountrySelect.value;
  playerProfile = {
    ...(playerProfile || {}),
    name,
    country,
    matches: (playerProfile && playerProfile.matches) || 0,
    totalKills: (playerProfile && playerProfile.totalKills) || 0,
    totalDeaths: (playerProfile && playerProfile.totalDeaths) || 0,
    highestKills: (playerProfile && playerProfile.highestKills) || 0
  };
  localStorage.setItem('tdm_profile', JSON.stringify(playerProfile));
  updateProfileUI();
  openModeScreen();
});

if (profileBadge) {
  profileBadge.style.cursor = 'pointer';
  profileBadge.addEventListener('click', (e) => {
    e.stopPropagation();
    playerNameInput.value = playerProfile ? playerProfile.name : '';
    if (playerProfile && playerProfile.country) playerCountrySelect.value = playerProfile.country;
    updateProfileUI();
    modeScreen.classList.add('hidden');
    profileModal.classList.remove('hidden');
    gameState = 'profile';
  });
}

// OPEN FRIENDS PRIVATE ROOM
modeFriendsBtn.addEventListener('click', () => {
  window.location.href = 'friends.html';
});

modeRushBtn.addEventListener('click', enterWaitingRoom);

// ================== SOUNDS ==================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function createNoiseBuffer(duration = 0.35) {
  const length = audioCtx.sampleRate * duration;
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}
const noiseBuffer = createNoiseBuffer(0.35);

function playShotSound(isAkm) {
  if (audioCtx.state === 'suspended') return;
  const now = audioCtx.currentTime;

  const crack = audioCtx.createBufferSource();
  crack.buffer = noiseBuffer;
  const crackFilter = audioCtx.createBiquadFilter();
  crackFilter.type = 'highpass';
  crackFilter.frequency.setValueAtTime(isAkm ? 1100 : 1600, now);
  const crackGain = audioCtx.createGain();
  crackGain.gain.setValueAtTime(isAkm ? 0.24 : 0.16, now);
  crackGain.gain.exponentialRampToValueAtTime(0.001, now + (isAkm ? 0.1 : 0.06));
  crack.connect(crackFilter).connect(crackGain).connect(audioCtx.destination);
  crack.start(now);
  crack.stop(now + 0.12);

  const body = audioCtx.createBufferSource();
  body.buffer = noiseBuffer;
  const bodyFilter = audioCtx.createBiquadFilter();
  bodyFilter.type = 'bandpass';
  bodyFilter.frequency.setValueAtTime(isAkm ? 520 : 850, now);
  bodyFilter.Q.setValueAtTime(0.9, now);
  const bodyGain = audioCtx.createGain();
  bodyGain.gain.setValueAtTime(isAkm ? 0.3 : 0.18, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + (isAkm ? 0.18 : 0.1));
  body.connect(bodyFilter).connect(bodyGain).connect(audioCtx.destination);
  body.start(now);
  body.stop(now + 0.22);

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(isAkm ? 165 : 230, now);
  osc.frequency.exponentialRampToValueAtTime(32, now + (isAkm ? 0.13 : 0.08));
  gain.gain.setValueAtTime(isAkm ? 0.32 : 0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (isAkm ? 0.14 : 0.09));
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

function playMechanicalClick(timeOffset, freqStart, freqEnd, vol = 0.08) {
  const now = audioCtx.currentTime + timeOffset;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, now + 0.05);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.07);
}

function playReloadSound(weapon) {
  if (audioCtx.state === 'suspended') return;
  const d = weapon === 'sniper' ? 0.28 : (weapon === 'akm' ? 0.17 : 0.13);
  playMechanicalClick(0.0, 520, 220, 0.07);
  playMechanicalClick(d, 280, 680, 0.09);
  playMechanicalClick(d * 2.05, 900, 420, 0.1);
}

function playHealSound() {
  if (audioCtx.state === 'suspended') return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.29);
}

// ================== SCENE & RENDERER ==================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b8e6);
scene.fog = new THREE.Fog(0x87b8e6, 65, 220);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 350);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

scene.add(new THREE.HemisphereLight(0xffffff, 0x556b55, 0.85));
const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.15);
dirLight.position.set(55, 85, 45);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.left = -85;
dirLight.shadow.camera.right = 85;
dirLight.shadow.camera.top = 85;
dirLight.shadow.camera.bottom = -85;
scene.add(dirLight);

// ================== FPS WEAPON VIEWMODEL ==================
fpsGunRig = new THREE.Group();
fpsGunRig.position.set(0.28, -0.22, -0.58);
fpsGunRig.visible = false;
camera.add(fpsGunRig);

const fpsMuzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xffd166 })
);
fpsMuzzleFlash.position.set(0, 0.05, -0.58);
fpsMuzzleFlash.visible = false;
fpsGunRig.add(fpsMuzzleFlash);

let fpsAkmMesh = null;
let fpsPistolMesh = null;
let fpsSniperMesh = null;
let muzzleFlashTimer = 0;

function makeFallbackGun(type) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 });

  if (type === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.28), metal);
    slide.position.set(0, 0.04, -0.06);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.07), wood);
    grip.position.set(0, -0.05, 0.04);
    grip.rotation.x = 0.2;
    g.add(slide, grip);
  } else if (type === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.9), metal);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.28), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    stock.position.set(0, -0.02, 0.48);
    g.add(body, stock);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.55), metal);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.35), metal);
    barrel.position.set(0, 0.02, -0.42);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.26), wood);
    stock.position.set(0, -0.02, 0.38);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.08), metal);
    mag.position.set(0, -0.14, -0.08);
    mag.rotation.x = 0.25;
    g.add(body, barrel, stock, mag);
  }
  return g;
}

function normalizeWeaponModel(sceneObj, targetLength, extraRotY = 0) {
  const wrapper = new THREE.Group();

  const box = new THREE.Box3();
  let meshCount = 0;
  sceneObj.updateMatrixWorld(true);
  sceneObj.traverse((c) => {
    if (c.isMesh && c.geometry) {
      c.geometry.computeBoundingBox();
      const b = c.geometry.boundingBox.clone();
      b.applyMatrix4(c.matrixWorld);
      if (meshCount === 0) box.copy(b);
      else box.union(b);
      meshCount++;
    }
  });

  if (meshCount === 0) {
    console.warn('No meshes found in model!');
    return makeFallbackGun(targetLength > 0.7 ? 'akm' : 'pistol');
  }

  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  sceneObj.scale.setScalar(targetLength / maxDim);

  sceneObj.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(sceneObj);
  const center = scaledBox.getCenter(new THREE.Vector3());
  sceneObj.position.sub(center);

  if (size.x > size.z) {
    sceneObj.rotation.y = Math.PI / 2 + extraRotY;
  } else {
    sceneObj.rotation.y = Math.PI + extraRotY;
  }

  sceneObj.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      if (c.material) {
        c.material.side = THREE.DoubleSide;
        c.material.transparent = false;
        c.material.opacity = 1;
      }
    }
  });

  wrapper.add(sceneObj);
  return wrapper;
}

let akmTemplate = null;
let pistolTemplate = null;
let sniperTemplate = null;

function rebuildFpsGuns() {
  if (fpsAkmMesh) fpsGunRig.remove(fpsAkmMesh);
  if (fpsPistolMesh) fpsGunRig.remove(fpsPistolMesh);
  if (fpsSniperMesh) fpsGunRig.remove(fpsSniperMesh);

  fpsAkmMesh = akmTemplate ? akmTemplate.clone() : makeFallbackGun('akm');
  fpsPistolMesh = pistolTemplate ? pistolTemplate.clone() : makeFallbackGun('pistol');
  fpsSniperMesh = sniperTemplate ? sniperTemplate.clone() : makeFallbackGun('sniper');

  fpsGunRig.add(fpsAkmMesh, fpsPistolMesh, fpsSniperMesh);
  updateFpsGunVisibility();
}

function updateFpsGunVisibility() {
  if (!player) return;
  if (fpsAkmMesh) fpsAkmMesh.visible = player.currentWeapon === 'akm';
  if (fpsPistolMesh) fpsPistolMesh.visible = player.currentWeapon === 'pistol';
  if (fpsSniperMesh) fpsSniperMesh.visible = player.currentWeapon === 'sniper';
}

// ================== MAIN ARENA & WAITING ROOM ==================
const obstacles = [];
const obstacleBoxes = [];

function buildArena() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2.2, ARENA_HALF * 2.2),
    new THREE.MeshStandardMaterial({ color: 0x76866a, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(ARENA_HALF * 2, 32, 0x55664e, 0x6b7c63);
  grid.position.y = 0.02;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb47b44, roughness: 0.8 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
  const containerMatA = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  const containerMatB = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 });

  function addBox(x, z, w, h, d, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: h });
    obstacleBoxes.push(new THREE.Box3(
      new THREE.Vector3(x - w / 2, 0, z - d / 2),
      new THREE.Vector3(x + w / 2, h, z + d / 2)
    ));
  }

  const wt = 3;
  addBox(0, -ARENA_HALF, ARENA_HALF * 2 + wt, 7, wt, wallMat);
  addBox(0, ARENA_HALF, ARENA_HALF * 2 + wt, 7, wt, wallMat);
  addBox(-ARENA_HALF, 0, wt, 7, ARENA_HALF * 2, wallMat);
  addBox(ARENA_HALF, 0, wt, 7, ARENA_HALF * 2, wallMat);

  addBox(0, 0, 11, 3.8, 11, concreteMat);
  addBox(-18, 0, 3.5, 3.2, 16, concreteMat);
  addBox(18, 0, 3.5, 3.2, 16, concreteMat);
  addBox(0, -20, 18, 3.2, 3.5, concreteMat);
  addBox(0, 20, 18, 3.2, 3.5, concreteMat);

  addBox(-36, -18, 12, 4.2, 4.8, containerMatA);
  addBox(36, 18, 12, 4.2, 4.8, containerMatB);
  addBox(-36, 22, 4.8, 4.2, 12, containerMatB);
  addBox(36, -22, 4.8, 4.2, 12, containerMatA);

  const spots = [
    [-26, -34], [26, -34], [-26, 34], [26, 34],
    [-48, 0], [48, 0], [0, -48], [0, 48],
    [-52, -32], [52, 32], [-52, 32], [52, -32],
    [-16, -44], [16, 44], [-16, 44], [16, -44],
    [-58, -14], [58, 14], [-58, 14], [58, -14],
    [-10, -60], [10, 60], [-34, -56], [34, 56],
    [34, -56], [-34, 56], [-62, -50], [62, 50],
    [62, -50], [-62, 50], [-14, 14], [14, -14]
  ];
  spots.forEach(([sx, sz], i) => {
    const isCrate = i % 2 === 0;
    addBox(sx, sz, isCrate ? 4.4 : 6.5, isCrate ? 3.0 : 4.2, isCrate ? 4.4 : 3.4, isCrate ? crateMat : concreteMat);
  });
}

function buildWaitingRoom() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_HALF * 2, ROOM_HALF * 2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ROOM_CENTER_X, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(ROOM_HALF * 2, 14, 0xf59e0b, 0x475569);
  grid.position.set(ROOM_CENTER_X, 0.02, 0);
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  [
    [ROOM_CENTER_X, -ROOM_HALF, ROOM_HALF * 2 + 1, 6, 1],
    [ROOM_CENTER_X, ROOM_HALF, ROOM_HALF * 2 + 1, 6, 1],
    [ROOM_CENTER_X - ROOM_HALF, 0, 1, 6, ROOM_HALF * 2],
    [ROOM_CENTER_X + ROOM_HALF, 0, 1, 6, ROOM_HALF * 2]
  ].forEach(([x, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, h / 2, z);
    scene.add(m);
  });

  const roomLight = new THREE.PointLight(0xfff4d6, 1.5, 45);
  roomLight.position.set(ROOM_CENTER_X, 10, 0);
  scene.add(roomLight);
}

buildArena();
buildWaitingRoom();

// ================== LOAD .GLB WEAPONS ==================
const gltfLoader = new GLTFLoader();
rebuildFpsGuns();

gltfLoader.load('./m416.glb', (gltf) => {
  akmTemplate = normalizeWeaponModel(gltf.scene, 1.08);
  fighters.forEach(attachWeaponsToFighter);
  rebuildFpsGuns();
}, undefined, (err) => console.error('M416 load error:', err));

gltfLoader.load('./pistol.glb', (gltf) => {
  pistolTemplate = normalizeWeaponModel(gltf.scene, 0.52);
  fighters.forEach(attachWeaponsToFighter);
  rebuildFpsGuns();
}, undefined, (err) => console.error('Pistol load error:', err));

gltfLoader.load('./sniper.glb', (gltf) => {
  sniperTemplate = normalizeWeaponModel(gltf.scene, 1.38);
  fighters.forEach(attachWeaponsToFighter);
  rebuildFpsGuns();
}, undefined, (err) => console.error('Sniper load error:', err));

function attachWeaponsToFighter(f) {
  if (!f || !f.weaponAnchor) return;
  while (f.weaponAnchor.children.length > 0) f.weaponAnchor.remove(f.weaponAnchor.children[0]);
  f.akmMesh = akmTemplate ? akmTemplate.clone() : makeFallbackGun('akm');
  f.pistolMesh = pistolTemplate ? pistolTemplate.clone() : makeFallbackGun('pistol');
  f.sniperMesh = sniperTemplate ? sniperTemplate.clone() : makeFallbackGun('sniper');
  f.weaponAnchor.add(f.akmMesh, f.pistolMesh, f.sniperMesh, f.tpsFlash);
  updateWeaponVisibility(f);
}

function updateWeaponVisibility(f) {
  if (!f.akmMesh || !f.pistolMesh || !f.sniperMesh) return;
  f.akmMesh.visible = f.currentWeapon === 'akm';
  f.pistolMesh.visible = f.currentWeapon === 'pistol';
  f.sniperMesh.visible = f.currentWeapon === 'sniper';
  if (f.isPlayer) updateFpsGunVisibility();
}

// ================== RED SMOKE HIT PARTICLES ==================
const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(0.14, 6, 6);

function spawnRedSmoke(pos) {
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xdc2626 : 0xef4444,
      transparent: true,
      opacity: 0.85
    });
    const p = new THREE.Mesh(smokeGeo, mat);
    p.position.copy(pos).add(new THREE.Vector3(
      (Math.random() - 0.5) * 0.45,
      0.9 + Math.random() * 0.6,
      (Math.random() - 0.5) * 0.45
    ));
    scene.add(p);
    smokeParticles.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.8, (Math.random() - 0.5) * 2.2),
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7
    });
  }
}

// ================== FIGHTERS ==================
function createHumanoid(shirtColor) {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.35), shirtMat);
  torso.position.y = 1.25; torso.castShadow = true; bodyPivot.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
  head.position.y = 1.96; head.castShadow = true; bodyPivot.add(head);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.8, 0.28), pantMat);
  leftLeg.position.set(-0.17, 0.4, 0); leftLeg.castShadow = true; group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.8, 0.28), pantMat);
  rightLeg.position.set(0.17, 0.4, 0); rightLeg.castShadow = true; group.add(rightLeg);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.22), shirtMat);
  leftArm.position.set(-0.46, 1.3, 0); leftArm.castShadow = true; bodyPivot.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.22), shirtMat);
  rightArm.position.set(0.46, 1.32, 0); rightArm.castShadow = true; bodyPivot.add(rightArm);

  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.48, 1.32, -0.45);
  weaponAnchor.visible = false;
  bodyPivot.add(weaponAnchor);

  const tpsFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  tpsFlash.position.set(0, 0.04, -0.62);
  tpsFlash.visible = false;
  weaponAnchor.add(tpsFlash);

  return { group, bodyPivot, leftLeg, rightLeg, rightArm, weaponAnchor, tpsFlash };
}

function collidesArena(x, z, r = 0.65) {
  if (Math.abs(x) > ARENA_HALF - 2.5 || Math.abs(z) > ARENA_HALF - 2.5) return true;
  for (const o of obstacles) {
    if (x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ) return true;
  }
  return false;
}

function moveSafe(f, dx, dz) {
  if (gameState === 'waiting') {
    f.pos.x = Math.max(ROOM_CENTER_X - ROOM_HALF + 1.5, Math.min(ROOM_CENTER_X + ROOM_HALF - 1.5, f.pos.x + dx));
    f.pos.z = Math.max(-ROOM_HALF + 1.5, Math.min(ROOM_HALF - 1.5, f.pos.z + dz));
    return;
  }
  if (!collidesArena(f.pos.x + dx, f.pos.z)) f.pos.x += dx;
  if (!collidesArena(f.pos.x, f.pos.z + dz)) f.pos.z += dz;
}

function getSafeSpawn() {
  for (let i = 0; i < 80; i++) {
    const x = (Math.random() - 0.5) * (ARENA_HALF * 1.75);
    const z = (Math.random() - 0.5) * (ARENA_HALF * 1.75);
    if (!collidesArena(x, z, 1.6)) return new THREE.Vector3(x, 0, z);
  }
  return new THREE.Vector3(0, 0, 62);
}

function getWallHitDistance(origin, dir, maxDist) {
  const ray = new THREE.Ray(origin, dir);
  const pt = new THREE.Vector3();
  let closest = maxDist;
  for (const box of obstacleBoxes) {
    if (ray.intersectBox(box, pt)) {
      const d = origin.distanceTo(pt);
      if (d < closest) closest = d;
    }
  }
  return closest;
}

function spawnFightersInWaitingRoom() {
  fighters.forEach((f) => scene.remove(f.group));
  fighters = [];
  eliminationOrder = [];

  for (let i = 0; i < TOTAL_FIGHTERS; i++) {
    const isPlayer = i === 0;
    const color = isPlayer ? 0xf59e0b : UNIQUE_COLORS[i - 1];
    const name = isPlayer ? (playerProfile ? playerProfile.name : 'YOU') : PLAYER_NAMES[i - 1];
    const rig = createHumanoid(color);
    const row = Math.floor(i / 5);
    const col = i % 5;
    rig.group.position.set(ROOM_CENTER_X + (col - 2) * 4.2, 0, (row - 2) * 4.2);
    scene.add(rig.group);

    const fighter = {
      id: i, name, isPlayer, ...rig,
      pos: rig.group.position,
      velY: 0, onGround: true,
      yaw: Math.random() * Math.PI * 2,
      hp: MAX_HP, lives: MAX_LIVES,
      alive: true, eliminated: false, kills: 0,
      medkits: 3, currentWeapon: 'akm',
      ammo: {
        akm: { mag: 30, reserve: 220 },
        pistol: { mag: 10, reserve: 40 },
        sniper: { mag: 5, reserve: 20 }
      },
      fireCooldown: 0, reloadTimer: 0, respawnTimer: 0,
      shieldTimer: 3.0,
      recoil: 0, flashTimer: 0,
      aiMoveDir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
      aiChangeTimer: 1 + Math.random() * 2,
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiStrafeTimer: 1 + Math.random() * 1.5,
      walkPhase: 0
    };
    attachWeaponsToFighter(fighter);
    fighters.push(fighter);
    if (isPlayer) {
      player = fighter;
      targetYaw = player.yaw;
      targetPitch = mousePitch;
    }
  }
  updateFpsGunVisibility();
}

function enterWaitingRoom() {
  audioCtx.resume?.();
  modeScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.add('hidden');
  crosshair.classList.add('hidden');
  scopeOverlay.classList.add('hidden');
  scope2xOverlay.classList.add('hidden');
  if (isTouchDevice && mobileControlsEl) mobileControlsEl.classList.remove('hidden');
  waitingHud.classList.remove('hidden');
  isScopeOpen = false;
  if (fpsGunRig) fpsGunRig.visible = false;

  spawnFightersInWaitingRoom();
  waitingTimeLeft = 12;
  waitingTimerEl.textContent = waitingTimeLeft;
  gameState = 'waiting';
  if (!isTouchDevice) canvas.requestPointerLock?.();

  clearInterval(waitingInterval);
  waitingInterval = setInterval(() => {
    waitingTimeLeft--;
    waitingTimerEl.textContent = Math.max(0, waitingTimeLeft);
    if (waitingTimeLeft <= 0) {
      clearInterval(waitingInterval);
      deployToArena();
    }
  }, 1000);
}

function deployToArena() {
  waitingHud.classList.add('hidden');
  hud.classList.remove('hidden');
  crosshair.classList.remove('hidden');
  if (isTouchDevice && mobileControlsEl) mobileControlsEl.classList.remove('hidden');
  killFeedEl.innerHTML = '';

  fighters.forEach((f) => {
    f.pos.copy(getSafeSpawn());
    f.velY = 0; f.onGround = true;
    f.hp = MAX_HP; f.lives = MAX_LIVES;
    f.alive = true; f.eliminated = false;
    f.shieldTimer = 3.0; f.group.visible = true;
    f.weaponAnchor.visible = true;
  });

  gameState = 'playing';
  if (!isTouchDevice && document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
}

// ================== SHOOTING & RULES ==================
function spawnTracer(start, end, color = 0xffeb3b) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

function addKillFeed(text) {
  const div = document.createElement('div');
  div.className = 'kill-item';
  div.textContent = text;
  killFeedEl.prepend(div);
  while (killFeedEl.children.length > 5) killFeedEl.removeChild(killFeedEl.lastChild);
  setTimeout(() => div.remove(), 4500);
}

function startReload(f) {
  const w = WEAPONS[f.currentWeapon];
  const a = f.ammo[f.currentWeapon];
  if (f.reloadTimer > 0 || a.mag >= w.magSize || a.reserve <= 0) return;
  f.reloadTimer = w.reloadTime;
  if (f.isPlayer) playReloadSound(f.currentWeapon);
}

function fireWeapon(shooter, dir) {
  if (gameState !== 'playing' || !shooter.alive || shooter.eliminated || shooter.reloadTimer > 0 || shooter.fireCooldown > 0) return;
  const w = WEAPONS[shooter.currentWeapon];
  const a = shooter.ammo[shooter.currentWeapon];
  if (a.mag <= 0) { if (a.reserve > 0) startReload(shooter); return; }

  a.mag--;
  shooter.fireCooldown = w.fireRate;
  shooter.recoil = shooter.currentWeapon === 'sniper' ? 0.36 : (shooter.currentWeapon === 'akm' ? 0.22 : 0.13);
  shooter.flashTimer = 0.055;

  if (shooter.isPlayer) {
    if (shooter.currentWeapon === 'sniper') {
      sniperAudio.currentTime = 0;
      sniperAudio.play().catch(() => {});
    } else {
      playShotSound(shooter.currentWeapon === 'akm');
    }
    muzzleFlashTimer = 0.055;
  }

  const origin = shooter.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
  const spreadDir = dir.clone();
  spreadDir.x += (Math.random() - 0.5) * w.spread;
  spreadDir.y += (Math.random() - 0.5) * w.spread;
  spreadDir.z += (Math.random() - 0.5) * w.spread;
  spreadDir.normalize();

  const wallDist = getWallHitDistance(origin, spreadDir, w.range);
  let hitFighter = null;
  let isHeadshot = false;
  let hitDist = wallDist;
  const ray = new THREE.Ray(origin, spreadDir);

  for (const target of fighters) {
    if (target === shooter || !target.alive || target.eliminated) continue;

    const headSphere = new THREE.Sphere(target.pos.clone().add(new THREE.Vector3(0, 1.96, 0)), 0.34);
    const headPt = new THREE.Vector3();
    if (ray.intersectSphere(headSphere, headPt)) {
      const d = origin.distanceTo(headPt);
      if (d < hitDist) { hitDist = d; hitFighter = target; isHeadshot = true; }
      continue;
    }

    const bodySphere = new THREE.Sphere(target.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0.68);
    const bodyPt = new THREE.Vector3();
    if (ray.intersectSphere(bodySphere, bodyPt)) {
      const d = origin.distanceTo(bodyPt);
      if (d < hitDist) { hitDist = d; hitFighter = target; isHeadshot = false; }
    }
  }

  spawnTracer(origin, origin.clone().addScaledVector(spreadDir, hitDist), shooter.isPlayer ? 0xffe066 : 0xff7b7b);

  if (hitFighter && hitFighter.shieldTimer <= 0) {
    const dmg = (isHeadshot && shooter.currentWeapon === 'sniper')
      ? MAX_HP
      : (isHeadshot ? Math.round(w.damage * 1.8) : w.damage);

    hitFighter.hp -= dmg;
    spawnRedSmoke(hitFighter.pos);
    if (shooter.isPlayer) {
      hitMarker.style.opacity = '1';
      hitMarker.style.borderColor = isHeadshot ? '#facc15' : '#ef4444';
      setTimeout(() => (hitMarker.style.opacity = '0'), 95);
    }
    if (hitFighter.hp <= 0) handleKill(shooter, hitFighter, isHeadshot);
  }
}

function handleKill(killer, victim, isHeadshot = false) {
  victim.hp = 0; victim.alive = false; victim.lives--;
  victim.group.visible = false;
  killer.kills++;
  killer.ammo.akm.reserve += 20;
  killer.ammo.pistol.reserve += 5;

  const hsTag = isHeadshot ? ' [HEADSHOT]' : '';
  addKillFeed(`${killer.name} [${WEAPONS[killer.currentWeapon].name}]${hsTag} ${victim.name}`);

  if (victim.lives <= 0) {
    victim.eliminated = true;
    eliminationOrder.push({ id: victim.id, name: victim.name, kills: victim.kills, isPlayer: victim.isPlayer, status: 'OUT' });
    if (victim.isPlayer) { endMatch('YOU WERE ELIMINATED'); return; }
  } else {
    victim.respawnTimer = 3.0;
    if (victim.isPlayer) respawnBanner.classList.remove('hidden');
  }
  checkMatchEnd();
}

function checkMatchEnd() {
  const remaining = fighters.filter((f) => !f.eliminated);
  if (remaining.length <= 1) {
    const winner = remaining[0];
    endMatch(winner && winner.isPlayer ? 'VICTORY! #1' : 'MATCH OVER', winner);
  }
}

function endMatch(title, winner = null) {
  if (gameState === 'ended') return;
  gameState = 'ended';
  isScopeOpen = false;
  if (fpsGunRig) fpsGunRig.visible = false;
  if (mobileControlsEl) mobileControlsEl.classList.add('hidden');
  document.exitPointerLock?.();
  hud.classList.add('hidden');
  crosshair.classList.add('hidden');
  scopeOverlay.classList.add('hidden');
  scope2xOverlay.classList.add('hidden');
  respawnBanner.classList.add('hidden');
  endScreen.classList.remove('hidden');
  endTitleEl.textContent = title;

  if (playerProfile && player) {
    const deathsThisMatch = MAX_LIVES - player.lives;
    playerProfile.matches = (playerProfile.matches || 0) + 1;
    playerProfile.totalKills = (playerProfile.totalKills || 0) + player.kills;
    playerProfile.totalDeaths = (playerProfile.totalDeaths || 0) + deathsThisMatch;
    playerProfile.highestKills = Math.max(playerProfile.highestKills || 0, player.kills);
    localStorage.setItem('tdm_profile', JSON.stringify(playerProfile));
    updateProfileUI();
  }

  const seen = new Set();
  const ranked = [];

  if (winner) {
    seen.add(winner.id);
    ranked.push({ name: winner.name, kills: winner.kills, isPlayer: winner.isPlayer, status: 'WINNER' });
  }

  const othersAlive = fighters
    .filter((f) => !f.eliminated && !seen.has(f.id))
    .sort((a, b) => b.kills - a.kills);

  othersAlive.forEach((f) => {
    seen.add(f.id);
    ranked.push({ name: f.name, kills: f.kills, isPlayer: f.isPlayer, status: 'ALIVE' });
  });

  eliminationOrder.slice().reverse().forEach((e) => {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      ranked.push(e);
    }
  });

  leaderboardBodyEl.innerHTML = '';
  ranked.slice(0, 10).forEach((r, idx) => {
    const tr = document.createElement('tr');
    if (r.isPlayer) tr.className = 'row-you';
    tr.innerHTML = `<td>#${idx + 1}</td><td>${r.name}</td><td>${r.kills}</td><td>${r.status}</td>`;
    leaderboardBodyEl.appendChild(tr);
  });
}

// ================== INPUT ==================
const keys = {};
let mousePitch = 0.12;
let mouseDown = false;

window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (gameState === 'disclaimer' && (e.code === 'Enter' || e.code === 'Space')) { openProfileOrMode(); return; }
  keys[e.code] = true;
  if (gameState !== 'playing' || !player || !player.alive) return;
  if (e.code === 'Digit1') { player.currentWeapon = 'akm'; player.reloadTimer = 0; updateWeaponVisibility(player); }
  else if (e.code === 'Digit2') { player.currentWeapon = 'pistol'; player.reloadTimer = 0; updateWeaponVisibility(player); }
  else if (e.code === 'Digit3') { player.currentWeapon = 'sniper'; player.reloadTimer = 0; updateWeaponVisibility(player); }
  else if (e.code === 'KeyR') startReload(player);
  else if (e.code === 'KeyZ') isScopeOpen = !isScopeOpen;
  else if (e.code === 'KeyH') {
    if (player.medkits > 0 && player.hp < MAX_HP) {
      player.medkits--;
      player.hp = Math.min(MAX_HP, player.hp + 50);
      playHealSound();
    }
  } else if (e.code === 'KeyV') { isFPS = !isFPS; camModeEl.textContent = isFPS ? 'FPS' : 'TPS'; }
});

window.addEventListener('keyup', (e) => (keys[e.code] = false));
window.addEventListener('mousedown', (e) => {
  if (e.button === 0 && (gameState === 'playing' || gameState === 'waiting') && !isTouchDevice) {
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    mouseDown = true;
  } else if (e.button === 2 && gameState === 'playing') {
    isScopeOpen = !isScopeOpen;
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0 && !isTouchDevice) mouseDown = false;
});
window.addEventListener('mousemove', (e) => {
  if ((gameState !== 'playing' && gameState !== 'waiting') || document.pointerLockElement !== canvas || !player) return;
  targetYaw -= e.movementX * 0.0028;
  targetPitch = Math.max(-0.5, Math.min(0.6, targetPitch + e.movementY * 0.0022));
});

// ================== LOOP ==================
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsLastTime = performance.now();

function animateWalkAndRecoil(f, moving, dt) {
  if (moving) {
    f.walkPhase += dt * 11;
    f.leftLeg.rotation.x = Math.sin(f.walkPhase) * 0.6;
    f.rightLeg.rotation.x = -Math.sin(f.walkPhase) * 0.6;
  } else {
    f.leftLeg.rotation.x *= 0.85;
    f.rightLeg.rotation.x *= 0.85;
  }

  f.recoil *= Math.pow(0.04, dt);

  if (gameState === 'waiting') {
    f.weaponAnchor.visible = false;
    f.bodyPivot.rotation.x = 0;
    f.bodyPivot.position.z = 0;
    f.rightArm.rotation.x = moving ? -Math.sin(f.walkPhase) * 0.45 : 0;
    f.tpsFlash.visible = false;
    return;
  }

  f.weaponAnchor.visible = true;
  f.bodyPivot.rotation.x = f.recoil * 0.65;
  f.bodyPivot.position.z = f.recoil * 0.32;
  f.rightArm.rotation.x = Math.PI / 2.6 + f.recoil * 0.8;

  if (f.flashTimer > 0) f.flashTimer -= dt;
  f.tpsFlash.visible = f.flashTimer > 0;

  if (f.reloadTimer > 0) {
    f.weaponAnchor.rotation.x = -0.8;
    f.weaponAnchor.position.z = -0.35;
  } else {
    f.weaponAnchor.rotation.x = f.recoil * 1.4;
    f.weaponAnchor.position.z = -0.45 + f.recoil * 0.45;
  }
}

function updatePlayer(dt) {
  if (!player || !player.alive) {
    if (fpsGunRig) fpsGunRig.visible = false;
    return;
  }

  if (keys['ArrowLeft'] || keys['KeyQ']) targetYaw += 2.2 * dt;
  if (keys['ArrowRight'] || keys['KeyE']) targetYaw -= 2.2 * dt;

  // Smooth joystick & camera interpolation (lerp)
  smoothJoyX += (joyX - smoothJoyX) * Math.min(1, dt * 14);
  smoothJoyY += (joyY - smoothJoyY) * Math.min(1, dt * 14);
  player.yaw += (targetYaw - player.yaw) * Math.min(1, dt * 16);
  mousePitch += (targetPitch - mousePitch) * Math.min(1, dt * 16);

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  const move = new THREE.Vector3();

  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);
  if (Math.abs(smoothJoyY) > 0.04) move.addScaledVector(forward, -smoothJoyY);
  if (Math.abs(smoothJoyX) > 0.04) move.addScaledVector(right, smoothJoyX);

  const speed = keys['ShiftLeft'] ? 13 : 9;
  const isMoving = move.lengthSq() > 0;
  if (isMoving) {
    move.normalize().multiplyScalar(speed * dt);
    moveSafe(player, move.x, move.z);
  }
  animateWalkAndRecoil(player, isMoving, dt);

  if (keys['Space'] && player.onGround) { player.velY = 7.8; player.onGround = false; }
  player.velY -= 20 * dt;
  player.pos.y += player.velY * dt;
  if (player.pos.y <= 0) { player.pos.y = 0; player.velY = 0; player.onGround = true; }

  const scoping = gameState === 'playing' && isScopeOpen;
  let targetFov = 65;
  let showSniperScope = false;
  let show2xScope = false;

  if (scoping) {
    if (player.currentWeapon === 'sniper') {
      targetFov = 16;
      showSniperScope = true;
    } else if (player.currentWeapon === 'akm') {
      targetFov = 40;
      show2xScope = true;
    } else {
      targetFov = 55;
    }
  }

  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
  camera.updateProjectionMatrix();
  scopeOverlay.classList.toggle('hidden', !showSniperScope);
  scope2xOverlay.classList.toggle('hidden', !show2xScope);
  if (gameState === 'playing') crosshair.classList.toggle('hidden', showSniperScope || show2xScope);

  player.group.rotation.y = player.yaw;
  const aimForward = new THREE.Vector3(-Math.sin(player.yaw), -mousePitch * 0.65, -Math.cos(player.yaw)).normalize();

  if ((isFPS || scoping) && gameState === 'playing') {
    player.group.visible = false;
    camera.position.copy(player.pos).add(new THREE.Vector3(0, 1.85, 0));
    camera.lookAt(camera.position.clone().addScaledVector(aimForward, 20));

    fpsGunRig.visible = !showSniperScope && !show2xScope;
    if (fpsGunRig.visible) {
      const bobY = isMoving ? Math.sin(player.walkPhase) * 0.018 : 0;
      const bobX = isMoving ? Math.cos(player.walkPhase * 0.5) * 0.012 : 0;
      const reloadTilt = player.reloadTimer > 0 ? -0.65 : 0;

      let baseX = 0.28, baseY = -0.22, baseZ = -0.58, rotY = 0.22, rotX = 0.04;
      if (player.currentWeapon === 'pistol') {
        baseX = 0.22; baseY = -0.20; baseZ = -0.46; rotY = 0.14;
      } else if (player.currentWeapon === 'sniper') {
        baseX = 0.30; baseY = -0.22; baseZ = -0.78; rotY = 0.24; rotX = 0.03;
      }

      fpsGunRig.position.set(
        baseX + bobX,
        baseY + bobY - (player.reloadTimer > 0 ? 0.14 : 0),
        baseZ + player.recoil * 0.32
      );
      fpsGunRig.rotation.set(
        rotX + player.recoil * 0.9 + reloadTilt,
        rotY,
        player.reloadTimer > 0 ? 0.25 : 0
      );

      if (muzzleFlashTimer > 0) muzzleFlashTimer -= dt;
      fpsMuzzleFlash.visible = muzzleFlashTimer > 0;
      fpsMuzzleFlash.scale.setScalar(0.8 + Math.random() * 0.6);
    }
  } else {
    player.group.visible = true;
    fpsGunRig.visible = false;
    const camOffset = new THREE.Vector3(1.15, 2.75 + mousePitch * 2.2, 5.2 + player.recoil * 0.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
    camera.position.copy(player.pos).add(camOffset);
    camera.lookAt(player.pos.clone().add(new THREE.Vector3(0, 1.65 - mousePitch * 3.0, 0)).addScaledVector(aimForward, 18));
  }

  if (mouseDown && gameState === 'playing') fireWeapon(player, aimForward);
}

function updateBots(dt) {
  for (const bot of fighters) {
    if (bot.isPlayer || !bot.alive || bot.eliminated) continue;

    if (gameState === 'waiting') {
      bot.aiChangeTimer -= dt;
      if (bot.aiChangeTimer <= 0) {
        bot.aiMoveDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
        bot.aiChangeTimer = 1.2 + Math.random() * 2.0;
      }
      moveSafe(bot, bot.aiMoveDir.x * 3.2 * dt, bot.aiMoveDir.z * 3.2 * dt);
      bot.yaw = Math.atan2(-bot.aiMoveDir.x, -bot.aiMoveDir.z);
      bot.group.rotation.y = bot.yaw;
      animateWalkAndRecoil(bot, true, dt);
      continue;
    }

    if (bot.hp <= 40 && bot.medkits > 0) {
      bot.medkits--;
      bot.hp = Math.min(MAX_HP, bot.hp + 50);
    }

    let nearest = null;
    let bestDist = 30;
    for (const other of fighters) {
      if (other === bot || !other.alive || other.eliminated) continue;
      const d = bot.pos.distanceTo(other.pos);
      if (d < bestDist) {
        const origin = bot.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
        const dir = other.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
        if (getWallHitDistance(origin, dir, d) >= d - 0.5) { bestDist = d; nearest = other; }
      }
    }

    if (nearest) {
      const toTarget = nearest.pos.clone().sub(bot.pos);
      bot.yaw = Math.atan2(-toTarget.x, -toTarget.z);
      bot.group.rotation.y = bot.yaw;

      bot.aiStrafeTimer -= dt;
      if (bot.aiStrafeTimer <= 0) { bot.aiStrafeDir *= -1; bot.aiStrafeTimer = 0.8 + Math.random() * 1.4; }
      const strafeDir = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw)).multiplyScalar(bot.aiStrafeDir);
      moveSafe(bot, strafeDir.x * 5.0 * dt, strafeDir.z * 5.0 * dt);
      animateWalkAndRecoil(bot, true, dt);

      if (Math.random() < dt * 0.85) {
        const botDir = toTarget.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * 1.5, 0.1, (Math.random() - 0.5) * 1.5
        )).normalize();
        fireWeapon(bot, botDir);
      }
    } else {
      bot.aiChangeTimer -= dt;
      if (bot.aiChangeTimer <= 0) {
        bot.aiMoveDir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
        bot.aiChangeTimer = 1.5 + Math.random() * 2.5;
      }
      const prevX = bot.pos.x;
      const prevZ = bot.pos.z;
      moveSafe(bot, bot.aiMoveDir.x * 5.2 * dt, bot.aiMoveDir.z * 5.2 * dt);
      if (Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) < 0.01) {
        bot.aiChangeTimer = 0;
      } else {
        bot.yaw = Math.atan2(-bot.aiMoveDir.x, -bot.aiMoveDir.z);
        bot.group.rotation.y = bot.yaw;
      }
      animateWalkAndRecoil(bot, true, dt);
    }
  }
}

function updateFighterTimers(f, dt) {
  if (f.shieldTimer > 0) f.shieldTimer -= dt;
  if (f.fireCooldown > 0) f.fireCooldown -= dt;
  if (f.reloadTimer > 0) {
    f.reloadTimer -= dt;
    if (f.reloadTimer <= 0) {
      const w = WEAPONS[f.currentWeapon];
      const a = f.ammo[f.currentWeapon];
      const take = Math.min(w.magSize - a.mag, a.reserve);
      a.mag += take; a.reserve -= take;
    }
  }
  if (!f.alive && !f.eliminated) {
    f.respawnTimer -= dt;
    if (f.isPlayer) respawnTimerEl.textContent = Math.max(1, Math.ceil(f.respawnTimer));
    if (f.respawnTimer <= 0) {
      f.alive = true; f.hp = MAX_HP; f.shieldTimer = 3.0;
      f.pos.copy(getSafeSpawn());
      f.group.visible = true;
      if (f.isPlayer) respawnBanner.classList.add('hidden');
    }
  }
}

function updateHUD() {
  if (!player) return;
  aliveCountEl.textContent = fighters.filter((f) => !f.eliminated).length;
  killCountEl.textContent = player.kills;
  livesCountEl.textContent = '❤️'.repeat(Math.max(0, player.lives)) || 'OUT';
  shieldBadge.classList.toggle('hidden', player.shieldTimer <= 0);

  const hpPct = (player.hp / MAX_HP) * 100;
  hpBarEl.style.width = `${hpPct}%`;
  if (hpPct > 75) hpBarEl.style.background = 'linear-gradient(90deg, #16a34a, #22c55e)';
  else if (hpPct > 25) hpBarEl.style.background = 'linear-gradient(90deg, #ca8a04, #eab308)';
  else hpBarEl.style.background = 'linear-gradient(90deg, #dc2626, #ef4444)';
  hpTextEl.textContent = `${Math.ceil(player.hp)} / ${MAX_HP}`;

  medkitCountEl.textContent = `x${player.medkits}`;
  slotAkmAmmoEl.textContent = `${player.ammo.akm.mag}/${player.ammo.akm.reserve}`;
  slotPistolAmmoEl.textContent = `${player.ammo.pistol.mag}/${player.ammo.pistol.reserve}`;
  slotSniperAmmoEl.textContent = `${player.ammo.sniper.mag}/${player.ammo.sniper.reserve}`;

  slotAkmEl.classList.toggle('active', player.currentWeapon === 'akm');
  slotPistolEl.classList.toggle('active', player.currentWeapon === 'pistol');
  slotSniperEl.classList.toggle('active', player.currentWeapon === 'sniper');

  const w = WEAPONS[player.currentWeapon];
  const a = player.ammo[player.currentWeapon];
  weaponNameEl.textContent = player.reloadTimer > 0 ? `${w.name} (RELOADING...)` : w.name;
  ammoDisplayEl.textContent = `${a.mag} / ${a.reserve}`;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);

  fpsFrames++;
  const now = performance.now();
  if (now - fpsLastTime >= 500) {
    fpsCountEl.textContent = Math.round((fpsFrames * 1000) / (now - fpsLastTime));
    fpsFrames = 0;
    fpsLastTime = now;
  }

  if (gameState === 'waiting') {
    updatePlayer(dt);
    updateBots(dt);
  } else if (gameState === 'playing') {
    fighters.forEach((f) => updateFighterTimers(f, dt));
    updatePlayer(dt);
    updateBots(dt);
    updateHUD();
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers.splice(i, 1); }
  }

  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const s = smokeParticles[i];
    s.life -= dt;
    s.mesh.position.addScaledVector(s.vel, dt);
    s.mesh.scale.addScalar(dt * 1.4);
    s.mesh.material.opacity = Math.max(0, (s.life / s.maxLife) * 0.85);
    if (s.life <= 0) {
      scene.remove(s.mesh);
      smokeParticles.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
}
animate();

document.getElementById('restart-btn').addEventListener('click', enterWaitingRoom);
document.getElementById('menu-btn').addEventListener('click', openModeScreen);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================== MOBILE TOUCH CONTROLS (RUSH MODE - SMOOTH MULTI-TOUCH) ==================
if (isTouchDevice && mobileControlsEl) {
  const jZone = document.getElementById('joystick-zone');
  const stick = document.getElementById('joystick-stick');
  let joyTouchId = null;

  if (jZone && stick) {
    const updateJoy = (t) => {
      const rect = jZone.getBoundingClientRect();
      let dx = t.clientX - (rect.left + rect.width / 2);
      let dy = t.clientY - (rect.top + rect.height / 2);
      const maxR = 34;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      stick.style.transform = `translate(${dx}px, ${dy}px)`;
      joyX = dx / maxR;
      joyY = dy / maxR;
    };

    jZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoy(t);
    }, { passive: false });

    jZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) updateJoy(t);
      }
    }, { passive: false });

    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          joyX = 0;
          joyY = 0;
          stick.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    jZone.addEventListener('touchend', resetJoy);
    jZone.addEventListener('touchcancel', resetJoy);
  }

  let lookTouchId = null, lastTouchX = 0, lastTouchY = 0;
  const lookZone = document.getElementById('look-zone');
  if (lookZone) {
    lookZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lastTouchX = t.clientX;
      lastTouchY = t.clientY;
    }, { passive: false });

    lookZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!player) return;
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          targetYaw -= dx * 0.0055;
          targetPitch = Math.max(-0.48, Math.min(0.55, targetPitch + dy * 0.004));
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) lookTouchId = null;
      }
    };
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);
  }

  const bindBtn = (id, onDown, onUp) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onDown();
    }, { passive: false });
    if (onUp) {
      el.addEventListener('touchend', (e) => {
        e.preventDefault();
        onUp();
      }, { passive: false });
      el.addEventListener('touchcancel', onUp);
    }
  };

  const weaponOrder = ['akm', 'pistol', 'sniper'];
  bindBtn('m-change-gun', () => {
    if (!player) return;
    const nextIdx = (weaponOrder.indexOf(player.currentWeapon) + 1) % weaponOrder.length;
    player.currentWeapon = weaponOrder[nextIdx];
    player.reloadTimer = 0;
    updateWeaponVisibility(player);
  });
  bindBtn('m-fire', () => { mouseDown = true; }, () => { mouseDown = false; });
  bindBtn('m-scope', () => {
    isScopeOpen = !isScopeOpen;
    document.getElementById('m-scope')?.classList.toggle('active', isScopeOpen);
  });
  bindBtn('m-jump', () => {
    if (player && player.onGround) { player.velY = 7.8; player.onGround = false; }
  });
  bindBtn('m-reload', () => { if (player) startReload(player); });
  bindBtn('m-heal', () => {
    if (player && player.medkits > 0 && player.hp < MAX_HP) {
      player.medkits--;
      player.hp = Math.min(MAX_HP, player.hp + 50);
      playHealSound();
    }
  });
}

// Allow tapping weapon slots on mobile
if (slotAkmEl) slotAkmEl.addEventListener('click', () => { if (player) { player.currentWeapon = 'akm'; player.reloadTimer = 0; updateWeaponVisibility(player); } });
if (slotPistolEl) slotPistolEl.addEventListener('click', () => { if (player) { player.currentWeapon = 'pistol'; player.reloadTimer = 0; updateWeaponVisibility(player); } });
if (slotSniperEl) slotSniperEl.addEventListener('click', () => { if (player) { player.currentWeapon = 'sniper'; player.reloadTimer = 0; updateWeaponVisibility(player); } });

// ================== CUSTOMIZE CONTROLS EDITOR (PUBG STYLE) ==================
const CUSTOM_CONTROLS_KEY = 'tdm_custom_controls';

const DEFAULT_EDITOR_STYLES = {
  'joystick-zone': { left: '22px', bottom: '22px', right: 'auto', top: 'auto', width: '112px', height: '112px' },
  'm-fire': { right: '66px', bottom: '24px', left: 'auto', top: 'auto', width: '70px', height: '70px' },
  'm-scope': { right: '77px', bottom: '106px', left: 'auto', top: 'auto', width: '48px', height: '48px' },
  'm-jump': { right: '14px', bottom: '76px', left: 'auto', top: 'auto', width: '46px', height: '46px' },
  'm-reload': { right: '146px', bottom: '56px', left: 'auto', top: 'auto', width: '44px', height: '44px' },
  'm-heal': { right: '14px', bottom: '20px', left: 'auto', top: 'auto', width: '44px', height: '44px' },
  'm-change-gun': { right: '146px', bottom: '110px', left: 'auto', top: 'auto', width: '44px', height: '44px' }
};

function applyCustomControlsLayout() {
  const saved = JSON.parse(localStorage.getItem(CUSTOM_CONTROLS_KEY) || 'null');
  if (!saved) return;
  Object.entries(saved).forEach(([id, cfg]) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.position = 'fixed';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.left = `${cfg.left}%`;
    el.style.top = `${cfg.top}%`;
    el.style.transform = `scale(${cfg.scale || 1})`;
    el.style.transformOrigin = 'top left';
  });
}

// Page load hote hi saved layout apply kar do
applyCustomControlsLayout();

const controlsOpenBtn = document.getElementById('controls-open-btn');
const controlsEditor = document.getElementById('controls-editor');
const editorSaveBtn = document.getElementById('editor-save-btn');
const editorResetBtn = document.getElementById('editor-reset-btn');
const editorCloseBtn = document.getElementById('editor-close-btn');
const editorSlider = document.getElementById('editor-size-slider');
const editorLabel = document.getElementById('editor-selected-label');
const editItems = document.querySelectorAll('.edit-item');

let selectedEditItem = null;

function resetEditorToDefault() {
  editItems.forEach((item) => {
    const id = item.dataset.id;
    const def = DEFAULT_EDITOR_STYLES[id];
    if (def) {
      item.style.left = def.left;
      item.style.top = def.top;
      item.style.right = def.right;
      item.style.bottom = def.bottom;
      item.style.width = def.width;
      item.style.height = def.height;
    }
    item.dataset.scale = '1';
    item.style.transform = 'scale(1)';
    item.style.transformOrigin = 'top left';
    item.classList.remove('selected');

    // Real game button ka inline style bhi clear kar do
    const realEl = document.getElementById(id);
    if (realEl) {
      realEl.style.position = '';
      realEl.style.left = '';
      realEl.style.top = '';
      realEl.style.right = '';
      realEl.style.bottom = '';
      realEl.style.transform = '';
      realEl.style.transformOrigin = '';
    }
  });
  selectedEditItem = null;
  if (editorSlider) editorSlider.value = 1;
  if (editorLabel) editorLabel.textContent = 'Default restored!';
}

function loadPositionsIntoEditor() {
  const saved = JSON.parse(localStorage.getItem(CUSTOM_CONTROLS_KEY) || 'null');
  if (!saved) {
    resetEditorToDefault();
    if (editorLabel) editorLabel.textContent = 'Select a button to resize';
    return;
  }
  editItems.forEach((item) => {
    const id = item.dataset.id;
    const cfg = saved[id];
    if (cfg) {
      item.style.right = 'auto';
      item.style.bottom = 'auto';
      item.style.left = `${cfg.left}%`;
      item.style.top = `${cfg.top}%`;
      item.dataset.scale = cfg.scale || 1;
      item.style.transform = `scale(${cfg.scale || 1})`;
      item.style.transformOrigin = 'top left';
    }
  });
}

if (controlsOpenBtn && controlsEditor) {
  controlsOpenBtn.addEventListener('click', () => {
    loadPositionsIntoEditor();
    controlsEditor.classList.remove('hidden');
  });

  editorCloseBtn?.addEventListener('click', () => {
    controlsEditor.classList.add('hidden');
  });

  editItems.forEach((item) => {
    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

    const startDrag = (clientX, clientY) => {
      if (selectedEditItem) selectedEditItem.classList.remove('selected');
      selectedEditItem = item;
      item.classList.add('selected');
      const sc = parseFloat(item.dataset.scale || '1');
      if (editorSlider) editorSlider.value = sc;
      if (editorLabel) editorLabel.textContent = `${item.dataset.id.toUpperCase()} (${Math.round(sc * 100)}%)`;

      const rect = item.getBoundingClientRect();
      dragging = true;
      startX = clientX;
      startY = clientY;
      origLeft = rect.left;
      origTop = rect.top;
      item.style.right = 'auto';
      item.style.bottom = 'auto';
      item.style.left = `${origLeft}px`;
      item.style.top = `${origTop}px`;
    };

    const moveDrag = (clientX, clientY) => {
      if (!dragging) return;
      const newLeft = Math.max(0, Math.min(window.innerWidth - 40, origLeft + (clientX - startX)));
      const newTop = Math.max(0, Math.min(window.innerHeight - 40, origTop + (clientY - startY)));
      item.style.left = `${newLeft}px`;
      item.style.top = `${newTop}px`;
    };

    const endDrag = () => { dragging = false; };

    item.addEventListener('mousedown', (e) => { startDrag(e.clientX, e.clientY); });
    window.addEventListener('mousemove', (e) => { moveDrag(e.clientX, e.clientY); });
    window.addEventListener('mouseup', endDrag);

    item.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      startDrag(t.clientX, t.clientY);
    }, { passive: false });
    item.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      moveDrag(t.clientX, t.clientY);
    }, { passive: false });
    item.addEventListener('touchend', endDrag);
  });

  editorSlider?.addEventListener('input', () => {
    if (!selectedEditItem) return;
    const sc = parseFloat(editorSlider.value);
    selectedEditItem.dataset.scale = sc;
    selectedEditItem.style.transform = `scale(${sc})`;
    selectedEditItem.style.transformOrigin = 'top left';
    if (editorLabel) editorLabel.textContent = `${selectedEditItem.dataset.id.toUpperCase()} (${Math.round(sc * 100)}%)`;
  });

  editorSaveBtn?.addEventListener('click', () => {
    const data = {};
    editItems.forEach((item) => {
      const rect = item.getBoundingClientRect();
      data[item.dataset.id] = {
        left: Number(((rect.left / window.innerWidth) * 100).toFixed(2)),
        top: Number(((rect.top / window.innerHeight) * 100).toFixed(2)),
        scale: parseFloat(item.dataset.scale || '1')
      };
    });
    localStorage.setItem(CUSTOM_CONTROLS_KEY, JSON.stringify(data));
    applyCustomControlsLayout();
    controlsEditor.classList.add('hidden');
  });

  editorResetBtn?.addEventListener('click', () => {
    localStorage.removeItem(CUSTOM_CONTROLS_KEY);
    resetEditorToDefault();
  });
}