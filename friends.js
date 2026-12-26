import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getDatabase, ref, set, push, update, onValue, onChildAdded, onDisconnect } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// ================== FIREBASE SETUP ==================
const firebaseConfig = {
  apiKey: "AIzaSyButbdJ2alS1OqCB6i0kQ_7HW6COnlzWXc",
  authDomain: "tdm-arena-online.firebaseapp.com",
  databaseURL: "https://tdm-arena-online-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tdm-arena-online",
  storageBucket: "tdm-arena-online.firebasestorage.app",
  messagingSenderId: "127281000325",
  appId: "1:127281000325:web:dcce021e6e46f5cbbb5eec",
  measurementId: "G-DWWVC6Q0SV"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// ================== CONFIG ==================
const ARENA_HALF = 44;
const ROOM_X = 240;
const MAX_HP = 100;
const WIN_KILLS = 10;

const WEAPONS = {
  akm: { name: 'M416', damage: 15, fireRate: 0.10, magSize: 30, reloadTime: 0.55, range: 95, spread: 0.015 },
  pistol: { name: 'Pistol', damage: 9, fireRate: 0.24, magSize: 10, reloadTime: 0.45, range: 65, spread: 0.025 },
  sniper: { name: 'Sniper', damage: 34, fireRate: 1.05, magSize: 5, reloadTime: 0.95, range: 160, spread: 0.002 }
};
const COLORS = [0xf59e0b, 0x3b82f6, 0x10b981, 0xa855f7, 0xec4899, 0x14b8a6, 0xf97316, 0xef4444];

// ================== 6-DIGIT NUMERIC ROOM CODE & ID ==================
const params = new URLSearchParams(window.location.search);
const rawRoom = (params.get('room') || '').replace(/\D/g, '').slice(0, 6);
const roomCode = rawRoom.length === 6 ? rawRoom : Math.floor(100000 + Math.random() * 900000).toString();
const roomUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
const myId = 'p_' + Math.random().toString(36).substring(2, 10);

document.getElementById('room-code').textContent = roomCode;

const shareToast = document.getElementById('share-toast');
function showToast(msg) {
  shareToast.textContent = msg;
  shareToast.classList.remove('hidden');
  setTimeout(() => shareToast.classList.add('hidden'), 2500);
}

document.getElementById('copy-link-btn').addEventListener('click', () => {
  navigator.clipboard?.writeText(roomUrl);
  showToast(`Link copied! Code: ${roomCode}`);
});

document.getElementById('share-btn').addEventListener('click', async () => {
  const shareText = `Mere sath TDM Arena (Private Room) khel! Code: ${roomCode}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'TDM Arena Room', text: shareText, url: roomUrl }); }
    catch {}
  } else {
    navigator.clipboard?.writeText(`${shareText} - ${roomUrl}`);
    showToast('Link copied! WhatsApp/FB par paste karo.');
  }
});

document.getElementById('join-code-btn').addEventListener('click', () => {
  const val = (document.getElementById('join-code-input').value || '').replace(/\D/g, '').slice(0, 6);
  if (val.length === 6) window.location.href = `friends.html?room=${val}`;
  else showToast('6-digit number code daalo!');
});

// ================== DOM ==================
const canvas = document.getElementById('game-canvas');
const profileModal = document.getElementById('profile-modal');
const lobbyOverlay = document.getElementById('lobby-overlay');
const hud = document.getElementById('hud');
const crosshair = document.getElementById('crosshair');
const hitMarker = document.getElementById('hit-marker');
const scopeOverlay = document.getElementById('scope-overlay');
const scope2xOverlay = document.getElementById('scope-2x-overlay');
const mobileControls = document.getElementById('mobile-controls');
const endScreen = document.getElementById('end-screen');
const endTitleEl = document.getElementById('end-title');
const readyBtn = document.getElementById('ready-btn');

const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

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
const sniperAudio = new Audio('./sniper%20sound.mp3');

function playShotSound(isAkm) {
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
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
  crack.start(now); crack.stop(now + 0.12);

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(isAkm ? 165 : 230, now);
  osc.frequency.exponentialRampToValueAtTime(32, now + (isAkm ? 0.13 : 0.08));
  gain.gain.setValueAtTime(isAkm ? 0.3 : 0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (isAkm ? 0.14 : 0.09));
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(now); osc.stop(now + 0.15);
}

// ================== HD MESH WEBRTC VOICE CHAT (FROM LUDO ENGINE) ==================
let micStream = null, micEnabled = false;
let voiceAudioCtx = null;
const lobbyMicBtn = document.getElementById('lobby-mic-btn');
const hudMicBtn = document.getElementById('hud-mic-btn');

const voicePeers = {};
const remoteAudios = {};
const peerGainNodes = {};

const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    {
      urls: [
        'turn:free.expressturn.com:3478',
        'turn:free.expressturn.com:3478?transport=tcp'
      ],
      username: '000000002110118367',
      credential: 'cFaS4OeWE1qx9UoVgx/jo3Ym2Lw='
    }
  ],
  iceCandidatePoolSize: 6,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require'
};

function getPairKey(id1, id2) {
  return [id1, id2].sort().join('_');
}

function tuneOpusSdp(sdp) {
  if (!sdp) return sdp;
  return sdp.replace(
    /(a=fmtp:111 [^\r\n]+)/g,
    '$1;stereo=0;sprop-stereo=0;maxaveragebitrate=48000;useinbandfec=1;usedtx=0'
  );
}

function updateMicUI() {
  lobbyMicBtn.textContent = micEnabled ? '🎙️ MIC ON' : '🔇 MIC OFF';
  hudMicBtn.textContent = micEnabled ? '🎙️ MIC ON' : '🔇 MIC OFF';
  lobbyMicBtn.classList.toggle('active', micEnabled);
  hudMicBtn.classList.toggle('active', micEnabled);
}

function attachPeerRemoteStream(peerId, stream) {
  let remoteAudio = remoteAudios[peerId];
  if (!remoteAudio) {
    remoteAudio = document.createElement('audio');
    remoteAudio.id = `remote-audio-${peerId}`;
    remoteAudio.autoplay = true;
    remoteAudio.playsInline = true;
    document.body.appendChild(remoteAudio);
    remoteAudios[peerId] = remoteAudio;
  }
  if (remoteAudio.srcObject === stream) return;

  remoteAudio.srcObject = stream;
  remoteAudio.muted = false;
  remoteAudio.volume = 1.0;

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      if (!voiceAudioCtx) voiceAudioCtx = new AudioCtx();
      if (voiceAudioCtx.state === 'suspended') voiceAudioCtx.resume().catch(() => {});
      const source = voiceAudioCtx.createMediaStreamSource(stream);
      const compressor = voiceAudioCtx.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 20;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.15;

      const gainNode = voiceAudioCtx.createGain();
      gainNode.gain.value = 1.35;
      peerGainNodes[peerId] = gainNode;

      source.connect(compressor);
      compressor.connect(gainNode);
      gainNode.connect(voiceAudioCtx.destination);
      remoteAudio.muted = true;
    }
  } catch {}

  remoteAudio.play().catch(() => {
    const unlock = () => {
      if (voiceAudioCtx && voiceAudioCtx.state === 'suspended') voiceAudioCtx.resume().catch(() => {});
      remoteAudio.play().catch(() => {});
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
  });
}

function setupPeerConnection(peerId) {
  if (peerId === myId || voicePeers[peerId]) return;

  const pairKey = getPairKey(myId, peerId);
  const isInitiator = (myId < peerId);
  const isPolite = !isInitiator;

  const descRef = ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/desc`);
  const myIceRef = ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/ice_${myId}`);
  const peerIceRef = ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/ice_${peerId}`);
  const myReadyRef = ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/ready_${myId}`);
  const peerReadyRef = ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/ready_${peerId}`);

  const pc = new RTCPeerConnection(rtcConfig);
  const state = { pc, makingOffer: false, ignoreOffer: false, pendingIce: [] };
  voicePeers[peerId] = state;

  if (micStream) {
    const track = micStream.getAudioTracks()[0];
    if (track) pc.addTrack(track, micStream);
  }

  pc.ontrack = (event) => {
    if (event.receiver && 'playoutDelayHint' in event.receiver) {
      event.receiver.playoutDelayHint = 0.06;
    }
    const stream = (event.streams && event.streams[0]) ? event.streams[0] : new MediaStream([event.track]);
    attachPeerRemoteStream(peerId, stream);
  };

  pc.oniceconnectionstatechange = () => {
    const st = pc.iceConnectionState;
    if (st === 'disconnected' || st === 'failed') {
      if (pc.restartIce) pc.restartIce();
    }
  };

  pc.onicecandidate = ({ candidate }) => {
    if (candidate) push(myIceRef, candidate.toJSON());
  };

  pc.onnegotiationneeded = async () => {
    try {
      state.makingOffer = true;
      const offer = await pc.createOffer();
      offer.sdp = tuneOpusSdp(offer.sdp);
      await pc.setLocalDescription(offer);
      await set(descRef, {
        from: myId,
        description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
        ts: Date.now()
      });
    } catch {} finally {
      state.makingOffer = false;
    }
  };

  onValue(descRef, async (snap) => {
    const data = snap.val();
    if (!data || data.from === myId || !data.description) return;

    const description = data.description;
    const offerCollision = (description.type === 'offer') && (state.makingOffer || pc.signalingState !== 'stable');
    state.ignoreOffer = !isPolite && offerCollision;
    if (state.ignoreOffer) return;

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(description));
      while (state.pendingIce.length > 0) {
        const cand = state.pendingIce.shift();
        try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
      }

      pc.getTransceivers().forEach((t) => {
        if (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio') {
          t.direction = 'sendrecv';
        }
      });

      if (description.type === 'offer') {
        const answer = await pc.createAnswer();
        answer.sdp = tuneOpusSdp(answer.sdp);
        await pc.setLocalDescription(answer);
        await set(descRef, {
          from: myId,
          description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
          ts: Date.now()
        });
      }
    } catch {}
  });

  onChildAdded(peerIceRef, async (snap) => {
    const cand = snap.val();
    if (!cand) return;
    if (pc.remoteDescription) {
      try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch {}
    } else {
      state.pendingIce.push(cand);
    }
  });

  set(myReadyRef, true);
  onValue(peerReadyRef, (snap) => {
    if (snap.val() && isInitiator && pc.getTransceivers().length === 0) {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    }
  });
}

