
'use strict';

// ========================
// STATE MACHINE
// ========================
const STATES = { IDLE: 'idle', WAITING: 'waiting', READY: 'ready', RESULT: 'result', FALSE_START: 'false-start' };

let currentState = STATES.IDLE;
let waitTimer = null;
let startTime = null;
let lastResult = null;
let attempts = [];
let gameActive = false;

// ========================
// DOM REFS
// ========================
const canvasZone   = document.getElementById('canvas-zone');
const stateOverlay = document.getElementById('state-overlay');
const clickHint    = document.getElementById('click-hint');
const btnStart     = document.getElementById('btn-start');
const btnReset     = document.getElementById('btn-reset');
const flashMsg     = document.getElementById('flash-msg');
const historyList  = document.getElementById('history-list');
const statAvg      = document.getElementById('stat-avg');
const statBest     = document.getElementById('stat-best');
const statWorst    = document.getElementById('stat-worst');
const statCount    = document.getElementById('stat-count');

// ========================
// THREE.JS SETUP
// ========================
const canvas = document.getElementById('three-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0F172A, 0.045);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
camera.position.set(0, 0, 7);
camera.lookAt(0, 0, 0);

// Lights
const ambient = new THREE.AmbientLight(0xffffff, 0.15);
scene.add(ambient);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(5, 8, 5);
dirLight.castShadow = true;
scene.add(dirLight);

const pointReady  = new THREE.PointLight(0x10B981, 0, 12);
const pointWait   = new THREE.PointLight(0xF59E0B, 0, 12);
const pointResult = new THREE.PointLight(0x3B82F6, 0, 12);
const pointError  = new THREE.PointLight(0xEF4444, 0, 12);
[pointReady, pointWait, pointResult, pointError].forEach(l => { l.position.set(0, 0, 3); scene.add(l); });

// --- Central mesh group ---
const meshGroup = new THREE.Group();
scene.add(meshGroup);

// Icosahedron
const icoGeo = new THREE.IcosahedronGeometry(1.5, 1);
const icoMat = new THREE.MeshStandardMaterial({
  color: 0x1E293B,
  metalness: 0.6,
  roughness: 0.3,
  wireframe: false,
});
const ico = new THREE.Mesh(icoGeo, icoMat);
ico.castShadow = true;
meshGroup.add(ico);

// Wireframe overlay
const wireMat = new THREE.MeshBasicMaterial({ color: 0x94A3B8, wireframe: true, transparent: true, opacity: 0.12 });
const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.52, 1), wireMat);
meshGroup.add(wire);

// Ring orbit
const ringGeo = new THREE.TorusGeometry(2.4, 0.03, 8, 80);
const ringMat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.5 });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = Math.PI / 2.5;
meshGroup.add(ring);

// Particle field
const particleCount = 180;
const pPositions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const r = 3.5 + Math.random() * 5;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  pPositions[i*3]   = r * Math.sin(phi) * Math.cos(theta);
  pPositions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
  pPositions[i*3+2] = r * Math.cos(phi);
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
const pMat = new THREE.PointsMaterial({ color: 0x334155, size: 0.05 });
const particles = new THREE.Points(pGeo, pMat);
scene.add(particles);

// ========================
// VISUAL STATE TARGET
// ========================
let visualTarget = {
  icoColor: new THREE.Color(0x1E293B),
  emissiveColor: new THREE.Color(0x000000),
  emissiveIntensity: 0,
  wireOpacity: 0.12,
  ringOpacity: 0.3,
  scale: 1,
  rotSpeed: 0.004,
  ringColor: new THREE.Color(0x334155),
};

let visualCurrent = { ...visualTarget };

function setVisualState(state) {
  switch(state) {
    case STATES.IDLE:
      visualTarget = { icoColor: new THREE.Color(0x1E293B), emissiveColor: new THREE.Color(0x000000), emissiveIntensity: 0, wireOpacity: 0.12, ringOpacity: 0.3, scale: 1, rotSpeed: 0.004, ringColor: new THREE.Color(0x334155) };
      setLights(0,0,0,0);
      break;
    case STATES.WAITING:
      visualTarget = { icoColor: new THREE.Color(0x292416), emissiveColor: new THREE.Color(0xF59E0B), emissiveIntensity: 0.08, wireOpacity: 0.25, ringOpacity: 0.6, scale: 1.05, rotSpeed: 0.008, ringColor: new THREE.Color(0xF59E0B) };
      setLights(0, 1.5, 0, 0);
      break;
    case STATES.READY:
      visualTarget = { icoColor: new THREE.Color(0x0a1f14), emissiveColor: new THREE.Color(0x10B981), emissiveIntensity: 0.4, wireOpacity: 0.5, ringOpacity: 0.9, scale: 1.12, rotSpeed: 0.018, ringColor: new THREE.Color(0x10B981) };
      setLights(2.5, 0, 0, 0);
      break;
    case STATES.RESULT:
      visualTarget = { icoColor: new THREE.Color(0x0c1629), emissiveColor: new THREE.Color(0x3B82F6), emissiveIntensity: 0.3, wireOpacity: 0.35, ringOpacity: 0.7, scale: 0.95, rotSpeed: 0.003, ringColor: new THREE.Color(0x3B82F6) };
      setLights(0, 0, 2, 0);
      break;
    case STATES.FALSE_START:
      visualTarget = { icoColor: new THREE.Color(0x1a0606), emissiveColor: new THREE.Color(0xEF4444), emissiveIntensity: 0.5, wireOpacity: 0.5, ringOpacity: 0.9, scale: 0.88, rotSpeed: 0.022, ringColor: new THREE.Color(0xEF4444) };
      setLights(0, 0, 0, 3);
      break;
  }
}

