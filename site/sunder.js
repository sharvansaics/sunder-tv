import { ACT_SKY, ACT_NAMES, AWARDS, BOSS_NAMES, PLATES, getLevel } from './levels.js';
import { SunderAudio } from './audio.js';

const W = 1280, H = 720;
const GOLD = '#ffd482', INK = '#08121e', IVORY = '#fff5db', ICE = '#97dfef', RED = '#ff785e';
const STYLES = ['RIVER', 'IRON', 'STORM'];
const SAVE_KEY = 'sunder_tv_save_v1';

const SHEETS_META = {
  blade:  ['/art/sword-slash.png', 136, 104, 44, 92, 5, 24],
  rise:   ['/art/uppercut.png',    132, 128, 48, 110, 6, 27],
  finish: ['/art/heavy-cleave.png',208, 116, 68, 96, 6, 58],
  thrust: ['/art/thrust.png',      196, 76,  34, 62, 4, 24],
  guard:  ['/art/parry.png',       200, 112, 100,96, 5, 31],
  spark:  ['/art/hit-spark.png',   136, 80,  44, 64, 4, 16],
  torch:  ['/art/torch.png',       72,  120, 36, 94, 10,60]
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const audio = new SunderAudio();

// Asset loader (non-blocking — game boots immediately, sprites fade in seamlessly)
const images = {};
for (const [id, meta] of Object.entries(SHEETS_META)) {
  const img = new Image();
  img.src = meta[0];
  images[id] = img;
}
const plateImgs = PLATES.map(p => {
  const img = new Image();
  img.src = p.img;
  return img;
});

// Pre-rendered offscreen backdrop per act/stage (single drawImage blit = locked 60 FPS on Smart TVs!)
let bgCanvas = document.createElement('canvas');
bgCanvas.width = W;
bgCanvas.height = H;
let bgKey = '';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function buildBackdrop(act, stageNum) {
  const key = act + ':' + stageNum;
  if (key === bgKey) return;
  bgKey = key;
  const g = bgCanvas.getContext('2d');
  const [zenith, horizon, far, iron, lamp, rim, sun] = ACT_SKY[act - 1];
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, zenith);
  grad.addColorStop(0.58, horizon);
  grad.addColorStop(1, iron);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Sun / Crown glow
  const sg = g.createRadialGradient(640, 210, 18, 640, 210, 260);
  sg.addColorStop(0, sun);
  sg.addColorStop(0.28, sun + '88');
  sg.addColorStop(1, sun + '00');
  g.fillStyle = sg;
  g.fillRect(0, 0, W, H);

  // Distant spire silhouette
  g.fillStyle = far;
  g.globalAlpha = 0.55;
  for (const dx of [-108, -54, 0, 54, 108]) {
    const h = dx === 0 ? 310 : Math.abs(dx) === 54 ? 235 : 175;
    const w = dx === 0 ? 36 : 24;
    g.beginPath();
    g.moveTo(640 + dx - w, 560);
    g.lineTo(640 + dx - w * 0.45, 560 - h * 0.72);
    g.lineTo(640 + dx, 560 - h);
    g.lineTo(640 + dx + w * 0.45, 560 - h * 0.72);
    g.lineTo(640 + dx + w, 560);
    g.fill();
  }
  g.globalAlpha = 1;

  // Spire beacon rings
  g.strokeStyle = sun + 'aa';
  g.lineWidth = 1.5;
  for (const [ox, oy, rr] of [[0, 250, 42], [-54, 325, 22], [54, 325, 22]]) {
    g.beginPath(); g.arc(640 + ox, oy, rr, 0, Math.PI * 2); g.stroke();
    g.fillStyle = sun; g.beginPath(); g.arc(640 + ox, oy, 3.5, 0, Math.PI * 2); g.fill();
  }

  // Two parallax skyline layers baked into ONE bitmap
  const rng = seededRand(4586 + stageNum * 147);
  for (let layer = 0; layer < 2; layer++) {
    let x = 0;
    const baseFill = layer === 0 ? far : iron;
    while (x < W) {
      const bw = 28 + Math.floor(rng() * (layer === 0 ? 44 : 58));
      const by = 225 + layer * 95 + Math.floor(rng() * 145);
      g.fillStyle = baseFill;
      g.globalAlpha = layer === 0 ? 0.65 : 0.92;
      g.fillRect(x, by, bw - 2, H - by);
      g.fillStyle = rim;
      g.globalAlpha = 0.25;
      g.fillRect(x, by, bw - 2, 2);
      // Lit windows
      g.fillStyle = rng() > 0.4 ? lamp : sun;
      g.globalAlpha = layer === 0 ? 0.28 : 0.36;
      const step = layer === 0 ? 11 : 13;
      for (let wy = by + 10; wy < 640; wy += step) {
        for (let wx = x + 6; wx < x + bw - 8; wx += step) {
          if (rng() > 0.62) g.fillRect(wx, wy, 3 + layer, 4);
        }
      }
      x += bw;
    }
  }
  g.globalAlpha = 1;

  // Twin industrial pylons + hanging cables + banners
  for (const side of [-1, 1]) {
    const px = 640 + side * (366 + (stageNum % 4) * 14);
    const py = side < 0 ? 78 : 112;
    g.strokeStyle = iron;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(px, py + 82);
    g.quadraticCurveTo((px + 640) / 2, py + 230, 640, 220);
    g.stroke();

    g.fillStyle = iron;
    g.fillRect(px - 32, py, 64, 590);
    g.fillStyle = lamp;
    g.globalAlpha = 0.72;
    g.fillRect(px - 2, py + 12, 4, 300);
    g.globalAlpha = 1;

    // Cross braces
    g.strokeStyle = far;
    g.lineWidth = 3;
    for (let k = 0; k < 6; k++) {
      const yy = py + k * 60;
      g.fillStyle = iron;
      g.fillRect(px - 39, yy, 78, 8);
      g.beginPath();
      g.moveTo(px - 24, yy + 10); g.lineTo(px + 24, yy + 50);
      g.moveTo(px + 24, yy + 10); g.lineTo(px - 24, yy + 50);
      g.stroke();
    }

    // Hanging neon banner
    const bx = side < 0 ? px - 58 : px + 30;
    g.fillStyle = side < 0 ? lamp : rim;
    g.globalAlpha = 0.78;
    g.fillRect(bx, py + 128, 28, 126);
    g.globalAlpha = 0.55;
    g.strokeStyle = INK;
    g.lineWidth = 2;
    for (let k = 0; k < 5; k++) {
      const gy = py + 148 + k * 21;
      g.beginPath();
      g.moveTo(bx + 7, gy); g.lineTo(bx + 21, gy);
      g.moveTo(bx + 14, gy); g.lineTo(bx + 9, gy + 10);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Horizon bridge beam
  g.fillStyle = iron;
  g.fillRect(0, 354, W, 11);
  g.fillStyle = lamp;
  g.globalAlpha = 0.35;
  g.fillRect(0, 354, W, 2);
  g.globalAlpha = 1;
}

// Rain streaks (lightweight pooled array — zero GC!)
const rain = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97) % W,
  y: (i * 173) % H,
  len: 14 + (i % 4) * 6,
  spd: 560 + (i % 5) * 90
}));

// Save / load state
let stage = 1, unlocked = 1, assist = false, muted = false, introSeen = false, stance = 0;
try {
  const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  if (s.unlocked) unlocked = Math.max(1, Math.min(25, s.unlocked));
  if (s.assist) assist = !!s.assist;
  if (s.muted) muted = !!s.muted;
  if (s.introSeen) introSeen = !!s.introSeen;
  if (s.stance) stance = Math.max(0, Math.min(2, s.stance));
} catch {}
audio.setMuted(muted);

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ unlocked, assist, muted, introSeen, stance })); } catch {}
}

function styleCount() { return Math.max(stage, unlocked) >= 9 ? 3 : Math.max(stage, unlocked) >= 4 ? 2 : 1; }
function maxHp() { return assist ? 8 : 5; }
function rank() { return Math.max(stage, unlocked); }