function ensureMeshPeers() {
  Object.keys(roomPlayersData).forEach((id) => {
    if (id !== myId) setupPeerConnection(id);
  });
}

async function toggleMic() {
  if (voiceAudioCtx && voiceAudioCtx.state === 'suspended') {
    voiceAudioCtx.resume().catch(() => {});
  }
  try {
    if (!micStream) {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 48000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      const audioTrack = micStream.getAudioTracks()[0];

      for (const peerId of Object.keys(voicePeers)) {
        const state = voicePeers[peerId];
        const pc = state.pc;
        const transceiver = pc.getTransceivers().find((t) =>
          (t.sender && (!t.sender.track || t.sender.track.kind === 'audio')) ||
          (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio')
        );
        if (transceiver) {
          transceiver.direction = 'sendrecv';
          await transceiver.sender.replaceTrack(audioTrack);
        } else {
          pc.addTrack(audioTrack, micStream);
        }
        // Force fresh offer so remote player receives audio immediately
        try {
          const pairKey = getPairKey(myId, peerId);
          const offer = await pc.createOffer({ offerToReceiveAudio: true });
          offer.sdp = tuneOpusSdp(offer.sdp);
          await pc.setLocalDescription(offer);
          await set(ref(db, `rooms/${roomCode}/meshVoice/${pairKey}/desc`), {
            from: myId,
            description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
            ts: Date.now()
          });
        } catch {}
      }

      micEnabled = true;
      showToast('🔊 Mic ON — HD Voice Live');
    } else {
      micEnabled = !micEnabled;
      micStream.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
      showToast(micEnabled ? '🎙️ Mic ON' : '🔇 Mic OFF');
    }
  } catch (err) {
    showToast('Mic Error: ' + (err.message || 'Permission allow karo (HTTPS zaroori hai).'));
    micEnabled = false;
  }
  updateMicUI();
}
lobbyMicBtn.addEventListener('click', toggleMic);
hudMicBtn.addEventListener('click', toggleMic);

// ================== SCENE & ARENA ==================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
scene.fog = new THREE.Fog(0x0f172a, 28, 130);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 350);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.9));
const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.1);
dirLight.position.set(35, 55, 25);
scene.add(dirLight);