function setLights(r, w, b, e) {
  pointReady.intensity  = r;
  pointWait.intensity   = w;
  pointResult.intensity = b;
  pointError.intensity  = e;
}

// ========================
// ANIMATION LOOP
// ========================
let clock = new THREE.Clock();
let pulsePhase = 0;
let shakeOffset = 0;
let shakeDecay = 0;

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpColor(c, target, t) { c.r = lerp(c.r, target.r, t); c.g = lerp(c.g, target.g, t); c.b = lerp(c.b, target.b, t); }

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = dt * 4;

  pulsePhase += dt;

  // Lerp visual props
  lerpColor(icoMat.color, visualTarget.icoColor, t);
  lerpColor(icoMat.emissive, visualTarget.emissiveColor, t);
  icoMat.emissiveIntensity = lerp(icoMat.emissiveIntensity, visualTarget.emissiveIntensity, t);
  wireMat.opacity = lerp(wireMat.opacity, visualTarget.wireOpacity, t);
  ringMat.opacity = lerp(ringMat.opacity, visualTarget.ringOpacity, t);
  lerpColor(ringMat.color, visualTarget.ringColor, t);

  const targetScale = visualTarget.scale + Math.sin(pulsePhase * 1.8) * 0.02;
  const curScale = meshGroup.scale.x;
  const newScale = lerp(curScale, targetScale, t);
  meshGroup.scale.setScalar(newScale);

  // Rotation
  meshGroup.rotation.y += visualTarget.rotSpeed;
  meshGroup.rotation.x += visualTarget.rotSpeed * 0.4;
  ring.rotation.z += 0.002;

  // Shake on false start
  if (shakeDecay > 0) {
    shakeOffset = (Math.random() - 0.5) * 0.15 * shakeDecay;
    meshGroup.position.x = shakeOffset;
    shakeDecay -= dt * 3;
    if (shakeDecay < 0) { shakeDecay = 0; meshGroup.position.x = 0; }
  }

  particles.rotation.y += 0.0005;

  resizeRenderer();
  renderer.render(scene, camera);
}

function resizeRenderer() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

animate();

// ========================
// OVERLAY RENDER
// ========================
function renderOverlay() {
  let html = '';
  switch(currentState) {
    case STATES.IDLE:
      html = `<div class="state-label">Ready to Test?</div><div class="state-sub">Tap anywhere to begin</div>`;
      break;
    case STATES.WAITING:
      html = `<div class="state-label">Wait for it...</div><div class="state-sub">Don't click yet — false start!</div>`;
      break;
    case STATES.READY:
      html = `<div class="state-label">CLICK NOW!</div><div class="state-sub">React as fast as possible</div>`;
      break;
    case STATES.RESULT:
      const t = lastResult;
      const badge = getPerfBadge(t);
      html = `
        <div class="state-label">Result</div>
        <div class="result-time">${t}</div>
        <div class="result-unit">milliseconds</div>
        <div class="perf-badge show" style="background:${badge.bg};color:${badge.color}">${badge.label}</div>
        <div class="state-sub" style="margin-top:12px">Tap to restart</div>`;
      break;
    case STATES.FALSE_START:
      html = `<div class="state-label" style="color:var(--error)">False Start!</div><div class="state-sub">You clicked too early — wait for green</div>`;
      break;
  }
  stateOverlay.innerHTML = html;
  canvasZone.className = 'canvas-zone state-' + currentState;
}

function getPerfBadge(ms) {
  if (ms < 150) return { label: '⚡ Superhuman', bg: 'rgba(16,185,129,0.2)', color: '#10B981' };
  if (ms < 200) return { label: '🔥 Elite',      bg: 'rgba(16,185,129,0.15)', color: '#10B981' };
  if (ms < 250) return { label: '✨ Great',       bg: 'rgba(59,130,246,0.15)', color: '#3B82F6' };
  if (ms < 320) return { label: '👍 Average',     bg: 'rgba(148,163,184,0.1)', color: '#94A3B8' };
  return { label: '🐌 Slow',     bg: 'rgba(239,68,68,0.1)',  color: '#EF4444' };
}