// Game state
let mode = 'title'; // title, intro, play, pause, dead, clear, join, ending
let pauseFrom = 'play';
let level = getLevel(1);
let rects = [], foes = [], bolts = [], sparks = [], impactFx = [], popups = [], seamScars = [], dashTraces = [];
let p = { x: 100, y: 620 }, v = { x: 0, y: 0 };
let face = 1, wall = 0, grounded = true, airDash = true, bonusJump = true;
let grace = 0, buffer = 0, dash = 0, dashCd = 0, attack = 0, attackLen = 0, combo = 0, chain = 0;
let guard = 0, shield = 0, stop = 0, hp = 5, focus = 3, cuts = 0, clock = 0, elapsed = 0;
let hint = '', hintTime = 0, doorOpen = true, powerCd = 0, shock = 0, flash = 0, parryFlash = 0;
let trauma = 0, shakeX = 0, shakeY = 0, kick = false, charging = false, charged = false, chargeTime = 0;
let memory = 0, pin = 0, stepTimer = 0, introIndex = 0, introBeat = 0, streak = 0, streakClock = 0;
let enemiesLeft = 0, beforeRects = null, aiming = false, anchor = { x: 0, y: 0 }, cursor = { x: 0, y: 0 };
let targetIdx = -1, trial = [], moving = null, deltaCut = { x: 0, y: 0 }, cutValid = false, diagCut = false;
let padKeys = new Set(), padCursor = null, heldKeys = new Set();

// Live FPS readout
let fpsAccum = 0, fpsFrames = 0, fpsDisplay = 60;

function say(msg, dur = 2.0) { hint = msg; hintTime = dur; }
function popup(x, y, text, color = GOLD, size = 18) { popups.push({ x, y, text, color, size, age: 0 }); }
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    sparks.push({ x, y, vx: (Math.random() - 0.5) * 600, vy: -320 + Math.random() * 440, life: 0.1 + Math.random() * 0.28, color });
  }
}
function addTrauma(a) { trauma = Math.min(1, trauma + a); }
function heroBox(pos) { return { x: pos.x - 19, y: pos.y - 94, w: 38, h: 93.8 }; }
function rectsOverlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function ptInRect(px, py, r) { return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h; }
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function loadRoom(n) {
  stage = Math.max(1, Math.min(25, n));
  level = getLevel(stage);
  buildBackdrop(level.act, stage);
  rects = level.platforms.map(r => ({ ...r }));
  doorOpen = !level.door;
  if (level.door) rects.push({ ...level.door });
  p = { ...level.start };
  v = { x: 0, y: 0 };
  face = 1; wall = 0; grounded = true; airDash = true; bonusJump = true;
  grace = 0.1; buffer = 0; dash = 0; dashCd = 0; attack = 0; attackLen = 0; combo = 0; chain = 0;
  guard = 0; shield = 0; stop = 0; hp = maxHp(); focus = 3; cuts = 0; elapsed = 0;
  powerCd = 0; shock = 0; flash = 0; parryFlash = 0; trauma = 0; shakeX = 0; shakeY = 0;
  kick = false; charging = false; charged = false; chargeTime = 0; memory = 0; pin = 0;
  streak = 0; streakClock = 0; beforeRects = null; aiming = false; diagCut = false;
  bolts = []; sparks = []; impactFx = []; popups = []; seamScars = []; dashTraces = [];
  foes = level.foes.map(([kind, x, y], idx) => {
    const boss = !['guard', 'drone'].includes(kind);
    const life = (boss ? (kind === 'twin' ? 12 : kind === 'weaver' ? 20 : 16) : 3) + Math.floor(stage / 8);
    return { kind, x, y, hp: life, max: life, face: -1, hurt: 0, cool: 0.9 + idx * 0.25, wind: 0, aimX: p.x, aimY: p.y - 46, boss, hit: false, vy: 0, move: false, strike: 0, lunge: 0, turn: 0, ranged: false, phase2: false, dashed: false };
  });
  enemiesLeft = foes.length;
  mode = 'play';
  say(AWARDS[stage] || level.hint, 4.5);
}

function isHeld(code) { return heldKeys.has(code) || padKeys.has(code); }

function onKeyDown(code) {
  audio.unlock();
  if (mode === 'intro') {
    if (code === 'ESCAPE') { introSeen = true; save(); loadRoom(stage); }
    else if (code === 'ENTER') { introIndex++; introBeat = 0; if (introIndex >= 5) { introSeen = true; save(); loadRoom(stage); } }
    return;
  }
  if (code === 'M') { muted = !muted; audio.setMuted(muted); save(); say(muted ? 'Sound off' : 'Sound on'); return; }
  if (code === 'H') { assist = !assist; save(); hp = Math.min(maxHp(), hp + (assist ? 2 : 0)); say(assist ? 'Story assist on' : 'Story assist off'); return; }
  if (mode === 'pause' && (code === 'A' || code === 'D')) {
    stance = (stance + (code === 'D' ? 1 : -1) + styleCount()) % styleCount();
    save();
    return;
  }
  if (mode === 'title') {
    if (code === 'A') stage = Math.max(1, stage - 1);
    else if (code === 'D') stage = Math.min(unlocked, stage + 1);
    else if (code === 'J') { introIndex = 0; introBeat = 0; mode = 'intro'; }
    else if (code === 'ENTER') { if (!introSeen) { introIndex = 0; introBeat = 0; mode = 'intro'; } else loadRoom(stage); }
    return;
  }
  if (code === 'T') { mode = 'title'; aiming = false; return; }
  if (code === 'R') { loadRoom(stage); return; }
  if (code === 'ESCAPE') {
    if (aiming) aiming = false;
    else if (mode === 'pause') mode = pauseFrom;
    else if (mode === 'play' || mode === 'join') { pauseFrom = mode; mode = 'pause'; }
    else mode = 'title';
    return;
  }
  if (mode === 'dead' && code === 'ENTER') { loadRoom(stage); return; }
  if (mode === 'clear' && code === 'ENTER') { stage < 25 ? loadRoom(stage + 1) : (mode = 'title'); return; }
  if (mode === 'ending' && code === 'ENTER') { mode = 'clear'; return; }
  if (mode === 'pause' && code === 'ENTER') { mode = pauseFrom; return; }
  if (mode !== 'play' && mode !== 'join') return;
  if (aiming || mode === 'join') return;

  if (code === 'SPACE' || code === 'W') buffer = 0.13;
  if (code === 'Q' && powerCd <= 0 && focus >= 1 && rank() >= 5) {
    focus -= 1; powerCd = 5.5; shock = 0.38; addTrauma(0.55); audio.play('pulse');
    for (const f of foes) {
      if (Math.hypot(f.x - p.x, f.y - p.y) < 305) {
        f.hp -= 3; f.hurt = 0.62; f.wind = 0;
        nudgeFoe(f, Math.sign(f.x - p.x) * 58);
        popup(f.x, f.y - 96, '3', GOLD, 22);
      }
    }
    if (rank() >= 16) for (const b of bolts) if (!b.ally) { b.vx = -b.vx * 1.35; b.vy = -b.vy * 1.35; b.ally = true; }
    if (rank() >= 19) hp = Math.min(maxHp(), hp + 1);
  }
  if (code === 'L' && attack <= 0 && dash <= 0 && rank() >= 2) {
    charging = false; charged = false; kick = true; combo = 2; attackLen = 0.34; attack = attackLen;
    for (const f of foes) f.hit = false;
    audio.play('dash');
  }
  if (code === 'J' && attack <= 0 && dash <= 0) {
    kick = false; charging = true; chargeTime = 0; charged = false;
    combo = chain > 0 ? (combo % 3) + 1 : 1;
    attackLen = [0, 0.25, 0.30, 0.40][combo] * [1.0, 1.28, 0.8][stance];
    attack = attackLen;
    chain = attackLen + 0.32;
    for (const f of foes) f.hit = false;
    audio.play(combo === 3 ? 'blade_heavy' : 'blade');
  }
  if ((code === 'SHIFT' || code === 'K') && dashCd <= 0 && airDash) {
    charging = false; attack = 0; guard = 0; dash = 0.20; dashCd = 0.44;
    v.x = face * 1000; v.y = isHeld('W') ? -440 : 0;
    if (!grounded) airDash = false;
    audio.play('dash');
  }
  if (code === 'F' && guard <= 0) {
    charging = false; attack = 0; dash = 0; guard = 0.26;
    audio.play('ring');
  }
  if (code === 'U' && beforeRects) undoCut();
}