const obstacles = [];
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA_HALF * 2.2, ARENA_HALF * 2.2),
  new THREE.MeshStandardMaterial({ color: 0x76866a })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
scene.add(new THREE.GridHelper(ARENA_HALF * 2, 20, 0x55664e, 0x6b7c63));

function addBox(x, z, w, h, d, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
  m.position.set(x, h / 2, z);
  scene.add(m);
  obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
}
addBox(0, -ARENA_HALF, ARENA_HALF * 2 + 2, 6, 2, 0x475569);
addBox(0, ARENA_HALF, ARENA_HALF * 2 + 2, 6, 2, 0x475569);
addBox(-ARENA_HALF, 0, 2, 6, ARENA_HALF * 2, 0x475569);
addBox(ARENA_HALF, 0, 2, 6, ARENA_HALF * 2, 0x475569);
addBox(0, 0, 8, 3.2, 8, 0x94a3b8);
addBox(-16, -14, 9, 3.6, 4, 0x1d4ed8);
addBox(16, 14, 9, 3.6, 4, 0xb91c1c);
addBox(-18, 16, 4.5, 2.8, 4.5, 0xb47b44);
addBox(18, -16, 4.5, 2.8, 4.5, 0xb47b44);

// ================== SEPARATE 3D WAITING ROOM (X = 240) ==================
function buildWaitingRoom() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(ROOM_X, 0, 0);
  scene.add(floor);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.9, 48),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(ROOM_X, 0.02, 0);
  scene.add(ring);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  [
    [ROOM_X, -13, 26, 8, 1],
    [ROOM_X, 13, 26, 8, 1],
    [ROOM_X - 13, 0, 1, 8, 26],
    [ROOM_X + 13, 0, 1, 8, 26]
  ].forEach(([x, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, h / 2, z);
    scene.add(m);
  });

  const roomLight = new THREE.PointLight(0xfff4d6, 2.4, 40);
  roomLight.position.set(ROOM_X, 7, 5);
  scene.add(roomLight);
}
buildWaitingRoom();

// ================== TRACERS & RED SMOKE ==================
const tracers = [];
function spawnTracer(start, end, color = 0xffe066) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.08 });
}

const smokeParticles = [];
const smokeGeo = new THREE.SphereGeometry(0.14, 6, 6);
function spawnRedSmoke(pos) {
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xdc2626 : 0xef4444, transparent: true, opacity: 0.85 });
    const p = new THREE.Mesh(smokeGeo, mat);
    p.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.45));
    scene.add(p);
    smokeParticles.push({
      mesh: p,
      vel: new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 1.8, (Math.random() - 0.5) * 2.2),
      life: 0.45, maxLife: 0.45
    });
  }
}

// ================== 3D NAME TAG & CHARACTER ==================
function makeNameTag(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(10, 8, 236, 48, 12);
  ctx.fill();
  ctx.font = 'bold 24px Segoe UI, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 32);

  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.0, 0.5, 1);
  sprite.position.set(0, 2.6, 0);
  return sprite;
}

function createChar(color, name) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.35), new THREE.MeshStandardMaterial({ color }));
  body.position.y = 1.25; bodyPivot.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
  head.position.y = 1.96; bodyPivot.add(head);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.8, 0.28), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  leftLeg.position.set(-0.17, 0.4, 0); group.add(leftLeg);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.8, 0.28), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  rightLeg.position.set(0.17, 0.4, 0); group.add(rightLeg);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.22), new THREE.MeshStandardMaterial({ color }));
  leftArm.position.set(-0.46, 1.3, 0); bodyPivot.add(leftArm);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.22), new THREE.MeshStandardMaterial({ color }));
  rightArm.position.set(0.46, 1.32, 0); bodyPivot.add(rightArm);

  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0.48, 1.32, -0.45);
  bodyPivot.add(weaponAnchor);

  if (name) group.add(makeNameTag(name));
  return { group, bodyPivot, leftLeg, rightLeg, rightArm, weaponAnchor, walkPhase: 0 };
}

// ================== WEAPON LOADER ==================
const gltfLoader = new GLTFLoader();
let akmT = null, pistolT = null, sniperT = null;

function norm(obj, len) {
  const box = new THREE.Box3();
  let count = 0;
  obj.updateMatrixWorld(true);
  obj.traverse((c) => {
    if (c.isMesh && c.geometry) {
      c.geometry.computeBoundingBox();
      const b = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld);
      if (count === 0) box.copy(b); else box.union(b);
      count++;
    }
  });
  const s = box.getSize(new THREE.Vector3());
  obj.scale.setScalar(len / (Math.max(s.x, s.y, s.z) || 1));
  obj.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(obj);
  obj.position.sub(sb.getCenter(new THREE.Vector3()));
  obj.rotation.y = s.x > s.z ? Math.PI / 2 : Math.PI;
  obj.traverse((c) => { if (c.isMesh && c.material) c.material.side = THREE.DoubleSide; });
  const w = new THREE.Group(); w.add(obj); return w;
}