// ========================
// GAME LOGIC
// ========================
function setState(s) {
  currentState = s;
  setVisualState(s);
  renderOverlay();
  updateClickHint();
  updateButtons();
}

function updateClickHint() {
  if (currentState === STATES.IDLE) {
    clickHint.textContent = 'Tap or click anywhere to start';
    clickHint.style.display = 'block';
  } else if (currentState === STATES.RESULT || currentState === STATES.FALSE_START) {
    clickHint.textContent = 'Tap or click anywhere to restart';
    clickHint.style.display = 'block';
  } else {
    clickHint.style.display = 'none';
  }
}

function updateButtons() {
  const active = currentState !== STATES.IDLE;
  btnStart.textContent = active ? 'Stop' : 'Start Game';
  btnStart.style.background = active ? 'var(--error)' : 'var(--ready)';
}

function startGame() {
  gameActive = true;
  clearTimer();
  startWaiting();
}

function stopGame() {
  gameActive = false;
  clearTimer();
  startTime = null;
  setState(STATES.IDLE);
}

function startWaiting() {
  setState(STATES.WAITING);
  const delay = 1000 + Math.random() * 4000;
  waitTimer = setTimeout(() => {
    if (currentState === STATES.WAITING) {
      startTime = performance.now();
      setState(STATES.READY);
    }
  }, delay);
}

function clearTimer() {
  if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
}

function handleClick() {
  // Allow tap to start game when idle
  if (currentState === STATES.IDLE) {
    startGame();
    return;
  }

  if (!gameActive) return;

  if (currentState === STATES.WAITING) {
    // False start
    clearTimer();
    shakeDecay = 1;
    setState(STATES.FALSE_START);
    showFlash('False Start! Wait for green');
    setTimeout(() => { if (gameActive) startWaiting(); }, 1500);
    return;
  }

  if (currentState === STATES.READY) {
    const rt = Math.round(performance.now() - startTime);
    lastResult = rt;
    attempts.push(rt);
    updateStats();
    addHistory(rt);
    setState(STATES.RESULT);
    return;
  }

  if (currentState === STATES.RESULT || currentState === STATES.FALSE_START) {
    startWaiting();
    return;
  }
}

function handleStart() {
  if (gameActive) {
    stopGame();
  } else {
    startGame();
  }
}

function handleReset() {
  stopGame();
  attempts = [];
  lastResult = null;
  updateStats();
  historyList.innerHTML = '<div class="history-empty">No attempts yet.</div>';
}

// ========================
// STATS
// ========================
function updateStats() {
  if (attempts.length === 0) {
    statAvg.textContent = '—';
    statBest.textContent = '—';
    statWorst.textContent = '—';
    statCount.textContent = '0';
    return;
  }
  const avg = Math.round(attempts.reduce((a, b) => a + b, 0) / attempts.length);
  const best = Math.min(...attempts);
  const worst = Math.max(...attempts);
  statAvg.textContent = avg + 'ms';
  statBest.textContent = best + 'ms';
  statWorst.textContent = worst + 'ms';
  statCount.textContent = attempts.length;
}

// ========================
// HISTORY
// ========================
const MAX_HISTORY = 20;

function addHistory(ms) {
  const all = [...attempts];
  const maxVal = Math.max(...all, 500);
  const minVal = Math.min(...all, 150);

  // Rebuild list
  if (all.length === 1) historyList.innerHTML = '';

  const item = document.createElement('div');
  item.className = 'history-item';

  const pct = Math.min(100, Math.max(5, ((ms - minVal) / (maxVal - minVal + 1)) * 100));
  const color = ms < 200 ? 'var(--ready)' : ms < 300 ? 'var(--result)' : ms < 400 ? 'var(--waiting)' : 'var(--error)';

  item.innerHTML = `
    <span class="history-num">#${all.length}</span>
    <div class="history-bar-wrap"><div class="history-bar" style="width:${pct}%;background:${color}"></div></div>
    <span class="history-ms" style="color:${color}">${ms}ms</span>`;

  historyList.prepend(item);

  // Trim old
  const items = historyList.querySelectorAll('.history-item');
  if (items.length > MAX_HISTORY) items[items.length - 1].remove();
}

// ========================
// FLASH MESSAGE
// ========================
let flashTimer = null;
function showFlash(msg) {
  flashMsg.textContent = msg;
  flashMsg.classList.add('show');
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => flashMsg.classList.remove('show'), 2000);
}

// ========================
// EVENTS
// ========================
canvasZone.addEventListener('click', handleClick);
canvasZone.addEventListener('touchend', (e) => { e.preventDefault(); handleClick(); }, { passive: false });
btnStart.addEventListener('click', (e) => { e.stopPropagation(); handleStart(); });
btnReset.addEventListener('click', (e) => { e.stopPropagation(); handleReset(); });

document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    if (gameActive) handleClick();
  }
});

// Init
setState(STATES.IDLE);