function onKeyUp(code) {
  if ((code === 'SPACE' || code === 'W') && v.y < 0 && dash <= 0) v.y = Math.max(v.y, -450);
  if (charging && code === 'J') {
    charging = false;
    if (chargeTime >= 0.45 && mode === 'play' && !aiming) {
      charged = true; attackLen = 0.30; attack = attackLen; combo = 1;
      for (const f of foes) f.hit = false;
      audio.play('cut');
    }
    chargeTime = 0;
  }
}

function mapDomKey(e) {
  const k = e.key.toUpperCase();
  if (k === ' ') return 'SPACE';
  if (k === 'ARROWLEFT') return 'A';
  if (k === 'ARROWRIGHT') return 'D';
  if (k === 'ARROWUP') return 'W';
  if (k === 'SHIFT') return 'SHIFT';
  if (k === 'ENTER') return 'ENTER';
  if (k === 'ESCAPE') return 'ESCAPE';
  return k.length === 1 ? k : '';
}

window.addEventListener('keydown', e => {
  if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  const code = mapDomKey(e);
  if (!code) return;
  heldKeys.add(code);
  onKeyDown(code);
});
window.addEventListener('keyup', e => {
  const code = mapDomKey(e);
  if (!code) return;
  heldKeys.delete(code);
  onKeyUp(code);
});

// Mouse controls on TV/PC
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mousedown', e => {
  audio.unlock();
  const pt = canvasPos(e);
  if (e.button === 0) {
    if (mode === 'title' || mode === 'intro' || mode === 'dead' || mode === 'clear' || mode === 'ending') onKeyDown('ENTER');
    else onKeyDown('J');
  } else if (e.button === 2 && (mode === 'play' || mode === 'join')) {
    beginCut(pt.x, pt.y);
  }
});
window.addEventListener('mousemove', e => {
  if (!aiming) return;
  const pt = canvasPos(e);
  updateCut(pt.x, pt.y);
});
window.addEventListener('mouseup', e => {
  if (e.button === 0) onKeyUp('J');
  if (e.button === 2 && aiming) {
    const pt = canvasPos(e);
    updateCut(pt.x, pt.y);
    commitCut();
  }
});

// Direct zero-JSON in-memory hook from bridge.js (sub-millisecond handoff!)
window.SUNDER_ON_PAD = m => {
  audio.unlock();
  if (m.disconnect) {
    aiming = false; charging = false; padCursor = null; padKeys.clear();
    if (mode === 'play') { pauseFrom = mode; mode = 'pause'; }
    return;
  }
  if (!Array.isArray(m.keys)) return;
  const next = new Set(m.keys);
  for (const k of next) if (!padKeys.has(k)) onKeyDown(k);
  for (const k of padKeys) if (!next.has(k)) onKeyUp(k);
  padKeys = next;
  if (m.cut && (mode === 'play' || mode === 'join')) {
    const first = !padCursor;
    padCursor = { x: m.cut[0], y: m.cut[1] };
    if (first) beginCut(padCursor.x, padCursor.y);
    if (aiming) updateCut(padCursor.x, padCursor.y);
  } else if (padCursor) {
    if (aiming) { updateCut(padCursor.x, padCursor.y); commitCut(); }
    padCursor = null;
  }
};

// Seam Cutting (Axis-aligned + Diagonal REND + Bolt SEVER)
function beginCut(x, y) {
  charging = false;
  if (focus < 1 && stage !== 20 && mode !== 'join') { say('Focus depleted · Strike or parry'); return; }
  anchor = { x, y }; cursor = { x, y }; aiming = true; cutValid = false; diagCut = false; targetIdx = -1;
  if (mode === 'join') return;
  let best = Infinity;
  rects.forEach((r, i) => {
    const nx = Math.max(r.x, Math.min(x, r.x + r.w));
    const ny = Math.max(r.y, Math.min(y, r.y + r.h));
    const d = Math.hypot(x - nx, y - ny);
    if (d <= best) { best = d; targetIdx = i; }
  });
  if (!doorOpen) targetIdx = rects.length - 1;
}

function updateCut(x, y) {
  cursor = { x, y };
  if (stage === 20 && memory < 3) { cutValid = Math.hypot(x - (400 + 240 * memory), y - 340) < 58; return; }
  if (mode === 'join') { cutValid = Math.hypot(x - anchor.x, y - anchor.y) > 320; return; }
  if (targetIdx < 0) return;
  const r = rects[targetIdx];
  let dx = x - anchor.x, dy = y - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len > 512) { dx = dx / len * 512; dy = dy / len * 512; }
  trial = rects.map(q => ({ ...q }));
  moving = { ...r };
  if (!doorOpen) {
    diagCut = false;
    dx = 0;
    dy = -Math.max(0, Math.min(Math.abs(x - anchor.x) + Math.abs(y - anchor.y), r.h + 90));
  } else {
    diagCut = Math.abs(dx) >= 28 && Math.abs(dy) >= 28 && Math.min(Math.abs(dx), Math.abs(dy)) / Math.max(Math.abs(dx), Math.abs(dy)) >= 0.32;
    if (diagCut) {
      if (r.w > 100 && anchor.x > r.x + 35 && anchor.x < r.x + r.w - 35) {
        moving.x = anchor.x; moving.w = r.x + r.w - anchor.x;
        trial.push({ x: r.x, y: r.y, w: anchor.x - r.x, h: r.h });
      } else if (r.h > 70 && anchor.y > r.y + 15 && anchor.y < r.y + r.h - 15) {
        moving.h = anchor.y - r.y;
        trial.push({ x: r.x, y: anchor.y, w: r.w, h: r.y + r.h - anchor.y });
      }
    } else if (Math.abs(dx) > Math.abs(dy)) {
      dy = 0;
      if (r.h > 70 && anchor.y > r.y + 15 && anchor.y < r.y + r.h - 15) {
        moving.h = anchor.y - r.y;
        trial.push({ x: r.x, y: anchor.y, w: r.w, h: r.y + r.h - anchor.y });
      }
    } else {
      dx = 0;
      if (r.w > 100 && anchor.x > r.x + 35 && anchor.x < r.x + r.w - 35) {
        moving.x = anchor.x; moving.w = r.x + r.w - anchor.x;
        trial.push({ x: r.x, y: r.y, w: anchor.x - r.x, h: r.h });
      }
    }
  }
  deltaCut = { x: Math.round(dx), y: Math.round(dy) };
  const dest = { x: moving.x + deltaCut.x, y: moving.y + deltaCut.y, w: moving.w, h: moving.h };
  trial[targetIdx] = dest;
  cutValid = Math.hypot(dx, dy) >= 12 && dest.x + dest.w > 20 && dest.x < W - 20 && dest.y + dest.h > 0 && dest.y < 700 && trial.length < 80;
  if (!doorOpen) cutValid = cutValid && Math.hypot(dx, dy) >= 110;
  for (let i = 0; i < trial.length; i++) if (i !== targetIdx && rectsOverlap(dest, trial[i])) cutValid = false;
  const np = carried(p);
  if (np.x < 18 || np.x > W - 18 || np.y < 94) cutValid = false;
  for (const item of trial) if (rectsOverlap(item, heroBox(np))) cutValid = false;
}

function carried(pos) {
  if (moving && Math.abs(pos.y - moving.y) < 2 && pos.x >= moving.x && pos.x < moving.x + moving.w) {
    return { x: pos.x + deltaCut.x, y: pos.y + deltaCut.y };
  }
  return { x: pos.x, y: pos.y };
}