const fpsRig = new THREE.Group();
fpsRig.visible = false;
camera.add(fpsRig);

const fpsMuzzleFlash = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 8, 8),
  new THREE.MeshBasicMaterial({ color: 0xffd166 })
);
fpsMuzzleFlash.position.set(0, 0.05, -0.58);
fpsMuzzleFlash.visible = false;
fpsRig.add(fpsMuzzleFlash);

gltfLoader.load('./m416.glb', (g) => { akmT = norm(g.scene, 1.05); rebuildFps(); attachAllTpsWeapons(); });
gltfLoader.load('./pistol.glb', (g) => { pistolT = norm(g.scene, 0.52); rebuildFps(); attachAllTpsWeapons(); });
gltfLoader.load('./sniper.glb', (g) => { sniperT = norm(g.scene, 1.38); rebuildFps(); attachAllTpsWeapons(); });

let fAkm = null, fPistol = null, fSniper = null;
function rebuildFps() {
  if (fAkm) fpsRig.remove(fAkm); if (fPistol) fpsRig.remove(fPistol); if (fSniper) fpsRig.remove(fSniper);
  fAkm = akmT ? akmT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  fPistol = pistolT ? pistolT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  fSniper = sniperT ? sniperT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.1), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  fpsRig.add(fAkm, fPistol, fSniper);
}
rebuildFps();

function attachTpsWeapons(rig) {
  while (rig.weaponAnchor.children.length > 0) rig.weaponAnchor.remove(rig.weaponAnchor.children[0]);
  rig.tAkm = akmT ? akmT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  rig.tPistol = pistolT ? pistolT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.35), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  rig.tSniper = sniperT ? sniperT.clone() : new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.1), new THREE.MeshStandardMaterial({ color: 0x334155 }));
  rig.weaponAnchor.add(rig.tAkm, rig.tPistol, rig.tSniper);
}

function attachAllTpsWeapons() {
  Object.values(remoteRigs).forEach(attachTpsWeapons);
}

// ================== HELPER: RESET SCOPE ==================
function resetScope() {
  isScope = false;
  scopeOverlay.classList.add('hidden');
  scope2xOverlay.classList.add('hidden');
  document.getElementById('m-scope')?.classList.remove('active');
  camera.fov = 65;
  camera.updateProjectionMatrix();
}

// ================== FIRST-TIME PROFILE & FIREBASE JOIN ==================
let playerProfile = JSON.parse(localStorage.getItem('tdm_profile') || 'null');
let gameState = 'lobby';
let roomPlayersData = {};
const remoteRigs = {};
const remoteTargets = {};
let player = null;
let myColorIdx = Math.floor(Math.random() * COLORS.length);
let isFPS = false, isScope = false;
let mousePitch = 0.1, targetPitch = 0.1, targetYaw = 0;
let firing = false, muzzleFlashTimer = 0;
let lastShieldUntil = 0;

const roomStateRef = ref(db, `rooms/${roomCode}/state`);
const roomPlayersRef = ref(db, `rooms/${roomCode}/players`);
const myPlayerRef = ref(db, `rooms/${roomCode}/players/${myId}`);

function arrangeLobbyRigs() {
  const ids = Object.keys(remoteRigs);
  ids.forEach((id, idx) => {
    const rig = remoteRigs[id];
    if (!rig) return;
    rig.weaponAnchor.visible = false;
    rig.rightArm.rotation.x = 0;
    const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
    const radius = ids.length === 1 ? 0 : 2.3;
    rig.group.position.set(ROOM_X + Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    rig.group.visible = true;
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && playerProfile && playerProfile.name) {
    const payload = {
      name: playerProfile.name,
      country: playerProfile.country,
      colorIdx: myColorIdx,
      online: true,
      lastSeen: Date.now()
    };
    if (player) {
      payload.x = Number(player.pos.x.toFixed(2));
      payload.y = Number(player.pos.y.toFixed(2));
      payload.z = Number(player.pos.z.toFixed(2));
      payload.yaw = Number(player.yaw.toFixed(2));
      payload.hp = player.hp;
      payload.alive = true;
      payload.eliminated = false;
      payload.kills = player.kills;
      payload.weapon = player.weapon;
    }
    update(myPlayerRef, payload);
    onDisconnect(myPlayerRef).update({ online: false });
  }
});

function joinFirebaseRoom() {
  const startData = {
    name: playerProfile.name,
    country: playerProfile.country,
    colorIdx: myColorIdx,
    x: 0, y: 0, z: 22, yaw: 0,
    hp: MAX_HP, alive: true, eliminated: false, kills: 0, weapon: 'akm',
    shieldUntil: 0,
    online: true, lastSeen: Date.now()
  };
  set(myPlayerRef, startData);
  onDisconnect(myPlayerRef).update({ online: false });

  onValue(roomPlayersRef, (snap) => {
    roomPlayersData = snap.val() || {};
    const ids = Object.keys(roomPlayersData);
    document.getElementById('player-count').textContent = ids.length;
    ensureMeshPeers();

    if (gameState === 'lobby') {
      if (ids.length >= 2) {
        readyBtn.disabled = false;
        readyBtn.textContent = 'START MATCH';
      } else {
        readyBtn.disabled = true;
        readyBtn.textContent = `WAITING (${ids.length}/2)`;
      }
    }

    Object.keys(remoteRigs).forEach((id) => {
      if (!roomPlayersData[id]) {
        scene.remove(remoteRigs[id].group);
        delete remoteRigs[id];
        delete remoteTargets[id];
      }
    });

    ids.forEach((id, idx) => {
      const p = roomPlayersData[id];
      if (!remoteRigs[id]) {
        const label = p.country ? `${p.name} [${p.country.split(' ')[0]}]` : p.name;
        const rig = createChar(COLORS[(p.colorIdx || idx) % COLORS.length], label);
        attachTpsWeapons(rig);
        scene.add(rig.group);
        remoteRigs[id] = rig;
      }

      const rig = remoteRigs[id];
      const w = p.weapon || 'akm';
      if (rig.tAkm) rig.tAkm.visible = w === 'akm';
      if (rig.tPistol) rig.tPistol.visible = w === 'pistol';
      if (rig.tSniper) rig.tSniper.visible = w === 'sniper';

      if (gameState === 'lobby') {
        rig.weaponAnchor.visible = false;
        rig.rightArm.rotation.x = 0;
        const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
        const radius = ids.length === 1 ? 0 : 2.3;
        rig.group.position.set(ROOM_X + Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        rig.group.visible = true;
      } else if (id !== myId) {
        rig.weaponAnchor.visible = true;
        rig.rightArm.rotation.x = Math.PI / 2.6;
        remoteTargets[id] = { x: p.x || 0, y: p.y || 0, z: p.z || 0, yaw: p.yaw || 0 };
        rig.group.visible = true;
      }
    });

    if (gameState === 'playing' && ids.length >= 2) {
      const winner = ids.find((id) => (roomPlayersData[id].kills || 0) >= WIN_KILLS);
      if (winner) showMatchEnd(winner);
    }
  });

  onValue(roomStateRef, (snap) => {
    const st = snap.val();
    if (st === 'playing' && gameState === 'lobby') enterMatchLocal();
    else if (st === 'lobby' && (gameState === 'ended' || gameState === 'playing')) returnToLobbyLocal();
  });
}

if (!playerProfile || !playerProfile.name) {
  profileModal.classList.remove('hidden');
  document.getElementById('save-profile-btn').addEventListener('click', () => {
    const n = (document.getElementById('player-name-input').value || '').trim() || 'Player';
    const c = document.getElementById('player-country-select').value;
    playerProfile = { name: n, country: c };
    localStorage.setItem('tdm_profile', JSON.stringify(playerProfile));
    profileModal.classList.add('hidden');
    joinFirebaseRoom();
  });
} else {
  joinFirebaseRoom();
}

// ================== MATCH START & END ==================
function enterMatchLocal() {
  scene.background = new THREE.Color(0x87b8e6);
  scene.fog = new THREE.Fog(0x87b8e6, 40, 130);
  lobbyOverlay.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  crosshair.classList.remove('hidden');
  resetScope();
  if (isTouchDevice) {
    mobileControls.classList.remove('hidden');
    applyCustomControlsLayout();
  }

  const sx = (Math.random() - 0.5) * 44;
  const sz = (Math.random() - 0.5) * 44;
  targetYaw = 0;
  targetPitch = 0.1;
  mousePitch = 0.1;
  lastShieldUntil = Date.now() + 3000;
  player = {
    pos: new THREE.Vector3(sx, 0, sz),
    yaw: 0, velY: 0, onGround: true,
    hp: MAX_HP, alive: true, eliminated: false, kills: 0, medkits: 3, weapon: 'akm',
    ammo: { akm: { mag: 30, res: 220 }, pistol: { mag: 10, res: 40 }, sniper: { mag: 5, res: 20 } },
    cd: 0, reload: 0, recoil: 0
  };
  update(myPlayerRef, {
    x: sx, y: 0, z: sz, hp: MAX_HP, alive: true, eliminated: false, kills: 0,
    shieldUntil: lastShieldUntil
  });
  gameState = 'playing';
  if (voiceAudioCtx && voiceAudioCtx.state === 'suspended') voiceAudioCtx.resume().catch(() => {});
  Object.values(remoteAudios).forEach((a) => a.play().catch(() => {}));
  updateMicUI();
  if (!isTouchDevice) canvas.requestPointerLock?.();
}

function showMatchEnd(winnerId) {
  if (gameState === 'ended') return;
  gameState = 'ended';
  resetScope();
  fpsRig.visible = false;
  document.exitPointerLock?.();
  hud.classList.add('hidden');
  mobileControls.classList.add('hidden');
  crosshair.classList.add('hidden');
  endScreen.classList.remove('hidden');
  endTitleEl.textContent = winnerId === myId ? 'VICTORY! #1' : 'MATCH OVER';

  const tbody = document.getElementById('leaderboard-body');
  tbody.innerHTML = '';
  const seen = new Set();
  const rows = Object.keys(roomPlayersData)
    .filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .map((id) => ({
      id,
      ...roomPlayersData[id],
      kills: id === myId && player ? Math.max(player.kills, roomPlayersData[id].kills || 0) : (roomPlayersData[id].kills || 0)
    }))
    .sort((a, b) => (b.kills || 0) - (a.kills || 0));

  rows.forEach((p, i) => {
    tbody.innerHTML += `<tr><td>#${i + 1}</td><td>${p.name}</td><td>${p.kills || 0}</td><td>${p.id === winnerId ? 'WINNER' : 'FINISHED'}</td></tr>`;
  });
}

function returnToLobbyLocal() {
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.Fog(0x0f172a, 28, 130);
  hud.classList.add('hidden');
  mobileControls.classList.add('hidden');
  crosshair.classList.add('hidden');
  endScreen.classList.add('hidden');
  lobbyOverlay.classList.remove('hidden');
  fpsRig.visible = false;
  resetScope();

  gameState = 'lobby';
  document.exitPointerLock?.();

  update(myPlayerRef, {
    hp: MAX_HP,
    alive: true,
    eliminated: false,
    kills: 0,
    shieldUntil: 0
  });

  arrangeLobbyRigs();
}

readyBtn.addEventListener('click', () => {
  if (Object.keys(roomPlayersData).length >= 2) set(roomStateRef, 'playing');
});
document.getElementById('restart-btn').addEventListener('click', () => set(roomStateRef, 'lobby'));

// ================== SHOOTING ==================
function collides(x, z, r = 0.6) {
  if (Math.abs(x) > ARENA_HALF - 2 || Math.abs(z) > ARENA_HALF - 2) return true;
  return obstacles.some((o) => x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ);
}

function reloadWeapon() {
  if (!player) return;
  const w = WEAPONS[player.weapon], a = player.ammo[player.weapon];
  if (player.reload > 0 || a.mag >= w.magSize || a.res <= 0) return;
  player.reload = w.reloadTime;
}

function fire(dir) {
  if (!player || !player.alive || player.reload > 0 || player.cd > 0) return;
  const w = WEAPONS[player.weapon], a = player.ammo[player.weapon];
  if (a.mag <= 0) { reloadWeapon(); return; }
  a.mag--; player.cd = w.fireRate;
  player.recoil = player.weapon === 'sniper' ? 0.34 : (player.weapon === 'akm' ? 0.2 : 0.12);
  muzzleFlashTimer = 0.055;

  if (player.weapon === 'sniper') { sniperAudio.currentTime = 0; sniperAudio.play().catch(() => {}); }
  else playShotSound(player.weapon === 'akm');

  const origin = player.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
  const spreadDir = dir.clone().normalize();
  const ray = new THREE.Ray(origin, spreadDir);
  let best = w.range, hitId = null, isHead = false;

  Object.keys(roomPlayersData).forEach((id) => {
    if (id === myId) return;
    const t = roomPlayersData[id];
    if (!t || t.alive === false) return;
    const tPos = new THREE.Vector3(t.x || 0, t.y || 0, t.z || 0);
    const pt = new THREE.Vector3();
    if (ray.intersectSphere(new THREE.Sphere(tPos.clone().add(new THREE.Vector3(0, 1.96, 0)), 0.36), pt)) {
      const d = origin.distanceTo(pt); if (d < best) { best = d; hitId = id; isHead = true; }
    } else if (ray.intersectSphere(new THREE.Sphere(tPos.clone().add(new THREE.Vector3(0, 1.15, 0)), 0.72), pt)) {
      const d = origin.distanceTo(pt); if (d < best) { best = d; hitId = id; isHead = false; }
    }
  });

  spawnTracer(origin, origin.clone().addScaledVector(spreadDir, best));

  if (hitId) {
    const t = roomPlayersData[hitId];
    if (t.shieldUntil && Date.now() < t.shieldUntil) {
      showToast('🛡️ Player Shield Active!');
      return;
    }

    spawnRedSmoke(new THREE.Vector3(t.x || 0, t.y || 0, t.z || 0));
    hitMarker.style.opacity = '1';
    hitMarker.style.borderColor = isHead ? '#facc15' : '#ef4444';
    setTimeout(() => (hitMarker.style.opacity = '0'), 90);

    const dmg = (isHead && player.weapon === 'sniper') ? MAX_HP : (isHead ? Math.round(w.damage * 1.8) : w.damage);
    const newHp = (t.hp ?? MAX_HP) - dmg;

    if (newHp <= 0) {
      player.kills++;
      update(myPlayerRef, { kills: player.kills });
      update(ref(db, `rooms/${roomCode}/players/${hitId}`), {
        hp: MAX_HP,
        alive: true,
        eliminated: false,
        shieldUntil: Date.now() + 3000,
        x: (Math.random() - 0.5) * 44,
        z: (Math.random() - 0.5) * 44
      });
    } else {
      update(ref(db, `rooms/${roomCode}/players/${hitId}`), { hp: newHp });
    }
  }
}

['akm', 'pistol', 'sniper'].forEach((w) => {
  document.getElementById(`slot-${w}`).addEventListener('click', () => { if (player) { player.weapon = w; player.reload = 0; } });
});
document.getElementById('slot-medkit').addEventListener('click', () => {
  if (player && player.medkits > 0 && player.hp < MAX_HP) {
    player.medkits--; player.hp = Math.min(MAX_HP, player.hp + 50);
    update(myPlayerRef, { hp: player.hp });
  }
});
document.getElementById('cam-toggle-btn').addEventListener('click', () => {
  isFPS = !isFPS; document.getElementById('cam-mode').textContent = isFPS ? 'FPS' : 'TPS';
});

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!player) return;
  if (e.code === 'Digit1') { player.weapon = 'akm'; player.reload = 0; }
  if (e.code === 'Digit2') { player.weapon = 'pistol'; player.reload = 0; }
  if (e.code === 'Digit3') { player.weapon = 'sniper'; player.reload = 0; }
  if (e.code === 'KeyR') reloadWeapon();
  if (e.code === 'KeyZ') isScope = !isScope;
  if (e.code === 'KeyV') { isFPS = !isFPS; document.getElementById('cam-mode').textContent = isFPS ? 'FPS' : 'TPS'; }
});
window.addEventListener('keyup', (e) => keys[e.code] = false);
window.addEventListener('mousedown', (e) => {
  if (e.button === 0 && gameState === 'playing' && !isTouchDevice) { canvas.requestPointerLock?.(); firing = true; }
  if (e.button === 2) isScope = !isScope;
});
window.addEventListener('mouseup', () => { if (!isTouchDevice) firing = false; });
window.addEventListener('mousemove', (e) => {
  if (gameState !== 'playing' || document.pointerLockElement !== canvas || !player) return;
  targetYaw -= e.movementX * 0.0028;
  targetPitch = Math.max(-0.5, Math.min(0.6, targetPitch + e.movementY * 0.0022));
});