function commitCut() {
  aiming = false;
  if (stage === 20 && memory < 3) {
    if (cutValid) {
      memory++;
      audio.play('ring');
      burst(cursor.x, cursor.y, GOLD, 24);
      say(['', 'Lyra caught my hand.', 'She chose to stay.', 'I asked the Weaver to erase it.'][memory], 4);
    } else say('Drag the broken light into the diamond.');
    return;
  }
  if (!cutValid) { say('Drag further into open space'); return; }
  if (mode === 'join') { audio.play('parry'); mode = 'ending'; return; }
  beforeRects = rects.map(r => ({ ...r }));
  p = carried(p);
  rects = trial.map(r => ({ ...r }));
  doorOpen = true;
  for (const f of foes) {
    const cf = carried(f); f.x = cf.x; f.y = cf.y;
    if (rectsOverlap(heroBox(f), rects[targetIdx])) { f.y = rects[targetIdx].y; f.hurt = 0.45; }
    if (distToSeg(f.x, f.y - 45, anchor.x, anchor.y, cursor.x, cursor.y) < 52) {
      f.hurt = 0.85;
      if (diagCut) { f.hp -= 2; popup(f.x, f.y - 104, 'REND', GOLD, 20); burst(f.x, f.y - 45, GOLD, 16); }
    }
  }
  if (diagCut) {
    seamScars.push({ ax: anchor.x, ay: anchor.y, bx: cursor.x, by: cursor.y, life: 2.6 });
    bolts = bolts.filter(b => {
      if (!b.ally && distToSeg(b.x, b.y, anchor.x, anchor.y, cursor.x, cursor.y) < 26) {
        burst(b.x, b.y, ICE, 10); focus = Math.min(3, focus + 0.25); popup(b.x, b.y - 16, 'SEVER', ICE, 15);
        return false;
      }
      return true;
    });
  }
  pin = rank() >= 13 && isHeld('E') ? 6 : 0;
  cuts++;
  if (stage !== 20) focus = Math.max(0, focus - 1);
  flash = 0.22;
  addTrauma(0.38);
  audio.play('cut');
  burst(cursor.x, cursor.y, GOLD, 20);
  say(pin > 0 ? 'Seam pinned' : 'Seam shifted · U to undo');
}

function undoCut() {
  for (const r of beforeRects) if (rectsOverlap(r, heroBox(p))) { say('Step clear to restore seam'); return; }
  rects = beforeRects.map(r => ({ ...r }));
  beforeRects = null;
  doorOpen = !level.door || !rects.some(r => r.x === level.door.x && r.y === level.door.y && r.w === level.door.w && r.h === level.door.h);
  pin = 0;
  audio.play('cut');
}

function nudgeFoe(f, amt) {
  if (f.boss || f.kind === 'drone') return;
  const nx = Math.max(42, Math.min(W - 42, f.x + amt));
  const probe = heroBox({ x: nx, y: f.y });
  for (const r of rects) if (rectsOverlap(r, probe)) return;
  for (const r of rects) if (ptInRect(nx, f.y + 2, r)) { f.x = nx; return; }
}

function hurtPlayer(source) {
  if (shield > 0 || dash > 0) return;
  if (guard > 0.105) {
    if (stance === 2) hp = Math.min(maxHp(), hp + 1);
    shield = 0.24; stop = 0.055; parryFlash = 0.2; addTrauma(0.42);
    focus = Math.min(3, focus + 1);
    burst(p.x, p.y - 50, GOLD, 22);
    audio.play('parry');
    impactFx.push({ id: 'guard', x: p.x, y: p.y, age: 0, dir: face });
    popup(p.x, p.y - 118, 'PARRY', ICE, 20);
    if (rank() >= 22) for (const f of foes) if (Math.hypot(f.x - p.x, f.y - p.y) < 245) f.hurt = 0.8;
    if (source) { source.hurt = 1.0; source.hp -= 2; popup(source.x, source.y - 96, '2', ICE, 22); }
    say('Perfect parry · +1 Focus');
    return;
  }
  hp -= 1; streak = 0; addTrauma(0.6); shield = assist ? 1.2 : 0.84;
  burst(p.x, p.y - 45, RED, 16);
  audio.play('hurt');
  if (hp <= 0) mode = 'dead';
}