// ================== SMOOTH MULTI-TOUCH CONTROLS ==================
let joyX = 0, joyY = 0;
let smoothJoyX = 0, smoothJoyY = 0;
let joyTouchId = null;
const stick = document.getElementById('joystick-stick');
const jZone = document.getElementById('joystick-zone');

const updateJoy = (t) => {
  const rect = jZone.getBoundingClientRect();
  let dx = t.clientX - (rect.left + rect.width / 2);
  let dy = t.clientY - (rect.top + rect.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > 38) { dx = (dx / d) * 38; dy = (dy / d) * 38; }
  stick.style.transform = `translate(${dx}px, ${dy}px)`;
  joyX = dx / 38; joyY = dy / 38;
};

jZone.addEventListener('touchstart', (e) => {
  e.preventDefault(); e.stopPropagation();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoy(t);
}, { passive: false });

jZone.addEventListener('touchmove', (e) => {
  e.preventDefault(); e.stopPropagation();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) updateJoy(t);
  }
}, { passive: false });

const resetJoy = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null; joyX = 0; joyY = 0;
      stick.style.transform = 'translate(0,0)';
    }
  }
};
jZone.addEventListener('touchend', resetJoy);
jZone.addEventListener('touchcancel', resetJoy);

let lookTouchId = null, lastTouchX = 0, lastTouchY = 0;
const lookZone = document.getElementById('look-zone');
lookZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  lookTouchId = t.identifier;
  lastTouchX = t.clientX; lastTouchY = t.clientY;
}, { passive: false });

lookZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (!player) return;
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      const dx = t.clientX - lastTouchX;
      const dy = t.clientY - lastTouchY;
      lastTouchX = t.clientX; lastTouchY = t.clientY;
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

const weaponOrder = ['akm', 'pistol', 'sniper'];
document.getElementById('m-change-gun')?.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (!player) return;
  const nextIdx = (weaponOrder.indexOf(player.weapon) + 1) % weaponOrder.length;
  player.weapon = weaponOrder[nextIdx];
  player.reload = 0;
}, { passive: false });

document.getElementById('m-fire')?.addEventListener('touchstart', (e) => { e.preventDefault(); firing = true; }, { passive: false });
document.getElementById('m-fire')?.addEventListener('touchend', () => firing = false);
document.getElementById('m-scope')?.addEventListener('touchstart', (e) => {
  e.preventDefault();
  isScope = !isScope;
  document.getElementById('m-scope')?.classList.toggle('active', isScope);
}, { passive: false });
document.getElementById('m-jump')?.addEventListener('touchstart', (e) => { e.preventDefault(); if (player?.onGround) { player.velY = 7.8; player.onGround = false; } }, { passive: false });
document.getElementById('m-reload')?.addEventListener('touchstart', (e) => { e.preventDefault(); reloadWeapon(); }, { passive: false });
document.getElementById('m-heal')?.addEventListener('touchstart', (e) => { e.preventDefault(); if (player?.medkits > 0 && player.hp < MAX_HP) { player.medkits--; player.hp = Math.min(MAX_HP, player.hp + 50); } }, { passive: false });

// ================== LOOP ==================
const clock = new THREE.Clock();
let syncTimer = 0;