function step(dt) {
  clock += dt;
  // Rain
  for (const r of rain) {
    r.y += r.spd * dt; r.x -= 95 * dt;
    if (r.y > H) { r.y = -20; r.x = Math.random() * (W + 120); }
    if (r.x < -20) r.x = W + 20;
  }
  if (mode === 'intro') {
    introBeat += dt;
    if (introBeat >= 5) { introIndex++; introBeat = 0; if (introIndex >= 5) { introSeen = true; save(); loadRoom(stage); } }
    return;
  }
  if (mode !== 'play' && mode !== 'join') return;
  const effDt = aiming ? dt * (assist ? 0 : 0.15) : dt;
  if (mode === 'join') return;

  const bossP2 = foes.some(f => f.boss && f.hp <= f.max * 0.5);
  audio.setMood(aiming, bossP2);

  if (stop > 0) { stop -= 1 / 60; return; }
  if (effDt <= 0) return;

  elapsed += effDt;
  streakClock -= effDt; if (streakClock <= 0) streak = 0;
  powerCd -= effDt; shock -= effDt; parryFlash = Math.max(0, parryFlash - effDt);
  trauma = Math.max(0, trauma - effDt * 2.4);
  const amp = trauma * trauma * 14;
  shakeX = amp > 0.1 ? (Math.random() * 2 - 1) * amp : 0;
  shakeY = amp > 0.1 ? (Math.random() * 2 - 1) * amp : 0;

  if (charging) chargeTime += effDt;
  hintTime -= effDt; flash -= effDt; shield -= effDt; attack -= effDt;
  guard -= effDt; buffer -= effDt; chain -= effDt; grace -= effDt; dash -= effDt; dashCd -= effDt;
  if (pin > 0) { pin -= effDt; if (pin <= 0 && beforeRects) undoCut(); }
  focus = Math.min(3, focus + effDt * (assist ? 0.6 : 0.16));

  for (let i = dashTraces.length - 1; i >= 0; i--) { dashTraces[i].life -= effDt; if (dashTraces[i].life <= 0) dashTraces.splice(i, 1); }
  if (dash > 0) dashTraces.push({ x: p.x, y: p.y, life: 0.12 });
  for (let i = impactFx.length - 1; i >= 0; i--) { impactFx[i].age += effDt; if (impactFx[i].age > 0.44) impactFx.splice(i, 1); }
  for (let i = popups.length - 1; i >= 0; i--) { popups[i].age += effDt; popups[i].y -= effDt * 52; if (popups[i].age > 0.72) popups.splice(i, 1); }
  for (let i = seamScars.length - 1; i >= 0; i--) { seamScars[i].life -= effDt; if (seamScars[i].life <= 0) seamScars.splice(i, 1); }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.x += s.vx * effDt; s.y += s.vy * effDt; s.vy += 800 * effDt; s.life -= effDt;
    if (s.life <= 0) sparks.splice(i, 1);
  }

  // Move hero
  const dir = (isHeld('D') ? 1 : 0) - (isHeld('A') ? 1 : 0);
  if (dash <= 0) {
    if (dir !== 0) face = dir;
    const targetVx = dir * 420;
    const stepVx = effDt * 8400;
    v.x = Math.abs(targetVx - v.x) <= stepVx ? targetVx : v.x + Math.sign(targetVx - v.x) * stepVx;
    if (buffer > 0 && (grace > 0 || wall !== 0 || (bonusJump && rank() >= 3))) {
      if (grace <= 0 && wall === 0) { bonusJump = false; burst(p.x, p.y, ICE, 10); }
      v.y = -870;
      if (wall !== 0 && grace <= 0) v.x = -wall * 480;
      buffer = 0; grace = 0; grounded = false;
      audio.play('jump');
    }
    v.y = Math.min(v.y + 2400 * effDt, 1100);
    if (wall !== 0 && dir === wall) v.y = Math.min(150, v.y);
  }
  wall = 0;
  p.x = Math.max(19, Math.min(W - 19, p.x + v.x * effDt));
  for (const r of rects) {
    if (rectsOverlap(heroBox(p), r)) {
      if (v.x > 0) p.x = r.x - 19;
      else if (v.x < 0) p.x = r.x + r.w + 19;
      wall = Math.sign(v.x); v.x = 0;
    }
  }
  grounded = false;
  p.y += v.y * effDt;
  for (const r of rects) {
    if (rectsOverlap(heroBox(p), r)) {
      if (v.y >= 0) { p.y = r.y; grounded = true; bonusJump = true; airDash = true; grace = 0.1; }
      else p.y = r.y + r.h + 94;
      v.y = 0;
    }
  }
  if (grounded && Math.abs(v.x) > 40 && dash <= 0) {
    stepTimer -= effDt;
    if (stepTimer <= 0) { stepTimer = 0.28; audio.play('step'); }
  } else stepTimer = 0.08;

  if (p.y > 790) mode = 'dead';
  for (const h of level.hazards) if (rectsOverlap(h, heroBox(p))) hurtPlayer(null);
  if (mode !== 'play') return;

  // Combat & AI
  for (let i = foes.length - 1; i >= 0; i--) {
    const f = foes[i];
    const dx = p.x - f.x, dy = p.y - f.y;
    if (dash > 0 && rank() >= 8 && Math.abs(dx) < 55 && Math.abs(dy) < 90 && !f.dashed) {
      f.hp -= 1; f.dashed = true; burst(f.x, f.y - 55, ICE, 9);
    }
    if (dash <= 0) f.dashed = false;
    f.cool -= effDt; f.hurt -= effDt; f.strike -= effDt; f.move = false;

    if (attack > 0 && !f.hit) {
      const t = (attackLen - attack) * 60 / (charged || kick ? 1 : [1, 1.28, 0.8][stance]);
      if (t >= [0, 3, 4, 6][combo] - 0.01 && t < [0, 6, 8, 10][combo] && Math.abs(dx) < (charged ? 209 : 147) && Math.abs(dy) < 119 && dx * face < 38) {
        f.hit = true;
        const dmg = (charged ? 3 : (combo === 3 || kick ? 2 : 1)) + (stance === 1 && !kick ? 1 : 0);
        f.hp -= dmg; streak++; streakClock = 1.6;
        if (combo === 3 && rank() >= 11) hp = Math.min(maxHp(), hp + 1);
        impactFx.push({ id: 'spark', x: f.x - face * 64, y: f.y - 4, age: 0, dir: face });
        popup(f.x, f.y - 94, String(dmg), dmg >= 2 ? GOLD : IVORY, dmg >= 3 ? 23 : dmg === 2 ? 20 : 17);
        nudgeFoe(f, face * (charged || combo === 3 || kick ? 46 : 22));
        addTrauma(charged || combo === 3 ? 0.48 : kick ? 0.26 : 0.18);
        f.hurt = f.boss ? 0.12 : 0.34;
        if (!f.boss) f.wind = 0;
        focus = Math.min(3, focus + 0.25);
        stop = combo === 3 || charged ? 0.055 : 0.028;
        burst(f.x, f.y - 50, GOLD, 16);
        audio.play(charged || combo === 3 ? 'blade_heavy' : 'hit');
      }
    }

    if (f.kind !== 'drone') {
      f.vy += 2400 * effDt;
      const prev = f.y;
      f.y += f.vy * effDt;
      for (const r of rects) if (prev <= r.y + 0.1 && f.y >= r.y && f.x > r.x && f.x < r.x + r.w) { f.y = r.y; f.vy = 0; }
      if (f.y > 790) f.hp = 0;
    }

    if (f.hp <= 0) {
      burst(f.x, f.y - 50, GOLD, f.boss ? 38 : 26);
      addTrauma(f.boss ? 0.65 : 0.28);
      popup(f.x, f.y - 110, f.boss ? 'SEVERED' : 'K.O.', GOLD, f.boss ? 24 : 17);
      if (f.boss) parryFlash = 0.28;
      foes.splice(i, 1);
      continue;
    }

    if (!doorOpen || f.hurt > 0) continue;

    // Boss Phase-2 transition
    if (f.boss && !f.phase2 && f.hp <= f.max * 0.5) {
      f.phase2 = true; f.cool = 0.25; parryFlash = 0.3; addTrauma(0.55);
      burst(f.x, f.y - 60, GOLD, 34);
      popup(f.x, f.y - 132, 'UNBOUND', GOLD, 26);
      audio.play('boss_phase');
    }

    if (f.lunge > 0) {
      f.lunge -= effDt; f.move = true;
      const nx = Math.max(42, Math.min(W - 42, f.x + effDt * f.face * 820));
      let blocked = false;
      for (const r of rects) if (rectsOverlap(r, heroBox({ x: nx, y: f.y }))) blocked = true;
      if (blocked || nx === f.x) { f.lunge = 0; f.hurt = 0.55; }
      else f.x = nx;
      if (Math.abs(dx) < 69 && Math.abs(dy) < 86 && dash <= 0) { hurtPlayer(f); f.lunge = 0; }
      continue;
    }

    if (f.wind > 0) {
      f.wind -= effDt;
      if (f.wind <= 0) {
        f.strike = 0.24;
        const ox = f.x, oy = f.y - 48;
        f.turn++;
        const p2 = f.boss && f.hp <= f.max * 0.5;
        if (f.kind === 'hound' && p2 && f.turn % 3 === 0) {
          for (const k of [-1, 0, 1]) {
            const ang = k * 0.18;
            const vx0 = f.face * 480, vy0 = -k * 110;
            bolts.push({ x: f.x, y: f.y - 18, vx: vx0 * Math.cos(ang) - vy0 * Math.sin(ang), vy: vx0 * Math.sin(ang) + vy0 * Math.cos(ang), ally: false, age: 0 });
          }
          addTrauma(0.45); burst(f.x, f.y, RED, 24); popup(f.x, f.y - 104, 'SLAM', RED, 19); audio.play('hurt');
        } else if (f.kind === 'titan' && f.turn % 2 === 1) {
          for (const side of [-1, 1]) {
            bolts.push({ x: f.x, y: f.y - 16, vx: side * 540, vy: 0, ally: false, age: 0 });
            if (p2) bolts.push({ x: f.x, y: f.y - 68, vx: side * 430, vy: -60, ally: false, age: 0 });
          }
          addTrauma(p2 ? 0.5 : 0.25); burst(f.x, f.y, RED, 24); if (p2) popup(f.x, f.y - 118, 'QUAKE', GOLD, 20); audio.play('hit');
        } else if (f.kind === 'weaver' && p2 && f.turn % 3 === 0) {
          const base = Math.atan2(f.aimY - oy, f.aimX - ox);
          for (let k = -2; k <= 2; k++) bolts.push({ x: ox, y: oy, vx: Math.cos(base + k * 0.24) * 440, vy: Math.sin(base + k * 0.24) * 440, ally: false, age: 0 });
          addTrauma(0.35); popup(f.x, f.y - 112, 'SEAM', GOLD, 20); audio.play('cut');
        } else if ((['hound', 'twin'].includes(f.kind) && f.turn % 2 === 1) || (f.kind === 'weaver' && p2 && f.turn % 2 === 0)) {
          f.lunge = 0.54; audio.play('dash');
        } else if (f.ranged) {
          const base = Math.atan2(f.aimY - oy, f.aimX - ox);
          const spread = f.kind === 'vex' && p2 && f.turn % 2 === 1 ? 2 : (p2 ? 1 : 0);
          if (spread === 2) popup(f.x, f.y - 108, 'VOLLEY', GOLD, 18);
          for (let k = -spread; k <= spread; k++) {
            const spd = f.boss ? 430 : 325;
            bolts.push({ x: ox, y: oy, vx: Math.cos(base + k * 0.21) * spd, vy: Math.sin(base + k * 0.21) * spd, ally: false, age: 0 });
          }
          audio.play('dash');
        } else if (Math.abs(dx) < (f.boss ? 176 : 112) && Math.abs(dy) < 106) {
          hurtPlayer(f);
        }
        f.cool = f.boss ? (p2 ? 0.48 : 0.64) : 1.0;
      }
      continue;
    }

    f.face = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) > 84 && !['drone', 'vex', 'titan'].includes(f.kind)) {
      const tx = f.x + f.face * (f.boss ? 135 : 74) * effDt;
      let safe = rects.some(r => ptInRect(tx + f.face * 17, f.y + 2, r));
      if (rects.some(r => rectsOverlap(r, heroBox({ x: tx, y: f.y })))) safe = false;
      if (safe) { f.x = tx; f.move = true; }
    }
    if (f.cool <= 0 && Math.hypot(dx, dy) < (f.boss ? 780 : 565)) {
      f.ranged = Math.hypot(dx, dy) > 126 || ['drone', 'vex', 'weaver'].includes(f.kind);
      f.wind = f.boss ? 0.68 : 0.54;
      f.aimX = p.x; f.aimY = p.y - 46;
      if (['hound', 'twin', 'titan'].includes(f.kind) && f.turn % 2 === 0) {
        f.aimX = f.x + f.face * 435; f.aimY = f.y - 45;
      }
    }
  }

  // Projectiles
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.x += b.vx * effDt; b.y += b.vy * effDt; b.age += effDt;
    if (b.age > 4 || b.x < -15 || b.x > W + 15 || b.y < -15 || b.y > 760) { bolts.splice(i, 1); continue; }
    if (rects.some(r => ptInRect(b.x, b.y, r))) { bolts.splice(i, 1); continue; }
    if (b.ally) {
      let hit = false;
      for (const f of foes) {
        if (Math.hypot(b.x - f.x, b.y - (f.y - 46)) < 55) {
          f.hp -= 3; f.hurt = 0.42; burst(b.x, b.y, GOLD, 16); popup(f.x, f.y - 96, '3', GOLD, 22);
          hit = true; break;
        }
      }
      if (hit) bolts.splice(i, 1);
    } else {
      const hb = heroBox(p);
      if (b.x > hb.x - 7 && b.x < hb.x + hb.w + 7 && b.y > hb.y - 7 && b.y < hb.y + hb.h + 7 && dash <= 0) {
        if (guard > 0.105) {
          b.vx = -b.vx * 1.5; b.vy = -b.vy * 1.5; b.ally = true; b.age = 0;
          shield = Math.max(shield, 0.24); stop = 0.05; parryFlash = 0.18; addTrauma(0.38);
          focus = Math.min(3, focus + 1); burst(b.x, b.y, GOLD, 20);
          impactFx.push({ id: 'guard', x: p.x, y: p.y, age: 0, dir: face });
          popup(p.x, p.y - 118, 'REFLECT', ICE, 19);
          audio.play('parry');
          say('Bolt reflected · +1 Focus');
        } else {
          bolts.splice(i, 1);
          hurtPlayer(null);
        }
      }
    }
  }

  if (enemiesLeft > 0 && foes.length === 0) { say('Path clear · Reach the gold beacon', 3); audio.play('ring'); }
  enemiesLeft = foes.length;

  if (foes.length === 0 && Math.hypot(p.x - level.exit.x, p.y - level.exit.y) < 65 && (stage !== 20 || memory === 3)) {
    aiming = false;
    if (stage === 25) mode = 'join';
    else {
      mode = 'clear';
      if (stage >= unlocked) { unlocked = Math.min(25, stage + 1); save(); }
    }
    audio.play('ring');
  }
}

// Fast Canvas 2D sprite sheet blit
function drawSheet(id, x, y, frameIdx, dir = 1, scale = 1.8) {
  const img = images[id];
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const [, fw, fh, ox, oy, cols, total] = SHEETS_META[id];
  const k = Math.max(0, Math.min(total - 1, Math.floor(frameIdx)));
  const sx = (k % cols) * fw;
  const sy = Math.floor(k / cols) * fh;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * scale, scale);
  ctx.drawImage(img, sx, sy, fw, fh, -ox, -oy, fw, fh);
  ctx.restore();
}

function drawDiamond(x, y, s, col) {
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath();
  ctx.stroke();
}

// Crisp stylized anime fighter drawing (lightweight Canvas 2D!)
function drawFighter(x, y, dir, kind, state, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  if (kind === 'drone') {
    const hover = -34 + Math.sin(t * 3.5) * 6;
    ctx.fillStyle = '#1b2638'; ctx.strokeStyle = state === 'windup' ? RED : ICE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, hover, 26, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = state === 'windup' ? '#fff' : RED;
    ctx.beginPath(); ctx.arc(10, hover, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore(); return;
  }

  if (kind === 'hound') {
    const bob = state === 'run' ? Math.sin(t * 14) * 4 : Math.sin(t * 3) * 2;
    ctx.fillStyle = '#151e2c';
    ctx.beginPath(); ctx.moveTo(-48, -16 + bob); ctx.lineTo(-10, -68 + bob); ctx.lineTo(36, -54 + bob); ctx.lineTo(54, -22 + bob); ctx.lineTo(-48, -16 + bob); ctx.fill();
    ctx.strokeStyle = state === 'windup' ? RED : '#8ea6bd'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(24, -44 + bob, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5db'; ctx.beginPath(); ctx.arc(26, -44 + bob, 3.5, 0, Math.PI * 2); ctx.fill();
    for (const lx of [-34, -12, 16, 36]) {
      const swing = state === 'run' ? Math.sin(t * 14 + lx) * 12 : 0;
      ctx.strokeStyle = '#33465d'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(lx, -22 + bob); ctx.lineTo(lx + swing, 0); ctx.stroke();
    }
    ctx.restore(); return;
  }

  const isHero = kind === 'hero';
  const isLyra = kind === 'lyra';
  const isBoss = ['twin', 'vex', 'titan', 'weaver'].includes(kind);
  const scale = kind === 'titan' ? 1.48 : isBoss ? 1.18 : 1.0;
  ctx.scale(scale, scale);

  const bob = state === 'run' ? Math.abs(Math.sin(t * 12)) * -5 : Math.sin(t * 3) * 1.5;
  const lean = state === 'dash' ? 0.34 : state === 'run' ? 0.14 : state === 'attack' ? 0.22 : state === 'windup' ? -0.18 : 0;
  const stride = state === 'run' ? Math.sin(t * 12) * 16 : state === 'jump' ? 10 : state === 'dash' ? 18 : 5;

  // Flowing cape
  if (isHero || isBoss || isLyra) {
    ctx.fillStyle = isHero ? '#203552' : isLyra ? '#f2d99d' : '#2a162b';
    ctx.beginPath();
    ctx.moveTo(-4, -64 + bob);
    const wind = state === 'dash' ? -58 : state === 'run' ? -40 : -24;
    ctx.quadraticCurveTo(wind * 0.7, -48 + bob + Math.sin(t * 8) * 6, wind, -18 + bob + Math.sin(t * 6) * 8);
    ctx.lineTo(-10, -24 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isHero ? ICE : GOLD; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // Legs
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.strokeStyle = '#182436';
  ctx.beginPath(); ctx.moveTo(-4, -36 + bob); ctx.lineTo(-stride, -2); ctx.stroke();
  ctx.strokeStyle = isHero ? '#3b4a5e' : '#2a2230';
  ctx.beginPath(); ctx.moveTo(4, -36 + bob); ctx.lineTo(stride, -2); ctx.stroke();

  // Torso
  ctx.save();
  ctx.translate(0, -38 + bob);
  ctx.rotate(lean);
  ctx.fillStyle = isHero ? '#1e2c40' : isLyra ? '#f7eed2' : state === 'hurt' ? '#fff' : '#1b1d29';
  ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(-13, -28); ctx.lineTo(13, -28); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = isHero ? GOLD : isBoss ? GOLD : RED; ctx.lineWidth = 1.6; ctx.stroke();

  // Head
  ctx.fillStyle = isHero || isLyra ? '#d8a682' : '#2a2e3d';
  ctx.beginPath(); ctx.arc(0, -40, 10, 0, Math.PI * 2); ctx.fill();
  if (isHero) {
    ctx.fillStyle = '#0f1622';
    ctx.beginPath(); ctx.moveTo(-12, -40); ctx.lineTo(-8, -55); ctx.lineTo(4, -53); ctx.lineTo(14, -46); ctx.lineTo(4, -42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = ICE; ctx.fillRect(4, -42, 4, 2.5);
  } else if (kind === 'weaver') {
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.moveTo(-11, -46); ctx.lineTo(-10, -61); ctx.lineTo(0, -52); ctx.lineTo(10, -61); ctx.lineTo(11, -46); ctx.closePath(); ctx.fill();
  } else if (!isLyra) {
    ctx.fillStyle = RED; ctx.fillRect(2, -42, 7, 3);
  }

  // Scar Blade / weapon
  if (!isLyra) {
    const swAng = state === 'attack' ? -0.1 : state === 'windup' ? -1.9 : state === 'parry' ? -1.2 : 0.48;
    ctx.save();
    ctx.translate(6, -18);
    ctx.rotate(swAng);
    ctx.strokeStyle = isHero || isBoss ? GOLD : RED;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(48, 0); ctx.stroke();
    ctx.strokeStyle = IVORY; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(4, -1); ctx.lineTo(46, -1); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}

function drawHudText(text, x, y, size = 17, color = IVORY, align = 'left', serif = false) {
  ctx.font = `600 ${size}px ${serif ? 'Georgia, serif' : 'system-ui, -apple-system, sans-serif'}`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillText(text, x + 1, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function render() {
  const act = level.act;
  if (mode === 'intro') {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    const img = plateImgs[introIndex];
    if (img && img.complete && img.naturalWidth > 0) {
      const r = img.naturalWidth / img.naturalHeight;
      const dw = r > 1 ? W : 540, dh = dw / r;
      ctx.drawImage(img, (W - dw) / 2, 0, dw, dh);
    }
    ctx.fillStyle = 'rgba(8,18,30,0.92)'; ctx.fillRect(0, 530, W, 190);
    ctx.fillStyle = GOLD; ctx.fillRect(0, 530, W * (introIndex + Math.min(1, introBeat / 5)) / 5, 3);
    drawHudText(PLATES[introIndex].title, 640, 586, 30, GOLD, 'center', true);
    drawHudText(PLATES[introIndex].text, 640, 632, 21, IVORY, 'center');
    drawHudText('ENTER · Continue    /    ESC · Skip', 640, 690, 15, ICE, 'center');
    return;
  }

  if (mode === 'title') {
    const img = plateImgs[4];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, 0, 0, W, H);
    else { ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); }
    const shade = ctx.createLinearGradient(0, 0, W, 0);
    shade.addColorStop(0, 'rgba(6,14,24,0.94)');
    shade.addColorStop(0.55, 'rgba(6,14,24,0.52)');
    shade.addColorStop(1, 'rgba(6,14,24,0.16)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
    drawHudText('THE  SHATTERED  MEGACITY  OF  AETHEL', 96, 172, 16, GOLD);
    drawHudText('SUNDER', 86, 293, 114, IVORY, 'left', true);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(85, 326); ctx.lineTo(707, 236); ctx.stroke();
    drawHudText('A blade that cuts the world. A sister who holds it together.', 98, 372, 21, IVORY);
    ctx.fillStyle = GOLD; ctx.fillRect(96, 435, 304, 57);
    ctx.font = '700 22px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`ENTER   /   PLAY  ${String(stage).padStart(2, '0')}`, 122, 472);
    drawHudText('A / D   Choose unlocked chapter     ·     J   Replay prologue', 98, 536, 16, ICE);
    drawHudText(`H   Assist ${assist ? 'ON' : 'OFF'}      M   Sound ${muted ? 'OFF' : 'ON'}      ·      TV 60 FPS Edition`, 98, 657, 16, IVORY);
    return;
  }

  // World backdrop (single fast cached blit!)
  ctx.drawImage(bgCanvas, 0, 0);

  // Rain streaks (single batched path = ultra fast!)
  ctx.strokeStyle = 'rgba(200,235,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const r of rain) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 4, r.y + r.len); }
  ctx.stroke();

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Platforms
  const [, , , , lamp, rim] = ACT_SKY[act - 1];
  for (const r of rects) {
    ctx.fillStyle = '#0b1220'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = lamp; ctx.fillRect(r.x, r.y, r.w, 3);
    ctx.strokeStyle = '#334453'; ctx.lineWidth = 1.5; ctx.strokeRect(r.x, r.y, r.w, r.h);
    if (r.h > 22) {
      ctx.fillStyle = rim; ctx.globalAlpha = 0.55;
      for (let gx = r.x + 36; gx < r.x + r.w - 30; gx += 120) ctx.fillRect(gx, r.y + 8, 16, 3);
      ctx.globalAlpha = 1;
    }
  }

  // Hazards
  for (const h of level.hazards) {
    ctx.fillStyle = 'rgba(240,54,20,0.48)'; ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = RED; ctx.fillRect(h.x, h.y, h.w, 4);
  }

  // Door hint in ch 1
  if (!doorOpen && level.door) {
    const d = level.door;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(d.x, d.y, d.w, d.h);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(d.x + 12, d.y + 56 + i * 44); ctx.lineTo(d.x + 69, d.y + 30 + i * 44); ctx.stroke();
    }
    drawHudText('CUT / DRAG UP', d.x + d.w / 2, d.y - 18, 16, GOLD, 'center');
  }

  // Memory puzzle (ch 20)
  if (stage === 20) {
    for (let i = 0; i < 3; i++) {
      const mx = 400 + i * 240, my = 340;
      drawDiamond(mx, my, 40, memory >= i ? GOLD : ICE);
      if (i < memory) drawDiamond(mx, my, 24, GOLD);
      if (i === memory) {
        const lx = aiming ? cursor.x : mx - 90, ly = aiming ? cursor.y : my + 85;
        drawDiamond(lx, ly, 24, GOLD);
      }
    }
  }

  // Exit beacon & torch sprite
  const ex = level.exit.x, ey = level.exit.y;
  drawSheet('torch', ex, ey - 99, Math.floor(clock * 30) % 60, 1, 1.15);
  const glow = foes.length === 0 ? GOLD : '#98acbd';
  drawDiamond(ex, ey - 75 + Math.sin(clock * 3) * 5, 20, glow);
  drawDiamond(ex, ey - 75 + Math.sin(clock * 3) * 5, 9, glow);

  // Dash afterimages
  for (const a of dashTraces) {
    ctx.strokeStyle = `rgba(151,223,239,${a.life * 4})`; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 47); ctx.lineTo(a.x - face * 80, a.y - 52); ctx.stroke();
  }

  // Enemies
  for (const f of foes) {
    if (f.wind > 0) {
      ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = RED; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(f.x, f.y - 48); ctx.lineTo(f.aimX, f.aimY); ctx.stroke();
      ctx.restore();
      drawDiamond(f.aimX, f.aimY, 9 + f.wind * 26, RED);
    }
    const fState = f.wind > 0 ? 'windup' : f.hurt > 0 ? 'hurt' : f.strike > 0 ? 'attack' : f.move ? 'run' : 'idle';
    drawFighter(f.x, f.y, f.face, f.kind, fState, elapsed);
    const by = f.y - (f.boss ? 126 : 106);
    ctx.fillStyle = INK; ctx.fillRect(f.x - 28, by, 56, 4);
    ctx.fillStyle = RED; ctx.fillRect(f.x - 28, by, 56 * Math.max(0, f.hp / f.max), 4);
  }

  // Projectiles
  for (const b of bolts) {
    ctx.strokeStyle = b.ally ? GOLD : RED; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06); ctx.stroke();
    ctx.fillStyle = IVORY; ctx.beginPath(); ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2); ctx.fill();
  }

  // Hero + PixelFX slash sprite sheets
  if (shield <= 0 || Math.floor(clock * 16) % 3 !== 0) {
    const hState = aiming ? 'aim' : dash > 0 ? 'dash' : guard > 0.1 ? 'parry' : attack > 0 ? 'attack' : !grounded ? 'jump' : Math.abs(v.x) > 12 ? 'run' : 'idle';
    drawFighter(p.x, p.y, face, 'hero', hState, elapsed);
    if (attack > 0 && !kick) {
      const phase = 1 - Math.max(0, Math.min(1, attack / Math.max(attackLen, 0.01)));
      const fxId = charged ? 'thrust' : ['blade', 'blade', 'rise', 'finish'][combo];
      drawSheet(fxId, p.x, p.y, phase * (SHEETS_META[fxId][6] - 1), face, 2.0);
    }
  }
  if (stage === 25) drawFighter(ex - 58, ey, -1, 'lyra', 'idle', clock);

  for (const fx of impactFx) {
    drawSheet(fx.id, fx.x, fx.y, (fx.age / 0.44) * (SHEETS_META[fx.id][6] - 1), fx.dir, 1.8);
  }
  if (shock > 0) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y - 45, 305 * (1 - shock / 0.38), 0, Math.PI * 2); ctx.stroke();
  }
  if (charging && chargeTime >= 0.45) drawDiamond(p.x + face * 30, p.y - 55, 14 + Math.sin(clock * 8) * 3, GOLD);

  // Sparks & diagonal seam scars
  for (const s of sparks) {
    ctx.strokeStyle = s.color; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.036, s.y - s.vy * 0.036); ctx.stroke();
  }
  for (const sc of seamScars) {
    const a = Math.max(0, Math.min(1, sc.life / 2.6));
    ctx.strokeStyle = `rgba(151,223,239,${a * 0.45})`; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
    ctx.strokeStyle = `rgba(255,212,130,${a * 0.9})`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sc.ax, sc.ay); ctx.lineTo(sc.bx, sc.by); ctx.stroke();
  }
  for (const pop of popups) {
    ctx.globalAlpha = Math.max(0, 1 - pop.age / 0.72);
    drawHudText(pop.text, pop.x, pop.y, pop.size, pop.color, 'center');
    ctx.globalAlpha = 1;
  }

  // Aiming overlay
  if (aiming) {
    ctx.fillStyle = 'rgba(5,10,20,0.35)'; ctx.fillRect(0, 0, W, H);
    if (stage !== 20 && mode !== 'join' && targetIdx >= 0 && trial[targetIdx]) {
      const d = trial[targetIdx];
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(moving.x, moving.y, moving.w, moving.h);
      ctx.fillStyle = cutValid ? 'rgba(255,212,130,0.32)' : 'rgba(255,120,94,0.32)';
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = cutValid ? GOLD : RED; ctx.lineWidth = 3; ctx.strokeRect(d.x, d.y, d.w, d.h);
    }
    ctx.save(); ctx.setLineDash([9, 8]);
    ctx.strokeStyle = cutValid ? (diagCut ? ICE : GOLD) : RED; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(cursor.x, cursor.y); ctx.stroke();
    ctx.restore();
    drawDiamond(cursor.x, cursor.y, 9, IVORY);
    if (diagCut && cutValid) drawHudText('REND', (anchor.x + cursor.x) / 2, (anchor.y + cursor.y) / 2 - 18, 15, ICE, 'center');
  } else if (flash > 0) {
    ctx.strokeStyle = `rgba(255,212,130,${flash / 0.22})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y); ctx.lineTo(cursor.x, cursor.y); ctx.stroke();
  }
  ctx.restore();

  if (parryFlash > 0) { ctx.fillStyle = `rgba(255,212,130,${parryFlash * 0.3})`; ctx.fillRect(0, 0, W, H); }

  // Top HUD bar
  ctx.fillStyle = 'rgba(8,18,30,0.85)'; ctx.fillRect(0, 0, W, 74);
  drawHudText('KAEL', 32, 28, 15, GOLD);
  for (let i = 0; i < maxHp(); i++) { ctx.fillStyle = hp > i ? IVORY : '#405061'; ctx.fillRect(96 + i * 24, 16, 20, 12); }
  drawHudText('FOCUS', 32, 55, 15, ICE);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#405061'; ctx.fillRect(96 + i * 48, 44, 43, 9);
    ctx.fillStyle = GOLD; ctx.fillRect(96 + i * 48, 44, 43 * Math.max(0, Math.min(1, focus - i)), 9);
  }
  if (rank() >= 5) drawHudText(powerCd <= 0 ? 'Q Ready' : `Q ${powerCd.toFixed(1)}s`, 262, 54, 14, GOLD);

  drawHudText(`${String(stage).padStart(2, '0')}  /  ${level.title}`, 640, 32, 23, IVORY, 'center', true);
  drawHudText(ACT_NAMES[act - 1], 640, 56, 14, GOLD, 'center');

  drawHudText(`${String(foes.length).padStart(2, '0')} FOES   ${String(cuts).padStart(2, '0')} CUTS`, 1248, 30, 15, IVORY, 'right');
  drawHudText(`${fpsDisplay} FPS  ·  ESC Pause  ·  R Retry`, 1248, 55, 14, ICE, 'right');

  if (streak >= 2) drawHudText(`${streak} × ${STYLES[stance]}`, 1160, 134, 18, GOLD, 'center');
  if (hintTime > 0 || aiming) {
    ctx.fillStyle = 'rgba(8,18,30,0.86)'; ctx.fillRect(218, 86, 844, 34);
    drawHudText(aiming ? (cutValid ? 'Release to cut' : 'Drag into open space') : hint, 640, 109, 16, GOLD, 'center');
  }

  // Boss Health Bar
  const boss = foes.find(f => f.boss);
  if (boss) {
    const bw = 520, bx = 640 - bw / 2, by = 636, p2 = boss.hp <= boss.max * 0.5;
    ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 16);
    ctx.fillStyle = '#291821'; ctx.fillRect(bx, by, bw, 12);
    ctx.fillStyle = p2 ? GOLD : RED; ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.max), 12);
    ctx.strokeStyle = p2 ? GOLD : ICE; ctx.lineWidth = 1.5; ctx.strokeRect(bx - 2, by - 2, bw + 4, 16);
    drawHudText((BOSS_NAMES[boss.kind] || 'WARDEN') + (p2 ? '   /   UNBOUND' : ''), 640, by - 9, 15, p2 ? GOLD : IVORY, 'center', true);
  }

  // Bottom controls bar
  ctx.fillStyle = 'rgba(8,18,30,0.9)'; ctx.fillRect(0, 677, W, 43);
  drawHudText('A D Run     SPACE Jump     SHIFT Dash     J Blade     L Kick     F Parry     Q Pulse     RMB / Phone Cut     U Undo     H Assist', 640, 704, 15, IVORY, 'center');

  // Overlays
  if (mode !== 'play') {
    ctx.fillStyle = 'rgba(8,18,30,0.78)'; ctx.fillRect(0, 0, W, H);
    if (mode === 'pause') {
      drawHudText('PAUSED', 640, 210, 52, GOLD, 'center', true);
      drawHudText(`Style: ${STYLES[stance]}   (A / D to switch)`, 640, 285, 22, ICE, 'center');
      drawHudText(`Assist: ${assist ? 'ON' : 'OFF'} (H)    ·    Sound: ${muted ? 'OFF' : 'ON'} (M)`, 640, 345, 20, IVORY, 'center');
      drawHudText('ENTER Resume    ·    R Retry    ·    T Title', 640, 440, 20, GOLD, 'center');
    } else {
      const map = {
        dead: ['Fallen', 'Press ENTER or R to retry'],
        clear: ['Seam Restored', 'Press ENTER to continue'],
        join: ['Together', 'Drag a long seam to bind Aethel'],
        ending: ['Aethel Holds.', 'Lyra is free.  Press ENTER']
      }[mode];
      drawHudText(map[0], 640, 312, 60, GOLD, 'center', true);
      drawHudText(level.story, 640, 378, 22, IVORY, 'center');
      drawHudText(map[1], 640, 456, 20, ICE, 'center');
    }
  }
}

// Main 60 FPS loop (fixed step clamp prevents tunneling on slow frames)
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  fpsAccum += dt; fpsFrames++;
  if (fpsAccum >= 0.5) { fpsDisplay = Math.round(fpsFrames / fpsAccum); fpsAccum = 0; fpsFrames = 0; }
  step(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