function animateWalk(rig, isMoving, dt) {
  if (!rig) return;
  if (isMoving) {
    rig.walkPhase += dt * 11;
    rig.leftLeg.rotation.x = Math.sin(rig.walkPhase) * 0.6;
    rig.rightLeg.rotation.x = -Math.sin(rig.walkPhase) * 0.6;
  } else {
    rig.leftLeg.rotation.x *= 0.85;
    rig.rightLeg.rotation.x *= 0.85;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);

  if (gameState === 'lobby') {
    if (camera.fov !== 65) {
      camera.fov = 65;
      camera.updateProjectionMatrix();
    }
    Object.values(remoteRigs).forEach((r) => (r.group.rotation.y += dt * 0.35));
    camera.position.set(ROOM_X, 2.5, 6.8);
    camera.lookAt(ROOM_X, 1.4, 0);
    renderer.render(scene, camera);
    return;
  }

  Object.keys(remoteTargets).forEach((id) => {
    if (id === myId) return;
    const rig = remoteRigs[id];
    const tgt = remoteTargets[id];
    if (!rig || !tgt) return;
    rig.group.visible = true;
    const dist = Math.hypot(tgt.x - rig.group.position.x, tgt.z - rig.group.position.z);
    if (dist > 15) {
      // Lobby (X=240) ya respawn se seedha snap karo taaki gayab na dikhe
      rig.group.position.set(tgt.x, tgt.y, tgt.z);
    } else {
      rig.group.position.x += (tgt.x - rig.group.position.x) * Math.min(1, dt * 12);
      rig.group.position.y += (tgt.y - rig.group.position.y) * Math.min(1, dt * 12);
      rig.group.position.z += (tgt.z - rig.group.position.z) * Math.min(1, dt * 12);
    }
    rig.group.rotation.y += (tgt.yaw - rig.group.rotation.y) * Math.min(1, dt * 12);
    animateWalk(rig, dist > 0.05 && dist <= 15, dt);
  });

  if (gameState !== 'playing' || !player) {
    renderer.render(scene, camera);
    return;
  }

  const myData = roomPlayersData[myId];
  if (myData) {
    if (typeof myData.hp === 'number') player.hp = myData.hp;
    if (typeof myData.shieldUntil === 'number' && myData.shieldUntil > lastShieldUntil) {
      lastShieldUntil = myData.shieldUntil;
      resetScope();
      showToast('🛡️ Respawned! 3s Shield Active');
    }
  }

  if (player.cd > 0) player.cd -= dt;
  player.recoil *= Math.pow(0.04, dt);
  if (player.reload > 0) {
    player.reload -= dt;
    if (player.reload <= 0) {
      const w = WEAPONS[player.weapon], a = player.ammo[player.weapon];
      const t = Math.min(w.magSize - a.mag, a.res);
      a.mag += t; a.res -= t;
    }
  }

  smoothJoyX += (joyX - smoothJoyX) * Math.min(1, dt * 14);
  smoothJoyY += (joyY - smoothJoyY) * Math.min(1, dt * 14);
  player.yaw += (targetYaw - player.yaw) * Math.min(1, dt * 16);
  mousePitch += (targetPitch - mousePitch) * Math.min(1, dt * 16);

  const myRig = remoteRigs[myId];
  let isMoving = false;
  if (player.alive) {
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const rgt = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const mv = new THREE.Vector3();
    if (keys['KeyW']) mv.add(fwd); if (keys['KeyS']) mv.sub(fwd);
    if (keys['KeyD']) mv.add(rgt); if (keys['KeyA']) mv.sub(rgt);
    if (Math.abs(smoothJoyY) > 0.04) mv.addScaledVector(fwd, -smoothJoyY);
    if (Math.abs(smoothJoyX) > 0.04) mv.addScaledVector(rgt, smoothJoyX);
    isMoving = mv.lengthSq() > 0;
    if (isMoving) {
      mv.normalize().multiplyScalar(9.5 * dt);
      if (!collides(player.pos.x + mv.x, player.pos.z)) player.pos.x += mv.x;
      if (!collides(player.pos.x, player.pos.z + mv.z)) player.pos.z += mv.z;
    }
    if (keys['Space'] && player.onGround) { player.velY = 7.8; player.onGround = false; }
    player.velY -= 20 * dt; player.pos.y += player.velY * dt;
    if (player.pos.y <= 0) { player.pos.y = 0; player.velY = 0; player.onGround = true; }

    if (myRig) {
      myRig.group.position.copy(player.pos);
      myRig.group.rotation.y = player.yaw;
      myRig.weaponAnchor.visible = true;
      myRig.rightArm.rotation.x = Math.PI / 2.6 + player.recoil * 0.8;
      animateWalk(myRig, isMoving, dt);
    }

    syncTimer += dt;
    if (syncTimer >= 0.066) {
      syncTimer = 0;
      update(myPlayerRef, {
        x: Number(player.pos.x.toFixed(2)),
        y: Number(player.pos.y.toFixed(2)),
        z: Number(player.pos.z.toFixed(2)),
        yaw: Number(player.yaw.toFixed(2)),
        kills: player.kills,
        weapon: player.weapon
      });
    }

    const aim = new THREE.Vector3(-Math.sin(player.yaw), -mousePitch * 0.65, -Math.cos(player.yaw)).normalize();
    const showSniper = isScope && player.weapon === 'sniper';
    const show2x = isScope && player.weapon === 'akm';
    camera.fov = showSniper ? 16 : (show2x ? 40 : (isScope ? 55 : 65));
    camera.updateProjectionMatrix();
    scopeOverlay.classList.toggle('hidden', !showSniper);
    scope2xOverlay.classList.toggle('hidden', !show2x);
    crosshair.classList.toggle('hidden', showSniper || show2x);

    if (isFPS || isScope) {
      if (myRig) myRig.group.visible = false;
      camera.position.copy(player.pos).add(new THREE.Vector3(0, 1.85, 0));
      camera.lookAt(camera.position.clone().addScaledVector(aim, 20));
      fpsRig.visible = !showSniper && !show2x;
      if (fpsRig.visible) {
        fAkm.visible = player.weapon === 'akm';
        fPistol.visible = player.weapon === 'pistol';
        fSniper.visible = player.weapon === 'sniper';
        let baseX = 0.28, baseY = -0.22, baseZ = -0.58, rotY = 0.22, rotX = 0.04;
        if (player.weapon === 'pistol') { baseX = 0.22; baseY = -0.20; baseZ = -0.46; rotY = 0.14; }
        else if (player.weapon === 'sniper') { baseX = 0.30; baseY = -0.22; baseZ = -0.78; rotY = 0.24; rotX = 0.03; }
        fpsRig.position.set(baseX, baseY - (player.reload > 0 ? 0.14 : 0), baseZ + player.recoil * 0.32);
        fpsRig.rotation.set(rotX + player.recoil * 0.9 - (player.reload > 0 ? 0.65 : 0), rotY, 0);
        if (muzzleFlashTimer > 0) muzzleFlashTimer -= dt;
        fpsMuzzleFlash.visible = muzzleFlashTimer > 0;
      }
    } else {
      if (myRig) myRig.group.visible = true;
      fpsRig.visible = false;
      const camOffset = new THREE.Vector3(1.15, 2.75 + mousePitch * 2.2, 5.2 + player.recoil * 0.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
      camera.position.copy(player.pos).add(camOffset);
      camera.lookAt(player.pos.clone().add(new THREE.Vector3(0, 1.65 - mousePitch * 3.0, 0)).addScaledVector(aim, 18));
    }

    if (firing) fire(aim);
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
    if (s.life <= 0) { scene.remove(s.mesh); smokeParticles.splice(i, 1); }
  }

  const aliveCount = Object.keys(roomPlayersData).length;
  document.getElementById('alive-count').textContent = aliveCount;
  document.getElementById('kill-count').textContent = player.kills;
  document.getElementById('lives-count').textContent = `TARGET: ${WIN_KILLS}`;
  document.getElementById('hp-bar').style.width = `${(player.hp / MAX_HP) * 100}%`;
  document.getElementById('hp-text').textContent = `${Math.ceil(player.hp)} / ${MAX_HP}`;
  document.getElementById('weapon-name').textContent = player.reload > 0 ? 'RELOADING...' : WEAPONS[player.weapon].name;
  document.getElementById('ammo-display').textContent = `${player.ammo[player.weapon].mag} / ${player.ammo[player.weapon].res}`;
  document.getElementById('slot-akm-ammo').textContent = `${player.ammo.akm.mag}/${player.ammo.akm.res}`;
  document.getElementById('slot-pistol-ammo').textContent = `${player.ammo.pistol.mag}/${player.ammo.pistol.res}`;
  document.getElementById('slot-sniper-ammo').textContent = `${player.ammo.sniper.mag}/${player.ammo.sniper.res}`;
  document.getElementById('medkit-count').textContent = `x${player.medkits}`;
  ['akm', 'pistol', 'sniper'].forEach((w) => document.getElementById(`slot-${w}`).classList.toggle('active', player.weapon === w));

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================== APPLY SAVED CUSTOM CONTROLS LAYOUT ==================
function applyCustomControlsLayout() {
  const saved = JSON.parse(localStorage.getItem('tdm_custom_controls') || 'null');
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

applyCustomControlsLayout();