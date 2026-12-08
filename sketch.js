/* =====================================================================
   AFFIE — Affirmation Rhythm Race   (single-file version for the p5.js editor)

   SETUP IN THE p5.js WEB EDITOR
   1. Paste this whole file into sketch.js.
   2. Open index.html and add these lines inside <head>, under the p5 script tags:

      <script src="https://unpkg.com/ml5@1/dist/ml5.min.js"></script>
      <script src="https://unpkg.com/@gohai/p5.webserial@^1/libraries/p5.webserial.js"></script>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap" rel="stylesheet">

   3. (optional) Upload sound files into the sketch (see AUDIO FILES below).
   4. Press Play, allow camera + microphone, click the canvas once so sound
      is allowed, then press F for fullscreen.

   CONTROLS
     Player 1 (left board):  A S D = left/center/right stomp   W = pose (select)
     Player 2 (right board): ← ↓ → = left/center/right stomp   ↑ = pose (select)
     Arduino buttons send "STONE,0".."STONE,5" (0-2 = player 1 L/C/R, 3-5 = player 2).
     Menu: every stomp moves down one item, hold hands-on-hips (or W / ↑) to pick.
     Mouse: click any menu item.

   OPERATOR KEYS
     Esc = back to menu   Space = skip ahead   H = help/status panel
     C = calibrate (drag circles / vanishing points, [ ] = circle size, G/T = gap)
     M = camera mirror on/off   O = floor mode on/off   K = colorblind on/off
     B / N = cycle rear (mirror) / front (pose) camera   V = pose camera view
     P = connect Arduino   F = fullscreen   2 = player 2 leave/join

   Sections (search for the ===== banners):
     CONFIG · SETTINGS · ART HELPERS · AFFIE · MONSTERS · THEMES · ICONS ·
     AUDIO (engine, music, sfx, voice, mic) · INPUT · LAYOUT · GAMEPLAY ·
     MENU · TUTORIAL · RESULTS · MAIN LOOP
   ===================================================================== */

/* ============================================================
   CONFIG — numbers you might want to tweak
   ============================================================ */
const CONFIG = {
  // ---- Difficulty (Quick Play) ----
  DIFFICULTY: {
    // Every world plays a level at the same tempo (bpm), so a level is equally hard in every world.
    // Stomps are whole-body moves, so even Level 3 stays at about 2 stomps a second.
    easy:   { name: 'Level 1 - Steady',     bpm: 80,  travel: 3.6, density: 'sparse', doubles: 0,  poseBreak: false, bars: 18, window: 1.6 },    // fewest stomps, slowest
    medium: { name: 'Level 2 - Speedy',     bpm: 92,  travel: 2.8, density: 'mid',  doubles: 0,  poseBreak: false, bars: 22, window: 1.35 },   // more stomps, a bit faster
    hard:   { name: 'Level 3 - Super fast', bpm: 116, travel: 1.6, density: 'beat', doubles: 0, poseBreak: [[0.25, 'fist'], [0.5, 'wide'], [0.86, 'hips']], bars: 26, window: 1.1 },    // most stomps, fastest (still footable)
  },
  // timing windows in ms (multiplied by the difficulty's `window`)
  JUDGE: { perfect: 75, great: 140, good: 210 },
  POINTS: { perfect: 300, great: 200, good: 100, miss: 0 },
  // stars: 1 just for finishing, 2 and 3 for accuracy (0..1)
  STAR_2: 0.6, STAR_3: 0.85,

  // ---- Affirmations: a new one each run. Split into the word tiles players earn. ----
  AFFIRMATIONS: [
    ['I am', 'brave'],
    ['I am', 'kind'],
    ['I am', 'strong'],
    ['I am', 'a good', 'friend'],
    ['I am', 'confident'],
    ['I can', 'do hard', 'things'],
    ['We can', 'work as', 'a team'],
    ['I can', 'try', 'my best'],
    ['I am', 'smart'],
    ['I believe', 'in', 'myself'],
  ],
  TEAM_AFFIRMATIONS: [
    ['We are', 'brave'], ['We are', 'kind'], ['We are', 'strong'],
    ['We can', 'work as', 'a team'], ['We can', 'do hard', 'things'], ['We are', 'good', 'friends'],
  ],
  // grumpy thoughts the monsters carry
  GRUMPS: ["I can't", 'Too hard!', 'Give up!', 'No way!', 'Too scary!', 'Uh-oh!', "I'm bad", 'Not me!', 'Too slow!', 'Nope!'],

  // ---- Layout ----
  DEFAULT_GAP: 0.012,          // gap between the two boards, as a fraction of screen width
  DEFAULT_STONES: [            // hit circles, as fractions of each player's panel (x across, y down)
    { x: 0.2, y: 0.86 }, { x: 0.5, y: 0.86 }, { x: 0.8, y: 0.86 },
  ],
  DEFAULT_VP: { x: 0.5, y: 0.3 },   // where the highway vanishes (per panel)
  DEFAULT_STONE_R: 0.11,             // circle radius as a fraction of panel width
  FLOOR_DEFAULT_STONES: [ { x: 0.2, y: 0.85 }, { x: 0.5, y: 0.85 }, { x: 0.8, y: 0.85 } ],
  FLOOR_FOLD: 0.667,                 // floor mode: everything below this line lands on the floor
  DEPTH_K: 4,                        // perspective strength
  Z_FAR: 26,                         // how far away notes appear

  // ---- Camera mirror ----
  CAM_W: 640, CAM_H: 480,
  FRONT_CAM_W: 640, FRONT_CAM_H: 480,   // pose camera: higher res sees people standing farther back
  MIRROR_ART_OPACITY: 0.55,          // how strongly the theme art covers the camera mirror

  // ---- Pose detection (front camera, ml5 bodyPose) ----
  USE_POSE_DETECTION: true,
  POSE_DETECT_EVERY_MS: 120,
  TEXT_HOLD: 1.4,                    // Affie's speech bubbles stay up this much longer than the default, for reading
  HOLD_POSE_MS: 800,                 // how long to hold a pose to count / to select in the menu
  KP_MIN_CONF: 0.2,                  // keypoints below this confidence are ignored
  POSE_GRACE_MS: 450,                // a pose that flickers off for less than this keeps its hold progress
  FRONT_SPLIT_X: 0.5,
  FRONT_SWAP_SIDES: false,

  // ---- Say-it check (microphone) ----
  POSE_MODEL_LOCAL: 'model/movenet/model.json',   // offline copy of the pose model (see README)
  SAY_LISTEN_MS: 7000,               // how long to listen before moving on anyway
  MIC_LOUD: 0.06,                    // loudness that counts as talking (0..1)
  MIC_NEED_MS: 700,                  // how much talking is needed
  MIC_MIN_MS: 1500,                  // never accept before this much listening (room noise can't end it early)
  SAY_DUCK: 0.1,                     // music level while the sentence is read and said

  // ---- Misc ----
  SERIAL_BAUD: 9600,
  ONE_STONE_MS: 120,                 // one stone at a time: a 2nd stone by the same player within this many ms is ignored
  MENU_IDLE_P2_MS: 90000,            // player 2 leaves after this long idle in the menu
  RESULTS_AUTO_MENU_MS: 45000,
};

// Optional sound files. Upload them to the sketch (same names) and they are used
// automatically; anything missing falls back to the built-in synthesizer / voice.
//   music/<theme>.mp3   one per theme (bpm + offset below must match the track)
//   voice/<line>.mp3    one per voice line (see VOICE_LINES further down)
const AUDIO_FILES = {
  music: {
    // themeId: { file: 'music/space.mp3', bpm: 128, offsetMs: 0 },
  },
  voiceFolder: 'voice/',
  useVoiceFiles: true,
};

const PLAYER_INFO = [
  { name: 'Star', col: [72, 160, 255], cb: [0, 114, 178] },
  { name: 'Sun',  col: [255, 150, 40], cb: [230, 159, 0] },
];

/* ============================================================
   ART HELPERS — drawn with the raw Canvas 2D context (drawingContext)
   ============================================================ */

const PAL = {
  ink:     [45, 30, 80],
  affie:   { light: [200, 255, 225], base: [96, 232, 176], dark: [24, 140, 120] },
  cloud:   { light: [184, 174, 226], base: [108, 94, 160], dark: [50, 38, 88] },
  grumble: { light: [255, 168, 196], base: [216, 66, 124], dark: [108, 22, 68] },
  stone:   { light: [232, 224, 248], base: [172, 160, 208], dark: [92, 80, 136] },
  leaf:    { light: [190, 250, 130], base: [86, 190, 80], dark: [30, 110, 50] },
  confetti: [[255, 92, 120], [255, 196, 60], [80, 200, 255], [120, 220, 120], [190, 120, 255], [255, 255, 255]],
};
const TILE_COLS = [[66, 148, 255], [255, 132, 60], [30, 182, 158], [158, 98, 236]];

// ---------- tiny helpers ----------
function C2() { return drawingContext; }
function rgba(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }
function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k].map(v => Math.max(0, Math.min(255, v))); }
function lighten(c, k) { return c.map(v => v + (255 - v) * k); }
function easeOutCubic(u) { u = Math.max(0, Math.min(1, u)); return 1 - Math.pow(1 - u, 3); }
function easeInOut(u) { u = Math.max(0, Math.min(1, u)); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
function easeOutBack(u) { u = Math.max(0, Math.min(1, u)); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }

function radialG(x0, y0, r0, x1, y1, r1, stops) {
  const g = C2().createRadialGradient(x0, y0, Math.max(0, r0), x1, y1, Math.max(0.01, r1));
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function linearG(x0, y0, x1, y1, stops) {
  const g = C2().createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function roundRectPath(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
// smooth closed curve through a ring of points
function smoothPath(c, pts) {
  const n = pts.length;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  c.beginPath();
  const m0 = mid(pts[n - 1], pts[0]);
  c.moveTo(m0.x, m0.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i], m = mid(p, pts[(i + 1) % n]);
    c.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  c.closePath();
}
function setFont(size, weight = 700) {
  C2().font = `${weight} ${Math.max(1, size)}px Fredoka, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
}
function measure(txt, size, weight = 700) {
  const c = C2(); c.save(); setFont(size, weight); const w = c.measureText(txt).width; c.restore(); return w;
}
function fitFontSize(txt, maxW, size, weight = 700) {
  const w = measure(txt, size, weight);
  return w > maxW ? size * maxW / w : size;
}
function drawText(txt, x, y, size, col, o = {}) {
  const c = C2();
  c.save();
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  setFont(size, o.weight || 700);
  c.textAlign = o.align || 'center';
  c.textBaseline = 'middle';
  if (o.shadow) { c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = size * 0.25; c.shadowOffsetY = size * 0.06; }
  if (o.outline) {
    c.lineJoin = 'round';
    c.lineWidth = o.outlineW || size * 0.18;
    c.strokeStyle = o.outline;
    c.strokeText(txt, x, y);
    c.shadowColor = 'transparent';
  }
  c.fillStyle = col;
  c.fillText(txt, x, y);
  c.restore();
}
function wrapLines(txt, maxW, size) {
  const words = txt.split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (measure(test, size, 600) > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function contactShadow(x, y, rx, ry, a = 0.35) {
  const c = C2(); c.save();
  c.translate(x, y); c.scale(1, ry / Math.max(1, rx));
  c.fillStyle = radialG(0, 0, 0, 0, 0, rx, [[0, `rgba(10,0,30,${a})`], [0.6, `rgba(10,0,30,${a * 0.5})`], [1, 'rgba(10,0,30,0)']]);
  c.beginPath(); c.arc(0, 0, rx, 0, TWO_PI); c.fill();
  c.restore();
}
function softGlow(x, y, r, col, a = 0.6) {
  const c = C2(); c.save();
  c.fillStyle = radialG(x, y, 0, x, y, r, [[0, rgba(col, a)], [0.5, rgba(col, a * 0.4)], [1, rgba(col, 0)]]);
  c.beginPath(); c.arc(x, y, r, 0, TWO_PI); c.fill();
  c.restore();
}

// ---------- soft-shaded blob body ----------
function blobPoints(cx, cy, rx, ry, seed, wob, t, n = 48, flatBottom = 0.12) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TWO_PI;
    const nz = noise(seed + 1 + Math.cos(a) * 0.9, seed + 1 + Math.sin(a) * 0.9, t * 0.5);
    const k = 1 + wob * (nz - 0.5) * 2;
    const x = Math.cos(a) * rx * k;
    let y = Math.sin(a) * ry * k;
    if (y > 0) y *= 1 - flatBottom * Math.sin(a);
    pts.push({ x: cx + x, y: cy + y });
  }
  return pts;
}
function shadeBody(pts, cx, cy, rx, ry, pal, ow) {
  const c = C2();
  c.save();
  // main volume: light from upper-left
  smoothPath(c, pts);
  c.fillStyle = radialG(cx - rx * 0.35, cy - ry * 0.45, rx * 0.05, cx - rx * 0.1, cy - ry * 0.1, Math.max(rx, ry) * 1.35,
    [[0, rgba(pal.light)], [0.5, rgba(pal.base)], [1, rgba(pal.dark)]]);
  c.fill();
  // inside the silhouette: bounce light + soft edge darkening
  c.save();
  smoothPath(c, pts); c.clip();
  c.fillStyle = radialG(cx + rx * 0.25, cy + ry * 1.05, 0, cx + rx * 0.25, cy + ry * 1.05, rx * 0.95,
    [[0, rgba(lighten(pal.base, 0.4), 0.55)], [1, rgba(pal.base, 0)]]);
  c.fillRect(cx - rx * 2, cy - ry * 2, rx * 4, ry * 4);
  c.lineJoin = 'round';
  c.strokeStyle = rgba(pal.dark, 0.12); c.lineWidth = rx * 0.34; smoothPath(c, pts); c.stroke();
  c.strokeStyle = rgba(pal.dark, 0.16); c.lineWidth = rx * 0.16; smoothPath(c, pts); c.stroke();
  c.restore();
  // glossy highlight
  c.save();
  c.translate(cx - rx * 0.38, cy - ry * 0.52); c.rotate(-0.5); c.scale(1, 0.55);
  c.fillStyle = radialG(0, 0, 0, 0, 0, rx * 0.32, [[0, 'rgba(255,255,255,0.9)'], [0.55, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]);
  c.beginPath(); c.arc(0, 0, rx * 0.32, 0, TWO_PI); c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.arc(cx - rx * 0.14, cy - ry * 0.7, rx * 0.045, 0, TWO_PI); c.fill();
  // outline
  smoothPath(c, pts);
  c.lineJoin = 'round'; c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.5), 0.95); c.stroke();
  c.restore();
}

// ---------- eyes ----------
function drawEye(x, y, r, o = {}) {
  const c = C2();
  const look = o.look || { x: 0, y: 0 };
  const open = o.open === undefined ? 1 : o.open;
  const iris = o.iris || [70, 50, 110];
  c.save();
  c.translate(x, y); c.scale(1, Math.max(0.08, open));
  c.beginPath(); c.ellipse(0, 0, r, r * 1.08, 0, 0, TWO_PI);
  c.fillStyle = radialG(-r * 0.3, -r * 0.4, 0, 0, 0, r * 1.15, [[0, '#ffffff'], [0.7, '#f2f0fa'], [1, '#c9c1e2']]);
  c.fill();
  if (open > 0.3) {
    const px = look.x * r * 0.38, py = look.y * r * 0.38, pr = r * (o.pupil || 0.56);
    c.save();
    c.beginPath(); c.ellipse(0, 0, r, r * 1.08, 0, 0, TWO_PI); c.clip();
    c.beginPath(); c.arc(px, py, pr, 0, TWO_PI);
    c.fillStyle = radialG(px, py - pr * 0.3, pr * 0.1, px, py, pr, [[0, rgba(lighten(iris, 0.35))], [0.7, rgba(iris)], [1, rgba(shade(iris, 0.45))]]);
    c.fill();
    c.beginPath(); c.arc(px, py, pr * 0.52, 0, TWO_PI); c.fillStyle = '#170c26'; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath(); c.arc(px - pr * 0.36, py - pr * 0.4, pr * 0.3, 0, TWO_PI); c.fill();
    c.beginPath(); c.arc(px + pr * 0.36, py + pr * 0.3, pr * 0.13, 0, TWO_PI); c.fill();
    // upper-lid shadow
    c.fillStyle = linearG(0, -r * 1.1, 0, -r * 0.4, [[0, 'rgba(40,20,70,0.35)'], [1, 'rgba(40,20,70,0)']]);
    c.fillRect(-r, -r * 1.1, r * 2, r * 0.7);
    c.restore();
  }
  c.beginPath(); c.ellipse(0, 0, r, r * 1.08, 0, 0, TWO_PI);
  c.lineWidth = r * 0.13; c.strokeStyle = rgba(o.ink || PAL.ink, 0.95); c.stroke();
  c.restore();
}
function strokeLine(x1, y1, x2, y2, w, col) {
  const c = C2(); c.save();
  c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = col;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.restore();
}
function blinkOpen(t, period = 3.7, offset = 0) {
  const ph = (t + offset) % period;
  return ph < 0.13 ? 0.1 : 1;
}

// =====================================================================
//  AFFIE — Neon Pulse chibi: big rounded-square mint head, little body,
//  stubby arms and legs, square eyes, a sprout and a glowing halo.
// =====================================================================
function affieHeadPath(x, y, w, h, fresh = true) {   // dome: round on top, softer square at the bottom
  return c => {
    const rt = Math.min(w, h) * 0.95, rb = Math.min(w, h) * 0.55;
    if (fresh) c.beginPath();
    c.moveTo(x - w + rt, y - h);
    c.lineTo(x + w - rt, y - h);
    c.quadraticCurveTo(x + w, y - h, x + w, y - h + rt);
    c.lineTo(x + w, y + h - rb);
    c.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
    c.lineTo(x - w + rb, y + h);
    c.quadraticCurveTo(x - w, y + h, x - w, y + h - rb);
    c.lineTo(x - w, y - h + rt);
    c.quadraticCurveTo(x - w, y - h, x - w + rt, y - h);
    c.closePath();
  };
}
function drawAffie(x, groundY, s, st) {
  const c = C2();
  const t = st.t, talking = st.talking;
  const bob = Math.sin(t * 2.4) * 0.03 + (talking ? Math.abs(Math.sin(t * 10)) * 0.025 : 0);
  const hop = st.hop || 0;
  const pal = PAL.affie, ow = Math.max(2, s * 0.028);
  const glow = [90, 255, 200];
  const O = st.outfit ? OUTFITS[st.outfit] : null;
  const keepGlow = NEON_GLOW; NEON_GLOW = glow;

  // glowing floor line + halo
  c.save(); c.translate(x, groundY); c.scale(1, 0.12);
  c.fillStyle = radialG(0, 0, 0, 0, 0, s * 0.62, [[0, rgba(glow, 0.85)], [0.45, rgba(glow, 0.3)], [1, rgba(glow, 0)]]);
  c.beginPath(); c.arc(0, 0, s * 0.62, 0, TWO_PI); c.fill(); c.restore();
  const gy = groundY - hop;
  softGlow(x, gy - s * 0.55, s * 0.8, glow, 0.32 + (st.beat || 0) * 0.15);

  // proportions
  const legH = s * 0.1, bw = s * 0.25 * (1 + bob * 0.5), bh = s * 0.16 * (1 - bob * 0.5);
  const by = gy - legH - bh * 0.8;
  const hw = s * 0.34 * (1 + bob * 0.4), hh = s * 0.27 * (1 - bob * 0.4);
  const hy = by - bh * 0.7 - hh * 0.95;
  const geo = { x, cy: hy, rx: hw, ry: hh, s, t, ow, talking, beat: st.beat || 0, by, bw, bh, gy };
  c.save();
  if (O && O.back) O.back(geo);

  // legs
  for (const k of [-1, 1]) {
    const lx = x + k * bw * 0.45, step = talking ? Math.max(0, Math.sin(t * 8 + (k > 0 ? PI : 0))) * s * 0.02 : 0;
    shadePath(c2 => roundRectPath(c2, lx - s * 0.07, gy - legH - bh * 0.3 - step, s * 0.14, legH + bh * 0.3, s * 0.06), lx, gy - legH * 0.5, s * 0.07, legH, pal, ow, false);
  }
  // arms (stubby nubs)
  const wave = talking ? Math.sin(t * 7) : Math.sin(t * 1.5) * 0.25;
  for (const k of [-1, 1]) {
    const ax = x + k * bw * 1.0, ay = by - bh * 0.1;
    const rot = k * (0.55 + (k > 0 ? wave * 0.45 : wave * 0.15));
    c.save(); c.translate(ax, ay); c.rotate(rot);
    shadePath(ellipsePath(k * s * 0.05, s * 0.02, s * 0.075, s * 0.11), k * s * 0.05, s * 0.02, s * 0.075, s * 0.11, pal, ow, false);
    c.restore();
  }
  // body
  shadePath(c2 => roundRectPath(c2, x - bw, by - bh, bw * 2, bh * 2, bh * 0.95), x, by, bw, bh, pal, ow);
  // sprout
  if (!O || !O.noSprout) drawSprout(x, hy - hh * (O && O.sproutLift ? O.sproutLift : 0.98), s, t, ow);
  // head
  shadePath(affieHeadPath(x, hy, hw, hh), x, hy, hw, hh, pal, ow);
  // face
  const INK = rgba(NEON_INK);
  const open = blinkOpen(t);
  const look = st.look || { x: 0.3, y: 0.1 };
  const ex = hw * 0.4, ey = hy + hh * 0.08, es = hw * 0.24;
  for (const k of [-1, 1]) {
    const px = x + k * ex + look.x * es * 0.3, py = ey + look.y * es * 0.25;
    const eh = es * open;
    c.save();
    roundRectPath(c, px - es * 0.5, py - eh * 0.5, es, Math.max(eh, es * 0.12), es * 0.22);
    c.fillStyle = INK; c.fill();
    if (open > 0.5) { c.fillStyle = '#fff'; roundRectPath(c, px - es * 0.32, py - es * 0.34, es * 0.3, es * 0.3, es * 0.07); c.fill(); }
    c.restore();
  }
  // mouth
  const my = hy + hh * 0.42;
  if (talking) {
    const mo = 0.35 + Math.abs(Math.sin(t * 13)) * 0.65;
    c.save();
    c.beginPath(); c.moveTo(x - hw * 0.16, my - hw * 0.03); c.quadraticCurveTo(x, my + hw * 0.24 * mo, x + hw * 0.16, my - hw * 0.03); c.closePath();
    c.fillStyle = INK; c.fill(); c.clip();
    c.fillStyle = '#ff7fa8'; c.beginPath(); c.ellipse(x, my + hw * 0.14 * mo, hw * 0.1, hw * 0.06, 0, 0, TWO_PI); c.fill();
    c.restore();
  } else {
    c.save(); c.lineCap = 'round'; c.lineWidth = ow * 1.1; c.strokeStyle = INK;
    c.beginPath(); c.arc(x, my - hw * 0.1, hw * 0.13, 0.18 * PI, 0.82 * PI); c.stroke(); c.restore();
  }
  // tiny cheeks
  for (const k of [-1, 1]) {
    c.save(); c.translate(x + k * hw * 0.68, my - hh * 0.05); c.scale(1, 0.55);
    c.fillStyle = radialG(0, 0, 0, 0, 0, hw * 0.13, [[0, 'rgba(255,130,180,0.55)'], [1, 'rgba(255,130,180,0)']]);
    c.beginPath(); c.arc(0, 0, hw * 0.13, 0, TWO_PI); c.fill(); c.restore();
  }
  if (O && O.front) O.front(geo);
  c.restore();
  NEON_GLOW = keepGlow;
}
function drawNub(x, y, rx, ry, rot, pal, ow) {
  const c = C2(); c.save();
  c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
  c.fillStyle = radialG(-rx * 0.3, -ry * 0.4, 0, 0, 0, rx * 1.1, [[0, rgba(pal.light)], [0.55, rgba(pal.base)], [1, rgba(pal.dark)]]);
  c.fill();
  c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.5)); c.stroke();
  c.restore();
}
function drawSprout(x, y, s, t, ow) {
  const c = C2(); c.save();
  const sway = Math.sin(t * 2) * s * 0.025;
  const tipX = x + sway, tipY = y - s * 0.16;
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y + s * 0.04); c.quadraticCurveTo(x + s * 0.02, y - s * 0.07, tipX, tipY);
  c.lineWidth = s * 0.035 + ow * 2; c.strokeStyle = rgba(NEON_INK); c.stroke();
  c.lineWidth = s * 0.035; c.strokeStyle = rgba(PAL.leaf.base); c.stroke();
  for (const side of [-1, 1]) {
    c.save();
    c.translate(tipX, tipY); c.rotate(side * 0.75 + Math.sin(t * 2.2 + side) * 0.08);
    const lx = side * s * 0.09, lr = s * 0.1, lry = s * 0.05;
    c.beginPath(); c.ellipse(lx, 0, lr, lry, 0, 0, TWO_PI);
    c.fillStyle = radialG(lx - lr * 0.3, -lry * 0.5, 0, lx, 0, lr, [[0, rgba(PAL.leaf.light)], [0.6, rgba(PAL.leaf.base)], [1, rgba(PAL.leaf.dark)]]);
    c.fill();
    c.lineWidth = ow; c.strokeStyle = rgba(NEON_INK); c.stroke();
    c.beginPath(); c.moveTo(lx - lr * 0.7, 0); c.lineTo(lx + lr * 0.7, 0);
    c.lineWidth = ow * 0.6; c.strokeStyle = 'rgba(30,90,40,0.5)'; c.stroke();
    c.restore();
  }
  c.restore();
}

// =====================================================================
//  WORD TILES & SLOTS
// =====================================================================
function tileWidthFor(txt, h) { return Math.max(h * 1.15, measure(txt, h * 0.56) + h * 0.7); }
function drawTile(cx, cy, w, h, txt, col, o = {}) {
  const c = C2();
  const r = h * 0.22, dep = h * 0.13, x = cx - w / 2, y = cy - h / 2;
  c.save();
  c.globalAlpha *= (o.alpha === undefined ? 1 : o.alpha);
  if (o.glow) softGlow(cx, cy, Math.max(w, h) * 0.9, lighten(col, 0.5), 0.55 * o.glow);
  roundRectPath(c, x, y + dep, w, h, r); c.fillStyle = rgba(shade(col, 0.55)); c.fill();
  roundRectPath(c, x, y, w, h, r);
  c.fillStyle = linearG(0, y, 0, y + h, [[0, rgba(lighten(col, 0.3))], [1, rgba(col)]]); c.fill();
  roundRectPath(c, x + h * 0.1, y + h * 0.08, w - h * 0.2, h * 0.3, r * 0.7);
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fill();
  roundRectPath(c, x, y, w, h + dep, r);
  c.lineWidth = Math.max(2, h * 0.055); c.strokeStyle = rgba(shade(col, 0.3)); c.stroke();
  const fs = fitFontSize(txt, w * 0.84, h * 0.56);
  drawText(txt, cx, cy + h * 0.03, fs, '#ffffff', { outline: rgba(shade(col, 0.35)), outlineW: fs * 0.2 });
  c.restore();
}
function drawSlot(cx, cy, w, h) {
  const c = C2(); c.save();
  roundRectPath(c, cx - w / 2, cy - h / 2, w, h + h * 0.13, h * 0.22);
  c.fillStyle = 'rgba(30,18,64,0.45)'; c.fill();
  c.setLineDash([h * 0.14, h * 0.1]); c.lineWidth = Math.max(2, h * 0.05); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
  c.restore();
}

// =====================================================================
//  PLAYER SYMBOLS — Star and Sun
// =====================================================================
function drawPlayerSymbol(p, x, y, r, t, alpha = 1) {
  if (p === 0) drawStarSymbol(x, y, r, playerCol(0), t, alpha);
  else drawSunSymbol(x, y, r, playerCol(1), t, alpha);
}
function cuteFace(x, y, r) {
  const c = C2(); c.save();
  c.fillStyle = rgba(PAL.ink);
  c.beginPath(); c.arc(x - r * 0.22, y - r * 0.05, r * 0.08, 0, TWO_PI); c.fill();
  c.beginPath(); c.arc(x + r * 0.22, y - r * 0.05, r * 0.08, 0, TWO_PI); c.fill();
  c.lineCap = 'round'; c.lineWidth = r * 0.07; c.strokeStyle = rgba(PAL.ink);
  c.beginPath(); c.arc(x, y + r * 0.04, r * 0.15, 0.15 * PI, 0.85 * PI); c.stroke();
  c.restore();
}
function drawStarSymbol(x, y, r, col, t, alpha = 1) {
  const c = C2(); c.save(); c.globalAlpha *= alpha;
  c.translate(x, y); c.rotate(Math.sin(t * 2) * 0.12);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.5 : r;
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = r * 0.22; c.strokeStyle = rgba(shade(col, 0.4)); c.stroke();
  c.fillStyle = radialG(-r * 0.3, -r * 0.4, 0, 0, 0, r * 1.1, [[0, rgba(lighten(col, 0.6))], [0.6, rgba(col)], [1, rgba(shade(col, 0.75))]]);
  c.fill();
  c.lineWidth = r * 0.1; c.strokeStyle = rgba(col); c.stroke();
  cuteFace(0, r * 0.08, r);
  c.restore();
}
function drawSunSymbol(x, y, r, col, t, alpha = 1) {
  const c = C2(); c.save(); c.globalAlpha *= alpha;
  c.translate(x, y);
  c.save(); c.rotate(t * 0.6);
  c.lineJoin = 'round';
  for (let i = 0; i < 10; i++) {
    c.save(); c.rotate(i * TWO_PI / 10);
    c.beginPath(); c.moveTo(-r * 0.16, -r * 0.62); c.lineTo(0, -r * 1.02); c.lineTo(r * 0.16, -r * 0.62); c.closePath();
    c.fillStyle = rgba(lighten(col, 0.2)); c.fill();
    c.lineWidth = r * 0.09; c.strokeStyle = rgba(shade(col, 0.45)); c.stroke();
    c.restore();
  }
  c.restore();
  c.beginPath(); c.arc(0, 0, r * 0.66, 0, TWO_PI);
  c.fillStyle = radialG(-r * 0.2, -r * 0.25, 0, 0, 0, r * 0.7, [[0, rgba(lighten(col, 0.65))], [0.6, rgba(col)], [1, rgba(shade(col, 0.8))]]);
  c.fill(); c.lineWidth = r * 0.1; c.strokeStyle = rgba(shade(col, 0.45)); c.stroke();
  cuteFace(0, r * 0.04, r * 0.9);
  c.restore();
}

// =====================================================================
function drawSparkle(x, y, r, col, a = 1) {
  const c = C2(); c.save(); c.globalAlpha *= a;
  c.translate(x, y);
  c.beginPath();
  for (let i = 0; i < 8; i++) { const ang = i * PI / 4, rr = i % 2 ? r * 0.3 : r; i ? c.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : c.moveTo(rr, 0); }
  c.closePath(); c.fillStyle = rgba(col); c.shadowColor = rgba(col); c.shadowBlur = r * 2; c.fill();
  c.restore();
}

// =====================================================================
//  POSE SILHOUETTE — chunky figure that fills up as the pose is held
// =====================================================================
const POSE_SHAPES = {
  hips: { l: [[-0.27, -0.13], [-0.1, 0.0]],  r: [[0.27, -0.13], [0.1, 0.0]] },
  wide: { l: [[-0.3, -0.29], [-0.48, -0.31]], r: [[0.3, -0.29], [0.48, -0.31]] },
  fist: { l: [[-0.27, -0.13], [-0.1, 0.0]],  r: [[0.2, -0.48], [0.16, -0.66]], fist: true },
};
function drawPoseFigure(x, y, h, pose, col, progress, done, t) {
  const c = C2();
  const P = POSE_SHAPES[pose]; if (!P) return;
  y += Math.sin(t * 3) * h * 0.008;
  const J = (px, py) => [x + px * h, y + py * h];
  const sh = 0.12, shY = -0.27;
  const pass = (col_, wMul) => {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col_; c.fillStyle = col_;
    const lw = h * 0.075 * wMul;
    c.lineWidth = lw;
    const seg = (pts) => { c.beginPath(); pts.forEach((p, i) => { const q = J(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); };
    seg([[-0.075, 0.02], [-0.12, 0.46]]); seg([[0.075, 0.02], [0.12, 0.46]]);        // legs
    c.lineWidth = h * 0.19 * (wMul > 1 ? 1.15 : 1); seg([[0, -0.25], [0, 0.0]]);       // torso
    c.lineWidth = lw; seg([[-sh, shY], [sh, shY]]);                                       // shoulders
    seg([[-sh, shY], P.l[0], P.l[1]]); seg([[sh, shY], P.r[0], P.r[1]]);                  // arms
    const hd = J(0, -0.43); c.beginPath(); c.arc(hd[0], hd[1], h * 0.09 + (lw - h * 0.075) / 2, 0, TWO_PI); c.fill();
    if (P.fist) { const f = J(P.r[1][0], P.r[1][1]); c.beginPath(); c.arc(f[0], f[1], h * 0.055 + (lw - h * 0.075) / 2, 0, TWO_PI); c.fill(); }
  };
  c.save();
  if (done) softGlow(x, y - h * 0.1, h * 0.7, col, 0.45);
  pass('rgba(30,15,60,0.55)', 1.5);
  pass('rgba(255,255,255,0.55)', 1);
  if (progress > 0) {
    c.save();
    const top = y + h * 0.56 - h * 1.32 * progress;
    c.beginPath(); c.rect(x - h, top, h * 2, h * 1.4); c.clip();
    pass(rgba(col, 0.95), 1);
    c.restore();
  }
  c.restore();
  if (done) {
    const cx0 = x + h * 0.2, cy0 = y - h * 0.5;
    const c2 = C2(); c2.save();
    c2.beginPath(); c2.arc(cx0, cy0, h * 0.07, 0, TWO_PI); c2.fillStyle = rgba([80, 210, 120]); c2.fill();
    c2.lineWidth = h * 0.012; c2.strokeStyle = '#fff'; c2.stroke();
    c2.lineCap = 'round'; c2.lineJoin = 'round'; c2.lineWidth = h * 0.02;
    c2.beginPath(); c2.moveTo(cx0 - h * 0.03, cy0); c2.lineTo(cx0 - h * 0.005, cy0 + h * 0.025); c2.lineTo(cx0 + h * 0.035, cy0 - h * 0.025); c2.stroke();
    c2.restore();
  }
}

// =====================================================================
//  CHECKERED FLAG
// =====================================================================
function drawCheckerFlag(x, y, w, h, t, flip = false) {
  const c = C2(); c.save();
  c.translate(x, y); if (flip) c.scale(-1, 1);
  const poleH = h * 2.1;
  roundRectPath(c, -w * 0.035, -h * 0.1, w * 0.07, poleH, w * 0.03);
  c.fillStyle = linearG(-w * 0.035, 0, w * 0.035, 0, [[0, '#f2e6c8'], [1, '#9b7f4c']]); c.fill();
  c.lineWidth = w * 0.015; c.strokeStyle = '#3a2a10'; c.stroke();
  c.beginPath(); c.arc(0, -h * 0.12, w * 0.05, 0, TWO_PI); c.fillStyle = '#ffd34d'; c.fill(); c.stroke();
  const cols = 6, rows = 4, cw = w / cols, ch = h / rows;
  const pt = (i, j) => {
    const u = i / cols;
    return [i * cw, j * ch + Math.sin(t * 6 - u * 4) * h * 0.09 * u];
  };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = pt(i, j), b = pt(i + 1, j), d = pt(i + 1, j + 1), e = pt(i, j + 1);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath();
    const shadeK = 0.85 + 0.15 * Math.cos(t * 6 - i / cols * 4);
    c.fillStyle = (i + j) % 2 ? `rgb(${30 * shadeK},${22 * shadeK},${40 * shadeK})` : `rgb(${255 * shadeK},${255 * shadeK},${255 * shadeK})`;
    c.fill();
  }
  c.beginPath();
  for (let i = 0; i <= cols; i++) { const p = pt(i, 0); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
  for (let j = 0; j <= rows; j++) { const p = pt(cols, j); c.lineTo(p[0], p[1]); }
  for (let i = cols; i >= 0; i--) { const p = pt(i, rows); c.lineTo(p[0], p[1]); }
  c.closePath(); c.lineWidth = w * 0.015; c.strokeStyle = '#1b1030'; c.stroke();
  c.restore();
}

// =====================================================================

/* ============================================================
   MONSTERS — the grumpy thoughts players stomp.
   One generic drawer; each theme picks a body shape, colours
   and accessories, so every theme (and each player) gets
   different monsters without a pile of separate functions.
   ============================================================ */

// NEON style: soft gradient body, glowing inner rim, crisp navy outline
const NEON_INK = [28, 24, 58];
let NEON_GLOW = [255, 90, 210];
function shadePath(pathFn, cx, cy, rx, ry, pal, ow, gloss = true) {
  const c = C2();
  c.save();
  pathFn(c);
  c.fillStyle = linearG(cx - rx * 0.4, cy - ry, cx + rx * 0.3, cy + ry, [[0, rgba(lighten(pal.light, 0.15))], [0.55, rgba(pal.base)], [1, rgba(shade(pal.base, 0.78))]]);
  c.fill();
  c.save(); pathFn(c); c.clip();
  // glowing inner rim (lit by the halo colour)
  c.lineJoin = 'round';
  c.strokeStyle = rgba(NEON_GLOW, 0.75); c.lineWidth = rx * 0.22; pathFn(c); c.stroke();
  c.strokeStyle = rgba(lighten(NEON_GLOW, 0.5), 0.5); c.lineWidth = rx * 0.08; pathFn(c); c.stroke();
  // soft top-left sheen
  if (gloss) {
    c.fillStyle = radialG(cx - rx * 0.35, cy - ry * 0.5, 0, cx - rx * 0.35, cy - ry * 0.5, rx * 0.55, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(cx - rx * 2, cy - ry * 2, rx * 4, ry * 4);
  }
  c.restore();
  pathFn(c);
  c.lineJoin = 'round'; c.lineWidth = ow; c.strokeStyle = rgba(NEON_INK, 0.95); c.stroke();
  c.restore();
}

function circlePath(cx, cy, r) { return c => { c.beginPath(); c.arc(cx, cy, r, 0, TWO_PI); }; }
function ellipsePath(cx, cy, rx, ry) { return c => { c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TWO_PI); }; }

// x, y = where the monster touches the lane. s = size in px.
// st = { t, squash 0..1, alpha, label, beat, seed }
function drawGrump(x, y, s, spec, st) {
  const c = C2();
  const t = st.t, sq = st.squash || 0, pal = spec.pal;
  const ow = Math.max(1.5, s * 0.022);
  if (s < 3) return;
  c.save();
  c.globalAlpha *= (st.alpha === undefined ? 1 : st.alpha);
  const shape = spec.shape;
  const glow = spec.glow || lighten(pal.base, 0.35);
  NEON_GLOW = glow;
  // glowing floor line + soft halo (the neon look)
  c.save(); c.translate(x, y); c.scale(1, 0.14);
  c.fillStyle = radialG(0, 0, 0, 0, 0, s * 0.55, [[0, rgba(glow, 0.7)], [0.5, rgba(glow, 0.25)], [1, rgba(glow, 0)]]);
  c.beginPath(); c.arc(0, 0, s * 0.55, 0, TWO_PI); c.fill(); c.restore();
  softGlow(x, y - s * 0.42, s * 0.75, glow, 0.38 * (1 - sq * 0.5));
  // squash & stretch: bounce on the beat while alive, flatten when stomped
  const bop = sq > 0 ? 0 : (st.beat || 0) * 0.07;
  const sx = 1 + sq * 0.55 + bop * 0.5, sy = 1 - sq * 0.7 - bop;
  c.translate(x, y); c.scale(sx, sy); c.translate(-x, -y);

  const rx = s * 0.42, ry = s * 0.4;
  const cx = x, cy = y - ry * 1.02;
  const seed = st.seed || 1;
  const acc = spec.acc || [];

  // ---- accessories behind the body ----
  if (shape === 'rock' || acc.includes('bits')) {
    // rock feet + floating rock bits
    for (const k of [-1, 1]) {
      const fx = cx + k * rx * 0.45, fy = y - ry * 0.08;
      shadePath(c2 => { c2.beginPath(); c2.ellipse(fx, fy, rx * 0.22, ry * 0.14, 0, 0, TWO_PI); }, fx, fy, rx * 0.22, ry * 0.14, pal, ow, false);
    }
    for (let i = 0; i < 4; i++) {
      const k = i % 2 ? 1 : -1, bob = Math.sin(t * 2.2 + i * 1.7) * ry * 0.08;
      const bx = cx + k * rx * (1.25 + (i > 1 ? 0.12 : 0)), by = cy + (i > 1 ? ry * 0.45 : -ry * 0.1) + bob, br = rx * (i > 1 ? 0.13 : 0.17);
      c.save(); c.translate(bx, by); c.rotate(t * 0.8 + i);
      shadePath(c2 => { c2.beginPath(); for (let j = 0; j < 5; j++) { const a = j / 5 * TWO_PI, r = br * (0.8 + ((j * 7 + i) % 3) * 0.12); j ? c2.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c2.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c2.closePath(); }, 0, 0, br, br, pal, ow * 0.8, false);
      c.restore();
    }
  }
  if (acc.includes('wings')) {
    for (const k of [-1, 1]) {
      const flap = Math.sin(t * 14 + seed) * 0.35;
      c.save(); c.translate(cx + k * rx * 0.75, cy - ry * 0.1); c.rotate(k * (0.3 + flap));
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(k * rx * 0.5, -ry * 0.9, k * rx * 1.05, -ry * 0.55);
      c.quadraticCurveTo(k * rx * 0.85, -ry * 0.25, k * rx * 0.95, ry * 0.05);
      c.quadraticCurveTo(k * rx * 0.6, -ry * 0.05, k * rx * 0.55, ry * 0.25);
      c.quadraticCurveTo(k * rx * 0.3, ry * 0.0, 0, ry * 0.2); c.closePath();
      c.fillStyle = rgba(shade(pal.base, 0.75)); c.fill();
      c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.stroke();
      c.restore();
    }
  }
  if (acc.includes('tentacles')) {
    c.save(); c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = cx + (i / 4 - 0.5) * rx * 1.4;
      c.beginPath(); c.moveTo(bx, cy + ry * 0.3);
      for (let k = 1; k <= 4; k++) c.lineTo(bx + Math.sin(t * 5 + i + k) * rx * 0.12, cy + ry * 0.3 + k * ry * 0.22);
      c.lineWidth = rx * 0.14 + ow * 2; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.stroke();
      c.lineWidth = rx * 0.14; c.strokeStyle = rgba(pal.base); c.stroke();
    }
    c.restore();
  }
  if (acc.includes('antenna')) {
    for (const k of [-1, 1]) {
      const tx = cx + k * rx * 0.55 + Math.sin(t * 4 + k) * rx * 0.08, ty = cy - ry * 1.45;
      strokeLine(cx + k * rx * 0.3, cy - ry * 0.7, tx, ty, ow * 2.2, rgba(shade(pal.dark, 0.45)));
      strokeLine(cx + k * rx * 0.3, cy - ry * 0.7, tx, ty, ow, rgba(pal.base));
      c.save(); c.beginPath(); c.arc(tx, ty, rx * 0.14, 0, TWO_PI);
      c.fillStyle = rgba(spec.accCol || [255, 230, 90]); c.fill(); c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.stroke(); c.restore();
    }
  }
  if (acc.includes('horns')) {
    for (const k of [-1, 1]) {
      c.save();
      const hx = cx + k * rx * 0.5, hy = cy - ry * 0.7;
      c.beginPath(); c.moveTo(hx - k * rx * 0.18, hy + ry * 0.1);
      c.quadraticCurveTo(hx + k * rx * 0.05, hy - ry * 0.4, hx + k * rx * 0.3, hy - ry * 0.6);
      c.quadraticCurveTo(hx + k * rx * 0.15, hy - ry * 0.15, hx + k * rx * 0.2, hy + ry * 0.1); c.closePath();
      c.fillStyle = linearG(hx, hy - ry * 0.6, hx, hy + ry * 0.1, [[0, '#fff7df'], [1, '#d8bd8a']]); c.fill();
      c.lineJoin = 'round'; c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.stroke();
      c.restore();
    }
  }
  if (acc.includes('leaves')) {
    for (const k of [-1, 1]) {
      c.save(); c.translate(cx + k * rx * 0.2, cy - ry * 0.85); c.rotate(k * 0.9 + Math.sin(t * 3 + k) * 0.15);
      c.beginPath(); c.ellipse(k * rx * 0.3, 0, rx * 0.32, rx * 0.13, 0, 0, TWO_PI);
      c.fillStyle = rgba(spec.accCol || PAL.leaf.base); c.fill(); c.lineWidth = ow; c.strokeStyle = rgba(shade(PAL.leaf.dark, 0.5)); c.stroke();
      c.restore();
    }
  }

  // ---- body ----
  if (shape === 'blob' || shape === 'rock' || shape === 'lemon') {
    let pts;
    if (shape === 'rock') {
      pts = [];
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * TWO_PI, k = 0.82 + 0.25 * noise(seed * 3.1 + i * 0.7);
        pts.push({ x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.9 : 1) });
      }
    } else if (shape === 'lemon') {
      pts = [];
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * TWO_PI, tip = Math.pow(Math.abs(Math.cos(a)), 8) * 0.25;
        pts.push({ x: cx + Math.cos(a) * rx * (1.08 + tip), y: cy + Math.sin(a) * ry * 0.85 });
      }
    } else pts = blobPoints(cx, cy, rx, ry, seed, 0.08, t, 40, 0.12);
    shadePath(c2 => smoothPath(c2, pts), cx, cy, rx, ry, pal, ow);
  } else if (shape === 'spiky') {
    const n = 12, path = c2 => {
      c2.beginPath();
      for (let i = 0; i <= n * 2; i++) {
        const a = i / (n * 2) * TWO_PI + t * 0.3, r = i % 2 ? rx * 0.86 : rx * 1.12;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * (ry / rx);
        i ? c2.lineTo(px, py) : c2.moveTo(px, py);
      }
      c2.closePath();
    };
    shadePath(path, cx, cy, rx, ry, pal, ow);
  } else if (shape === 'cone') {
    const path = c2 => {
      c2.beginPath();
      c2.moveTo(cx - rx * 0.22, cy - ry * 1.25);
      c2.quadraticCurveTo(cx, cy - ry * 1.38, cx + rx * 0.22, cy - ry * 1.25);
      c2.lineTo(cx + rx * 0.85, cy + ry * 0.85); c2.lineTo(cx - rx * 0.85, cy + ry * 0.85); c2.closePath();
    };
    // base plate
    c.save(); roundRectPath(c, cx - rx * 1.1, cy + ry * 0.8, rx * 2.2, ry * 0.25, ry * 0.08);
    c.fillStyle = rgba(shade(pal.base, 0.6)); c.fill(); c.lineWidth = ow; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.stroke(); c.restore();
    shadePath(path, cx, cy, rx, ry, pal, ow);
    c.save(); path(c); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const yy of [-0.55, 0.15]) c.fillRect(cx - rx, cy + yy * ry, rx * 2, ry * 0.25);
    c.restore();
  } else if (shape === 'ring') {
    shadePath(circlePath(cx, cy, rx), cx, cy, rx, ry, pal, ow, false);
    c.save(); c.lineWidth = ow * 1.2; c.strokeStyle = rgba(lighten(pal.base, 0.25), 0.8);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TWO_PI + t * 2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * rx * 0.82, cy + Math.sin(a) * rx * 0.82); c.lineTo(cx + Math.cos(a + 0.12) * rx * 0.97, cy + Math.sin(a + 0.12) * rx * 0.97); c.stroke();
    }
    c.restore();
  } else if (shape === 'cloud') {
    const puffs = [[-0.5, 0.1, 0.42], [-0.2, -0.25, 0.48], [0.22, -0.28, 0.5], [0.52, 0.06, 0.42], [0, 0.18, 0.55]];
    const P = puffs.map((p, i) => ({ x: cx + p[0] * rx, y: cy + p[1] * ry, r: p[2] * rx * (1 + Math.sin(t * 3 + i) * 0.03) }));
    c.save(); c.fillStyle = rgba(shade(pal.dark, 0.45));
    for (const p of P) { c.beginPath(); c.arc(p.x, p.y, p.r + ow, 0, TWO_PI); c.fill(); }
    c.fillStyle = radialG(cx - rx * 0.3, cy - ry * 0.5, rx * 0.05, cx, cy, rx * 1.3, [[0, rgba(pal.light)], [0.55, rgba(pal.base)], [1, rgba(pal.dark)]]);
    for (const p of P) { c.beginPath(); c.arc(p.x, p.y, p.r, 0, TWO_PI); c.fill(); }
    c.restore();
  } else if (shape === 'dome') {
    const path = c2 => {
      c2.beginPath();
      c2.moveTo(cx - rx, cy + ry * 0.45);
      c2.bezierCurveTo(cx - rx * 1.05, cy - ry * 1.2, cx + rx * 1.05, cy - ry * 1.2, cx + rx, cy + ry * 0.45);
      c2.quadraticCurveTo(cx, cy + ry * 0.75, cx - rx, cy + ry * 0.45); c2.closePath();
    };
    shadePath(path, cx, cy, rx, ry, pal, ow);
  } else if (shape === 'cube') {
    const path = c2 => roundRectPath(c2, cx - rx, cy - ry, rx * 2, ry * 2, rx * 0.28);
    shadePath(path, cx, cy, rx, ry, pal, ow);
    if (acc.includes('bricks')) {
      c.save(); path(c); c.clip(); c.strokeStyle = rgba(pal.dark, 0.45); c.lineWidth = ow * 0.8;
      for (let r = 0; r < 4; r++) {
        const yy = cy - ry + (r + 0.5) * ry * 0.5;
        c.beginPath(); c.moveTo(cx - rx, yy); c.lineTo(cx + rx, yy); c.stroke();
      }
      c.restore();
    }
  }

  if (shape === 'rock' || acc.includes('bits')) {
    // cracks
    c.save(); c.strokeStyle = rgba(NEON_INK, 0.35); c.lineWidth = ow * 0.9; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const cr of [[[-0.6, -0.3], [-0.4, -0.15], [-0.45, 0.05]], [[0.35, 0.45], [0.5, 0.3], [0.7, 0.35]], [[0.15, -0.7], [0.3, -0.55]]]) {
      c.beginPath(); cr.forEach((q, i) => i ? c.lineTo(cx + q[0] * rx, cy + q[1] * ry) : c.moveTo(cx + q[0] * rx, cy + q[1] * ry)); c.stroke();
    }
    c.restore();
  }
  // ---- accessories on the body ----
  if (acc.includes('craters')) {
    c.save(); c.fillStyle = rgba(shade(pal.base, 0.75), 0.7);
    for (const [dx, dy, r] of [[-0.5, 0.35, 0.13], [0.55, 0.3, 0.1], [0.3, -0.6, 0.08], [-0.35, -0.55, 0.06]]) {
      c.beginPath(); c.arc(cx + dx * rx, cy + dy * ry, r * s, 0, TWO_PI); c.fill();
    }
    c.restore();
  }
  if (acc.includes('sugar') || acc.includes('frost') || acc.includes('spots')) {
    c.save();
    const col = acc.includes('spots') ? rgba(shade(pal.base, 0.75), 0.6) : 'rgba(255,255,255,0.85)';
    c.fillStyle = col;
    for (let i = 0; i < 14; i++) {
      const a = (Math.sin(i * 12.9898 + seed) * 43758.5453) % 1, b = (Math.sin(i * 78.233 + seed) * 12345.678) % 1;
      const px = cx + a * rx * 0.8, py = cy + b * ry * 0.75;
      if (Math.abs(px - cx) < rx * 0.5 && Math.abs(py - cy) < ry * 0.45) continue;   // keep the face clear
      c.beginPath(); c.arc(px, py, s * (acc.includes('spots') ? 0.04 : 0.018), 0, TWO_PI); c.fill();
    }
    c.restore();
  }
  if (acc.includes('icicles')) {
    c.save(); c.fillStyle = 'rgba(230,248,255,0.95)'; c.strokeStyle = rgba(shade(pal.dark, 0.45)); c.lineWidth = ow * 0.7;
    for (let i = 0; i < 4; i++) {
      const bx = cx - rx * 0.7 + i * rx * 0.47;
      c.beginPath(); c.moveTo(bx - rx * 0.12, cy + ry * 0.92); c.lineTo(bx, cy + ry * (1.2 + (i % 2) * 0.12)); c.lineTo(bx + rx * 0.12, cy + ry * 0.92); c.fill(); c.stroke();
    }
    c.restore();
  }

  // ---- face (square eyes, thick angry brows, frown with one tooth) ----
  const fy = cy + (shape === 'cone' ? ry * 0.0 : -ry * 0.02) + (shape === 'ring' ? -ry * 0.2 : 0);
  const fw = shape === 'cone' ? 0.62 : 1;
  const ex = rx * 0.33 * fw, er = rx * 0.15 * fw;
  const INK = rgba(NEON_INK);
  if (sq > 0.05) {
    for (const k of [-1, 1]) {
      const ox = cx + k * ex;
      strokeLine(ox - er * 0.8, fy - er * 0.8, ox + er * 0.8, fy + er * 0.8, ow * 1.8, INK);
      strokeLine(ox - er * 0.8, fy + er * 0.8, ox + er * 0.8, fy - er * 0.8, ow * 1.8, INK);
    }
    c.save(); c.beginPath(); c.ellipse(cx, fy + ry * 0.4, rx * 0.14 * fw, ry * 0.11, 0, 0, TWO_PI); c.fillStyle = INK; c.fill(); c.restore();
  } else {
    const open = blinkOpen(t, 4.1, seed);
    const eye = (ex0, sz) => {
      c.save(); c.translate(ex0, fy + er * 0.1); c.scale(1, Math.max(0.12, open));
      roundRectPath(c, -sz, -sz * 1.05, sz * 2, sz * 2.1, sz * 0.45); c.fillStyle = INK; c.fill();
      c.fillStyle = '#fff'; roundRectPath(c, -sz * 0.55, -sz * 0.75, sz * 0.6, sz * 0.6, sz * 0.18); c.fill();
      c.restore();
    };
    if (spec.oneEye) {
      eye(cx, er * 1.5);
      c.save(); c.lineCap = 'round'; c.lineWidth = ow * 2.6; c.strokeStyle = INK;
      c.beginPath(); c.moveTo(cx - er * 2.2, fy - er * 2.3); c.lineTo(cx, fy - er * 1.6); c.lineTo(cx + er * 2.2, fy - er * 2.3); c.stroke(); c.restore();
    } else {
      eye(cx - ex, er); eye(cx + ex, er);
      for (const k of [-1, 1]) {
        c.save(); c.lineCap = 'round'; c.lineWidth = ow * 2.6; c.strokeStyle = INK;
        c.beginPath(); c.moveTo(cx + k * (ex + er * 1.5), fy - er * 2.1); c.lineTo(cx + k * (ex - er * 1.3), fy - er * 1.35); c.stroke(); c.restore();
      }
    }
    // frown + tooth
    const my = fy + ry * 0.42, mw = rx * 0.22 * fw;
    c.save(); c.lineCap = 'round'; c.lineWidth = ow * 1.6; c.strokeStyle = INK;
    c.beginPath(); c.moveTo(cx - mw, my + ry * 0.07); c.quadraticCurveTo(cx, my - ry * 0.12, cx + mw, my + ry * 0.07); c.stroke();
    c.beginPath(); c.moveTo(cx + mw * 0.1, my - ry * 0.02); c.lineTo(cx + mw * 0.45, my + ry * 0.0); c.lineTo(cx + mw * 0.3, my + ry * 0.1); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = ow * 0.6; c.stroke();
    c.restore();
  }
  c.restore();

  // dizzy stars when stomped
  if (sq > 0.05) {
    for (let i = 0; i < 3; i++) {
      const a = t * 8 + i * TWO_PI / 3;
      drawSparkle(cx + Math.cos(a) * rx * 1.1, y - ry * 0.9 + Math.sin(a) * ry * 0.3, s * 0.08, [255, 230, 90], 1 - sq * 0.3);
    }
  }
}

// The grumpy thought: a little sign above the monster.
function drawGrumpSign(x, y, s, label, alpha, cb) {
  if (!label || alpha <= 0.02) return;
  const fs = Math.max(10, s * 0.26);
  const w = measure(label.toUpperCase(), fs * 0.92, 700) + fs * 1.1, h = fs * 1.6;
  const c = C2(); c.save(); c.globalAlpha *= alpha;
  const bx = x - w / 2, by = y - h;
  roundRectPath(c, bx, by, w, h, h * 0.5);
  c.fillStyle = 'rgba(255,255,255,0.96)'; c.fill();
  c.lineWidth = Math.max(2, fs * 0.13); c.strokeStyle = rgba(NEON_INK); c.stroke();
  // little tail pointing at the monster
  c.beginPath(); c.moveTo(x - fs * 0.3, by + h - 1); c.lineTo(x, by + h + fs * 0.4); c.lineTo(x + fs * 0.3, by + h - 1);
  c.fillStyle = 'rgba(255,255,255,0.96)'; c.fill(); c.stroke();
  c.fillRect(x - fs * 0.27, by + h - fs * 0.18, fs * 0.54, fs * 0.2);
  drawText(label.toUpperCase(), x, by + h * 0.52, fs * 0.92, rgba(NEON_INK), { weight: 700 });
  c.restore();
}

/* ============================================================
   THEMES — Affie's outfit, the world, the monsters and the music
   for each theme. Add a theme by copying one block in THEMES.
   ============================================================ */

// ---------- Affie's outfits (Neon Pulse style: thick ink lines, gradients, glow) ----------
// g = { x, cy, rx, ry (head centre / half-size), by, bw, bh (body), s, t, ow, talking, beat }
const INKC = () => rgba(NEON_INK);
function neonFill(c, y0, y1, top, bot) { c.fillStyle = linearG(0, y0, 0, y1, [[0, top], [1, bot]]); }
// a helmet shell around the head with a visor window for the face
function helmetRing(g, top, bot, opts = {}) {
  const c = C2(); c.save();
  const oy = g.cy - g.ry * 0.06, ow2 = g.rx * 1.2, oh = g.ry * 1.24;
  const wy = g.cy + g.ry * 0.08, ww = g.rx * 0.88, wh = g.ry * 0.8;
  const outer = affieHeadPath(g.x, oy, ow2, oh), win = affieHeadPath(g.x, wy, ww, wh, false);
  // glass tint in the window
  win(c); c.beginPath(); affieHeadPath(g.x, wy, ww, wh)(c);
  c.fillStyle = 'rgba(160,240,255,0.10)'; c.fill();
  outer(c); win(c);
  neonFill(c, oy - oh, oy + oh, top, bot); c.fill('evenodd');
  if (opts.paint) { c.save(); outer(c); win(c); c.clip('evenodd'); opts.paint(c, oy, ow2, oh); c.restore(); }
  c.lineJoin = 'round'; c.lineWidth = g.ow; c.strokeStyle = INKC();
  outer(c); c.stroke();
  // navy visor rim
  affieHeadPath(g.x, wy, ww, wh)(c); c.lineWidth = g.ow * 2.4; c.strokeStyle = 'rgb(38,44,92)'; c.stroke();
  c.lineWidth = g.ow * 0.8; c.strokeStyle = INKC(); c.stroke();
  // glass sheen
  c.lineCap = 'round'; c.lineWidth = g.rx * 0.07; c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.beginPath(); c.arc(g.x - ww * 0.35, wy - wh * 0.25, ww * 0.45, PI * 1.05, PI * 1.4); c.stroke();
  c.restore();
  return { oy, ow: ow2, oh };
}
function earPads(g, col, h) {
  const c = C2(); c.save();
  for (const k of [-1, 1]) {
    const px = g.x + k * h.ow * 1.02, py = h.oy + h.oh * 0.05;
    roundRectPath(c, px - g.rx * 0.13, py - h.oh * 0.32, g.rx * 0.26, h.oh * 0.64, g.rx * 0.12);
    neonFill(c, py - h.oh * 0.3, py + h.oh * 0.3, rgba(lighten(col, 0.3)), rgba(shade(col, 0.8))); c.fill();
    c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
  }
  c.restore();
}
function neonCollar(g, col) {
  const c = C2(); c.save();
  const y = g.by - g.bh * 0.82;
  roundRectPath(c, g.x - g.bw * 0.95, y - g.bh * 0.22, g.bw * 1.9, g.bh * 0.44, g.bh * 0.22);
  neonFill(c, y - g.bh * 0.2, y + g.bh * 0.2, rgba(lighten(col, 0.4)), rgba(col)); c.fill();
  c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
  c.restore();
}

const OUTFITS = {
  space: {   // white astronaut helmet, orange ear pads + stripes (the reference look)
    sproutLift: 1.28,
    front(g) {
      neonCollar(g, [225, 232, 255]);
      const h = helmetRing(g, '#ffffff', '#c9d2f0', {
        paint(c, oy, w, hh) {
          c.fillStyle = '#ff8a2a';
          for (const k of [-1, 1]) c.fillRect(g.x + k * w * 0.42 - w * 0.06, oy - hh, w * 0.12, hh * 0.7);
        },
      });
      earPads(g, [255, 130, 40], h);
    },
  },
  racecar: {   // red racing helmet, white stripe, number badge
    sproutLift: 1.28,
    front(g) {
      neonCollar(g, [255, 210, 60]);
      const h = helmetRing(g, '#ff5a6e', '#c4123a', {
        paint(c, oy, w, hh) {
          c.fillStyle = '#ffffff'; c.fillRect(g.x - w * 0.11, oy - hh, w * 0.22, hh * 2);
          c.fillStyle = rgba(NEON_INK); c.fillRect(g.x - w * 0.03, oy - hh, w * 0.06, hh * 2);
        },
      });
      const c = C2(); c.save();
      for (const k of [-1, 1]) {
        const bx = g.x + k * h.ow * 1.0, byy = h.oy + h.oh * 0.1;
        c.beginPath(); c.arc(bx, byy, g.rx * 0.2, 0, TWO_PI);
        c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
        drawText('1', bx, byy + g.rx * 0.01, g.rx * 0.28, INKC(), { weight: 700 });
      }
      c.restore();
    },
  },
  flowers: {   // flower crown + a big daisy where the sprout would be
    noSprout: true,
    back(g) {
      const sway = Math.sin(g.t * 3) * g.s * 0.03 + g.beat * g.s * 0.02;
      strokeLine(g.x, g.cy - g.ry * 0.9, g.x + sway, g.cy - g.ry * 1.55, g.s * 0.035 + g.ow * 2, INKC());
      strokeLine(g.x, g.cy - g.ry * 0.9, g.x + sway, g.cy - g.ry * 1.55, g.s * 0.035, rgba(PAL.leaf.base));
      softGlow(g.x + sway, g.cy - g.ry * 1.6, g.s * 0.2, [255, 240, 140], 0.4 + g.beat * 0.3);
      drawFlowerHead(g.x + sway, g.cy - g.ry * 1.6, g.s * 0.12 * (1 + g.beat * 0.1), [255, 255, 255], g.t, true);
    },
    front(g) {
      const cols = [[255, 110, 180], [255, 210, 60], [160, 120, 255], [255, 150, 70], [80, 210, 255]];
      for (let i = 0; i < 5; i++) {
        const a = PI * (1.12 + i * 0.19);
        drawFlowerHead(g.x + Math.cos(a) * g.rx * 0.98, g.cy - g.ry * 0.1 + Math.sin(a) * g.ry * 0.98, g.s * 0.065, cols[i], g.t * 2 + i, false);
      }
    },
  },
  underwater: {   // yellow dive mask, orange snorkel, bubbles
    front(g) {
      const c = C2(); c.save();
      const my = g.cy + g.ry * 0.04;
      // strap
      roundRectPath(c, g.x - g.rx * 1.03, my - g.ry * 0.12, g.rx * 2.06, g.ry * 0.24, g.ry * 0.1);
      neonFill(c, my - g.ry * 0.1, my + g.ry * 0.1, '#4aa8ff', '#1b5fbf'); c.fill();
      c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      // mask frame + glass
      const mx = g.rx * 0.7, mh = g.ry * 0.34;
      roundRectPath(c, g.x - mx, my - mh, mx * 2, mh * 2, mh * 0.7);
      c.fillStyle = 'rgba(170,240,255,0.25)'; c.fill();
      c.lineWidth = g.ow * 2.8; c.strokeStyle = '#ffd23f'; c.stroke();
      c.lineWidth = g.ow * 0.9; c.strokeStyle = INKC(); c.stroke();
      c.lineCap = 'round'; c.lineWidth = g.rx * 0.05; c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.beginPath(); c.moveTo(g.x - mx * 0.75, my - mh * 0.45); c.lineTo(g.x - mx * 0.45, my - mh * 0.7); c.stroke();
      // snorkel
      const tx = g.x + g.rx * 1.12;
      c.beginPath(); c.moveTo(g.x + g.rx * 0.55, g.cy + g.ry * 0.62);
      c.quadraticCurveTo(tx + g.rx * 0.1, g.cy + g.ry * 0.62, tx, g.cy - g.ry * 1.15);
      c.lineWidth = g.rx * 0.16 + g.ow * 2; c.strokeStyle = INKC(); c.stroke();
      c.lineWidth = g.rx * 0.16; c.strokeStyle = '#ff7a3d'; c.stroke();
      for (let i = 0; i < 3; i++) {
        const ph = (g.t * 0.6 + i / 3) % 1;
        c.beginPath(); c.arc(tx + Math.sin(ph * 9) * g.rx * 0.1, g.cy - g.ry * 1.3 - ph * g.ry * 1.3, g.rx * (0.06 + ph * 0.07), 0, TWO_PI);
        c.lineWidth = g.ow * 0.8; c.strokeStyle = `rgba(180,250,255,${1 - ph})`; c.stroke();
      }
      c.restore();
    },
  },
  candy: {   // cupcake hat with a glowing cherry
    noSprout: true,
    front(g) {
      const c = C2(); c.save();
      const by = g.cy - g.ry * 0.72, w = g.rx * 1.0, hh = g.ry * 0.42;
      c.beginPath(); c.moveTo(g.x - w * 0.6, by); c.lineTo(g.x + w * 0.6, by); c.lineTo(g.x + w * 0.75, by - hh); c.lineTo(g.x - w * 0.75, by - hh); c.closePath();
      neonFill(c, by - hh, by, '#ffb0dc', '#ff5fae'); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = g.ow;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(g.x + i * w * 0.2, by); c.lineTo(g.x + i * w * 0.25, by - hh); c.stroke(); }
      c.restore();
      c.lineJoin = 'round'; c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      const fy = by - hh;
      for (const [dx, dy, r] of [[-0.45, 0, 0.3], [0.45, 0, 0.3], [0, -0.12, 0.38], [0, -0.45, 0.26]]) {
        c.beginPath(); c.arc(g.x + dx * w, fy + dy * g.ry, r * w, 0, TWO_PI);
        neonFill(c, fy - g.ry * 0.6, fy + g.ry * 0.2, '#ffffff', '#ffd6ef'); c.fill(); c.stroke();
      }
      const spr = ['#ff4d6d', '#4dc3ff', '#ffd23f', '#7cf08a'];
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8, px = g.x + Math.cos(a * 2.3) * w * 0.45, py = fy - g.ry * 0.12 + Math.sin(a * 1.7) * g.ry * 0.15;
        c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = spr[i % 4]; roundRectPath(c, -w * 0.06, -w * 0.02, w * 0.12, w * 0.04, w * 0.02); c.fill(); c.restore();
      }
      const chx = g.x + Math.sin(g.t * 3) * w * 0.05, chy = fy - g.ry * 0.75;
      strokeLine(chx, chy, chx + w * 0.15, chy - g.ry * 0.25, g.ow, INKC());
      softGlow(chx, chy, w * 0.4, [255, 60, 110], 0.4 + g.beat * 0.4);
      c.beginPath(); c.arc(chx, chy, w * 0.17, 0, TWO_PI);
      c.fillStyle = radialG(chx - w * 0.05, chy - w * 0.05, 0, chx, chy, w * 0.17, [[0, '#ff9aaa'], [1, '#d4102e']]); c.fill(); c.stroke();
      c.restore();
    },
  },
  snow: {   // blue beanie with a pompom + red scarf
    noSprout: true,
    back(g) {
      const c = C2(); c.save();
      const y = g.by - g.bh * 0.8, wv = Math.sin(g.t * 4) * g.rx * 0.08;
      roundRectPath(c, g.x + g.bw * 0.35, y, g.bw * 0.42, g.bh * 1.5 + wv, g.bw * 0.15);
      neonFill(c, y, y + g.bh * 1.5, '#ff6b7e', '#d81f45'); c.fill();
      c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      c.restore();
    },
    front(g) {
      const c = C2(); c.save();
      // scarf wrap
      const sy = g.by - g.bh * 0.82;
      roundRectPath(c, g.x - g.bw * 1.05, sy - g.bh * 0.28, g.bw * 2.1, g.bh * 0.56, g.bh * 0.26);
      neonFill(c, sy - g.bh * 0.28, sy + g.bh * 0.28, '#ff6b7e', '#d81f45'); c.fill();
      c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = g.ow * 1.2;
      for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(g.x + i * g.bw * 0.3, sy - g.bh); c.lineTo(g.x + i * g.bw * 0.3, sy + g.bh); c.stroke(); }
      c.restore(); c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      // beanie: the top of the head shape, cut off above the eyes
      const cut = g.cy - g.ry * 0.3;
      c.save(); c.beginPath(); c.rect(g.x - g.rx * 2, g.cy - g.ry * 3, g.rx * 4, cut - (g.cy - g.ry * 3)); c.clip();
      const hat = affieHeadPath(g.x, g.cy - g.ry * 0.04, g.rx * 1.05, g.ry * 1.06);
      hat(c); neonFill(c, g.cy - g.ry * 1.1, cut, '#6fb8ff', '#2a6cdf'); c.fill();
      c.save(); hat(c); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = g.ow * 1.5;
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(g.x + i * g.rx * 0.22, cut); c.lineTo(g.x + i * g.rx * 0.22, g.cy - g.ry * 1.2); c.stroke(); }
      c.restore();
      hat(c); c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      c.restore();
      roundRectPath(c, g.x - g.rx * 1.1, cut - g.ry * 0.2, g.rx * 2.2, g.ry * 0.3, g.ry * 0.14);
      neonFill(c, cut - g.ry * 0.2, cut + g.ry * 0.1, '#ffffff', '#cfe3ff'); c.fill();
      c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      const py = g.cy - g.ry * 1.12 - g.beat * g.ry * 0.05;
      softGlow(g.x, py, g.rx * 0.45, [170, 230, 255], 0.35);
      c.beginPath(); c.arc(g.x, py, g.rx * 0.22, 0, TWO_PI);
      neonFill(c, py - g.rx * 0.2, py + g.rx * 0.2, '#ffffff', '#d6e8ff'); c.fill(); c.stroke();
      c.restore();
    },
  },
  dragon: {   // purple dragon hood with horns + flapping wings
    noSprout: true,
    back(g) {
      const c = C2(); c.save();
      for (const k of [-1, 1]) {
        const flap = Math.sin(g.t * 5) * 0.2 + g.beat * 0.15;
        c.save(); c.translate(g.x + k * g.bw * 0.7, g.by - g.bh * 0.4); c.rotate(k * (-0.15 - flap));
        c.beginPath(); c.moveTo(0, 0);
        c.quadraticCurveTo(k * g.rx * 0.5, -g.ry * 0.9, k * g.rx * 1.25, -g.ry * 0.75);
        c.quadraticCurveTo(k * g.rx * 0.95, -g.ry * 0.35, k * g.rx * 1.05, -g.ry * 0.05);
        c.quadraticCurveTo(k * g.rx * 0.7, -g.ry * 0.05, k * g.rx * 0.65, g.ry * 0.25);
        c.quadraticCurveTo(k * g.rx * 0.4, g.ry * 0.05, 0, g.ry * 0.3); c.closePath();
        neonFill(c, -g.ry * 0.9, g.ry * 0.3, '#b68cff', '#6a2fe0'); c.fill();
        c.lineJoin = 'round'; c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
        c.restore();
      }
      c.restore();
    },
    front(g) {
      const c = C2(); c.save();
      helmetRing(g, '#b68cff', '#6a2fe0', {
        paint(c2, oy, w, hh) {   // belly-scale stripe down the middle + spikes
          c2.fillStyle = '#ff9a3c';
          for (let i = 0; i < 3; i++) {
            const sx = g.x, sy = oy - hh + hh * 0.05 + i * hh * 0.22;
            c2.beginPath(); c2.moveTo(sx - w * 0.09, sy + hh * 0.15); c2.lineTo(sx, sy - hh * 0.02); c2.lineTo(sx + w * 0.09, sy + hh * 0.15); c2.closePath(); c2.fill();
          }
        },
      });
      // horns
      for (const k of [-1, 1]) {
        const hx = g.x + k * g.rx * 0.6, hy = g.cy - g.ry * 1.12;
        c.beginPath(); c.moveTo(hx - k * g.rx * 0.22, hy + g.ry * 0.12);
        c.quadraticCurveTo(hx + k * g.rx * 0.05, hy - g.ry * 0.25, hx + k * g.rx * 0.38, hy - g.ry * 0.7);
        c.quadraticCurveTo(hx + k * g.rx * 0.2, hy - g.ry * 0.1, hx + k * g.rx * 0.2, hy + g.ry * 0.12); c.closePath();
        neonFill(c, hy - g.ry * 0.7, hy + g.ry * 0.1, '#fff6d8', '#f0c46a'); c.fill();
        c.lineJoin = 'round'; c.lineWidth = g.ow; c.strokeStyle = INKC(); c.stroke();
      }
      c.restore();
    },
  },
};

function drawFlowerHead(x, y, r, col, t, face) {
  const c = C2(); c.save(); c.translate(x, y); c.rotate(Math.sin(t) * 0.2);
  for (let i = 0; i < 7; i++) {
    c.save(); c.rotate(i * TWO_PI / 7);
    c.beginPath(); c.ellipse(0, -r * 0.78, r * 0.38, r * 0.55, 0, 0, TWO_PI);
    c.fillStyle = rgba(col); c.fill(); c.lineWidth = Math.max(1, r * 0.08); c.strokeStyle = rgba(NEON_INK); c.stroke();
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, r * 0.45, 0, TWO_PI);
  c.fillStyle = radialG(-r * 0.1, -r * 0.1, 0, 0, 0, r * 0.45, [[0, '#fff27a'], [1, '#f2a900']]); c.fill();
  c.lineWidth = Math.max(1, r * 0.08); c.strokeStyle = rgba(NEON_INK); c.stroke();
  if (face) cuteFace(0, 0, r * 0.5);
  c.restore();
}

// ---------- small reusable scenery pieces ----------
function sceneryPine(x, y, s, snow, t) {
  const c = C2(); c.save();
  c.fillStyle = '#6b4a2e'; c.fillRect(x - s * 0.04, y - s * 0.15, s * 0.08, s * 0.15);
  for (let i = 0; i < 3; i++) {
    const w = s * (0.32 - i * 0.07), yy = y - s * 0.12 - i * s * 0.22;
    c.beginPath(); c.moveTo(x - w, yy); c.lineTo(x, yy - s * 0.34); c.lineTo(x + w, yy); c.closePath();
    c.fillStyle = i % 2 ? '#2f9e6a' : '#23825a'; c.fill();
    c.lineWidth = Math.max(1, s * 0.015); c.strokeStyle = rgba(NEON_INK); c.stroke();
    if (snow) { c.beginPath(); c.moveTo(x - w * 0.45, yy - s * 0.2); c.lineTo(x, yy - s * 0.34); c.lineTo(x + w * 0.45, yy - s * 0.2); c.quadraticCurveTo(x, yy - s * 0.14, x - w * 0.45, yy - s * 0.2); c.fillStyle = '#ffffff'; c.fill(); }
  }
  c.restore();
}
function sceneryLollipop(x, y, s, t, col) {
  const c = C2(); c.save();
  strokeLine(x, y, x, y - s * 0.6, s * 0.05, '#ffffff');
  const cy = y - s * 0.75, r = s * 0.22;
  c.beginPath(); c.arc(x, cy, r, 0, TWO_PI); c.fillStyle = rgba(col); c.fill();
  c.save(); c.translate(x, cy); c.rotate(t * 1.5);
  c.beginPath(); for (let a = 0; a < 14; a += 0.2) { const rr = r * a / 14; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.lineWidth = r * 0.16; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke(); c.restore();
  c.beginPath(); c.arc(x, cy, r, 0, TWO_PI); c.lineWidth = Math.max(1, s * 0.02); c.strokeStyle = rgba(PAL.ink); c.stroke();
  c.restore();
}

// ---------- THEMES ----------
// sky: [top, horizon]  ground: [far, near]  lane: highway colour  edge: lane edge glow
// music: bpm, root (MIDI note), scale, lead/bass waves, drum style
const THEMES = [
  {
    id: 'space', name: 'Space', outfit: 'space',
    sky: ['#05021a', '#2a1660'], ground: ['#1b0f45', '#3a1f7a'], lane: [40, 30, 110], edge: [120, 220, 255], divider: [180, 150, 255],
    burst: [[120, 220, 255], [255, 120, 220], [255, 240, 140], [255, 255, 255]],
    monsters: [
      { name: 'asteroid', glow: [255, 80, 200], shape: 'rock', pal: { light: [214, 204, 236], base: [140, 126, 176], dark: [62, 50, 96] }, acc: ['craters'], eye: [255, 120, 80] },
      { name: 'alien goo', glow: [140, 255, 90], shape: 'blob', pal: { light: [200, 255, 170], base: [90, 210, 90], dark: [30, 110, 60] }, acc: ['antenna'], accCol: [255, 90, 160], eye: [180, 60, 220], oneEye: true },
    ],
    music: { bpm: 128, root: 45, scale: 'minor', lead: 'sawtooth', bass: 'sawtooth', drums: 'four', prog: [0, 5, 3, 4], bright: 0.7 },
    ambient(P, t, beat, scroll) {   // stars streaking out of the vanishing point
      const c = C2(), v = P.vp;
      c.save();
      for (let i = 0; i < 60; i++) {
        const a = (Math.sin(i * 91.7) * 0.5 + 0.5) * TWO_PI;
        const ph = ((t * 0.25 + scroll * 0.01 + i * 0.137) % 1);
        const d = Math.pow(ph, 2.2) * P.w * 1.3;
        const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d * 0.9;
        const len = d * 0.08;
        c.strokeStyle = `rgba(255,255,255,${0.2 + ph * 0.8})`; c.lineWidth = Math.max(1, ph * 3);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * len, y - Math.sin(a) * len); c.stroke();
      }
      // big ringed planet
      const px = P.x + P.w * 0.8, py = P.y + P.h * 0.12, pr = P.w * 0.13;
      c.beginPath(); c.arc(px, py, pr, 0, TWO_PI);
      c.fillStyle = radialG(px - pr * 0.4, py - pr * 0.4, 0, px, py, pr, [[0, '#ffb3e6'], [1, '#a03ad8']]); c.fill();
      c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.4, -0.3, 0, TWO_PI); c.lineWidth = pr * 0.12; c.strokeStyle = 'rgba(255,230,140,0.85)'; c.stroke();
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      const c = C2(); c.save();
      const fy = y - s * 0.5 + Math.sin(t * 1.5 + i) * s * 0.05;
      if (i % 3 === 0) {   // glowing crystal
        softGlow(x, fy, s * 0.4, [120, 220, 255], 0.3 + beat * 0.3);
        c.beginPath(); c.moveTo(x, fy - s * 0.3); c.lineTo(x + s * 0.12, fy); c.lineTo(x, fy + s * 0.18); c.lineTo(x - s * 0.12, fy); c.closePath();
        c.fillStyle = linearG(x - s * 0.1, fy - s * 0.3, x + s * 0.1, fy + s * 0.2, [[0, '#e0fbff'], [1, '#4fb6ff']]); c.fill();
        c.lineWidth = Math.max(1, s * 0.015); c.strokeStyle = rgba(PAL.ink); c.stroke();
      } else if (i % 3 === 1) {   // little planet
        const r = s * 0.17;
        c.beginPath(); c.arc(x, fy, r, 0, TWO_PI);
        c.fillStyle = radialG(x - r * 0.4, fy - r * 0.4, 0, x, fy, r, [[0, '#ffe08a'], [1, '#ff7a3d']]); c.fill();
        c.lineWidth = Math.max(1, s * 0.015); c.strokeStyle = rgba(PAL.ink); c.stroke();
      } else {   // satellite
        c.translate(x, fy); c.rotate(Math.sin(t + i) * 0.3);
        c.fillStyle = '#4f7cff'; c.fillRect(-s * 0.3, -s * 0.06, s * 0.18, s * 0.12); c.fillRect(s * 0.12, -s * 0.06, s * 0.18, s * 0.12);
        c.fillStyle = '#e8ecff'; c.fillRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.2);
        c.lineWidth = Math.max(1, s * 0.012); c.strokeStyle = rgba(PAL.ink); c.strokeRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.2);
      }
      c.restore();
    },
  },
  {
    id: 'racecar', name: 'Race Car', outfit: 'racecar',
    sky: ['#3aa0ff', '#bfe6ff'], ground: ['#3c9a3c', '#58c158'], lane: [60, 60, 72], edge: [255, 255, 255], divider: [255, 220, 60],
    burst: [[255, 60, 60], [255, 255, 255], [255, 210, 40], [40, 40, 40]],
    monsters: [
      { name: 'grumpy cone', glow: [255, 170, 60], shape: 'cone', pal: { light: [255, 190, 120], base: [255, 120, 30], dark: [170, 60, 10] }, acc: [], eye: [60, 140, 255] },
      { name: 'grumpy tire', glow: [255, 60, 90], shape: 'ring', pal: { light: [110, 110, 120], base: [50, 50, 58], dark: [15, 15, 20] }, acc: [], eye: [255, 80, 80] },
    ],
    music: { bpm: 150, root: 52, scale: 'major', lead: 'square', bass: 'square', drums: 'rock', prog: [0, 4, 5, 3], bright: 0.9 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      // sun + clouds
      const sx = P.x + P.w * 0.18, sy = P.y + P.h * 0.08;
      softGlow(sx, sy, P.w * 0.2, [255, 240, 150], 0.8);
      c.beginPath(); c.arc(sx, sy, P.w * 0.07, 0, TWO_PI); c.fillStyle = '#fff3a0'; c.fill();
      for (let i = 0; i < 3; i++) {
        const cx = P.x + ((i * 0.37 + t * 0.01) % 1) * P.w, cy = P.y + P.h * (0.07 + i * 0.05), r = P.w * 0.05;
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (const [dx, dy, k] of [[0, 0, 1], [1, 0.2, 0.8], [-1, 0.2, 0.8]]) { c.beginPath(); c.arc(cx + dx * r, cy + dy * r, r * k, 0, TWO_PI); c.fill(); }
      }
      // grandstand on the horizon
      const hy = P.vp.y;
      c.fillStyle = '#e8e8f0'; c.fillRect(P.x, hy - P.h * 0.03, P.w, P.h * 0.03);
      for (let i = 0; i < 30; i++) {
        const px = P.x + (i + 0.5) / 30 * P.w, bob = (i % 2 ? beat : 1 - beat) * P.h * 0.004;
        c.beginPath(); c.arc(px, hy - P.h * 0.035 - bob, P.w * 0.012, 0, TWO_PI); c.fillStyle = rgba(PAL.confetti[i % 5]); c.fill();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      const c = C2(); c.save();
      if (i % 2 === 0) {   // tire stack
        for (let k = 0; k < 3; k++) {
          const ty = y - s * 0.08 - k * s * 0.13;
          c.beginPath(); c.ellipse(x, ty, s * 0.16, s * 0.07, 0, 0, TWO_PI);
          c.fillStyle = k % 2 ? '#e8364f' : '#222'; c.fill(); c.lineWidth = Math.max(1, s * 0.015); c.strokeStyle = '#000'; c.stroke();
        }
      } else {   // checkered flag on a pole
        strokeLine(x, y, x, y - s * 0.8, Math.max(1, s * 0.03), '#ddd');
        const fw = s * 0.32, fh = s * 0.2, n = 4;
        for (let a = 0; a < n; a++) for (let b = 0; b < 3; b++) {
          const wv = Math.sin(t * 6 + a * 0.8) * s * 0.03;
          c.fillStyle = (a + b) % 2 ? '#111' : '#fff';
          c.fillRect(x + a * fw / n, y - s * 0.8 + b * fh / 3 + wv, fw / n + 0.5, fh / 3 + 0.5);
        }
      }
      c.restore();
    },
  },
  {
    id: 'flowers', name: 'Dancing Flowers', outfit: 'flowers',
    sky: ['#7fd3ff', '#fff0b3'], ground: ['#69c95b', '#8fe07a'], lane: [140, 90, 60], edge: [255, 255, 255], divider: [255, 230, 150],
    burst: [[255, 120, 170], [255, 210, 70], [150, 120, 255], [255, 255, 255]],
    monsters: [
      { name: 'grumpy weed', glow: [170, 255, 80], shape: 'spiky', pal: { light: [190, 240, 120], base: [110, 170, 60], dark: [50, 90, 30] }, acc: ['leaves'], eye: [200, 60, 60] },
      { name: 'rain cloud', glow: [120, 150, 255], shape: 'cloud', pal: { light: [200, 200, 230], base: [130, 130, 170], dark: [60, 60, 100] }, acc: [], eye: [80, 120, 255] },
    ],
    music: { bpm: 120, root: 53, scale: 'major', lead: 'triangle', bass: 'sawtooth', drums: 'disco', prog: [0, 5, 1, 4], bright: 0.6 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      const sx = P.x + P.w * 0.8, sy = P.y + P.h * 0.09, r = P.w * 0.09 * (1 + beat * 0.06);
      softGlow(sx, sy, r * 3, [255, 230, 120], 0.6);
      drawSunSymbol(sx, sy, r, [255, 200, 40], t, 1);
      for (let i = 0; i < 18; i++) {   // drifting petals
        const ph = (t * 0.07 + i * 0.173) % 1;
        const x = P.x + ((i * 0.31) % 1) * P.w + Math.sin(t + i) * P.w * 0.05, y = P.y + ph * P.h;
        c.save(); c.translate(x, y); c.rotate(t * 2 + i);
        c.beginPath(); c.ellipse(0, 0, P.w * 0.012, P.w * 0.007, 0, 0, TWO_PI); c.fillStyle = i % 2 ? 'rgba(255,150,190,0.8)' : 'rgba(255,255,255,0.8)'; c.fill();
        c.restore();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {   // flowers that dance to the beat
      const cols = [[255, 120, 170], [255, 210, 70], [150, 120, 255], [255, 150, 80], [90, 200, 255]];
      const sway = Math.sin(t * 4 + i) * s * 0.06 + (i % 2 ? beat : -beat) * s * 0.06;
      const c = C2(); c.save();
      c.lineCap = 'round'; c.lineWidth = Math.max(1, s * 0.05); c.strokeStyle = '#2f8a3a';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - sway, y - s * 0.4, x + sway, y - s * 0.7); c.stroke();
      c.beginPath(); c.ellipse(x - s * 0.08, y - s * 0.25, s * 0.1, s * 0.04, -0.6, 0, TWO_PI); c.fillStyle = '#4fbf55'; c.fill();
      c.restore();
      drawFlowerHead(x + sway, y - s * 0.72 - beat * s * 0.04, s * 0.17, cols[i % 5], t * 2 + i, true);
    },
  },
  {
    id: 'underwater', name: 'Underwater', outfit: 'underwater',
    sky: ['#0a3a7a', '#1d9bd1'], ground: ['#1a6aa8', '#e8d29a'], lane: [20, 80, 140], edge: [140, 255, 240], divider: [200, 255, 250],
    burst: [[140, 255, 240], [255, 140, 200], [255, 230, 120], [255, 255, 255]],
    monsters: [
      { name: 'grumpy pufferfish', glow: [255, 220, 60], shape: 'spiky', pal: { light: [255, 240, 150], base: [250, 200, 60], dark: [170, 110, 20] }, acc: ['spots'], eye: [40, 160, 255] },
      { name: 'grumpy jellyfish', glow: [255, 100, 230], shape: 'dome', pal: { light: [255, 200, 240], base: [230, 110, 200], dark: [130, 40, 120] }, acc: ['tentacles'], eye: [90, 60, 200] },
    ],
    music: { bpm: 116, root: 50, scale: 'dorian', lead: 'triangle', bass: 'sine', drums: 'break', prog: [0, 3, 0, 4], bright: 0.5 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      for (let i = 0; i < 5; i++) {   // light rays
        const x = P.x + (i + 0.5) / 5 * P.w + Math.sin(t * 0.5 + i) * P.w * 0.05;
        c.beginPath(); c.moveTo(x - P.w * 0.03, P.y); c.lineTo(x + P.w * 0.03, P.y); c.lineTo(x + P.w * 0.12, P.y + P.h * 0.7); c.lineTo(x - P.w * 0.02, P.y + P.h * 0.7); c.closePath();
        c.fillStyle = 'rgba(200,255,255,0.07)'; c.fill();
      }
      for (let i = 0; i < 26; i++) {   // bubbles
        const ph = (t * 0.12 + i * 0.137) % 1;
        const x = P.x + ((i * 0.293) % 1) * P.w + Math.sin(t * 2 + i) * P.w * 0.02, y = P.y + P.h * (1 - ph);
        const r = P.w * (0.006 + (i % 4) * 0.004);
        c.beginPath(); c.arc(x, y, r, 0, TWO_PI); c.lineWidth = Math.max(1, r * 0.25); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      const c = C2(); c.save();
      if (i % 2 === 0) {   // seaweed
        c.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          c.beginPath(); c.moveTo(x + k * s * 0.08, y);
          for (let j = 1; j <= 5; j++) c.lineTo(x + k * s * 0.08 + Math.sin(t * 2 + j * 0.8 + k) * s * 0.06 * j / 5, y - j * s * 0.15 * (1 - Math.abs(k) * 0.25));
          c.lineWidth = Math.max(1, s * 0.07); c.strokeStyle = '#1f8a5a'; c.stroke();
          c.lineWidth = Math.max(1, s * 0.035); c.strokeStyle = '#3fcf86'; c.stroke();
        }
      } else {   // coral
        c.lineCap = 'round'; c.lineWidth = Math.max(1, s * 0.07); c.strokeStyle = i % 4 === 1 ? '#ff6f91' : '#ffa53d';
        const br = (bx, by, a, len, d) => {
          const ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len;
          c.beginPath(); c.moveTo(bx, by); c.lineTo(ex, ey); c.stroke();
          if (d > 0) { br(ex, ey, a - 0.5, len * 0.7, d - 1); br(ex, ey, a + 0.5, len * 0.7, d - 1); }
        };
        br(x, y, -PI / 2 + beat * 0.05, s * 0.25, 2);
      }
      c.restore();
    },
  },
  {
    id: 'candy', name: 'Candy Land', outfit: 'candy',
    sky: ['#ff9ed8', '#ffe3f3'], ground: ['#ffd1ea', '#fff5fb'], lane: [255, 120, 180], edge: [255, 255, 255], divider: [255, 255, 255],
    burst: [[255, 80, 140], [80, 200, 255], [255, 220, 60], [140, 240, 140], [255, 255, 255]],
    monsters: [
      { name: 'sour lemon drop', glow: [255, 240, 80], shape: 'lemon', pal: { light: [255, 255, 180], base: [250, 225, 60], dark: [170, 140, 20] }, acc: ['sugar'], eye: [60, 180, 80] },
      { name: 'grumpy gumdrop', glow: [90, 255, 150], shape: 'dome', pal: { light: [200, 255, 200], base: [90, 215, 110], dark: [30, 120, 60] }, acc: ['sugar'], eye: [220, 60, 140] },
    ],
    music: { bpm: 140, root: 55, scale: 'major', lead: 'square', bass: 'triangle', drums: 'four', prog: [0, 3, 4, 0], bright: 0.85 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      for (let i = 0; i < 3; i++) {   // cotton candy clouds
        const cx = P.x + ((i * 0.41 + t * 0.008) % 1.2 - 0.1) * P.w, cy = P.y + P.h * (0.06 + i * 0.06), r = P.w * 0.06;
        c.fillStyle = i % 2 ? 'rgba(180,220,255,0.9)' : 'rgba(255,200,235,0.95)';
        for (const [dx, dy, k] of [[0, 0, 1], [1, 0.2, 0.8], [-1, 0.2, 0.8], [0.5, -0.4, 0.7]]) { c.beginPath(); c.arc(cx + dx * r, cy + dy * r, r * k, 0, TWO_PI); c.fill(); }
      }
      const cols = ['#ff4d6d', '#4dc3ff', '#ffd23f', '#7cf08a', '#b07cff'];
      for (let i = 0; i < 36; i++) {   // falling sprinkles
        const ph = (t * 0.1 + i * 0.0731) % 1;
        const x = P.x + ((i * 0.377) % 1) * P.w, y = P.y + ph * P.h * 0.8;
        c.save(); c.translate(x, y); c.rotate(i + t * 2); c.fillStyle = cols[i % 5]; c.fillRect(-P.w * 0.008, -P.w * 0.0025, P.w * 0.016, P.w * 0.005); c.restore();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      const cols = [[255, 80, 140], [80, 200, 255], [180, 120, 255], [255, 170, 60]];
      if (i % 3 === 2) {   // candy cane
        const c = C2(); c.save(); c.lineCap = 'round';
        const path = () => { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * 0.6); c.arc(x + s * 0.12, y - s * 0.6, s * 0.12, PI, 0); };
        path(); c.lineWidth = s * 0.08; c.strokeStyle = '#fff'; c.stroke();
        c.setLineDash([s * 0.06, s * 0.06]); path(); c.strokeStyle = '#e8364f'; c.stroke();
        c.restore();
      } else sceneryLollipop(x, y - beat * s * 0.03, s, t + i, cols[i % 4]);
    },
  },
  {
    id: 'snow', name: 'Snow & Ice City', outfit: 'snow',
    sky: ['#0b1a4a', '#4a6fd8'], ground: ['#cfe6ff', '#ffffff'], lane: [110, 170, 230], edge: [200, 245, 255], divider: [255, 255, 255],
    burst: [[200, 245, 255], [140, 200, 255], [255, 255, 255], [180, 160, 255]],
    monsters: [
      { name: 'grumpy snowball', glow: [140, 220, 255], shape: 'blob', pal: { light: [255, 255, 255], base: [220, 235, 250], dark: [120, 150, 190] }, acc: ['frost'], eye: [60, 120, 220] },
      { name: 'grumpy ice cube', glow: [90, 200, 255], shape: 'cube', pal: { light: [230, 250, 255], base: [140, 210, 245], dark: [50, 120, 180] }, acc: ['icicles'], eye: [90, 60, 200] },
    ],
    music: { bpm: 132, root: 50, scale: 'major', lead: 'triangle', bass: 'sawtooth', drums: 'sleigh', prog: [0, 4, 5, 3], bright: 0.7 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      for (let k = 0; k < 3; k++) {   // aurora ribbons
        c.beginPath();
        for (let i = 0; i <= 20; i++) {
          const x = P.x + i / 20 * P.w, y = P.y + P.h * (0.08 + k * 0.035) + Math.sin(t * 0.8 + i * 0.5 + k) * P.h * 0.02;
          i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.lineWidth = P.h * 0.025; c.strokeStyle = ['rgba(120,255,200,0.25)', 'rgba(140,180,255,0.22)', 'rgba(220,140,255,0.2)'][k]; c.stroke();
      }
      // ice city skyline on the horizon
      const hy = P.vp.y;
      for (let i = 0; i < 9; i++) {
        const bw = P.w * 0.09, bh = P.h * (0.05 + ((i * 37) % 5) * 0.015), bx = P.x + i * P.w / 9;
        c.fillStyle = 'rgba(170,215,255,0.85)'; c.fillRect(bx, hy - bh, bw * 0.85, bh);
        c.fillStyle = `rgba(255,240,160,${0.5 + 0.5 * beat})`;
        for (let wy = hy - bh + bh * 0.15; wy < hy - bh * 0.1; wy += bh * 0.2) c.fillRect(bx + bw * 0.2, wy, bw * 0.15, bh * 0.08), c.fillRect(bx + bw * 0.5, wy, bw * 0.15, bh * 0.08);
      }
      for (let i = 0; i < 40; i++) {   // snowflakes
        const ph = (t * 0.08 + i * 0.0517) % 1;
        const x = P.x + ((i * 0.317) % 1) * P.w + Math.sin(t + i) * P.w * 0.03, y = P.y + ph * P.h;
        c.beginPath(); c.arc(x, y, P.w * (0.003 + (i % 3) * 0.002), 0, TWO_PI); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      if (i % 2 === 0) sceneryPine(x, y, s, true, t);
      else {   // lamppost
        const c = C2(); c.save();
        strokeLine(x, y, x, y - s * 0.75, Math.max(1, s * 0.04), '#3a4a7a');
        softGlow(x, y - s * 0.8, s * 0.3, [255, 230, 150], 0.4 + beat * 0.3);
        c.beginPath(); c.arc(x, y - s * 0.8, s * 0.07, 0, TWO_PI); c.fillStyle = '#fff3b0'; c.fill();
        c.restore();
      }
    },
  },
  {
    id: 'dragon', name: 'Dragon Castle', outfit: 'dragon',
    sky: ['#2a0b3a', '#ff7a4d'], ground: ['#4a3a5a', '#6a5a6a'], lane: [90, 70, 100], edge: [255, 200, 90], divider: [255, 160, 80],
    burst: [[255, 200, 90], [255, 100, 60], [200, 120, 255], [255, 255, 255]],
    monsters: [
      { name: 'grumpy rock golem', glow: [255, 120, 40], shape: 'cube', pal: { light: [200, 190, 210], base: [130, 120, 145], dark: [60, 52, 72] }, acc: ['bricks', 'horns'], eye: [255, 140, 40] },
      { name: 'grumpy bat', glow: [190, 100, 255], shape: 'blob', pal: { light: [190, 150, 255], base: [110, 70, 190], dark: [50, 25, 100] }, acc: ['wings'], eye: [255, 220, 60] },
    ],
    music: { bpm: 136, root: 50, scale: 'minor', lead: 'sawtooth', bass: 'sawtooth', drums: 'rock', prog: [0, 5, 6, 4], bright: 0.75 },
    ambient(P, t, beat, scroll) {
      const c = C2(); c.save();
      const mx = P.x + P.w * 0.22, my = P.y + P.h * 0.1, mr = P.w * 0.08;
      softGlow(mx, my, mr * 3, [255, 230, 200], 0.4);
      c.beginPath(); c.arc(mx, my, mr, 0, TWO_PI); c.fillStyle = '#fff1d6'; c.fill();
      // castle on the horizon
      const hy = P.vp.y, cx = P.x + P.w * 0.5;
      c.fillStyle = '#3a1f4a';
      c.fillRect(cx - P.w * 0.25, hy - P.h * 0.07, P.w * 0.5, P.h * 0.07);
      for (const k of [-0.25, -0.08, 0.08, 0.21]) {
        c.fillRect(cx + k * P.w, hy - P.h * 0.13, P.w * 0.06, P.h * 0.13);
        c.beginPath(); c.moveTo(cx + k * P.w - P.w * 0.01, hy - P.h * 0.13); c.lineTo(cx + k * P.w + P.w * 0.03, hy - P.h * 0.18); c.lineTo(cx + k * P.w + P.w * 0.07, hy - P.h * 0.13); c.fill();
      }
      c.fillStyle = `rgba(255,200,90,${0.6 + beat * 0.4})`;
      for (const k of [-0.23, -0.06, 0.1, 0.23]) c.fillRect(cx + k * P.w, hy - P.h * 0.1, P.w * 0.015, P.h * 0.02);
      // a friendly dragon flying past
      const dx = P.x + ((t * 0.05) % 1.4 - 0.2) * P.w, dy = P.y + P.h * 0.18 + Math.sin(t * 2) * P.h * 0.01;
      c.fillStyle = '#5a2a6a';
      c.beginPath(); c.ellipse(dx, dy, P.w * 0.04, P.w * 0.015, 0, 0, TWO_PI); c.fill();
      const fl = Math.sin(t * 8) * P.w * 0.025;
      c.beginPath(); c.moveTo(dx - P.w * 0.01, dy); c.lineTo(dx - P.w * 0.03, dy - P.w * 0.02 - fl); c.lineTo(dx + P.w * 0.02, dy); c.fill();
      for (let i = 0; i < 20; i++) {   // embers
        const ph = (t * 0.1 + i * 0.137) % 1;
        const x = P.x + ((i * 0.297) % 1) * P.w + Math.sin(t * 2 + i) * P.w * 0.02, y = P.y + P.h * (1 - ph);
        c.beginPath(); c.arc(x, y, P.w * 0.004, 0, TWO_PI); c.fillStyle = `rgba(255,${150 + (i % 3) * 30},60,${1 - ph})`; c.fill();
      }
      c.restore();
    },
    scenery(x, y, s, i, t, beat) {
      const c = C2(); c.save();
      if (i % 2 === 0) {   // tower with banner
        c.fillStyle = '#7a6a8a'; c.fillRect(x - s * 0.12, y - s * 0.7, s * 0.24, s * 0.7);
        for (let k = 0; k < 3; k++) c.fillRect(x - s * 0.14 + k * s * 0.1, y - s * 0.78, s * 0.07, s * 0.08);
        c.lineWidth = Math.max(1, s * 0.015); c.strokeStyle = rgba(PAL.ink); c.strokeRect(x - s * 0.12, y - s * 0.7, s * 0.24, s * 0.7);
        const wv = Math.sin(t * 5 + i) * s * 0.03;
        c.beginPath(); c.moveTo(x - s * 0.08, y - s * 0.6); c.lineTo(x + s * 0.08, y - s * 0.6); c.lineTo(x + s * 0.08 + wv, y - s * 0.35); c.lineTo(x, y - s * 0.4); c.lineTo(x - s * 0.08 + wv, y - s * 0.35); c.closePath();
        c.fillStyle = i % 4 ? '#c4203f' : '#2a6aff'; c.fill(); c.stroke();
      } else {   // torch
        strokeLine(x, y, x, y - s * 0.5, Math.max(1, s * 0.05), '#6b4a2e');
        const fy = y - s * 0.55, fl = 1 + Math.sin(t * 15 + i) * 0.15 + beat * 0.2;
        softGlow(x, fy, s * 0.35, [255, 160, 60], 0.5);
        c.beginPath(); c.moveTo(x - s * 0.07, fy); c.quadraticCurveTo(x, fy - s * 0.25 * fl, x + s * 0.07, fy); c.quadraticCurveTo(x, fy + s * 0.06, x - s * 0.07, fy);
        c.fillStyle = '#ffb03a'; c.fill();
      }
      c.restore();
    },
  },
];
function themeById(id) { return THEMES.find(t => t.id === id) || THEMES[0]; }
/* ============================================================
   THEME CONTENT — each world has its own power sentences and
   its own challenge twist. Nothing here can make you lose.
   twist kinds:
     shower  - a burst of extra monsters
     turbo   - monsters zoom in faster for a few bars
     pose    - a pose break (pose: 'wide' | 'fist' | 'hips') for bonus points
     wobble  - monsters sway side to side, then settle into their lane
     double  - twice as many treats, one after another (still one stone at a time)
     slide   - monsters start in one lane and slide into another
   ============================================================ */
const THEME_CONTENT = {
  space: {
    affirmations: [['I am', 'a shining', 'star'], ['I can', 'reach for', 'the stars'], ['I am', 'brave', 'and bold'], ['My ideas', 'are out of', 'this world']],
    team: [['We are', 'shining', 'stars'], ['We can', 'reach for', 'the stars'], ['Together', 'we can', 'fly high']],
    twist: { kind: 'shower', name: 'METEOR SHOWER!', line: 'Meteor shower! Stomp stomp stomp!', col: [255, 90, 210] },
  },
  racecar: {
    affirmations: [['I keep', 'going', 'strong'], ['I never', 'give', 'up'], ['I can', 'go the', 'distance'], ['I am', 'ready', 'to go']],
    team: [['We are', 'a winning', 'team'], ['We keep', 'going', 'together'], ['We never', 'give', 'up']],
    twist: { kind: 'turbo', name: 'TURBO BOOST!', line: 'Turbo boost! Here they come!', col: [255, 200, 40] },
  },
  flowers: {
    affirmations: [['I grow', 'a little', 'every day'], ['I am', 'kind to', 'others'], ['I can', 'bloom', 'and shine'], ['I am', 'loved']],
    team: [['We grow', 'together'], ['We are', 'kind to', 'each other'], ['We help', 'each other', 'bloom']],
    twist: { kind: 'pose', pose: 'fist', name: 'REACH FOR THE SUN!', line: 'Reach up to the sun! Fist to the sky!', col: [255, 220, 60] },
  },
  underwater: {
    affirmations: [['I can', 'stay calm', 'and breathe'], ['I am', 'one of', 'a kind'], ['I can', 'go with', 'the flow'], ['I can', 'make a', 'big splash']],
    team: [['We swim', 'together'], ['We stay', 'calm and', 'brave'], ['We make', 'a big', 'splash']],
    twist: { kind: 'wobble', name: 'WAVY CURRENTS!', line: 'Wavy currents! Watch where they land!', col: [80, 220, 255] },
  },
  candy: {
    affirmations: [['I am', 'sweet', 'and kind'], ['I share', 'my', 'smiles'], ['I make', 'today', 'sweet'], ['I am', 'a good', 'friend']],
    team: [['We are', 'sweet', 'friends'], ['We share', 'and', 'take turns'], ['We make', 'each other', 'smile']],
    twist: { kind: 'double', name: 'DOUBLE TREATS!', line: 'Double treats! Twice the stomps!', col: [255, 120, 200] },
  },
  snow: {
    affirmations: [['I am', 'cool', 'and calm'], ['I can', 'keep', 'trying'], ['I am', 'special like', 'a snowflake'], ['I warm', 'hearts with', 'kindness']],
    team: [['We are', 'cool', 'and calm'], ['We keep', 'each other', 'warm'], ['We are', 'all', 'special']],
    twist: { kind: 'slide', name: 'SLIPPERY ICE!', line: 'Slippery ice! Watch them slide!', col: [140, 220, 255] },
  },
  dragon: {
    affirmations: [['I am', 'brave like', 'a dragon'], ['I am', 'strong', 'inside'], ['I can', 'face', 'my fears'], ['I am', 'the hero of', 'my story']],
    team: [['We are', 'brave', 'dragons'], ['We face', 'fears', 'together'], ['We are', 'strong', 'together']],
    twist: { kind: 'pose', pose: 'wide', name: 'SPREAD YOUR WINGS!', line: 'Spread your dragon wings! Arms out wide!', col: [190, 110, 255] },
  },
};
for (const th of THEMES) Object.assign(th, THEME_CONTENT[th.id] || {});

/* ============================================================
   ICONS — picture labels so pre-readers can use every menu
   ============================================================ */
function iconOutline(c, w) { c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = rgba(PAL.ink); c.stroke(); }

function drawStarShape(x, y, r, fill, ow, rot = 0) {
  const c = C2(); c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.48 : r; i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = fill; c.fill(); if (ow) iconOutline(c, ow);
  c.restore();
}
function drawStarsRow(x, y, r, n, total = 3, t = 0, popU = null) {
  for (let i = 0; i < total; i++) {
    const on = i < n;
    let k = 1;
    if (popU) { const u = popU[i]; if (u === undefined || u < 0) k = on ? 0 : 1; else k = on ? easeOutBack(u) : 1; }
    const xx = x + (i - (total - 1) / 2) * r * 2.3, yy = y - (i === 1 ? r * 0.35 : 0);
    if (on) softGlow(xx, yy, r * 2 * k, [255, 220, 80], 0.4);
    drawStarShape(xx, yy, r * k * (on ? 1 + Math.sin(t * 4 + i) * 0.04 : 1), on ? '#ffd23f' : 'rgba(255,255,255,0.25)', r * 0.14, Math.sin(t * 2 + i) * 0.08);
  }
}

function drawSnail(x, y, s, t) {
  const c = C2(); c.save();
  const ow = Math.max(1.5, s * 0.04);
  c.beginPath(); c.ellipse(x, y + s * 0.18, s * 0.5, s * 0.14, 0, 0, TWO_PI);
  c.fillStyle = '#9be36b'; c.fill(); iconOutline(c, ow);
  for (const k of [0.32, 0.42]) strokeLine(x + s * k, y + s * 0.08, x + s * (k + 0.06), y - s * 0.22, ow, rgba(PAL.ink));
  for (const k of [0.38, 0.48]) { c.beginPath(); c.arc(x + s * k, y - s * 0.24, s * 0.05, 0, TWO_PI); c.fillStyle = rgba(PAL.ink); c.fill(); }
  c.beginPath(); c.arc(x - s * 0.08, y - s * 0.02, s * 0.3, 0, TWO_PI); c.fillStyle = '#ff9f43'; c.fill(); iconOutline(c, ow);
  c.beginPath(); for (let a = 0; a < 12; a += 0.2) { const r = s * 0.25 * a / 12; c.lineTo(x - s * 0.08 + Math.cos(a + t) * r, y - s * 0.02 + Math.sin(a + t) * r); }
  c.lineWidth = ow * 0.8; c.strokeStyle = rgba(PAL.ink); c.stroke();
  c.restore();
}
function drawBunny(x, y, s, t) {
  const c = C2(); c.save();
  const ow = Math.max(1.5, s * 0.04), hop = Math.abs(Math.sin(t * 5)) * s * 0.08;
  y -= hop;
  for (const k of [-1, 1]) {
    c.beginPath(); c.ellipse(x + k * s * 0.12, y - s * 0.42, s * 0.08, s * 0.24, k * 0.15, 0, TWO_PI);
    c.fillStyle = '#ffffff'; c.fill(); iconOutline(c, ow);
    c.beginPath(); c.ellipse(x + k * s * 0.12, y - s * 0.42, s * 0.035, s * 0.15, k * 0.15, 0, TWO_PI); c.fillStyle = '#ffb3cc'; c.fill();
  }
  c.beginPath(); c.arc(x, y - s * 0.05, s * 0.25, 0, TWO_PI); c.fillStyle = '#ffffff'; c.fill(); iconOutline(c, ow);
  cuteFace(x, y - s * 0.04, s * 0.28);
  c.beginPath(); c.arc(x, y + s * 0.02, s * 0.03, 0, TWO_PI); c.fillStyle = '#ff7aa8'; c.fill();
  c.restore();
}
function drawCheetah(x, y, s, t) {
  const c = C2(); c.save();
  const ow = Math.max(1.5, s * 0.04), run = Math.sin(t * 12);
  // speed lines
  for (let i = 0; i < 3; i++) strokeLine(x - s * (0.6 + i * 0.05), y - s * 0.1 + i * s * 0.1, x - s * (0.85 + i * 0.05), y - s * 0.1 + i * s * 0.1, ow, 'rgba(255,255,255,0.8)');
  // legs
  for (const k of [-1, 1]) strokeLine(x + k * s * 0.22, y + s * 0.05, x + k * s * 0.22 + run * k * s * 0.12, y + s * 0.3, s * 0.07, '#e0a030');
  c.beginPath(); c.ellipse(x, y, s * 0.36, s * 0.17, 0, 0, TWO_PI); c.fillStyle = '#ffc94a'; c.fill(); iconOutline(c, ow);
  c.fillStyle = rgba(PAL.ink);
  for (const [dx, dy] of [[-0.15, -0.05], [0, 0.05], [0.12, -0.06], [-0.25, 0.04], [0.05, -0.1]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, s * 0.025, 0, TWO_PI); c.fill(); }
  c.beginPath(); c.arc(x + s * 0.4, y - s * 0.12, s * 0.15, 0, TWO_PI); c.fillStyle = '#ffc94a'; c.fill(); iconOutline(c, ow);
  for (const k of [-1, 1]) { c.beginPath(); c.arc(x + s * 0.4 + k * s * 0.08, y - s * 0.26, s * 0.04, 0, TWO_PI); c.fillStyle = '#ffc94a'; c.fill(); iconOutline(c, ow * 0.7); }
  cuteFace(x + s * 0.42, y - s * 0.11, s * 0.17);
  c.beginPath(); c.moveTo(x - s * 0.34, y - s * 0.03); c.quadraticCurveTo(x - s * 0.55, y - s * 0.1 + run * s * 0.05, x - s * 0.6, y - s * 0.3); iconOutline(c, s * 0.05);
  c.restore();
}
const DIFF_ICON = { easy: drawSnail, medium: drawBunny, hard: drawCheetah };
const DIFF_COL = { easy: [80, 200, 110], medium: [255, 200, 50], hard: [255, 90, 90] };
const DIFF_STARS = { easy: 1, medium: 2, hard: 3 };

function drawPlayIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.25, y - s * 0.32); c.lineTo(x + s * 0.35, y); c.lineTo(x - s * 0.25, y + s * 0.32); c.closePath();
  c.fillStyle = '#7cf08a'; c.fill(); iconOutline(c, s * 0.06); c.restore();
}
function drawGearIcon(x, y, s, t = 0) {
  const c = C2(); c.save(); c.translate(x, y); c.rotate(t * 0.5);
  c.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * TWO_PI, r = i % 2 ? s * 0.28 : s * 0.38; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = '#b8c3e8'; c.fill(); iconOutline(c, s * 0.05);
  c.beginPath(); c.arc(0, 0, s * 0.12, 0, TWO_PI); c.fillStyle = '#5a4a8a'; c.fill(); iconOutline(c, s * 0.05);
  c.restore();
}
function drawTrophyIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.28, y - s * 0.35); c.lineTo(x + s * 0.28, y - s * 0.35); c.quadraticCurveTo(x + s * 0.28, y + s * 0.05, x, y + s * 0.08); c.quadraticCurveTo(x - s * 0.28, y + s * 0.05, x - s * 0.28, y - s * 0.35);
  c.fillStyle = '#ffd23f'; c.fill(); iconOutline(c, s * 0.05);
  for (const k of [-1, 1]) { c.beginPath(); c.arc(x + k * s * 0.3, y - s * 0.2, s * 0.1, k > 0 ? -PI / 2 : PI / 2, k > 0 ? PI / 2 : PI * 1.5); iconOutline(c, s * 0.05); }
  c.fillStyle = '#ffd23f'; c.fillRect(x - s * 0.05, y + s * 0.08, s * 0.1, s * 0.15);
  roundRectPath(c, x - s * 0.2, y + s * 0.22, s * 0.4, s * 0.12, s * 0.03); c.fillStyle = '#c98a00'; c.fill(); iconOutline(c, s * 0.05);
  drawStarShape(x, y - s * 0.17, s * 0.1, '#fff', 0);
  c.restore();
}
function drawPaletteIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.ellipse(x, y, s * 0.4, s * 0.32, -0.2, 0, TWO_PI); c.fillStyle = '#f5deb3'; c.fill(); iconOutline(c, s * 0.05);
  const cols = ['#ff4d6d', '#4dc3ff', '#ffd23f', '#7cf08a', '#b07cff'];
  cols.forEach((col, i) => { const a = -2.6 + i * 0.9; c.beginPath(); c.arc(x + Math.cos(a) * s * 0.24, y + Math.sin(a) * s * 0.18, s * 0.07, 0, TWO_PI); c.fillStyle = col; c.fill(); });
  c.beginPath(); c.arc(x + s * 0.15, y + s * 0.12, s * 0.06, 0, TWO_PI); c.fillStyle = '#ffffff'; c.fill();
  c.restore();
}
function drawLearnIcon(x, y, s, t) {   // Affie in a graduation cap
  drawAffie(x, y + s * 0.38, s * 0.7, { t, talking: false, look: { x: 0, y: 0.2 } });
  const c = C2(); c.save();
  const cy = y - s * 0.12;
  c.beginPath(); c.moveTo(x - s * 0.3, cy); c.lineTo(x, cy - s * 0.12); c.lineTo(x + s * 0.3, cy); c.lineTo(x, cy + s * 0.12); c.closePath();
  c.fillStyle = '#2a2050'; c.fill(); iconOutline(c, s * 0.03);
  strokeLine(x + s * 0.2, cy + s * 0.02, x + s * 0.24, cy + s * 0.2, s * 0.025, '#ffd23f');
  c.restore();
}
function drawBackIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.35, y); c.lineTo(x - s * 0.05, y - s * 0.28); c.lineTo(x - s * 0.05, y - s * 0.12); c.lineTo(x + s * 0.32, y - s * 0.12);
  c.lineTo(x + s * 0.32, y + s * 0.12); c.lineTo(x - s * 0.05, y + s * 0.12); c.lineTo(x - s * 0.05, y + s * 0.28); c.closePath();
  c.fillStyle = '#ffb3cc'; c.fill(); iconOutline(c, s * 0.05); c.restore();
}
function drawSpeakerIcon(x, y, s, level, col = '#7cdcff') {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.35, y - s * 0.12); c.lineTo(x - s * 0.18, y - s * 0.12); c.lineTo(x, y - s * 0.3); c.lineTo(x, y + s * 0.3); c.lineTo(x - s * 0.18, y + s * 0.12); c.lineTo(x - s * 0.35, y + s * 0.12); c.closePath();
  c.fillStyle = col; c.fill(); iconOutline(c, s * 0.05);
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.arc(x + s * 0.02, y, s * (0.14 + i * 0.1), -0.7, 0.7);
    c.lineWidth = s * 0.05; c.lineCap = 'round'; c.strokeStyle = i < Math.round(level * 3) ? rgba(PAL.ink) : 'rgba(45,30,80,0.2)'; c.stroke();
  }
  if (level <= 0) strokeLine(x + s * 0.08, y - s * 0.15, x + s * 0.35, y + s * 0.15, s * 0.06, '#ff4d6d');
  c.restore();
}
function drawMusicIcon(x, y, s) {
  const c = C2(); c.save();
  strokeLine(x - s * 0.12, y + s * 0.2, x - s * 0.12, y - s * 0.28, s * 0.06, rgba(PAL.ink));
  strokeLine(x + s * 0.2, y + s * 0.12, x + s * 0.2, y - s * 0.36, s * 0.06, rgba(PAL.ink));
  c.beginPath(); c.moveTo(x - s * 0.12, y - s * 0.28); c.lineTo(x + s * 0.2, y - s * 0.36); c.lineTo(x + s * 0.2, y - s * 0.24); c.lineTo(x - s * 0.12, y - s * 0.16); c.closePath(); c.fillStyle = rgba(PAL.ink); c.fill();
  for (const [dx, dy] of [[-0.2, 0.2], [0.12, 0.12]]) { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, s * 0.1, s * 0.075, -0.4, 0, TWO_PI); c.fillStyle = '#b07cff'; c.fill(); iconOutline(c, s * 0.04); }
  c.restore();
}
function drawMouthIcon(x, y, s, on) {   // voice cues
  const c = C2(); c.save();
  c.beginPath(); c.arc(x - s * 0.08, y, s * 0.3, 0, TWO_PI); c.fillStyle = '#ffe0b3'; c.fill(); iconOutline(c, s * 0.05);
  c.beginPath(); c.ellipse(x + s * 0.02, y + s * 0.08, s * 0.1, s * 0.07, 0, 0, TWO_PI); c.fillStyle = '#5a1530'; c.fill();
  c.beginPath(); c.arc(x - s * 0.15, y - s * 0.06, s * 0.03, 0, TWO_PI); c.fillStyle = rgba(PAL.ink); c.fill();
  if (on) for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(x + s * 0.18, y + s * 0.05, s * (0.12 + i * 0.1), -0.6, 0.6); c.lineWidth = s * 0.04; c.strokeStyle = rgba(PAL.ink); c.stroke(); }
  c.restore();
}
function drawEyeIcon(x, y, s, on) {   // colorblind mode
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.38, y); c.quadraticCurveTo(x, y - s * 0.38, x + s * 0.38, y); c.quadraticCurveTo(x, y + s * 0.38, x - s * 0.38, y);
  c.fillStyle = '#fff'; c.fill(); iconOutline(c, s * 0.05);
  c.save(); c.beginPath(); c.arc(x, y, s * 0.15, 0, TWO_PI); c.clip();
  const cols = ['#0072b2', '#e69f00', '#009e73', '#cc79a7'];
  cols.forEach((col, i) => { c.beginPath(); c.moveTo(x, y); c.arc(x, y, s * 0.16, i * PI / 2, (i + 1) * PI / 2); c.fillStyle = col; c.fill(); });
  c.restore();
  c.beginPath(); c.arc(x, y, s * 0.05, 0, TWO_PI); c.fillStyle = '#111'; c.fill();
  c.restore();
}
function drawFloorIcon(x, y, s, on) {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.4, y + s * 0.3); c.lineTo(x + s * 0.4, y + s * 0.3); c.lineTo(x + s * 0.22, y); c.lineTo(x - s * 0.22, y); c.closePath();
  c.fillStyle = on ? '#7cf08a' : '#b8c3e8'; c.fill(); iconOutline(c, s * 0.04);
  for (const k of [-0.18, 0, 0.18]) { c.beginPath(); c.ellipse(x + k * s * 1.2, y + s * 0.16, s * 0.07, s * 0.04, 0, 0, TWO_PI); c.fillStyle = '#ff4d6d'; c.fill(); }
  c.fillStyle = '#5a4a8a'; roundRectPath(c, x - s * 0.14, y - s * 0.38, s * 0.28, s * 0.16, s * 0.03); c.fill();
  c.beginPath(); c.moveTo(x - s * 0.06, y - s * 0.22); c.lineTo(x - s * 0.22, y); c.lineTo(x + s * 0.22, y); c.lineTo(x + s * 0.06, y - s * 0.22); c.closePath();
  c.fillStyle = 'rgba(255,250,180,0.5)'; c.fill();
  c.restore();
}
function drawCameraIcon(x, y, s, on) {
  const c = C2(); c.save();
  roundRectPath(c, x - s * 0.35, y - s * 0.2, s * 0.7, s * 0.45, s * 0.08); c.fillStyle = '#b8c3e8'; c.fill(); iconOutline(c, s * 0.05);
  c.beginPath(); c.arc(x, y + s * 0.03, s * 0.14, 0, TWO_PI); c.fillStyle = '#2a2050'; c.fill(); iconOutline(c, s * 0.04);
  if (!on) strokeLine(x - s * 0.38, y - s * 0.3, x + s * 0.38, y + s * 0.35, s * 0.06, '#ff4d6d');
  c.restore();
}
function drawTrashIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.moveTo(x - s * 0.22, y - s * 0.18); c.lineTo(x + s * 0.22, y - s * 0.18); c.lineTo(x + s * 0.17, y + s * 0.32); c.lineTo(x - s * 0.17, y + s * 0.32); c.closePath();
  c.fillStyle = '#ff8a8a'; c.fill(); iconOutline(c, s * 0.05);
  roundRectPath(c, x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.1, s * 0.03); c.fillStyle = '#ff8a8a'; c.fill(); iconOutline(c, s * 0.05);
  c.restore();
}
function drawWrenchIcon(x, y, s) {
  const c = C2(); c.save(); c.translate(x, y); c.rotate(-0.8);
  roundRectPath(c, -s * 0.06, -s * 0.05, s * 0.12, s * 0.42, s * 0.05); c.fillStyle = '#b8c3e8'; c.fill(); iconOutline(c, s * 0.04);
  c.beginPath(); c.arc(0, -s * 0.15, s * 0.16, 0, TWO_PI); c.fill(); iconOutline(c, s * 0.04);
  c.fillStyle = '#2a2050'; c.fillRect(-s * 0.05, -s * 0.34, s * 0.1, s * 0.16);
  c.restore();
}
function drawTimerIcon(x, y, s) {
  const c = C2(); c.save();
  c.beginPath(); c.arc(x, y + s * 0.04, s * 0.3, 0, TWO_PI); c.fillStyle = '#fff'; c.fill(); iconOutline(c, s * 0.05);
  strokeLine(x, y + s * 0.04, x, y - s * 0.16, s * 0.05, rgba(PAL.ink)); strokeLine(x, y + s * 0.04, x + s * 0.14, y + s * 0.1, s * 0.05, rgba(PAL.ink));
  c.restore();
}
// judgement badges: perfect = 3 stars, great = 2, good = 1 (shape + colour for colorblind)
const JUDGE_STYLE = {
  perfect: { text: 'PERFECT!', col: [255, 215, 60], cb: [240, 228, 66], stars: 3 },
  great:   { text: 'GREAT!',   col: [90, 230, 140], cb: [86, 180, 233], stars: 2 },
  good:    { text: 'GOOD!',    col: [120, 190, 255], cb: [204, 121, 167], stars: 1 },
  miss:    { text: 'miss',     col: [200, 200, 220], cb: [200, 200, 200], stars: 0 },
};
// lane symbols for colorblind mode
function drawLaneSymbol(x, y, r, lane, col) {
  const c = C2(); c.save(); c.beginPath();
  if (lane === 0) { c.moveTo(x - r, y); c.lineTo(x + r * 0.7, y - r * 0.85); c.lineTo(x + r * 0.7, y + r * 0.85); }
  else if (lane === 1) c.arc(x, y, r * 0.8, 0, TWO_PI);
  else { c.moveTo(x + r, y); c.lineTo(x - r * 0.7, y - r * 0.85); c.lineTo(x - r * 0.7, y + r * 0.85); }
  c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = Math.max(1, r * 0.18); c.strokeStyle = rgba(PAL.ink); c.stroke();
  c.restore();
}

/* ============================================================
   AUDIO — engine (volume buses), music, sound effects,
   Affie's voice and the microphone "say it" check.
   Everything is synthesized with Web Audio, so it works offline.
   Real files (music/*.mp3, voice/*.mp3) are used when present.
   ============================================================ */

const AudioEngine = {
  ctx: null, master: null, music: null, sfx: null, voice: null, noiseBuf: null,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const mk = () => this.ctx.createGain();
      this.master = mk(); this.music = mk(); this.sfx = mk(); this.voice = mk();
      // (separate connect calls — p5.sound breaks chained connect)
      this.music.connect(this.master); this.sfx.connect(this.master); this.voice.connect(this.master);
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
      AudioFiles.loadAll();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  applyVolumes() {
    if (!this.ctx) return;
    const v = x => Math.pow(x, 1.6);   // feels more even than linear
    this.music.gain.value = v(Settings.musicVol) * 0.55 * (this.duckK === undefined ? 1 : this.duckK);
    this.sfx.gain.value = v(Settings.sfxVol) * 0.9;
    this.voice.gain.value = v(Settings.voiceVol);
  },
  // dip the music (k = 0..1 of normal) smoothly, e.g. while players say their sentence
  duck(k) {
    this.duckK = k;
    if (!this.ctx) return;
    const v = Math.pow(Settings.musicVol, 1.6) * 0.55 * k;
    this.music.gain.cancelScheduledValues(this.ctx.currentTime);
    this.music.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  latency() { return this.ctx ? (this.ctx.outputLatency || this.ctx.baseLatency || 0) : 0; },
};

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
function degToSemi(scale, d) { const s = SCALES[scale]; const o = Math.floor(d / 7); return s[((d % 7) + 7) % 7] + 12 * o; }
function seededRand(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- low-level voices ----------
const Synth = {
  env(g, t, a, peak, d, sus = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + d);
  },
  osc(bus, type, freq, t, dur, vol, o = {}) {
    const ac = AudioEngine.ctx; if (!ac) return;
    const os = ac.createOscillator(), g = ac.createGain();
    os.type = type; os.frequency.setValueAtTime(freq, t);
    if (o.slideTo) os.frequency.exponentialRampToValueAtTime(o.slideTo, t + (o.slideT || dur));
    if (o.detune) os.detune.value = o.detune;
    this.env(g, t, o.attack || 0.005, vol, dur);
    let last = os;
    if (o.lp) {
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); f.Q.value = o.q || 1;
      if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
      os.connect(f); last = f;
    }
    last.connect(g); g.connect(bus);
    os.start(t); os.stop(t + dur + 0.05);
  },
  noise(bus, t, dur, vol, type = 'bandpass', freq = 1200, q = 0.8, o = {}) {
    const ac = AudioEngine.ctx; if (!ac) return;
    const src = ac.createBufferSource(); src.buffer = AudioEngine.noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t + dur);
    const g = ac.createGain(); this.env(g, t, o.attack || 0.002, vol, dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  },
};

// ---------- music: a little procedural band per theme ----------
const DRUMS = {
  four:   { kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], open: true, ghost: [] },
  rock:   { kick: [0, 3, 8, 10], snare: [4, 12], clap: [], hat: [0, 2, 4, 6, 8, 10, 12, 14], open: false, ghost: [15] },
  disco:  { kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], open: true, ghost: [7] },
  break:  { kick: [0, 7, 10], snare: [4, 12], clap: [], hat: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14], open: false, ghost: [14] },
  sleigh: { kick: [0, 4, 8, 12], snare: [], clap: [4, 12], hat: [2, 6, 10, 14], open: true, ghost: [], bells: true },
};
const RHYTHMS = [   // 16-step lead rhythms (1 = note on)
  [1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0],
  [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
  [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0],
  [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0],
  [1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0],
];

const Music = {
  playing: false, start: 0, bpm: 120, theme: null, mode: 'game', timer: null, nextStep: 0, step: 0,
  melody: null, buffer: null, src: null, totalSteps: Infinity, fileMode: false, onEnd: null,
  spb() { return 60 / this.bpm; },                // seconds per beat
  // song time in seconds, measured from the first beat (beat 0)
  time() { return this.playing ? AudioEngine.now() - this.start - AudioEngine.latency() : 0; },
  beat() { return this.time() / this.spb(); },
  // 0..1 pulse that peaks on every beat (for visuals)
  pulse() { if (!this.playing) return 0; const b = this.beat(); const f = b - Math.floor(b); return b < 0 ? 0 : Math.pow(1 - f, 3); },

  // builds the melody for a theme so the chart can follow it
  buildMelody(theme, bars) {
    const m = theme.music, rnd = seededRand(hashStr(theme.id) + 7);
    const motif = (r) => {
      const rh = RHYTHMS[Math.floor(r() * RHYTHMS.length)];
      const notes = []; let deg = 4 + Math.floor(r() * 3);
      for (let s = 0; s < 16; s++) if (rh[s]) {
        deg += [-2, -1, -1, 0, 1, 1, 2, 3][Math.floor(r() * 8)];
        deg = Math.max(0, Math.min(11, deg));
        notes.push({ s, deg, len: 1 + (s + 1 < 16 && !rh[s + 1] ? 1 : 0) });
      }
      return notes;
    };
    const A = [motif(rnd), motif(rnd)], B = [motif(rnd), motif(rnd)];
    const out = [];
    for (let bar = 0; bar < bars; bar++) {
      const sec = Math.floor(bar / 8) % 2 ? B : A;
      const mot = sec[bar % 2];
      const chord = m.prog[bar % m.prog.length];
      for (const n of mot) {
        // pull notes toward the current chord so it sounds right
        let d = n.deg; const rel = ((d - chord) % 7 + 7) % 7;
        if (rel === 1 || rel === 3 || rel === 5) d += (rnd() < 0.5 ? -1 : 1) * (n.s % 4 === 0 ? 1 : 0);
        out.push({ step: bar * 16 + n.s, deg: d, len: n.len, bar });
      }
    }
    return out;
  },

  // mode: 'game' (full band) or 'menu' (calmer). Returns the AudioContext time of beat 0.
  play(theme, o = {}) {
    const ac = AudioEngine.ensure(); if (!ac) return 0;
    this.stop();
    this.theme = theme; this.mode = o.mode || 'game';
    const file = AUDIO_FILES.music[theme.id];
    const buf = AudioFiles.music[theme.id];
    this.fileMode = !!(buf && this.mode === 'game' && file);
    this.bpm = this.fileMode ? file.bpm : Math.round(theme.music.bpm * (o.bpmMul || 1) * (this.mode === 'menu' ? 0.8 : 1));
    this.totalSteps = o.bars ? o.bars * 16 : Infinity;
    this.melody = this.buildMelody(theme, 64);
    this.introSteps = (o.introBars || 0) * 16;
    const lead = 0.12;
    this.start = ac.currentTime + lead;
    this.onEnd = o.onEnd || null;
    this.playing = true;
    if (this.fileMode) {
      this.src = ac.createBufferSource(); this.src.buffer = buf; this.src.loop = !o.bars;
      this.src.connect(AudioEngine.music);
      const off = (file.offsetMs || 0) / 1000;
      this.src.start(this.start - Math.min(0, -off), Math.max(0, off));
      this.start += Math.max(0, -off);
      return this.start;
    }
    this.step = 0; this.nextStep = this.start;
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
    return this.start;
  },
  stop(fade = 0.15) {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.src) { try { this.src.stop(AudioEngine.now() + fade); } catch (e) {} this.src = null; }
    this.playing = false;
  },
  schedule() {
    const ac = AudioEngine.ctx; if (!ac || !this.playing) return;
    const stepDur = this.spb() / 4;
    while (this.nextStep < ac.currentTime + 0.15) {
      if (this.step >= this.totalSteps) {
        clearInterval(this.timer); this.timer = null;
        const cb = this.onEnd; this.onEnd = null;
        if (cb) setTimeout(cb, Math.max(0, (this.nextStep - ac.currentTime) * 1000));
        return;
      }
      try { this.playStep(this.step, this.nextStep, stepDur); } catch (e) { console.warn('music', e); }
      this.step++; this.nextStep += stepDur;
    }
  },
  playStep(step, t, sd) {
    const th = this.theme, m = th.music, bus = AudioEngine.music;
    const s16 = step % 16, bar = Math.floor(step / 16);
    const menu = this.mode === 'menu';
    const intro = step < this.introSteps;
    const outro = this.totalSteps !== Infinity && step >= this.totalSteps - 16;
    const D = DRUMS[m.drums] || DRUMS.four;
    const chordDeg = m.prog[bar % m.prog.length];
    const root = m.root;
    // drums
    if (D.kick.includes(s16) && !(menu && s16 % 8)) {
      Synth.osc(bus, 'sine', 160, t, 0.32, menu ? 0.5 : 0.95, { slideTo: 42, slideT: 0.13 });
      Synth.noise(bus, t, 0.03, 0.25, 'lowpass', 3000);
    }
    if (!menu && !intro) {
      if (D.snare.includes(s16)) { Synth.noise(bus, t, 0.2, 0.45, 'highpass', 1200); Synth.osc(bus, 'triangle', 190, t, 0.1, 0.3); }
      if (D.clap.includes(s16)) for (let k = 0; k < 3; k++) Synth.noise(bus, t + k * 0.011, 0.12, 0.35, 'bandpass', 1400, 1.2);
      if (D.ghost.includes(s16)) Synth.noise(bus, t, 0.08, 0.15, 'highpass', 1500);
    }
    if (s16 % 2 === 0 || !menu) {
      const isOpen = D.open && D.hat.includes(s16);
      if (D.hat.includes(s16) || s16 % 2 === 0) Synth.noise(bus, t, isOpen ? 0.16 : 0.035, isOpen ? 0.16 : 0.08, 'highpass', 7500);
    }
    if (D.bells && s16 % 2 === 0) { Synth.noise(bus, t, 0.09, 0.12, 'bandpass', 9000, 3); Synth.noise(bus, t + 0.03, 0.06, 0.07, 'bandpass', 10000, 3); }
    // pad chord at the start of each bar
    if (s16 === 0) {
      for (const k of [0, 2, 4]) Synth.osc(bus, 'triangle', mtof(root + 12 + degToSemi(m.scale, chordDeg + k)), t, this.spb() * 3.8, menu ? 0.05 : 0.04, { attack: 0.08, lp: 1800 });
    }
    // bass: driving eighths with an octave bounce
    if (s16 % 2 === 0 && !(menu && s16 % 4)) {
      const oct = (s16 % 4 === 2 && !menu) ? 12 : 0;
      Synth.osc(bus, m.bass, mtof(root - 12 + degToSemi(m.scale, chordDeg) + oct), t, sd * 1.7, 0.22, { lp: 900, lpTo: 300, q: 4 });
    }
    // lead melody (or a soft arpeggio in the menu)
    if (menu) {
      if (s16 % 4 === 2) {
        const k = [0, 2, 4, 7][(s16 / 4 | 0) % 4];
        Synth.osc(bus, 'triangle', mtof(root + 24 + degToSemi(m.scale, chordDeg + k)), t, sd * 2, 0.05, { lp: 3000 });
      }
    } else if (!intro && !outro) {
      const mel = this.melody;
      const ms = step - this.introSteps;
      const n = mel.find(e => e.step === ms % (64 * 16));
      if (n) {
        const f = mtof(root + 24 + degToSemi(m.scale, n.deg));
        Synth.osc(bus, m.lead, f, t, sd * n.len * 1.4, 0.09, { lp: 1500 + m.bright * 4000, q: 2 });
        Synth.osc(bus, m.lead, f, t, sd * n.len * 1.4, 0.05, { detune: 9, lp: 1500 + m.bright * 4000 });
      }
    }
    if (outro && s16 === 0 && step === this.totalSteps - 16) {
      for (const k of [0, 2, 4, 7]) Synth.osc(bus, m.lead, mtof(root + 12 + degToSemi(m.scale, k)), t, this.spb() * 3, 0.06, { lp: 4000, attack: 0.02 });
    }
  },
};
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------- sound effects ----------
const Sfx = {
  get t() { return AudioEngine.now() + 0.005; },
  chordNote(k) {   // a note that fits the music right now
    const th = Music.theme || THEMES[0], m = th.music;
    const bar = Math.max(0, Math.floor(Music.beat() / 4));
    return mtof(m.root + 24 + degToSemi(m.scale, m.prog[bar % m.prog.length] + k));
  },
  smash(judge) {   // the big satisfying stomp
    const b = AudioEngine.sfx, t = this.t;
    Synth.osc(b, 'sine', 220, t, 0.22, 0.9, { slideTo: 50, slideT: 0.18 });            // thump
    Synth.noise(b, t, 0.16, 0.7, 'lowpass', 2500, 0.7, { freqTo: 300 });                // crunch
    Synth.noise(b, t + 0.01, 0.09, 0.4, 'bandpass', 3500, 2);                           // crackle
    Synth.osc(b, 'square', 520, t, 0.12, 0.12, { slideTo: 140, lp: 2000 });              // squish
    if (judge === 'perfect') { [0, 2, 4, 7].forEach((k, i) => Synth.osc(b, 'triangle', this.chordNote(k) * 2, t + 0.03 + i * 0.035, 0.25, 0.14)); Synth.noise(b, t + 0.05, 0.3, 0.08, 'highpass', 9000); }
    else if (judge === 'great') [0, 4].forEach((k, i) => Synth.osc(b, 'triangle', this.chordNote(k) * 2, t + 0.03 + i * 0.05, 0.22, 0.12));
    else Synth.osc(b, 'triangle', this.chordNote(0) * 2, t + 0.03, 0.18, 0.1);
  },
  miss() { Synth.noise(AudioEngine.sfx, this.t, 0.2, 0.08, 'lowpass', 500); },
  tap() { Synth.osc(AudioEngine.sfx, 'sine', 140, this.t, 0.08, 0.25, { slideTo: 80 }); },
  combo(n) {
    const b = AudioEngine.sfx, t = this.t;
    Synth.noise(b, t, 0.4, 0.15, 'bandpass', 600, 1, { freqTo: 4000 });
    [0, 2, 4, 7, 9].forEach((k, i) => Synth.osc(b, 'square', this.chordNote(k) * 2, t + i * 0.05, 0.15, 0.06, { lp: 4000 }));
  },
  word() {
    const b = AudioEngine.sfx, t = this.t;
    for (let i = 0; i < 8; i++) Synth.osc(b, 'sine', 600 * Math.pow(1.12, i), t + i * 0.03, 0.3, 0.1);
    Synth.noise(b, t, 0.6, 0.06, 'highpass', 8000);
  },
  move() { Synth.osc(AudioEngine.sfx, 'triangle', 880, this.t, 0.07, 0.15); Synth.osc(AudioEngine.sfx, 'sine', 1320, this.t + 0.02, 0.05, 0.08); },
  select() { const t = this.t; [523, 659, 784, 1047].forEach((f, i) => Synth.osc(AudioEngine.sfx, 'triangle', f, t + i * 0.05, 0.25, 0.15)); },
  fillTick(p) { Synth.osc(AudioEngine.sfx, 'sine', 400 + p * 600, this.t, 0.05, 0.06); },
  beep(hi) { Synth.osc(AudioEngine.sfx, 'square', hi ? 1046 : 523, this.t, hi ? 0.4 : 0.15, 0.12, { lp: 3000 }); },
  join() { const t = this.t; [392, 523, 659].forEach((f, i) => Synth.osc(AudioEngine.sfx, 'triangle', f, t + i * 0.07, 0.2, 0.18)); },
  pose() { const t = this.t; [784, 1047, 1319].forEach((f, i) => Synth.osc(AudioEngine.sfx, 'sine', f, t + i * 0.08, 0.5, 0.15)); },
  cheer(big) {   // crowd-ish cheer: swelling filtered noise
    const b = AudioEngine.sfx, t = this.t, n = big ? 10 : 5;
    for (let i = 0; i < n; i++) Synth.noise(b, t + i * 0.06, 0.6 + Math.random() * 0.6, 0.06, 'bandpass', 900 + Math.random() * 1800, 2.5, { attack: 0.1 });
  },
  fanfare(big) {
    const b = AudioEngine.sfx, t = this.t;
    const seq = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.7], [1047, 0.84]];
    if (big) seq.push([1319, 1.1], [1568, 1.25], [2093, 1.4]);
    seq.forEach(([f, w]) => { Synth.osc(b, 'square', f, t + w, 0.35, 0.07, { lp: 4000 }); Synth.osc(b, 'triangle', f, t + w, 0.6, 0.12); });
    Synth.osc(b, 'sine', 130, t, 0.5, 0.5, { slideTo: 60 });
    if (big) for (let i = 0; i < 16; i++) Synth.noise(b, t + 1.6 + i * 0.12, 0.4, 0.12, 'highpass', 2500 + Math.random() * 3000);   // fireworks crackle
    this.cheer(big);
  },
  starPop(i) { Synth.osc(AudioEngine.sfx, 'triangle', [784, 988, 1175][i % 3], this.t, 0.4, 0.2); Synth.noise(AudioEngine.sfx, this.t, 0.2, 0.08, 'highpass', 6000); },
  shutter() { const b = AudioEngine.sfx, t = this.t; Synth.noise(b, t, 0.05, 0.5, 'highpass', 3000); Synth.noise(b, t + 0.09, 0.06, 0.4, 'highpass', 2500); },
  whoosh() { Synth.noise(AudioEngine.sfx, this.t, 0.5, 0.2, 'bandpass', 400, 1, { freqTo: 3000 }); },
};
// never let an audio hiccup stop the game
for (const k of Object.keys(Sfx)) {
  const d = Object.getOwnPropertyDescriptor(Sfx, k);
  if (d && typeof d.value === 'function' && k !== 'chordNote') {
    const fn = d.value;
    Sfx[k] = function (...a) { try { if (AudioEngine.ensure()) return fn.apply(Sfx, a); } catch (e) { console.warn('sfx', e); } };
  }
}

// ---------- optional audio files ----------
const AudioFiles = {
  music: {}, voice: {}, started: false,
  async fetchDecode(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('missing');
    const ab = await r.arrayBuffer();
    return await AudioEngine.ctx.decodeAudioData(ab);
  },
  loadAll() {
    if (this.started || !AudioEngine.ctx) return;
    this.started = true;
    for (const [id, f] of Object.entries(AUDIO_FILES.music)) {
      this.fetchDecode(f.file).then(b => { this.music[id] = b; console.log('music file loaded:', id); }).catch(() => {});
    }
    if (AUDIO_FILES.useVoiceFiles) {
      // probe one file first so a sketch without voice files doesn't fill the console with errors
      this.fetchDecode(AUDIO_FILES.voiceFolder + 'welcome.mp3').then(b => {
        this.voice.welcome = b;
        for (const key of Object.keys(VOICE_LINES)) if (key !== 'welcome')
          this.fetchDecode(AUDIO_FILES.voiceFolder + key + '.mp3').then(b2 => { this.voice[key] = b2; }).catch(() => {});
      }).catch(() => console.log('No voice files found (voice/welcome.mp3), using the browser voice.'));
    }
  },
};

// ---------- Affie's voice ----------
// Every line Affie can say. Record or generate voice/<key>.mp3 for any of these
// and the game plays the file instead of the computer voice.
const VOICE_LINES = {
  welcome: "Hi! I'm Affie! Stomp to move, and put your hands on your hips to pick!",
  hi_star: 'Hi Star!', hi_sun: 'Hi Sun! Welcome, buddy!',
  menu_play: 'Play!', menu_learn: 'Learn how to play!', menu_theme: 'Pick a world!', menu_scores: 'Your scores!', menu_settings: 'Settings!', menu_back: 'Go back!',
  diff_easy: 'Level one, steady!', diff_medium: 'Level two, speedy!', diff_hard: 'Level three, super fast!',
  theme_space: 'Space!', theme_racecar: 'Race car!', theme_flowers: 'Dancing flowers!', theme_underwater: 'Underwater!', theme_candy: 'Candy land!', theme_snow: 'Snow and ice city!', theme_dragon: 'Dragon castle!',
  ready: 'Get ready!', go: "Let's go!",
  cheer_1: 'Yay!', cheer_2: "You're doing great!", cheer_3: 'Awesome!', cheer_4: 'Wow!', cheer_5: 'Keep going!', cheer_6: 'Super stomp!', cheer_7: 'Amazing!', cheer_8: 'So cool!', cheer_9: "You've got this!", cheer_10: 'Boom!',
  combo: 'Combo!', word: 'You earned a word!', pose_wide: 'Arms out wide!', pose_fist: 'Fist to the sky!', pose_hips: 'Hands on your hips!',
  say_it: 'Now you say it!', say_it_we: 'Now say it together!', heard: 'I heard you!',
  finish: 'You did it!', finish_we: 'You did it! Amazing teamwork!', new_best: 'New best score! Woo-hoo!',
  t_intro: "Grumpy monsters are coming with grumpy thoughts! Stomp them when they reach your circle!",
  t_intro_we: "Grumpy monsters are coming with grumpy thoughts! Each of you, stomp them when they reach your circle!",
  t_center: 'Stomp the middle circle!', t_left: 'Now the left circle!', t_right: 'Now the right circle!',
  t_nice: 'Nice smash!', t_beat: "Now let's stomp to the music! Stomp right when they touch the circle for a perfect!",
  t_pose: 'Sometimes Affie asks for a pose. Stretch your arms out wide like this!', t_words: 'Every smash helps you build a power sentence!',
  t_done: "You're ready to play!",
};
// affirmation sentences get their own voice lines too
function affKey(words) { return 'aff_' + words.join(' ').toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, ''); }
for (const a of [...CONFIG.AFFIRMATIONS, ...CONFIG.TEAM_AFFIRMATIONS]) VOICE_LINES[affKey(a)] = a.join(' ') + '.';
// each world's own sentences and its challenge-twist call-out
for (const th of THEMES) {
  for (const a of [...(th.affirmations || []), ...(th.team || [])]) VOICE_LINES[affKey(a)] = a.join(' ') + '.';
  if (th.twist) VOICE_LINES['tw_' + th.id] = th.twist.line;
}
// every line ends with "!" (matches the recorded voice files)
for (const k of Object.keys(VOICE_LINES)) VOICE_LINES[k] = VOICE_LINES[k].replace(/[.!?\s]*$/, '!');

const Speech = {
  voice: null, speaking: false, text: '', lastEnd: 0, token: 0, src: null,
  init() {
    if (!('speechSynthesis' in window)) return;
    const pick = () => {
      const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
      // best first: the natural / neural voices (Microsoft Edge has great ones)
      const prefs = [/Ana Online/i, /Jenny.*Natural|Aria.*Natural|Natural/i, /Neural/i, /Google US English/i, /Samantha/i, /Zira|Karen|Moira|Tessa/i];
      for (const re of prefs) { const v = vs.find(v => re.test(v.name)); if (v) { this.voice = v; return; } }
      this.voice = vs[0] || null;
    };
    pick();
    speechSynthesis.onvoiceschanged = pick;
  },
  cancel() {
    this.token++; this.speaking = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (this.src) { try { this.src.stop(); } catch (e) {} this.src = null; }
  },
  // say(key or text, onDone, { cue }) — cue lines are skipped when voice cues are off
  say(keyOrText, onDone, o = {}) {
    const tok = ++this.token;
    const key = VOICE_LINES[keyOrText] ? keyOrText : null;
    const text = key ? VOICE_LINES[key] : keyOrText;
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      if (tok !== this.token) return;
      this.speaking = false; this.lastEnd = millis();
      if (onDone) onDone();
    };
    if (o.cue && !Settings.voiceCues) { this.text = text; this.lastEnd = millis(); setTimeout(finish, 300); return; }
    this.text = text; this.speaking = true;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (this.src) { try { this.src.stop(); } catch (e) {} this.src = null; }
    const buf = key && AudioFiles.voice[key];
    if (buf && AudioEngine.ctx) {
      const s = AudioEngine.ctx.createBufferSource(); s.buffer = buf; s.connect(AudioEngine.voice);
      s.onended = finish; s.start(); this.src = s;
      setTimeout(finish, buf.duration * 1000 + 800);
      return;
    }
    setTimeout(finish, 900 + text.length * 80);
    if (!('speechSynthesis' in window) || Settings.voiceVol <= 0) return;
    const u = new SpeechSynthesisUtterance(text);
    if (this.voice) u.voice = this.voice;
    const natural = this.voice && /Natural|Neural|Online/i.test(this.voice.name);
    u.rate = natural ? 1.05 : 1.0; u.pitch = natural ? 1.1 : 1.3; u.volume = Settings.voiceVol;
    u.onend = finish; u.onerror = finish;
    speechSynthesis.speak(u);
  },
};

// ---------- microphone: did they say the sentence? ----------
const Mic = {
  stream: null, an: null, data: null, rec: null, status: 'off', level: 0,
  async init() {
    if (this.stream || this.status === 'starting') return;
    this.status = 'starting';
    try {
      AudioEngine.ensure();
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const src = AudioEngine.ctx.createMediaStreamSource(this.stream);
      this.an = AudioEngine.ctx.createAnalyser(); this.an.fftSize = 1024;
      src.connect(this.an);
      this.data = new Float32Array(this.an.fftSize);
      this.status = 'ready';
    } catch (e) { this.status = 'no mic: ' + e.message; }
  },
  read() {
    if (!this.an) return 0;
    this.an.getFloatTimeDomainData(this.data);
    let s = 0; for (let i = 0; i < this.data.length; i++) s += this.data[i] * this.data[i];
    this.level = Math.sqrt(s / this.data.length);
    return this.level;
  },
  // Listens for the sentence. Calls onDone(heardIt) — always moves on after SAY_LISTEN_MS.
  listen(words, onDone) {
    this.init();
    const want = words.join(' ').toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter(w => w.length > 1);
    let finished = false, loudMs = 0, last = millis(), heardText = false;
    const t0 = millis(), minOk = () => millis() - t0 >= CONFIG.MIC_MIN_MS;
    const end = (ok) => {
      if (finished) return; finished = true;
      clearInterval(iv);
      if (this.rec) { try { this.rec.abort(); } catch (e) {} this.rec = null; }
      onDone(ok);
    };
    // 1) speech recognition when the browser has it (needs internet in Chrome)
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR && navigator.onLine) {
      try {
        const r = new SR(); r.lang = 'en-US'; r.interimResults = true; r.continuous = true;
        r.onresult = ev => {
          let txt = '';
          for (const res of ev.results) txt += ' ' + res[0].transcript.toLowerCase();
          const hits = want.filter(w => txt.includes(w)).length;
          if (hits >= Math.max(1, Math.ceil(want.length * 0.5))) { if (minOk()) end(true); else heardText = true; }
        };
        r.onerror = () => {};
        r.start(); this.rec = r;
      } catch (e) { this.rec = null; }
    }
    // 2) loudness check — works offline
    const iv = setInterval(() => {
      const now = millis(), dt = now - last; last = now;
      if (this.read() > CONFIG.MIC_LOUD) loudMs += dt;
      if (minOk() && (heardText || loudMs > CONFIG.MIC_NEED_MS * (this.rec ? 2.2 : 1))) end(true);
    }, 50);
    setTimeout(() => end(false), CONFIG.SAY_LISTEN_MS);
    return { cancel: () => end(false) };
  },
};

/* ============================================================
   SETTINGS — saved on this computer (localStorage)
   ============================================================ */
const Settings = {
  musicVol: 0.7, sfxVol: 0.85, voiceVol: 1, voiceCues: true, colorblind: false,
  cameraMirror: true, flipMirror: false, floorMode: false, photos: true, theme: 'space', inputOffsetMs: 0,
  gap: CONFIG.DEFAULT_GAP, boardAspect: 0.5, boardScale: 1, offX: 0, offY: 0, fitWindow: false,
  load() {
    try { Object.assign(this, JSON.parse(localStorage.getItem('affie2.settings') || '{}')); } catch (e) {}
  },
  save() {
    const o = {};
    for (const k of Object.keys(this)) if (typeof this[k] !== 'function') o[k] = this[k];
    try { localStorage.setItem('affie2.settings', JSON.stringify(o)); } catch (e) {}
    AudioEngine.applyVolumes();
  },
};
function playerCol(p) { return Settings.colorblind ? PLAYER_INFO[p].cb : PLAYER_INFO[p].col; }

/* ============================================================
   SCORE HISTORY — every finished run is kept
   ============================================================ */
const History = {
  list: [],
  load() { try { this.list = JSON.parse(localStorage.getItem('affie2.history') || '[]'); } catch (e) { this.list = []; } },
  save() { try { localStorage.setItem('affie2.history', JSON.stringify(this.list)); } catch (e) {} },
  best(diff, team) {
    let b = null;
    for (const r of this.list) if (r.diff === diff && !!r.team === !!team && (!b || r.score > b.score)) b = r;
    return b;
  },
  add(r) { this.list.push(r); this.save(); },
  erase() { this.list = []; this.save(); Photos.clear(); },
};

/* ============================================================
   PHOTOS — a snapshot of the players at the final pose, shown
   next to that score. Saved only on this computer (IndexedDB),
   deleted by "Erase history". Turn off in Settings.
   ============================================================ */
const Photos = {
  db: null, cache: {}, loading: {},
  open() {
    if (this.db || !window.indexedDB) return Promise.resolve(this.db);
    return new Promise(res => {
      const rq = indexedDB.open('affie2', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('photos');
      rq.onsuccess = () => { this.db = rq.result; res(this.db); };
      rq.onerror = () => res(null);
    });
  },
  // grabs a small picture from the POSE camera only (the exact feed pose detection uses).
  // It never falls back to the mirror camera; if the pose camera isn't ready there's simply no photo.
  lastSource: 'none',
  capture() {
    this.lastSource = 'no pose camera ready';
    for (const v of [PoseDetector.video, Cams.front]) {
      if (!v || !v.elt || v.elt.readyState < 2 || !v.elt.videoWidth) continue;
      this.lastSource = 'pose camera: ' + Cams.label('front');
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240;
      const c = cv.getContext('2d');
      const vw = v.elt.videoWidth, vh = v.elt.videoHeight, sc = Math.max(320 / vw, 240 / vh);
      c.translate(320, 0); c.scale(-1, 1);   // mirror it so it looks natural (same as the pose view)
      c.drawImage(v.elt, (320 - vw * sc) / 2, (240 - vh * sc) / 2, vw * sc, vh * sc);
      return cv.toDataURL('image/jpeg', 0.75);
    }
    return null;
  },
  toImg(url) { const im = new Image(); im.src = url; return im; },
  async save(id, url) {
    if (!url) return;
    this.cache[id] = this.toImg(url);
    const db = await this.open(); if (!db) return;
    try { db.transaction('photos', 'readwrite').objectStore('photos').put(url, id); } catch (e) {}
  },
  // returns an <img> when ready (loads it in the background the first time)
  get(id) {
    if (!id) return null;
    if (this.cache[id]) return this.cache[id].complete ? this.cache[id] : null;
    if (!this.loading[id]) {
      this.loading[id] = true;
      this.open().then(db => {
        if (!db) return;
        const rq = db.transaction('photos').objectStore('photos').get(id);
        rq.onsuccess = () => { if (rq.result) this.cache[id] = this.toImg(rq.result); };
      });
    }
    return null;
  },
  async clear() {
    this.cache = {}; this.loading = {};
    const db = await this.open(); if (!db) return;
    try { db.transaction('photos', 'readwrite').objectStore('photos').clear(); } catch (e) {}
  },
};
function drawPolaroid(img, x, y, w, rot = 0, alpha = 1) {
  const c = C2(), h = w * 0.75, pad = w * 0.05;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate(rot);
  c.shadowColor = 'rgba(0,0,0,0.4)'; c.shadowBlur = w * 0.06; c.shadowOffsetY = w * 0.02;
  c.fillStyle = '#fff'; c.fillRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 3.5);
  c.shadowColor = 'transparent';
  if (img) c.drawImage(img, -w / 2, -h / 2, w, h);
  else { c.fillStyle = '#ccc'; c.fillRect(-w / 2, -h / 2, w, h); }
  c.restore();
}

/* ============================================================
   INPUT — keyboard, Arduino and camera all end up here.
   Scenes only ever hear:
     scene.onStomp(player, lane)        lane 0/1/2 = left/center/right
     scene.onPose(player, poseName)     'hips' | 'wide' | 'fist'  (held long enough)
     scene.onPoseKey(player)            keyboard / button stand-in for "did the pose"
   ============================================================ */
let stoneFlash = [0, 0, 0, 0, 0, 0];
const Input = {
  lastAny: 0, lastStone: [{ lane: -1, t: -1e9 }, { lane: -1, t: -1e9 }],
  stomp(i) {   // i = 0..5  (0-2 player 1 L/C/R, 3-5 player 2)
    if (!Number.isInteger(i) || i < 0 || i > 5) return;
    const p = Math.floor(i / 3), lane = i % 3, now = millis(), last = this.lastStone[p];
    // one stone at a time: standing on two stones (or sliding across them) only counts the first
    if (lane !== last.lane && now - last.t < CONFIG.ONE_STONE_MS) return;
    this.lastStone[p] = { lane, t: now };
    stoneFlash[i] = now; this.lastAny = now;
    AudioEngine.ensure();
    if (scene && scene.onStomp) scene.onStomp(p, lane);
  },
  poseKey(p) {
    if (p !== 0 && p !== 1) return;
    this.lastAny = millis();
    if (scene && scene.onPoseKey) scene.onPoseKey(p);
  },
};

/* ------------------------------------------------------------
   ARDUINO / SERIAL  — uses the p5.webserial library.
   Press P to pick the Arduino's port (it reconnects automatically after that).
   ------------------------------------------------------------ */
const Arduino = {
  port: null, status: 'not connected (press P)', lastLine: '', userClosed: false, lastTry: 0, pickT: -1e9,
  init() {
    if (typeof createSerial === 'undefined') { this.status = 'p5.webserial not loaded'; return; }
    if (!('serial' in navigator)) { this.status = 'this browser has no Web Serial: use Chrome or Edge'; return; }
    this.port = createSerial();
    this.reopen();
    // USB-C cable pulled out and plugged back in: reconnect by itself
    navigator.serial.addEventListener('connect', () => { this.lastTry = 0; });
  },
  // reopen the Arduino this page was allowed to use before (no click needed)
  async reopen() {
    if (!this.port || this.port.opened() || this.userClosed) return;
    if (millis() - this.pickT < 60000) return;   // Chrome's port list is open: don't open a port behind its back
    this.lastTry = millis();
    try {
      const ports = await navigator.serial.getPorts();
      if (ports.length && !this.port.opened()) this.port.open(ports[0], CONFIG.SERIAL_BAUD);
    } catch (e) {}
  },
  // Settings → Arduino: open Chrome's port picker (needs a click or key press, not a stomp or pose)
  // If one is already open, it's closed first, so a wrong port (another USB device) can be swapped for the Arduino.
  pick() {
    if (!this.port) return;
    const ask = () => { this.userClosed = false; this.pickT = millis(); this.lastLine = ''; try { this.port.open(CONFIG.SERIAL_BAUD); } catch (e) {} };
    if (this.port.opened()) { this.userClosed = true; this.port.close(); setTimeout(ask, 600); }
    else ask();
  },
  // short status for the Settings menu
  menuValue() {
    if (!this.port) return 'Use Chrome or Edge';
    if (!this.port.opened()) return 'Not connected';
    return this.lastLine ? 'Connected · heard ' + this.lastLine.slice(0, 12) : 'Connected · nothing heard yet';
  },
  connect() {   // P: pick the port the first time, or close / reopen it
    if (!this.port) return;
    if (this.port.opened()) { this.userClosed = true; this.port.close(); }
    else { this.userClosed = false; this.pickT = millis(); this.port.open(CONFIG.SERIAL_BAUD); }
  },
  update() {
    if (!this.port) return;
    const open = this.port.opened();
    if (open) this.pickT = -1e9;
    this.status = open ? 'connected' : this.userClosed ? 'closed (press P)' : 'not connected (press P to pick the Arduino)';
    if (!open && !this.userClosed && millis() - this.lastTry > 2000) this.reopen();
    let line = this.port.readUntil('\n');
    while (line.length > 0) {
      if (line.trim()) handleSerialLine(line.trim());
      line = this.port.readUntil('\n');
    }
  },
};

// #####################################################################
// ##                 INSERT ARDUINO CODE HERE                        ##
// ##  Every line the Arduino prints arrives here as a string.        ##
// ##  Turn it into Input.stomp(i):                                   ##
// ##      0 = Player 1 LEFT  1 = Player 1 CENTER  2 = Player 1 RIGHT ##
// ##      3 = Player 2 LEFT  4 = Player 2 CENTER  5 = Player 2 RIGHT ##
// ##  Send ONE message per stomp (when first pressed).               ##
// ##  Expected lines:  "STONE,3"   and optionally  "POSE,0" (a       ##
// ##  button that means "player 0 did the pose / select").           ##
// #####################################################################
function handleSerialLine(line) {
  Arduino.lastLine = line;
  // accepts "STONE,3" (also "STONE 3" / "STONE:3"), "POSE,0", or just the stone number "3"
  const m = line.toUpperCase().match(/^\s*(?:(STONE|POSE)\s*[,: ]\s*)?(\d+)\s*$/);
  if (!m) return;
  const n = parseInt(m[2], 10);
  if (m[1] === 'POSE') Input.poseKey(n); else Input.stomp(n);
}
// ######################## END ARDUINO CODE ###########################

/* ------------------------------------------------------------
   CAMERAS — rear camera (behind the players) = the mirror image.
   Front camera (under the boards) = pose detection only.
   B / N cycle which webcam does which job.
   ------------------------------------------------------------ */
const Cams = {
  devices: [], rear: null, front: null, rearIdx: 0, frontIdx: 0, rearLive: false, status: 'starting…',
  async init() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      s.getTracks().forEach(tr => tr.stop());
      const all = await navigator.mediaDevices.enumerateDevices();
      this.devices = all.filter(d => d.kind === 'videoinput');
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem('affie.cams') || 'null'); } catch (e) {}
      const find = id => this.devices.findIndex(d => d.deviceId === id);
      this.rearIdx = saved && find(saved.rear) >= 0 ? find(saved.rear) : 0;
      this.frontIdx = saved && find(saved.front) >= 0 ? find(saved.front) : (this.devices.length > 1 ? 1 : 0);
      this.status = `${this.devices.length} camera(s) found`;
      this.open('rear'); this.open('front');
    } catch (e) { this.status = 'no camera: ' + e.message; }
    // a webcam plugged in after the game started: pick it up without a reload
    if (!this.watching && navigator.mediaDevices) {
      this.watching = true;
      navigator.mediaDevices.addEventListener('devicechange', () => { if (!this.front || !this.rear) setTimeout(() => this.init(), 800); });
    }
  },
  label(which) {
    const i = which === 'rear' ? this.rearIdx : this.frontIdx;
    if (i < 0 || !this.devices[i]) return 'none';
    return (this.devices[i].label || `camera ${i + 1}`).slice(0, 34);
  },
  // short name for the settings menu, e.g. "Logitech BRIO" (drops the USB id at the end)
  shortLabel(which) {
    const i = which === 'rear' ? this.rearIdx : this.frontIdx;
    if (i < 0 || !this.devices[i]) return 'Off';
    const name = (this.devices[i].label || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();
    return `${i + 1}/${this.devices.length} ` + (name || 'Camera');
  },
  // look for cameras plugged in since the start (keeps the current choices)
  async refresh() {
    if (!navigator.mediaDevices) return;
    try {
      const ids = { rear: this.devices[this.rearIdx]?.deviceId, front: this.devices[this.frontIdx]?.deviceId };
      const all = await navigator.mediaDevices.enumerateDevices();
      const vids = all.filter(d => d.kind === 'videoinput');
      if (!vids.length || vids.every(d => !d.deviceId)) return;   // no permission yet: keep what we have
      this.devices = vids;
      for (const w of ['rear', 'front']) {
        const k = w + 'Idx', i = vids.findIndex(d => d.deviceId === ids[w]);
        if (i >= 0) this[k] = i;
        else if (this[k] >= 0) { this[k] = Math.min(this[k], vids.length - 1); this.open(w); }   // its camera was unplugged
      }
      this.status = `${vids.length} camera(s) found`;
    } catch (e) {}
  },
  open(which) {
    const idx = which === 'rear' ? this.rearIdx : this.frontIdx;
    if (this[which]) { this[which].remove(); this[which] = null; }
    if (which === 'front') PoseDetector.stop();
    const dev = this.devices[idx];
    if (idx < 0 || !dev) return;
    const cap = createCapture({
      video: { deviceId: { exact: dev.deviceId },
               width: which === 'front' ? CONFIG.FRONT_CAM_W : CONFIG.CAM_W,
               height: which === 'front' ? CONFIG.FRONT_CAM_H : CONFIG.CAM_H },
      audio: false,
    }, () => { if (which === 'front') PoseDetector.start(cap); });
    cap.hide();
    this[which] = cap;
  },
  cycle(which) {
    const key = which === 'rear' ? 'rearIdx' : 'frontIdx';
    let i = this[key] + 1;
    if (i >= this.devices.length) i = -1;
    this[key] = i; this.open(which);
    try { localStorage.setItem('affie.cams', JSON.stringify({ rear: this.devices[this.rearIdx]?.deviceId, front: this.devices[this.frontIdx]?.deviceId })); } catch (e) {}
  },
};

/* ------------------------------------------------------------
   POSE DETECTION (front camera, ml5 bodyPose / MoveNet)
     hips — hands on hips, elbows out   (also = "select" in menus)
     wide — both arms stretched out to the sides
     fist — one fist raised above the head
   ------------------------------------------------------------ */
const POSE_NAMES = ['hips', 'wide', 'fist'];
const PoseDetector = {
  model: null, ready: false, running: false, video: null, poses: [], status: 'off',
  hold: [{}, {}], seen: [{}, {}], prog: [{}, {}], assigned: [null, null], fired: [{}, {}], labels: [{}, {}], busy: false, lastRun: 0, ms: 0,
  init() {
    if (!CONFIG.USE_POSE_DETECTION) { this.status = 'disabled in config'; return; }
    if (typeof ml5 === 'undefined') { this.status = 'ml5 not loaded (keys W / ↑ still work)'; return; }
    this.status = 'loading model…';
    // Offline: if the MoveNet model was downloaded next to the sketch (model/movenet/), use that copy.
    fetch(CONFIG.POSE_MODEL_LOCAL, { method: 'HEAD' }).then(r => r.ok, () => false).then(local => {
      const opts = { flipped: true };
      if (local) opts.modelUrl = CONFIG.POSE_MODEL_LOCAL;
      try {
        this.model = ml5.bodyPose('MoveNet', opts, () => {
          // with no internet ml5 still calls back, but without a model: don't run it, keys still work
          if (this.model && this.model.model === null) { this.status = 'pose model did not load (offline?) — keys W / ↑ still work'; return; }
          this.ready = true; this.status = 'ready' + (local ? ' (offline model)' : '');
          if (this.video) this.start(this.video);
        });
      } catch (e) { this.status = 'pose model error: ' + e.message; }
    });
  },
  start(video) { this.video = video; if (!this.ready) return; this.running = true; this.status = 'ready'; },
  stop() { this.running = false; this.poses = []; this.video = null; this.busy = false; if (this.ready) this.status = 'no front camera'; },
  tick(wanted) {
    const v = this.video;
    if (!this.running || !v || this.busy || !wanted) return;
    if (!(v.elt.readyState >= 2 && v.elt.videoWidth > 0)) return;
    const now = millis();
    if (now - this.lastRun < CONFIG.POSE_DETECT_EVERY_MS) return;
    this.lastRun = now; this.busy = true;
    const t0 = performance.now();
    // watchdog: if detection never answers (model failed), stop asking instead of filling the console
    clearTimeout(this._wd);
    this._wd = setTimeout(() => { if (this.busy) { this.busy = false; this.fails = (this.fails || 0) + 1; if (this.fails >= 3) { this.running = false; this.status = 'pose detection stopped — keys W / ↑ still work'; } } }, 3000);
    try {
      this.model.detect(v, results => {
        this.fails = 0;
        this.poses = results || []; this.busy = false;
        this.ms = Math.round(performance.now() - t0);
        this.status = `running · ${this.poses.length} person(s) · ${this.ms} ms`;
      });
    } catch (e) { this.busy = false; this.status = 'error: ' + e.message; }
  },
  progress(p, pose) { return this.prog[p][pose] || 0; },
  update() {
    const now = millis();
    const wanted = scene && scene.posesWanted ? scene.posesWanted() : [];
    this.tick(wanted.length > 0 || debugFront);
    if (!wanted.length && !debugFront) this.poses = [];
    const actives = activePlayers();
    const assigned = [null, null];
    if (this.running && this.video && this.poses.length) {
      const vw = this.video.elt.videoWidth || this.video.width || CONFIG.FRONT_CAM_W;
      const scored = this.poses.map(p => {
        const m = kpMap(p);
        const ls = m.left_shoulder, rs = m.right_shoulder;
        if (!ls || !rs) return null;
        return { pose: p, m, cx: (ls.x + rs.x) / 2 / vw, size: Math.abs(ls.x - rs.x) };
      }).filter(Boolean);
      if (actives.length === 1) {
        scored.sort((a, b) => b.size - a.size);
        if (scored[0]) assigned[actives[0]] = scored[0];
      } else {
        for (const s of scored) {
          let side = s.cx < CONFIG.FRONT_SPLIT_X ? 0 : 1;
          if (CONFIG.FRONT_SWAP_SIDES) side = 1 - side;
          if (!assigned[side] || s.size > assigned[side].size) assigned[side] = s;
        }
      }
    }
    this.assigned = assigned;
    for (const p of [0, 1]) {
      const cls = assigned[p] ? classifyPose(assigned[p].m) : {};
      this.labels[p] = cls;
      for (const name of POSE_NAMES) {
        if (cls[name]) this.seen[p][name] = now;
        const on = !!(cls[name] || (this.hold[p][name] && now - (this.seen[p][name] || 0) < CONFIG.POSE_GRACE_MS));
        if (on && wanted.includes(name)) {
          if (!this.hold[p][name]) this.hold[p][name] = now;
          this.prog[p][name] = Math.min(1, (now - this.hold[p][name]) / CONFIG.HOLD_POSE_MS);
          if (this.prog[p][name] >= 1 && !this.fired[p][name]) {
            this.fired[p][name] = true;   // fire once per hold
            if (scene && scene.onPose) scene.onPose(p, name);
          }
        } else {
          this.hold[p][name] = 0; this.prog[p][name] = 0; this.fired[p][name] = false;
        }
      }
    }
  },
};
function kpMap(pose) {
  const m = {};
  for (const k of pose.keypoints || []) {
    const conf = k.confidence ?? k.score ?? 0;
    if (k.name && conf >= CONFIG.KP_MIN_CONF) m[k.name] = k;
  }
  return m;
}
// Forgiving pose rules. Everything is measured in shoulder widths (sw), so distance to the camera doesn't matter.
// Each pose has a backup rule that uses elbows, because wrists are the keypoints MoveNet loses most often.
function classifyPose(m) {
  const ls = m.left_shoulder, rs = m.right_shoulder;
  const out = { hips: false, wide: false, fist: false };
  if (!ls || !rs) return out;
  const sw = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  if (sw < 12) return out;
  const cx = (ls.x + rs.x) / 2, shY = (ls.y + rs.y) / 2;
  const lw = m.left_wrist, rw = m.right_wrist, le = m.left_elbow, re = m.right_elbow;
  const lh = m.left_hip, rh = m.right_hip;
  // works with only the upper body in view: hips are optional. If they're missing (or implausible),
  // estimate the hip line from the shoulders: a torso is about 1.4 shoulder widths long.
  const okHip = h => h && h.y > shY + sw * 0.8;
  const seenHips = [lh, rh].filter(okHip);
  const hipY = seenHips.length ? seenHips.reduce((a, h) => a + h.y, 0) / seenHips.length : shY + sw * 1.4;
  const torso = Math.max(sw * 0.8, hipY - shY);
  const sideOut = (pt, sh) => Math.abs(pt.x - cx) - Math.abs(sh.x - cx);   // how far past the shoulder, sideways
  // WIDE: both arms out to the sides, roughly shoulder height (wrist, or elbow if the wrist is lost)
  const armOut = (w, e, sh) => (w && sideOut(w, sh) > sw * 0.5 && Math.abs(w.y - sh.y) < torso * 0.75) ||
                              (!w && e && sideOut(e, sh) > sw * 0.35 && Math.abs(e.y - sh.y) < torso * 0.5);
  out.wide = armOut(lw, le, ls) && armOut(rw, re, rs);
  // HIPS: elbows bent out to the sides at belly height; wrists (if seen) near the hips and not raised
  const akimbo = (e, w, sh) => {
    if (!e) return false;
    const elbowOut = sideOut(e, sh) > sw * (w ? 0.28 : 0.4) && e.y > shY + torso * 0.2 && e.y < hipY + torso * 0.25;
    if (!elbowOut) return false;
    if (!w) return true;
    return w.y > shY + torso * 0.45 && w.y < hipY + torso * 0.45 && sideOut(w, sh) < sideOut(e, sh) + sw * 0.15;
  };
  out.hips = !out.wide && akimbo(le, lw, ls) && akimbo(re, rw, rs);
  // FIST: one hand clearly above the shoulders (wrist, or the elbow if the wrist is lost)
  const up = (w, e) => (w && w.y < Math.min(ls.y, rs.y) - sw * 0.45) || (!w && e && e.y < Math.min(ls.y, rs.y) - sw * 0.25);
  out.fist = up(lw, le) || up(rw, re);
  return out;
}

/* ============================================================
   LAYOUT — two tall boards side by side with a gap.
   Each player gets a "panel"; all drawing for that player
   happens inside it. Calibration (C) lets you drag the hit
   circles onto the real stomp buttons.
   ============================================================ */
let calib = { on: false, drag: null };
let Calib = null;   // { stones: [[{x,y}x3],[...]], vp: [{x,y},{x,y}], r }
function calibKey() { return Settings.floorMode ? 'affie2.calib.floor' : 'affie2.calib.wall'; }
function loadCalibration() {
  const base = Settings.floorMode ? CONFIG.FLOOR_DEFAULT_STONES : CONFIG.DEFAULT_STONES;
  Calib = {
    stones: [base.map(s => ({ ...s })), base.map(s => ({ ...s }))],
    vp: [{ ...CONFIG.DEFAULT_VP }, { ...CONFIG.DEFAULT_VP }],
    r: CONFIG.DEFAULT_STONE_R,
  };
  try {
    const s = JSON.parse(localStorage.getItem(calibKey()) || 'null');
    if (s && s.stones && s.stones.length === 2) Calib = s;
  } catch (e) {}
}
function saveCalibration() { try { localStorage.setItem(calibKey(), JSON.stringify(Calib)); } catch (e) {} }

const Layout = {
  panels: [],
  area: { x: 0, y: 0, w: 0, h: 0 },
  compute() {
    let ph, pw, gap;
    if (Settings.fitWindow) {
      gap = Settings.gap * width; pw = (width - gap) / 2; ph = height;
    } else {
      ph = height * Settings.boardScale; pw = ph * Settings.boardAspect;
      gap = Settings.gap * width;
      if (pw * 2 + gap > width) { pw = (width - gap) / 2; ph = pw / Settings.boardAspect; }
    }
    const totalW = pw * 2 + gap;
    const x0 = (width - totalW) / 2 + Settings.offX * width, y0 = (height - ph) / 2 + Settings.offY * height;
    this.area = { x: x0, y: y0, w: totalW, h: ph };
    this.panels = [0, 1].map(p => {
      const x = x0 + p * (pw + gap), y = y0;
      const P = { p, x, y, w: pw, h: ph, u: pw / 100 };
      P.stones = Calib.stones[p].map(s => ({ x: x + s.x * pw, y: y + s.y * ph }));
      P.vp = { x: x + Calib.vp[p].x * pw, y: y + Calib.vp[p].y * ph };
      P.r = Calib.r * pw;
      P.foldY = y + CONFIG.FLOOR_FOLD * ph;
      return P;
    });
  },
};

// ---- perspective geometry inside a panel ----
function persp(z) { z = Math.max(z, -CONFIG.DEPTH_K * 0.6); return z / (z + CONFIG.DEPTH_K); }
// near = a point on the hit line; z = distance up the highway (0 = at the circle)
function trackPos(P, near, z) {
  if (Settings.floorMode) {
    // floor part: straight lanes from the circle up to the fold line
    const ZF = 4;
    const fold = { x: near.x, y: Math.min(P.foldY, near.y) };
    if (z < ZF) {
      const u = z / ZF;
      return { x: near.x, y: lerp(near.y, fold.y, u), k: 1 - u * 0.25 };
    }
    const s = persp(z - ZF);
    return { x: lerp(fold.x, P.vp.x, s), y: lerp(fold.y, P.vp.y, s), k: 0.75 * (1 - s) };
  }
  const s = persp(z);
  return { x: lerp(near.x, P.vp.x, s), y: lerp(near.y, P.vp.y, s), k: 1 - s };
}
function midP(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function laneEdges(P) {
  const [a, b, c] = P.stones;
  return [
    { x: a.x - (b.x - a.x) / 2, y: a.y - (b.y - a.y) / 2 },
    midP(a, b), midP(b, c),
    { x: c.x + (c.x - b.x) / 2, y: c.y + (c.y - b.y) / 2 },
  ];
}
function laneWidthAt(P, lane, z) {
  const E = laneEdges(P);
  const a = trackPos(P, E[lane], z), b = trackPos(P, E[lane + 1], z);
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// players currently in the game (player 1 is always in)
let joined = [true, false];
function activePlayers() { return [0, 1].filter(p => joined[p]); }
function isTeam() { return joined[0] && joined[1]; }

/* ============================================================
   WORLD — camera mirror, themed backdrop, highway, hit circles,
   particles, Affie in each player's corner.
   ============================================================ */
let scroll = 0;   // how far the highway has scrolled (drives scenery + dashes)

function drawMirrorFeed() {
  const v = Cams.rear, A = Layout.area;
  const vw = v ? (v.elt.videoWidth || 0) : 0, vh = v ? (v.elt.videoHeight || 0) : 0;
  Cams.rearLive = false;
  if (!Settings.cameraMirror || !v || !vw || v.elt.readyState < 2) return false;
  const sc = Math.max(A.w / vw, A.h / vh), w = vw * sc, h = vh * sc;
  push();
  if (Settings.flipMirror) { translate(A.x * 2 + A.w, 0); scale(-1, 1); }   // Settings → Flip mirror cam
  image(v, A.x + (A.w - w) / 2, A.y + (A.h - h) / 2, w, h);
  pop();
  Cams.rearLive = true;
  return true;
}

function clipPanel(P) { const c = C2(); c.save(); c.beginPath(); c.rect(P.x, P.y, P.w, P.h); c.clip(); }

function drawBackdrop(P, th, t, beat, mirror) {
  const c = C2();
  const a = mirror ? CONFIG.MIRROR_ART_OPACITY : 1;
  c.save(); c.globalAlpha = a;
  const hy = P.vp.y;
  c.fillStyle = linearG(0, P.y, 0, hy, [[0, th.sky[0]], [1, th.sky[1]]]);
  c.fillRect(P.x, P.y, P.w, hy - P.y + 1);
  c.fillStyle = linearG(0, hy, 0, P.y + P.h, [[0, th.ground[0]], [1, th.ground[1]]]);
  c.fillRect(P.x, hy, P.w, P.y + P.h - hy);
  // soft horizon glow that pulses with the beat
  c.fillStyle = linearG(0, hy - P.h * 0.06, 0, hy + P.h * 0.04, [[0, 'rgba(255,255,255,0)'], [0.6, `rgba(255,255,255,${0.12 + beat * 0.12})`], [1, 'rgba(255,255,255,0)']]);
  c.fillRect(P.x, hy - P.h * 0.06, P.w, P.h * 0.1);
  c.restore();
  c.save(); c.globalAlpha = mirror ? 0.85 : 1;
  th.ambient(P, t, beat, scroll);
  c.restore();
}

function drawHighway(P, th, t, beat, o = {}) {
  const c = C2();
  const E = laneEdges(P), FAR = CONFIG.Z_FAR * 2.2, NEAR = -1.2;
  const col = playerCol(P.p);
  c.save();
  // road
  const L0 = trackPos(P, E[0], NEAR), R0 = trackPos(P, E[3], NEAR), Lf = trackPos(P, E[0], FAR), Rf = trackPos(P, E[3], FAR);
  c.beginPath(); c.moveTo(L0.x, L0.y); c.lineTo(R0.x, R0.y); c.lineTo(Rf.x, Rf.y); c.lineTo(Lf.x, Lf.y); c.closePath();
  const lc = th.lane, op = o.mirror ? 0.55 : 0.92;
  c.fillStyle = linearG(0, L0.y, 0, Lf.y, [[0, rgba(lc, op)], [1, rgba(shade(lc, 0.7), op * 0.6)]]);
  c.fill();
  // lanes: glow when pressed or on the beat
  const now = millis();
  for (let i = 0; i < 3; i++) {
    const a = trackPos(P, E[i], NEAR), b = trackPos(P, E[i + 1], NEAR), cc = trackPos(P, E[i + 1], FAR), d = trackPos(P, E[i], FAR);
    const press = Math.max(0, 1 - (now - stoneFlash[P.p * 3 + i]) / 300);
    const glow = 0.06 + beat * 0.07 + press * 0.45;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(cc.x, cc.y); c.lineTo(d.x, d.y); c.closePath();
    c.fillStyle = linearG(0, a.y, 0, d.y, [[0, rgba(lighten(col, 0.3), glow)], [0.6, rgba(col, glow * 0.3)], [1, rgba(col, 0)]]);
    c.fill();
  }
  // neon edges
  for (const e of [E[0], E[3]]) {
    const a = trackPos(P, e, NEAR), b = trackPos(P, e, FAR);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
    c.lineWidth = P.u * (1.6 + beat * 0.8); c.strokeStyle = rgba(th.edge, 0.35); c.stroke();
    c.lineWidth = P.u * 0.6; c.strokeStyle = rgba(lighten(th.edge, 0.5), 0.95); c.stroke();
  }
  // scrolling dashes between lanes
  const spacing = 3, len = 1.3, off = scroll % spacing;
  for (const e of [E[1], E[2]]) {
    for (let z0 = -off - spacing; z0 < FAR * 0.8; z0 += spacing) {
      const a = trackPos(P, e, Math.max(NEAR, z0)), b = trackPos(P, e, z0 + len);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      c.lineCap = 'round'; c.lineWidth = Math.max(1, P.u * 0.9 * a.k); c.strokeStyle = rgba(th.divider, 0.75); c.stroke();
    }
  }
  // floor mode: show where the floor begins (helps line up the projector)
  if (Settings.floorMode && calib.on) {
    c.setLineDash([P.u * 2, P.u * 2]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.beginPath(); c.moveTo(P.x, P.foldY); c.lineTo(P.x + P.w, P.foldY); c.stroke(); c.setLineDash([]);
  }
  c.restore();
  // scenery marching past both sides
  drawScenery(P, th, t, beat, o.mirror);
}

function drawScenery(P, th, t, beat, mirror) {
  const E = laneEdges(P), spacing = 4.5, off = scroll % spacing;
  const items = [];
  for (let z = CONFIG.Z_FAR * 1.6 - off; z > 0.4; z -= spacing) items.push({ z, idx: Math.round((z + scroll) / spacing) });
  const span = Math.hypot(E[3].x - E[0].x, E[3].y - E[0].y);
  for (const it of items) {
    const alpha = constrain((it.z - 0.4) / 1.2, 0, 1) * (mirror ? 0.8 : 1);
    for (const side of [-1, 1]) {
      const base = side < 0 ? E[0] : E[3];
      const near = { x: base.x + side * span * 0.2, y: base.y };
      const Q = trackPos(P, near, it.z);
      if (Q.x < P.x - P.w * 0.2 || Q.x > P.x + P.w * 1.2) continue;
      const c = C2(); c.save(); c.globalAlpha *= alpha;
      th.scenery(Q.x, Q.y, P.h * 0.32 * Q.k, Math.abs(it.idx * 3 + (side > 0 ? 1 : 0)), t, beat);
      c.restore();
    }
  }
}

// the circles players stomp on
function drawHitCircles(P, t, beat, o = {}) {
  const c = C2(), now = millis(), col = playerCol(P.p);
  for (let i = 0; i < 3; i++) {
    const S = P.stones[i], r = P.r;
    const press = Math.max(0, 1 - (now - stoneFlash[P.p * 3 + i]) / 250);
    const want = o.glow ? o.glow[i] : 0;
    c.save();
    // flat ellipse = circle lying on the ground
    c.translate(S.x, S.y); c.scale(1, Settings.floorMode ? 1 : 0.5);
    if (want > 0) { c.beginPath(); c.arc(0, 0, r * (1.5 + 0.15 * Math.sin(t * 8)), 0, TWO_PI); c.fillStyle = rgba(col, 0.25 * want); c.fill(); }
    c.beginPath(); c.arc(0, 0, r * (1 + beat * 0.06 - press * 0.1), 0, TWO_PI);
    c.fillStyle = radialG(0, 0, r * 0.2, 0, 0, r, [[0, rgba(lighten(col, 0.6), 0.25 + press * 0.6)], [1, rgba(col, 0.12 + press * 0.5)]]);
    c.fill();
    c.lineWidth = Math.max(3, r * 0.14); c.strokeStyle = rgba(lighten(col, 0.4), 0.95); c.stroke();
    c.lineWidth = Math.max(1.5, r * 0.05); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke();
    c.restore();
    if (Settings.colorblind || o.symbols) drawLaneSymbol(S.x, S.y, r * 0.25, i, '#fff');
  }
}

// ---------- particles (canvas coordinates) ----------
let particles = [];
function burst(x, y, type, n, cols, scale = 1) {
  for (let i = 0; i < n; i++) {
    const col = Array.isArray(cols[0]) ? cols[i % cols.length] : cols;
    const a = random(TWO_PI), v = random(0.15, 0.6) * height * scale;
    if (type === 'sparkle') particles.push({ type, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - height * 0.2 * scale, s: random(0.008, 0.02) * height * scale, col, life: random(0.5, 0.9), age: 0 });
    else if (type === 'blob') particles.push({ type, x, y, vx: Math.cos(a) * v * 0.8, vy: -Math.abs(Math.sin(a)) * v * 1.2, s: random(0.008, 0.022) * height * scale, col, life: random(0.6, 1.0), age: 0 });
    else if (type === 'confetti') particles.push({ type, x: x + random(-0.5, 0.5) * (scale * width * 0.5), y: y + random(-0.1, 0) * height, vx: random(-0.05, 0.05) * height, vy: random(0.15, 0.35) * height, rot: random(TWO_PI), vr: random(-6, 6), s: random(0.007, 0.014) * height, col, life: 4.5, age: 0, ph: random(TWO_PI) });
    else if (type === 'firework') {
      const n2 = 26, fc = col;
      for (let k = 0; k < n2; k++) { const aa = k / n2 * TWO_PI, vv = height * random(0.25, 0.4) * scale; particles.push({ type: 'sparkle', x, y, vx: Math.cos(aa) * vv, vy: Math.sin(aa) * vv, s: height * 0.008 * scale, col: fc, life: 1.1, age: 0, grav: true }); }
    }
  }
}
function ring(x, y, r, col, life = 0.4, squash = 0.5) { particles.push({ type: 'ring', x, y, r, col, life, age: 0, squash }); }
function floatText(x, y, txt, size, col, o = {}) { particles.push({ type: 'text', x, y, txt, size, col, life: o.life || 0.9, age: 0, vy: o.vy === undefined ? -height * 0.08 : o.vy, pop: true, outline: o.outline }); }
function updateDrawParticles(dt) {
  const c = C2(), g = height * 1.6;
  for (const p of particles) {
    p.age += dt;
    const u = p.age / p.life, a = Math.max(0, 1 - Math.max(0, (u - 0.6) / 0.4));
    if (p.type === 'sparkle') {
      p.vx *= 0.94; p.vy *= 0.94; if (p.grav) p.vy += g * 0.15 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      drawSparkle(p.x, p.y, p.s * (1 - u * 0.5), p.col, a);
    } else if (p.type === 'blob') {
      p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      c.save(); c.globalAlpha = a; c.beginPath(); c.arc(p.x, p.y, p.s, 0, TWO_PI); c.fillStyle = rgba(p.col); c.fill();
      c.lineWidth = Math.max(1, p.s * 0.2); c.strokeStyle = rgba(shade(p.col, 0.5)); c.stroke(); c.restore();
    } else if (p.type === 'confetti') {
      p.x += (p.vx + Math.sin(p.age * 4 + p.ph) * height * 0.05) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.abs(Math.sin(p.age * 6 + p.ph)) + 0.15);
      c.fillStyle = rgba(p.col); c.fillRect(-p.s, -p.s * 0.6, p.s * 2, p.s * 1.2); c.restore();
    } else if (p.type === 'ring') {
      c.save(); c.globalAlpha = (1 - u) * 0.9; c.translate(p.x, p.y); c.scale(1, p.squash);
      c.beginPath(); c.arc(0, 0, p.r * (1 + u * 1.2), 0, TWO_PI); c.lineWidth = p.r * 0.15 * (1 - u) + 1; c.strokeStyle = rgba(p.col); c.stroke(); c.restore();
    } else if (p.type === 'text') {
      p.y += p.vy * dt;
      const k = p.pop ? easeOutBack(Math.min(1, u * 5)) : 1;
      drawText(p.txt, p.x, p.y, p.size * k, rgba(p.col), { outline: p.outline || rgba(PAL.ink), outlineW: p.size * 0.16, alpha: a, shadow: true });
    }
  }
  particles = particles.filter(p => p.age < p.life);
}

// ---------- Affie in each player's top-right corner ----------
const Guide = {
  bubble: [{ txt: '', t: 0 }, { txt: '', t: 0 }],
  hop: [0, 0],
  lastVoice: 0,
  // show a cheer bubble; voice it too if voice cues are on (not too often)
  cheer(p, key) {
    const txt = VOICE_LINES[key] || key;
    this.bubble[p] = { txt, t: millis() }; this.hop[p] = millis();
    if (millis() - this.lastVoice > 3500 && !Speech.speaking) { this.lastVoice = millis(); Speech.say(key, null, { cue: true }); }
  },
  show(p, txt, ms = 2500) { ms *= CONFIG.TEXT_HOLD; this.bubble[p] = { txt, t: millis(), ms }; this.hop[p] = millis(); },
  draw(P, t, beat, o = {}) {
    const s = P.w * (o.big ? 0.36 : 0.22);
    const x = o.x !== undefined ? o.x : P.x + P.w - s * 0.62, ground = o.y !== undefined ? o.y : P.y + s * 1.4;
    const hu = (millis() - this.hop[P.p]) / 450;
    const hop = (hu >= 0 && hu < 1 ? Math.sin(hu * PI) * s * 0.3 : 0) + beat * s * 0.04;
    const b = this.bubble[P.p];
    const talking = Speech.speaking || (millis() - b.t < 900);
    drawAffie(x, ground, s, { t, talking, hop, look: { x: -0.5, y: 0.35 }, outfit: themeById(Settings.theme).outfit, beat });
    const age = millis() - b.t, ms = b.ms || 2200;
    if (b.txt && age < ms) {
      const alpha = Math.min(1, age / 120) * Math.min(1, (ms - age) / 300);
      drawBubbleLeft(x - s * 0.55, ground - s * 0.95, P.w * 0.55, b.txt, alpha, P.u * 3.6, easeOutBack(Math.min(1, age / 250)));
    }
  },
};
// speech bubble whose tail points right (toward Affie)
function drawBubbleLeft(xr, y, maxW, txt, alpha, fs, pop = 1) {
  if (alpha <= 0 || !txt) return;
  const c = C2();
  const pad = fs * 0.6, lh = fs * 1.2;
  const lines = wrapLines(txt, maxW - pad * 2, fs);
  const w = Math.max(...lines.map(l => measure(l, fs, 600))) + pad * 2, h = lines.length * lh + pad * 1.3;
  c.save(); c.globalAlpha *= alpha;
  c.translate(xr, y + h / 2); c.scale(pop, pop); c.translate(-xr, -(y + h / 2));
  const x = xr - w;
  c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = fs * 0.6; c.shadowOffsetY = fs * 0.15;
  roundRectPath(c, x, y, w, h, fs * 0.7); c.fillStyle = '#fff'; c.fill();
  c.shadowColor = 'transparent';
  c.beginPath(); c.moveTo(xr - 2, y + h * 0.35); c.lineTo(xr + fs * 0.8, y + h * 0.75); c.lineTo(xr - 2, y + h * 0.7); c.closePath(); c.fill();
  c.lineWidth = Math.max(2, fs * 0.1); c.strokeStyle = rgba(PAL.ink);
  roundRectPath(c, x, y, w, h, fs * 0.7); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(xr - fs * 0.2, y + h * 0.37, fs * 0.25, h * 0.31);
  c.beginPath(); c.moveTo(xr - 1, y + h * 0.37); c.lineTo(xr + fs * 0.8, y + h * 0.75); c.lineTo(xr - 1, y + h * 0.68); c.stroke();
  lines.forEach((l, i) => drawText(l, x + pad, y + pad * 0.65 + lh * (i + 0.5), fs, rgba(PAL.ink), { align: 'left', weight: 600 }));
  c.restore();
}

// dark board for a player who hasn't joined
function drawDarkPanel(P, t, o = {}) {
  const c = C2(); c.save();
  c.fillStyle = '#000'; c.fillRect(P.x, P.y, P.w, P.h);
  if (o.joinPrompt) {
    const a = 0.35 + 0.2 * Math.sin(t * 3);
    c.globalAlpha = a;
    drawSunSymbol(P.x + P.w / 2, P.y + P.h * 0.4, P.w * 0.12, playerCol(1), t, 1);
    drawText('Stomp to join!', P.x + P.w / 2, P.y + P.h * 0.53, P.u * 6, '#fff', { outline: rgba(PAL.ink), outlineW: P.u });
    drawFootIcon(P.x + P.w / 2, P.y + P.h * 0.63, P.u * 9, t);
    c.globalAlpha = 1;
  }
  c.restore();
}
function drawFootIcon(x, y, s, t) {
  const c = C2(); c.save();
  const stomp = Math.max(0, Math.sin(t * 5)) * s * 0.15;
  c.translate(x, y - stomp);
  c.beginPath(); c.ellipse(0, 0, s * 0.22, s * 0.36, 0, 0, TWO_PI); c.fillStyle = '#ffd9b3'; c.fill(); iconOutline(c, s * 0.04);
  for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-s * 0.16 + i * s * 0.08, -s * 0.42 + Math.abs(i - 1) * s * 0.025, s * 0.045 + (i === 0 ? s * 0.02 : 0), 0, TWO_PI); c.fillStyle = '#ffd9b3'; c.fill(); iconOutline(c, s * 0.03); }
  c.restore();
  if (stomp < s * 0.02) { const c2 = C2(); c2.save(); c2.strokeStyle = 'rgba(255,255,255,0.7)'; c2.lineWidth = s * 0.04; c2.lineCap = 'round';
    for (const k of [-1, 1]) { c2.beginPath(); c2.moveTo(x + k * s * 0.3, y + s * 0.2); c2.lineTo(x + k * s * 0.45, y + s * 0.3); c2.stroke(); } c2.restore(); }
}

/* ============================================================
   GAMEPLAY — the rhythm run (Quick Play) and the Tutorial.
   Monsters ride down each player's highway in time with the
   music; stomp them as they touch the circle. You can't fail:
   misses just fizzle, and every finished run is a win.
   ============================================================ */

// ---- chart: where and when the monsters arrive, built from the song's melody ----
function buildChart(theme, diffKey, bpm, introBars, bars, melody, seed) {
  const D = CONFIG.DIFFICULTY[diffKey];
  const stepT = 60 / bpm / 4, introSteps = introBars * 16;
  const rnd = seededRand(seed);
  const degs = melody.map(m => m.deg), dMin = Math.min(...degs), dMax = Math.max(...degs);
  const laneOfDeg = d => Math.max(0, Math.min(2, Math.floor((d - dMin) / (dMax - dMin + 1) * 3)));
  const melAt = (bar, s16) => {   // latest melody note at or before this step in the bar
    let best = null;
    for (const m of melody) if (m.bar === bar && m.step % 16 <= s16) best = m;
    return best || melody.find(m => m.bar === bar) || { deg: 5 };
  };
  const charts = [[], []];
  const mid = Math.floor(bars / 2);
  const barT = b => (introSteps + b * 16) * stepT;
  const poseBreaks = [];
  // Level 3: several power-pose breaks spread through the song (2 bars each, announced a beat early)
  if (D.poseBreak) for (const [f, pose] of D.poseBreak) {
    const bb = Math.round(bars * f);
    poseBreaks.push({ t0: barT(bb), t1: barT(bb + 2), pose, key: 'pose_' + pose, done: [false, false] });
  }
  // this world's challenge twist, about two thirds of the way through
  const tw = theme.twist || null;
  const secA = Math.max(mid + 4, Math.floor(bars * 0.66)), secLen = tw && tw.kind === 'pose' ? 2 : 4;
  const twist = tw ? { ...tw, id: theme.id, a: secA, b: secA + secLen, t0: barT(secA), t1: barT(secA + secLen) } : null;
  if (tw && tw.kind === 'pose') poseBreaks.push({ t0: twist.t0, t1: twist.t1, pose: tw.pose, key: 'tw_' + theme.id, label: tw.name, done: [false, false] });
  const inPB = bar => poseBreaks.some(pb => bar >= Math.round(pb.t0 / stepT - introSteps) / 16 && bar < Math.round(pb.t1 / stepT - introSteps) / 16);
  const prevLane = [[-1, -1], [-1, -1]];
  for (let bar = 0; bar < bars; bar++) {
    if (inPB(bar)) continue;
    const inTw = twist && bar >= twist.a && bar < twist.b;
    let steps;
    if (inTw && (tw.kind === 'shower' || tw.kind === 'double')) {   // one step busier than the level's normal pattern
      steps = D.density === 'sparse' ? [0, 8] : [0, 4, 8, 12];   // never two stones at once, never faster stomps
    }
    else if (D.density === 'sparse') steps = bar % 2 ? [0, 8] : [0];   // Level 1: one or two stomps a bar
    else if (bar === 0 || bar % 8 === 7) steps = [0, 8];
    else if (D.density === 'half') steps = [0, 8];
    else if (D.density === 'mid') {   // beats 1 and 3, plus some 2 and 4 that follow the melody
      steps = [0, 8];
      for (const s of [4, 12]) if (melody.some(m => m.bar === bar && m.step % 16 === s) && rnd() < 0.55) steps.push(s);
      if (steps.length === 2 && rnd() < 0.4) steps.push(12);
    } else if (D.density === 'beat') steps = [0, 4, 8, 12];
    else {
      steps = [0, 4, 8, 12];
      for (const m of melody) if (m.bar === bar && (m.step % 16) % 2 === 0 && !steps.includes(m.step % 16) && rnd() < 0.7) steps.push(m.step % 16);
    }
    steps.sort((a, b) => a - b);
    for (const s16 of steps) {
      const t = (introSteps + bar * 16 + s16) * stepT;
      const base = laneOfDeg(melAt(bar, s16).deg);
      for (const p of [0, 1]) {
        let lane = p === 0 ? base : (2 - base + (rnd() < 0.35 ? 1 : 0)) % 3;
        const pl = prevLane[p];
        if (pl[0] === lane && pl[1] === lane) lane = (lane + 1 + Math.floor(rnd() * 2)) % 3;
        pl[1] = pl[0]; pl[0] = lane;
        const note = { t, lane, p, seed: rnd() * 100, label: CONFIG.GRUMPS[Math.floor(rnd() * CONFIG.GRUMPS.length)], judged: null };
        if (inTw) {
          note.tw = tw.kind;
          if (tw.kind === 'turbo') note.travelMul = 0.62;
          if (tw.kind === 'slide') note.from = (lane + 1 + Math.floor(rnd() * 2)) % 3;
        }
        charts[p].push(note);
      }
    }
  }
  return { charts, poseBreaks, twist, start: charts[0][0] ? charts[0][0].t : 0, end: charts[0].length ? charts[0][charts[0].length - 1].t : 1 };
}

function newTrack() { return { notes: [], combo: 0, maxCombo: 0, score: 0, counts: { perfect: 0, great: 0, good: 0, miss: 0 }, missRun: 0, perfRun: 0, mult: 1, poseBonus: false, comboT: 0 }; }

class PlayScene {
  constructor(o) {
    this.tutorial = !!o.tutorial;
    this.diff = o.diff || 'easy';
    this.D = CONFIG.DIFFICULTY[this.diff];
    this.theme = themeById(Settings.theme);
    this.players = activePlayers();
    this.team = isTeam();
    const pool = this.team ? (this.theme.team || CONFIG.TEAM_AFFIRMATIONS) : (this.theme.affirmations || CONFIG.AFFIRMATIONS);
    this.words = pool[Math.floor(Math.random() * pool.length)];
    this.earned = [];            // word tiles earned so far: { text, col, t }
    this.tracks = [newTrack(), newTrack()];
    this.stage = ''; this.stageT = millis(); this.c0 = millis();
    this.travel = this.D.travel;
    this.wordTimes = [];
    this.posed = [false, false];
    this.bigT = 0;               // 0..1, sentence grows big at the end
    this.timers = [];
    Speech.cancel();
    Music.stop();
    if (this.tutorial) { this.travel = 2.6; this.enter('t_intro'); }
    else this.enter('count');
  }
  // ---------- helpers ----------
  clock() { return this.songOn ? Music.time() : (millis() - this.c0) / 1000; }
  after(ms, fn) { const id = this.stageId; this.timers.push({ at: millis() + ms, fn, id }); }
  leave() {   // called when another scene takes over (Escape, R, results)
    this.stage = 'left';
    if (this.listen) { this.listen.cancel(); this.listen = null; }
    this.stageId = (this.stageId || 0) + 1;
    AudioEngine.duck(1);
  }
  say(key, fn, cue = false) { const id = this.stageId; Speech.say(key, () => { if (id === this.stageId && fn) fn(); }, { cue }); }
  judgeWindows() { const k = (this.tutorial ? 1.45 : this.D.window); return { perfect: CONFIG.JUDGE.perfect * k / 1000, great: CONFIG.JUDGE.great * k / 1000, good: CONFIG.JUDGE.good * k / 1000 }; }
  allNotes() { return this.players.flatMap(p => this.tracks[p].notes); }
  teamScore() { return this.players.reduce((s, p) => s + this.tracks[p].score, 0); }

  enter(stage) {
    this.stage = stage; this.stageT = millis(); this.stageId = (this.stageId || 0) + 1;
    const we = this.team;
    switch (stage) {
      // ---------------- Quick Play ----------------
      case 'count': {
        const introBars = 2;
        this.startSong(this.D.bars, introBars, this.diff);
        this.say('ready', null, true);
        break;
      }
      // ---------------- Tutorial ----------------
      case 't_intro':
        Music.play(this.theme, { mode: 'menu' });
        Guide.show(0, VOICE_LINES[we ? 't_intro_we' : 't_intro'], 6000); if (we) Guide.show(1, VOICE_LINES.t_intro_we, 6000);
        this.say(we ? 't_intro_we' : 't_intro', () => this.after(300, () => { this.tLane = 0; this.enter('t_lane'); }));
        break;
      case 't_lane': {
        const lane = [1, 0, 2][this.tLane];
        const key = ['t_center', 't_left', 't_right'][this.tLane];
        this.c0 = millis();
        for (const p of this.players) {
          this.tracks[p].notes.push({ t: 2.2, lane, p, seed: Math.random() * 100, label: CONFIG.GRUMPS[this.tLane], judged: null, wait: true });
        }
        this.players.forEach(p => Guide.show(p, VOICE_LINES[key], 4000));
        this.say(key);
        break;
      }
      case 't_beat':
        this.players.forEach(p => Guide.show(p, VOICE_LINES.t_beat, 5000));
        Music.stop();
        this.say('t_beat', () => this.startSong(8, 2, 'easy'));
        break;
      case 't_pose':
        Music.play(this.theme, { mode: 'menu' });
        this.pose = 'wide'; this.posed = [false, false];
        this.players.forEach(p => Guide.show(p, VOICE_LINES.t_pose, 5000));
        this.say('t_pose');
        this.after(20000, () => this.poseDone());
        break;
      // ---------------- ending (both modes) ----------------
      case 'sentence':
        this.pose = null;
        AudioEngine.duck(CONFIG.SAY_DUCK);
        while (this.earned.length < this.words.length) this.awardWord(this.earned.length, true);
        this.after(900, () => {
          this.readT0 = millis();
          // words light up one by one (~0.4 s per word); wait for both the voice and the highlight
          const readMs = this.words.join(' ').split(' ').length * 400 + 150;
          this.say(affKey(this.words), () => this.after(Math.max(300, this.readT0 + readMs + 300 - millis()), () => this.enter('say')));
        });
        break;
      case 'say':
        this.heard = null;
        this.players.forEach(p => Guide.show(p, VOICE_LINES[we ? 'say_it_we' : 'say_it'], 3000));
        this.say(we ? 'say_it_we' : 'say_it', () => {
          this.listening = true;
          this.listen = Mic.listen(this.words, ok => {
            if (this.stage !== 'say') return;
            this.listening = false; this.heard = ok;
            if (ok) {
              // the peak of the game: big cheer, words burst, Affie says it back
              this.saidT = millis();
              Sfx.fanfare(true);
              for (const p of this.players) {
                const P = Layout.panels[p];
                Guide.show(p, VOICE_LINES.heard, 3500);
                burst(P.x + P.w / 2, P.y + P.h * 0.4, 'confetti', 70, PAL.confetti, 0.9);
                burst(P.x + P.w / 2, P.y + P.h * 0.4, 'sparkle', 40, this.theme.burst);
              }
              this.say('heard', () => this.say(affKey(this.words), () => this.after(Math.max(400, this.saidT + 3000 - millis()), () => this.enter('fist'))));
            } else this.after(400, () => this.enter('fist'));
          });
        });
        break;
      case 'fist':
        AudioEngine.duck(1);
        this.pose = 'fist'; this.posed = [false, false];
        this.players.forEach(p => Guide.show(p, VOICE_LINES.pose_fist, 3000));
        this.say('pose_fist');
        this.after(this.tutorial ? 15000 : 7000, () => this.poseDone());
        break;
      case 'celebrate':
        this.pose = null;
        if (!this.tutorial && Settings.photos) {
          const snap = () => { this.photo = Photos.capture(); if (this.photo) { this.flashT = millis(); Sfx.shutter(); } return !!this.photo; };
          if (!snap()) setTimeout(snap, 300);   // pose camera hiccup: try once more
        }
        Sfx.fanfare(false);
        for (const p of this.players) { const P = Layout.panels[p]; burst(P.x + P.w / 2, P.y, 'confetti', 60, PAL.confetti, 0.5); }
        if (this.tutorial) {
          this.say('t_done');
          this.players.forEach(p => Guide.show(p, VOICE_LINES.t_done, 4000));
          this.after(4500, () => goMenu());
        } else this.after(1200, () => setScene(new ResultsScene(this)));
        break;
    }
  }

  startSong(bars, introBars, diffKey) {
    const D = CONFIG.DIFFICULTY[diffKey];
    this.songDiff = diffKey; this.travel = D.travel; this.introBars = introBars;
    const bpmStart = Music.play(this.theme, { mode: 'game', bpmMul: D.bpm / this.theme.music.bpm, bars: introBars + bars + 1, introBars, onEnd: () => this.songEnd() });
    const chart = buildChart(this.tutorial ? { ...this.theme, twist: null } : this.theme, diffKey, Music.bpm, introBars, bars, Music.melody.filter(m => m.bar < bars), hashStr(this.theme.id + diffKey) + (this.tutorial ? 3 : 0));   // same song = same notes, so players can learn it
    if (Music.fileMode) {   // real music file: notes on a plain beat grid
      for (const ch of chart.charts) for (const n of ch) n.t = Math.round(n.t / (60 / Music.bpm / 2)) * (60 / Music.bpm / 2);
    }
    for (const p of [0, 1]) { this.tracks[p].notes = this.tracks[p].notes.filter(n => n.judged).concat(chart.charts[p]); }
    this.poseBreaks = this.tutorial ? [] : chart.poseBreaks;
    this.twist = this.tutorial ? null : chart.twist;
    this.songStart = chart.start; this.songEnd_ = chart.end;
    // when the word tiles are earned
    const W = this.words.length, already = this.earned.length;
    this.wordTimes = [];
    for (let k = already; k < W; k++) this.wordTimes.push({ k, t: chart.start + (chart.end - chart.start) * (k - already + 1) / (W - already) + 0.25 });
    this.songOn = true;
    this.c0 = millis();
    if (!this.tutorial) this.stage = 'song';
    else this.stage = 't_song';
    return bpmStart;
  }
  songEnd() {
    if (!this.songOn) return;
    this.songOn = false;
    // anything not judged yet counts as a miss (quietly)
    for (const n of this.allNotes()) if (!n.judged) { n.judged = 'miss'; n.hitAt = millis(); if (!n.wait) this.tracks[n.p].counts.miss++; }
    if (this.tutorial) this.enter('t_pose');
    else { Music.play(this.theme, { mode: 'menu' }); this.enter('sentence'); }
  }
  awardWord(k, quiet) {
    if (this.earned.length > k) return;
    const col = TILE_COLS[k % TILE_COLS.length];
    this.earned.push({ text: this.words[k], col, t: millis() });
    if (!quiet) {
      Sfx.word();
      for (const p of this.players) {
        const P = Layout.panels[p];
        Guide.show(p, VOICE_LINES.word, 1800);
        burst(P.x + P.w / 2, P.y + P.h * 0.17, 'sparkle', 18, [[255, 255, 255], col]);
      }
    }
  }

  // ---------- input ----------
  onStomp(p, lane) {
    if (!this.players.includes(p)) return;
    const notes = this.tracks[p].notes;
    const now = this.clock() - Settings.inputOffsetMs / 1000;
    const W = this.judgeWindows();
    let best = null, bd = 1e9;
    for (const n of notes) {
      if (n.judged || n.lane !== lane) continue;
      let d = n.t - now;
      if (n.wait) { if (d > 0.7) continue; d = Math.max(0, d) * 0.1; }
      else if (Math.abs(d) > W.good) continue;
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = n; }
    }
    const P = Layout.panels[p], S = P.stones[lane];
    if (!best) { Sfx.tap(); ring(S.x, S.y, P.r, [255, 255, 255], 0.3); return; }
    const j = bd <= W.perfect ? 'perfect' : bd <= W.great ? 'great' : 'good';
    this.hit(best, j);
  }
  onPoseKey(p) { const pb = this.inPoseBreak(); if (pb) this.onPose(p, pb.pose); else if (this.pose) this.onPose(p, this.pose); }
  onPose(p, name) {
    if (!this.players.includes(p)) return;
    const pb = this.inPoseBreak();
    if (pb && name === pb.pose) {
      const tr = this.tracks[p];
      if (!pb.done[p]) {
        pb.done[p] = true; tr.poseBonus = true; tr.score += 500; Sfx.pose();
        const P = Layout.panels[p];
        floatText(P.x + P.w / 2, P.y + P.h * 0.45, 'POSE BONUS +500!', P.u * 7, [255, 230, 90]);
        burst(P.x + P.w / 2, P.y + P.h * 0.45, 'sparkle', 25, this.theme.burst);
      }
      return;
    }
    if (!this.pose || name !== this.pose || this.posed[p]) return;
    if (millis() - this.stageT < 500) return;
    this.posed[p] = true; Sfx.pose();
    const P = Layout.panels[p];
    burst(P.x + P.w / 2, P.y + P.h * 0.5, 'sparkle', 20, this.theme.burst);
    if (this.players.every(q => this.posed[q])) this.poseDone();
  }
  poseDone() {
    if (this.stage === 't_pose') { this.players.forEach(p => Guide.show(p, VOICE_LINES.t_words, 3500)); this.say('t_words', () => { Music.play(this.theme, { mode: 'menu' }); this.enter('sentence'); }); this.stage = 't_pose_done'; }
    else if (this.stage === 'fist') this.enter('celebrate');
  }
  inPoseBreak() {
    if (!this.poseBreaks || !this.songOn) return null;
    const t = this.clock();
    return this.poseBreaks.find(b => t > b.t0 - 0.3 && t < b.t1) || null;
  }
  posesWanted() {
    const pb = this.inPoseBreak();
    if (pb) return [pb.pose];
    return this.pose ? [this.pose] : [];
  }
  skip() {
    if (this.stage === 'song' || this.stage === 't_song') { Music.stop(); this.songEnd(); }
    else if (this.stage === 't_lane') { for (const n of this.allNotes()) if (!n.judged) this.hit(n, 'perfect'); }
    else if (this.stage === 't_intro') { this.tLane = 0; this.enter('t_lane'); }
    else if (this.stage === 't_pose' || this.stage === 'fist') this.poseDone();
    else if (this.stage === 'say' && this.listen) this.listen.cancel();
    else if (this.stage === 'sentence') this.enter('say');
  }

  hit(n, j) {
    n.judged = j; n.hitAt = millis();
    const tr = this.tracks[n.p], P = Layout.panels[n.p], S = P.stones[n.lane];
    tr.counts[j]++; tr.combo++; tr.maxCombo = Math.max(tr.maxCombo, tr.combo); tr.missRun = 0;
    if (tr.combo % 10 === 0) tr.mult = Math.min(4, tr.mult + 1);   // +1 step every 10 in a row
    const mult = tr.mult;
    tr.score += CONFIG.POINTS[j] * mult;
    tr.perfRun = j === 'perfect' ? tr.perfRun + 1 : 0;
    Sfx.smash(j);
    const spec = this.theme.monsters[n.p];
    const js = JUDGE_STYLE[j], jc = Settings.colorblind ? js.cb : js.col;
    burst(S.x, S.y - P.r * 0.5, 'blob', j === 'perfect' ? 14 : 9, [spec.pal.base, spec.pal.light, spec.pal.dark], 0.8);
    burst(S.x, S.y - P.r * 0.5, 'sparkle', j === 'perfect' ? 16 : 7, this.theme.burst, 0.8);
    ring(S.x, S.y, P.r * 1.1, jc, 0.45, Settings.floorMode ? 1 : 0.5);
    if (j === 'perfect') ring(S.x, S.y, P.r * 1.6, [255, 255, 255], 0.5, Settings.floorMode ? 1 : 0.5);
    this.judgePop(n.p, n.lane, j);
    floatText(S.x, S.y - P.r * 2.6, '+' + CONFIG.POINTS[j] * mult, P.u * 3.2, [255, 255, 255], { life: 0.6 });
    if (tr.combo > 0 && tr.combo % 10 === 0) {
      Sfx.combo(tr.combo); tr.comboT = millis();
      Guide.cheer(n.p, ['cheer_3', 'cheer_6', 'cheer_7', 'cheer_4', 'cheer_8', 'cheer_10'][(tr.combo / 10 - 1) % 6]);
      burst(P.x + P.w / 2, P.y + P.h * 0.6, 'sparkle', 25, this.theme.burst);
    } else if (tr.perfRun === 5) Guide.cheer(n.p, ['cheer_1', 'cheer_2', 'cheer_9'][Math.floor(Math.random() * 3)]);
    // tutorial: next step once every player smashed their monster
    if (this.stage === 't_lane' && this.players.every(p => this.tracks[p].notes.every(x => x.judged))) {
      this.players.forEach(p => Guide.show(p, VOICE_LINES.t_nice, 1500));
      this.stage = 't_lane_done';
      this.say('t_nice', () => {
        this.tLane++;
        if (this.tLane < 3) this.enter('t_lane'); else this.enter('t_beat');
      });
    }
  }
  judgePop(p, lane, j) {
    const P = Layout.panels[p], S = P.stones[lane], js = JUDGE_STYLE[j];
    const col = Settings.colorblind ? js.cb : js.col;
    this.pops = this.pops || [];
    this.pops.push({ p, x: S.x, y: S.y - P.r * 1.9, j, col, t: millis() });
  }

  // ---------- update ----------
  update(dt) {
    const now = millis();
    for (const tm of this.timers.slice()) if (now >= tm.at) { this.timers.splice(this.timers.indexOf(tm), 1); if (tm.id === this.stageId) tm.fn(); }
    const songMoving = this.songOn || this.stage === 't_lane' || this.stage === 't_intro';
    scroll += dt * (songMoving ? (this.songOn ? Music.bpm / 20 : 4) : 1.2);
    const t = this.clock() - Settings.inputOffsetMs / 1000;
    const W = this.judgeWindows();
    if (this.songOn) {
      for (const n of this.allNotes()) {
        if (!n.judged && !n.wait && t - n.t > W.good) {
          n.judged = 'miss'; n.hitAt = now;
          const tr = this.tracks[n.p];
          tr.counts.miss++; tr.combo = 0; tr.perfRun = 0; tr.missRun++;
          tr.mult = Math.max(1, tr.mult - 1);   // a miss only drops one step, never back to x1
          Sfx.miss();
          this.judgePop(n.p, n.lane, 'miss');
          if (tr.missRun === 4) Guide.cheer(n.p, ['cheer_5', 'cheer_9'][Math.floor(Math.random() * 2)]);
        }
      }
      for (const w of this.wordTimes) if (!w.done && t >= w.t) { w.done = true; this.awardWord(w.k); }
      for (const pb of this.poseBreaks || []) if (!pb.ann && t > pb.t0 - 1.2) { pb.ann = true; this.players.forEach(p => Guide.show(p, VOICE_LINES[pb.key], 3000)); this.say(pb.key, null, true); }
      const tw = this.twist;
      if (tw && tw.kind !== 'pose' && !tw.ann && t > tw.t0 - this.travel - 0.8) { tw.ann = t; this.players.forEach(p => Guide.show(p, VOICE_LINES['tw_' + tw.id], 3000)); this.say('tw_' + tw.id, null, true); }
    }
    const target = ['sentence', 'say', 'fist', 'celebrate'].includes(this.stage) ? 1 : 0;
    this.bigT += (target - this.bigT) * Math.min(1, dt * 4);
  }

  // ---------- drawing ----------
  draw(t) {
    const beat = Music.pulse();
    const mirror = Cams.rearLive;
    for (const p of [0, 1]) {
      const P = Layout.panels[p];
      if (!this.players.includes(p)) { drawDarkPanel(P, t); continue; }
      clipPanel(P);
      drawBackdrop(P, this.theme, t, beat, mirror);
      drawHighway(P, this.theme, t, beat, { mirror });
      const glow = [0, 0, 0];
      if (this.stage === 't_lane') for (const n of this.tracks[p].notes) if (!n.judged) glow[n.lane] = 1;
      drawHitCircles(P, t, beat, { glow });
      this.drawNotes(P, t);
      this.drawTwistBanner(P, t);
      this.drawPops(P);
      C2().restore();
    }
  }
  drawOverlay(t) {   // drawn after particles
    const beat = Music.pulse();
    for (const p of this.players) {
      const P = Layout.panels[p];
      clipPanel(P);
      this.drawHUD(P, t, beat);
      if (this.inPoseBreak() || this.pose) this.drawPosePrompt(P, t);
      if (this.stage === 'count' || (this.stage === 'song' && this.clock() < this.songStart)) this.drawCountdown(P);
      if (this.stage === 'say' && !this.saidT) this.drawSayIt(P, t);
      if (this.stage === 'fist' && Settings.photos && !this.tutorial) {
        drawCameraIcon(P.x + P.w * 0.18, P.y + P.h * 0.53, P.u * 9, true);
        drawText('Smile!', P.x + P.w * 0.18, P.y + P.h * 0.53 + P.u * 7, P.u * 3.6, '#fff', { outline: rgba(PAL.ink), outlineW: P.u * 0.7 });
      }
      if (this.flashT) { const a = 1 - (millis() - this.flashT) / 500; if (a > 0) { const c = C2(); c.save(); c.fillStyle = `rgba(255,255,255,${a * 0.9})`; c.fillRect(P.x, P.y, P.w, P.h); c.restore(); } }
      Guide.draw(P, t, beat);
      C2().restore();
    }
  }
  drawNotes(P, t) {
    const tr = this.tracks[P.p], now = this.clock(), ms = millis();
    const spec = this.theme.monsters[P.p];
    const E = laneEdges(P);
    const list = [];
    for (const n of tr.notes) {
      let dt = n.t - now;
      if (n.wait && !n.judged) dt = Math.max(0, dt);
      let z = dt / (this.travel * (n.travelMul || 1)) * CONFIG.Z_FAR;
      if (z > CONFIG.Z_FAR * 1.1) continue;
      let alpha = constrain((CONFIG.Z_FAR * 1.1 - z) / (CONFIG.Z_FAR * 0.25), 0, 1), squash = 0;
      if (n.judged && n.judged !== 'miss') {
        const age = (ms - n.hitAt) / 1000;
        if (age > 0.35) continue;
        z = 0; squash = easeOutCubic(age / 0.12); alpha = 1 - Math.max(0, (age - 0.2) / 0.15);
      } else if (n.judged === 'miss') {
        const age = (ms - n.hitAt) / 1000;
        if (age > 0.5) continue;
        alpha = (1 - age / 0.5) * 0.6;
      }
      list.push({ n, z, alpha, squash });
    }
    list.sort((a, b) => b.z - a.z);
    for (const it of list) {
      const n = it.n;
      let near = P.stones[n.lane];
      if (n.tw && !n.judged) {   // twist motion: settles into the real lane well before the circle
        const settle = constrain((it.z - CONFIG.Z_FAR * 0.3) / (CONFIG.Z_FAR * 0.4), 0, 1);
        if (n.tw === 'slide' && n.from !== undefined) {
          const a = P.stones[n.from], k = settle * settle * (3 - 2 * settle);
          near = { x: lerp(near.x, a.x, k), y: lerp(near.y, a.y, k) };
        } else if (n.tw === 'wobble') {
          const gap = Math.abs(P.stones[1].x - P.stones[0].x);
          near = { x: near.x + Math.sin(t * 3.2 + n.seed) * gap * 0.7 * settle, y: near.y };
        }
      }
      const Q = trackPos(P, near, it.z);
      const lw = laneWidthAt(P, n.lane, Math.max(0, it.z));
      const s = lw * 0.95;
      const wait = n.wait && !n.judged && n.t - now <= 0;
      const bob = wait ? Math.abs(Math.sin(t * 6)) * s * 0.12 : 0;
      // approach ring: closes in on the circle as the monster arrives
      if (!n.judged && it.z < CONFIG.Z_FAR * 0.25 && it.z > 0) {
        const u = it.z / (CONFIG.Z_FAR * 0.25);
        const c = C2(); c.save(); c.translate(near.x, near.y); c.scale(1, Settings.floorMode ? 1 : 0.5);
        c.beginPath(); c.arc(0, 0, P.r * (1 + u * 1.2), 0, TWO_PI); c.lineWidth = P.r * 0.1; c.strokeStyle = rgba(playerCol(P.p), 0.8 * (1 - u)); c.stroke(); c.restore();
      }
      if (n.tw === 'turbo' && !n.judged && it.z > 0.5) {   // speed streaks behind turbo monsters
        const F = trackPos(P, near, it.z + 2.5), c = C2(); c.save(); c.lineCap = 'round';
        for (const dx of [-0.3, 0, 0.3]) { c.beginPath(); c.moveTo(Q.x + dx * s, Q.y - s * 0.3); c.lineTo(F.x + dx * s * 0.6, F.y - s * 0.2); c.lineWidth = s * 0.06; c.strokeStyle = rgba(this.twist ? this.twist.col : [255, 220, 60], 0.55 * it.alpha); c.stroke(); }
        c.restore();
      }
      drawGrump(Q.x, Q.y - bob, s, spec, { t, squash: it.squash, alpha: it.alpha, seed: n.seed, beat: Music.pulse() });
      const signA = it.alpha * constrain((Q.k - 0.1) / 0.18, 0, 1) * (n.judged || it.z < -0.3 ? 0 : 1);   // tags show from far away so there's time to read them
      if (n.label) drawGrumpSign(Q.x, Q.y - bob - s * 0.95, s, n.label, signA, Settings.colorblind);
      if (Settings.colorblind && !n.judged) drawLaneSymbol(Q.x, Q.y - s * 0.05, s * 0.09, n.lane, '#fff');
    }
  }
  drawTwistBanner(P, t) {
    const tw = this.twist;
    if (!tw || tw.kind === 'pose' || !tw.ann || !this.songOn) return;
    const now = this.clock();
    if (now > tw.t1) return;
    const age = now - tw.ann, a = constrain(age / 0.3, 0, 1) * constrain((tw.t1 - now) / 0.6, 0, 1);
    const pop = age < 0.4 ? easeOutBack(age / 0.4) : 1 + Music.pulse() * 0.06;
    const x = P.x + P.w / 2, y = P.y + P.h * 0.16;
    softGlow(x, y, P.w * 0.3, tw.col, 0.35 * a);
    drawText(tw.name, x, y, P.u * 6.5 * pop, rgba(lighten(tw.col, 0.35), a), { weight: 700, outline: rgba(NEON_INK, a), outlineW: P.u * 1.2 });
  }
  drawPops(P) {
    if (!this.pops) return;
    const ms = millis();
    this.pops = this.pops.filter(q => ms - q.t < 700);
    for (const q of this.pops) {
      if (q.p !== P.p) continue;
      const u = (ms - q.t) / 700, js = JUDGE_STYLE[q.j];
      const k = easeOutBack(Math.min(1, u * 4)), a = 1 - Math.max(0, (u - 0.6) / 0.4);
      const y = q.y - u * P.u * 4;
      if (q.j === 'miss') { drawText('miss', q.x, y, P.u * 3.5, 'rgba(230,230,240,0.85)', { alpha: a, outline: 'rgba(40,30,70,0.6)', outlineW: P.u * 0.5 }); continue; }
      drawText(js.text, q.x, y, P.u * 5.2 * k, rgba(q.col), { alpha: a, outline: rgba(PAL.ink), outlineW: P.u * 1.1, shadow: true });
      for (let i = 0; i < js.stars; i++) drawStarShape(q.x + (i - (js.stars - 1) / 2) * P.u * 4, y - P.u * 4.6, P.u * 1.6 * k, '#ffd23f', P.u * 0.3);
    }
  }
  drawHUD(P, t, beat) {
    const u = P.u, tr = this.tracks[P.p];
    // song progress bar across the top
    if (this.songEnd_ && (this.songOn || this.stage === 't_song')) {
      const prog = constrain((this.clock() - this.songStart) / (this.songEnd_ - this.songStart), 0, 1);
      const c = C2(); c.save();
      roundRectPath(c, P.x + u * 4, P.y + u * 2, P.w - u * 8, u * 1.6, u * 0.8); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();
      roundRectPath(c, P.x + u * 4, P.y + u * 2, (P.w - u * 8) * prog, u * 1.6, u * 0.8); c.fillStyle = rgba(playerCol(P.p)); c.fill();
      for (const w of this.wordTimes) {
        const wx = P.x + u * 4 + (P.w - u * 8) * constrain((w.t - this.songStart) / (this.songEnd_ - this.songStart), 0, 1);
        drawStarShape(wx, P.y + u * 2.8, u * 1.6, w.done ? '#ffd23f' : 'rgba(255,255,255,0.5)', u * 0.25);
      }
      c.restore();
    }
    // score (team score when playing together)
    const sc = this.team ? this.teamScore() : tr.score;
    drawText(sc.toLocaleString(), P.x + u * 5, P.y + u * 9, u * 7, '#fff', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 1.2, shadow: true });
    if (this.team) drawText('TEAM', P.x + u * 5, P.y + u * 14.5, u * 3, '#ffd23f', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 0.7 });
    drawPlayerSymbol(P.p, P.x + u * 5 + u * 3, P.y + u * (this.team ? 20 : 16), u * 3, t, 1);
    // combo
    if (tr.combo >= 3 && !this.inPoseBreak() && (this.songOn || this.stage.startsWith('t_'))) {
      const pop = 1 + Math.max(0, 1 - (millis() - tr.comboT) / 400) * 0.4;
      const y = P.y + P.h * 0.62;
      const mult = tr.mult;
      drawText(tr.combo + ' COMBO', P.x + P.w / 2, y, u * 5.5 * pop * (1 + beat * 0.05), rgba(lighten(playerCol(P.p), 0.5)), { outline: rgba(PAL.ink), outlineW: u * 1.1, alpha: 0.9, shadow: true });
      if (mult > 1) drawText('x' + mult, P.x + P.w / 2, y + u * 5.5, u * 4, '#ffd23f', { outline: rgba(PAL.ink), outlineW: u * 0.9 });
    }
    this.drawSentence(P, t, beat);
    if (this.saidT && millis() - this.saidT < 3000 && this.stage === 'say') {
      const k = (millis() - this.saidT) / 1000, sz = P.u * 10 * (k < 0.4 ? easeOutBack(k / 0.4) : 1 + Music.pulse() * 0.05);
      drawText('YOU SAID IT!', P.x + P.w / 2, P.y + P.h * 0.6, sz, '#ffd34d', { weight: 700, outline: rgba(NEON_INK), outlineW: sz * 0.12, shadow: true, alpha: constrain((3 - k) / 0.5, 0, 1) });
    }
  }
  drawSentence(P, t, beat) {
    const u = P.u, b = easeInOut(this.bigT);
    const W = this.words.length;
    const h = lerp(u * 7, u * 13, b);
    const fs = h * 0.5;
    const widths = this.words.map(w => Math.max(h * 1.2, measure(w, fs) + h * 0.7));
    const gap = h * 0.25;
    let total = widths.reduce((a, c) => a + c, 0) + gap * (W - 1);
    let scale = Math.min(1, (P.w * 0.92) / total);
    const cy = lerp(P.y + P.h * 0.26, P.y + P.h * 0.4, b);
    // two lines when it doesn't fit big
    let x = P.x + P.w / 2 - total * scale / 2;
    if (b > 0.02) {
      const c = C2(); c.save(); c.globalAlpha = b;
      roundRectPath(c, x - gap * 2, cy - h * scale * 0.85, total * scale + gap * 4, h * scale * 1.85, h * 0.4);
      c.fillStyle = 'rgba(25,12,55,0.6)'; c.fill(); c.restore();
    }
    // which tile Affie is reading right now (about 0.4 s per spoken word)
    let reading = -1;
    if (this.stage === 'sentence' && this.readT0 > 0) {
      const el = (millis() - this.readT0) / 1000 - 0.15;
      let acc = 0;
      for (let i = 0; i < W; i++) { acc += this.words[i].split(' ').length * 0.4; if (el < acc) { reading = i; break; } }
      if (reading < 0) reading = W - 1;
    }
    const lvl = this.stage === 'say' && this.listening ? constrain(Mic.level / (CONFIG.MIC_LOUD * 3), 0, 1) : 0;
    const said = this.saidT ? (millis() - this.saidT) / 1000 : 99;
    if (lvl > 0) softGlow(P.x + P.w / 2, cy, total * scale * 0.6, [255, 220, 120], 0.25 + lvl * 0.5);
    for (let i = 0; i < W; i++) {
      const w = widths[i] * scale, hh = h * scale, cx = x + w / 2;
      const e = this.earned[i];
      const lit = i === reading ? 1 : 0;
      const pop = said < 1.2 ? 1 + 0.35 * Math.sin(Math.min(1, said * 2.5 - i * 0.25) * PI) * (said * 2.5 - i * 0.25 > 0 ? 1 : 0) : 1;
      const grow = (1 + lit * 0.22) * (1 + lvl * 0.12 * Math.sin(t * 18 + i)) * pop;
      if (!e) drawSlot(cx, cy, w, hh);
      else {
        const pu = (millis() - e.t) / 400;
        const k = pu < 1 ? easeOutBack(pu) : 1;
        const dance = this.stage === 'celebrate' || this.stage === 'fist' ? Math.sin(t * 6 - i) * hh * 0.12 : 0;
        const jump = lit * hh * 0.25;
        drawTile(cx, cy + dance - jump - (1 - k) * u * 10, w * k * grow, hh * k * grow, e.text, e.col, { glow: lit ? 1 : lvl > 0 ? 0.3 + lvl * 0.7 : b > 0.5 ? 0.4 + beat * 0.4 : 0 });
      }
      x += w + gap * scale;
    }
  }
  drawPosePrompt(P, t) {
    const pb = this.inPoseBreak();
    const name = pb ? pb.pose : this.pose;
    const done = pb ? pb.done[P.p] : this.posed[P.p];
    const prog = done ? 1 : PoseDetector.progress(P.p, name);
    const h = P.h * 0.22, top = P.y + P.h * (this.bigT > 0.5 ? 0.46 : 0.4);
    const c = C2(); c.save();
    roundRectPath(c, P.x + P.w * 0.18, top, P.w * 0.64, h * 1.82, P.u * 4); c.fillStyle = 'rgba(25,12,55,0.6)'; c.fill(); c.restore();
    drawPoseFigure(P.x + P.w / 2, top + h * 0.6, h, name, playerCol(P.p), prog, done, t);
    const label = (pb && pb.label) || { wide: 'Arms out wide!', fist: 'Fist to the sky!', hips: 'Hands on hips!' }[name];
    drawText(label, P.x + P.w / 2, top + h * 1.64, P.u * 5, '#fff', { outline: rgba(PAL.ink), outlineW: P.u });
  }
  drawCountdown(P) {
    const b = Music.beat();
    if (b < 0) return;
    const beatsLeft = this.introBars * 4 - b;
    if (beatsLeft > 4 || beatsLeft <= -0.6) return;
    const n = Math.ceil(beatsLeft - 1);
    const label = n >= 1 ? String(n) : 'GO!';
    const u = (b % 1);
    const size = P.u * 26 * (1.3 - 0.3 * easeOutBack(u * 2));
    if (this._lastCount !== label + P.p) { this._lastCount = label + P.p; if (P.p === this.players[0]) Sfx.beep(n < 1); }
    drawText(label, P.x + P.w / 2, P.y + P.h * 0.45, size, n >= 1 ? '#ffd34d' : '#7dff9a', { outline: rgba(PAL.ink), outlineW: size * 0.1, shadow: true, alpha: 1 - Math.max(0, u - 0.75) / 0.25 });
  }
  drawSayIt(P, t) {
    const u = P.u, cx = P.x + P.w / 2, cy = P.y + P.h * 0.62;
    const lvl = constrain(Mic.level / (CONFIG.MIC_LOUD * 3), 0, 1);
    softGlow(cx, cy, u * (14 + lvl * 14), [255, 220, 120], 0.4 + lvl * 0.4);
    const c = C2(); c.save();
    roundRectPath(c, cx - u * 4, cy - u * 8, u * 8, u * 12, u * 4); c.fillStyle = '#ff6b9a'; c.fill(); iconOutline(c, u * 0.8);
    c.beginPath(); c.arc(cx, cy, u * 7, 0.1 * PI, 0.9 * PI); iconOutline(c, u * 0.8);
    strokeLine(cx, cy + u * 7, cx, cy + u * 10, u * 0.8, rgba(PAL.ink));
    c.restore();
    drawText(this.team ? 'Say it together!' : 'Say it out loud!', cx, cy + u * 16, u * 6, '#ffd34d', { outline: rgba(PAL.ink), outlineW: u * 1.2, alpha: 0.8 + 0.2 * Math.sin(t * 5) });
  }
}

/* ============================================================
   MENU — stomp = move down one item, hold hands-on-hips = pick.
   Keyboard: A/S/D or ←/↓/→ move, W or ↑ picks. Mouse: click.
   ============================================================ */
function cardIcon(fn) { return fn; }
function themeBadge(th) {
  return (x, y, s, t) => {
    const c = C2(); c.save();
    c.beginPath(); c.arc(x, y, s * 0.45, 0, TWO_PI);
    c.fillStyle = linearG(0, y - s * 0.45, 0, y + s * 0.45, [[0, th.sky[0]], [0.6, th.sky[1]], [1, th.ground[1]]]); c.fill();
    c.save(); c.clip();
    drawAffie(x, y + s * 0.42, s * 0.55, { t, talking: false, outfit: th.outfit, look: { x: 0, y: 0.2 } });
    c.restore();
    c.beginPath(); c.arc(x, y, s * 0.45, 0, TWO_PI); iconOutline(c, s * 0.05);
    c.restore();
  };
}
function fmtDate(iso) { try { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${d.getHours() < 12 ? 'am' : 'pm'}`; } catch (e) { return ''; } }

class MenuScene {
  constructor(page = 'main') {
    this.page = page; this.idx = 0; this.t0 = millis(); this.lastMove = 0; this.scorePage = 0; this.scoreFilter = 'all'; this.scoreSort = 'new';
    this.selectFlash = 0;
    this.welcomed = MenuScene.welcomed;
    if (!Music.playing || Music.mode !== 'menu' || Music.theme !== themeById(Settings.theme)) Music.play(themeById(Settings.theme), { mode: 'menu' });
  }
  items() {
    const back = { id: 'back', label: 'Back', icon: drawBackIcon, voice: 'menu_back', act: () => this.go(this.page === 'confirm' ? 'scores' : 'main') };
    const onoff = v => v ? 'ON' : 'OFF';
    const pct = v => Math.round(v * 100) + '%';
    switch (this.page) {
      case 'main': return [
        { id: 'play', label: 'Play', icon: drawPlayIcon, voice: 'menu_play', act: () => this.go('play') },
        { id: 'learn', label: 'Learn how', icon: (x, y, s, t) => drawLearnIcon(x, y, s, t), voice: 'menu_learn', act: () => setScene(new PlayScene({ tutorial: true })) },
        { id: 'worlds', label: 'Worlds', icon: drawPaletteIcon, voice: 'menu_theme', act: () => { this.go('worlds'); this.idx = THEMES.findIndex(t => t.id === Settings.theme); } },
        { id: 'scores', label: 'Scores', icon: drawTrophyIcon, voice: 'menu_scores', act: () => this.go('scores') },
        { id: 'settings', label: 'Settings', icon: drawGearIcon, voice: 'menu_settings', act: () => this.go('settings') },
      ];
      case 'play': return [
        ...['easy', 'medium', 'hard'].map(d => ({
          id: d, label: CONFIG.DIFFICULTY[d].name, diff: d, voice: 'diff_' + d, icon: (x, y, s, t) => DIFF_ICON[d](x, y, s, t),
          act: () => setScene(new PlayScene({ diff: d })),
        })),
        back,
      ];
      case 'worlds': return [
        ...THEMES.map(th => ({ id: th.id, label: th.name, icon: themeBadge(th), voice: 'theme_' + th.id, checked: Settings.theme === th.id,
          act: () => { Settings.theme = th.id; Settings.save(); Sfx.select(); Music.play(th, { mode: 'menu' }); this.go('main'); } })),
        back,
      ];
      case 'scores': {
        const lvls = ['all', 'easy', 'medium', 'hard'];
        const lvlName = { all: 'All levels', easy: 'Level 1 - Steady', medium: 'Level 2 - Speedy', hard: 'Level 3 - Super fast' };
        const it = [back,
          { id: 'filter', label: lvlName[this.scoreFilter], icon: (x, y, s, t) => this.scoreFilter === 'all' ? drawTrophyIcon(x, y, s) : DIFF_ICON[this.scoreFilter](x, y, s, t),
            act: () => { this.scoreFilter = lvls[(lvls.indexOf(this.scoreFilter) + 1) % 4]; this.scorePage = 0; } },
          { id: 'sort', label: this.scoreSort === 'high' ? 'Highest first' : 'Newest first', icon: this.scoreSort === 'high' ? drawTrophyIcon : drawTimerIcon,
            act: () => { this.scoreSort = this.scoreSort === 'high' ? 'new' : 'high'; this.scorePage = 0; } },
        ];
        const n = this.scoreRows().length;
        if (n > this.perPage() * (this.scorePage + 1)) it.push({ id: 'older', label: 'More', icon: drawTimerIcon, act: () => { this.scorePage++; } });
        else if (this.scorePage > 0) it.push({ id: 'newer', label: 'Back to top', icon: drawTimerIcon, act: () => { this.scorePage = 0; } });
        if (History.list.length) it.push({ id: 'erase', label: 'Erase history', icon: drawTrashIcon, act: () => this.go('confirm') });
        return it;
      }
      case 'confirm': return [
        { id: 'no', label: 'No, keep them', icon: drawBackIcon, act: () => this.go('scores') },
        { id: 'yes', label: 'Yes, erase all', icon: drawTrashIcon, act: () => { History.erase(); this.go('scores'); } },
      ];
      case 'settings': {
        const cyc = (k, steps) => () => { const i = steps.findIndex(v => Math.abs(v - Settings[k]) < 1e-6); Settings[k] = steps[(i + 1) % steps.length]; Settings.save(); };
        const vols = [0, 0.25, 0.5, 0.75, 1];
        return [
          { id: 'mus', label: 'Music', value: pct(Settings.musicVol), icon: drawMusicIcon, act: cyc('musicVol', vols) },
          { id: 'sfx', label: 'Sounds', value: pct(Settings.sfxVol), icon: (x, y, s) => drawSpeakerIcon(x, y, s, Settings.sfxVol), act: () => { cyc('sfxVol', vols)(); Sfx.smash('perfect'); } },
          { id: 'voc', label: 'Voice', value: pct(Settings.voiceVol), icon: (x, y, s) => drawSpeakerIcon(x, y, s, Settings.voiceVol, '#ffb3cc'), act: () => { cyc('voiceVol', vols)(); Speech.say('cheer_1'); } },
          { id: 'cues', label: 'Voice cues', value: onoff(Settings.voiceCues), icon: (x, y, s) => drawMouthIcon(x, y, s, Settings.voiceCues), act: () => { Settings.voiceCues = !Settings.voiceCues; Settings.save(); } },
          { id: 'cb', label: 'Colorblind', value: onoff(Settings.colorblind), icon: (x, y, s) => drawEyeIcon(x, y, s, Settings.colorblind), act: () => { Settings.colorblind = !Settings.colorblind; Settings.save(); } },
          { id: 'arduino', label: 'Arduino', value: Arduino.menuValue(), icon: drawWrenchIcon, act: () => Arduino.pick() },
          { id: 'posecam', label: 'Pose cam', value: Cams.shortLabel('front'), icon: (x, y, s) => drawCameraIcon(x, y, s, Cams.frontIdx >= 0), act: () => Cams.cycle('front') },
          { id: 'mirrorcam', label: 'Mirror cam', value: Cams.shortLabel('rear'), icon: (x, y, s) => drawCameraIcon(x, y, s, Cams.rearIdx >= 0), act: () => Cams.cycle('rear') },
          { id: 'flip', label: 'Flip mirror cam', value: onoff(Settings.flipMirror), icon: (x, y, s) => drawCameraIcon(x, y, s, Settings.flipMirror), act: () => { Settings.flipMirror = !Settings.flipMirror; Settings.save(); } },
          { id: 'cam', label: 'Show mirror', value: onoff(Settings.cameraMirror), icon: (x, y, s) => drawCameraIcon(x, y, s, Settings.cameraMirror), act: () => { Settings.cameraMirror = !Settings.cameraMirror; Settings.save(); } },
          { id: 'photo', label: 'Team photos', value: onoff(Settings.photos), icon: (x, y, s) => drawPolaroid(null, x, y - s * 0.05, s * 0.55, -0.12, Settings.photos ? 1 : 0.4), act: () => { Settings.photos = !Settings.photos; Settings.save(); } },
          { id: 'floor', label: 'Floor mode', value: onoff(Settings.floorMode), icon: (x, y, s) => drawFloorIcon(x, y, s, Settings.floorMode), act: () => toggleFloorMode() },
          { id: 'lag', label: 'Timing fix', value: (Settings.inputOffsetMs > 0 ? '+' : '') + Settings.inputOffsetMs + 'ms', icon: drawTimerIcon, act: cyc('inputOffsetMs', [0, 20, 40, 60, 80, 100, 120, -40, -20]) },
          { id: 'setup', label: 'Screen setup', icon: drawWrenchIcon, act: () => { calib.on = true; } },
          back,
        ];
      }
    }
    return [back];
  }
  perPage() { return 5; }
  scoreRows() {
    let rows = History.list.slice().reverse();
    if (this.scoreFilter !== 'all') rows = rows.filter(r => r.diff === this.scoreFilter);
    if (this.scoreSort === 'high') rows.sort((a, b) => b.score - a.score);
    return rows;
  }
  go(page) { if (page === 'settings') Cams.refresh(); this.page = page; this.idx = 0; this.t0 = millis(); this.scorePage = page === 'scores' ? this.scorePage : 0; }
  previewTheme() {
    if (this.page === 'worlds') { const it = this.items()[this.idx]; if (it && THEMES.find(t => t.id === it.id)) return themeById(it.id); }
    return themeById(Settings.theme);
  }

  // ---------- input ----------
  onStomp(p, lane) {
    if (calib.on) return;
    if (!joined[p]) { joinPlayer(p); return; }
    this.lastActive = this.lastActive || [0, 0]; this.lastActive[p] = millis();
    const n = this.items().length;
    this.idx = (this.idx + 1) % n;
    this.moved();
  }
  moved() {
    Sfx.move(); this.lastMove = millis();
    const it = this.items()[this.idx];
    clearTimeout(this.voiceTimer);
    if (it && it.voice) this.voiceTimer = setTimeout(() => Speech.say(it.voice, null, { cue: true }), 220);
  }
  onPoseKey(p) { if (!joined[p]) { joinPlayer(p); return; } this.select(); }
  onPose(p, name) { if (name === 'hips' && joined[p] && !calib.on) this.select(); }
  posesWanted() { return calib.on ? [] : ['hips']; }
  select(i = this.idx) {
    const it = this.items()[i]; if (!it) return;
    this.idx = i;
    Sfx.select(); this.selectFlash = millis();
    clearTimeout(this.voiceTimer);
    it.act();
  }
  back() { if (this.page !== 'main') this.go('main'); }
  skip() { this.select(); }
  update(dt) {
    scroll += dt * 2.5;
    if (!this.welcomed && AudioEngine.ctx && millis() > 1500) { this.welcomed = MenuScene.welcomed = true; Speech.say('welcome', null, { cue: true }); Guide.show(0, 'Hi! Stomp to move. Hands on hips to pick!', 5000); }
    if (joined[1] && Input.lastAny && millis() - Math.max(Input.lastAny, this.t0) > CONFIG.MENU_IDLE_P2_MS) joined[1] = false;
    const th = this.previewTheme();
    if (this.page === 'worlds' && Music.theme !== th && millis() - this.lastMove > 400) Music.play(th, { mode: 'menu' });
  }

  // ---------- drawing ----------
  layout(P) {
    const items = this.items();
    const top = P.y + P.h * (this.page === 'scores' ? 0.64 : this.page === 'main' ? 0.31 : 0.2);
    const bottom = P.y + P.h * 0.9;
    const n = items.length;
    const ch = Math.min(P.u * 15, (bottom - top) / n * 0.88);
    const step = (bottom - top) / Math.max(n, 1);
    return items.map((it, i) => ({ it, x: P.x + P.w * 0.05, y: top + step * i + (step - ch) / 2, w: P.w * 0.74, h: ch }));
  }
  draw(t) {
    const beat = Music.pulse(), mirror = Cams.rearLive, th = this.previewTheme();
    for (const p of [0, 1]) {
      const P = Layout.panels[p];
      if (!joined[p]) { drawDarkPanel(P, t, { joinPrompt: true }); continue; }
      clipPanel(P);
      drawBackdrop(P, th, t, beat, mirror);
      drawHighway(P, th, t, beat, { mirror });
      drawHitCircles(P, t, beat);
      const c = C2(); c.save(); c.fillStyle = 'rgba(15,8,35,0.45)'; c.fillRect(P.x, P.y, P.w, P.h); c.restore();
      this.drawPage(P, t, beat);
      C2().restore();
    }
  }
  drawOverlay(t) {
    const beat = Music.pulse();
    for (const p of activePlayers()) { const P = Layout.panels[p]; clipPanel(P); Guide.draw(P, t, beat); C2().restore(); }
  }
  drawPage(P, t, beat) {
    const u = P.u;
    if (this.page === 'main') this.drawLogo(P, t, beat);
    else {
      const titles = { play: 'How fast?', worlds: 'Pick a world', scores: 'Scores', settings: 'Settings', confirm: 'Erase all scores?' };
      drawText(titles[this.page], P.x + P.w * 0.08, P.y + P.h * 0.1, u * 7, '#fff', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 1.3, shadow: true });
    }
    if (this.page === 'scores') this.drawScores(P, t);
    const L = this.layout(P);
    const hipsProg = Math.max(PoseDetector.progress(0, 'hips'), PoseDetector.progress(1, 'hips'));
    L.forEach((r, i) => this.drawCard(P, r, i === this.idx, t, beat, hipsProg));
    // hint row
    const hy = P.y + P.h * 0.955;
    drawFootIcon(P.x + P.w * 0.15, hy, u * 6, t);
    drawText('= next', P.x + P.w * 0.22, hy, u * 3.4, '#fff', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 0.7 });
    drawPoseFigure(P.x + P.w * 0.6, hy + u * 0.5, u * 8, 'hips', [255, 210, 80], 0, false, t);
    drawText('= pick', P.x + P.w * 0.66, hy, u * 3.4, '#fff', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 0.7 });
  }
  drawLogo(P, t, beat) {
    const word = 'AFFIE', size = P.u * 15 * (1 + beat * 0.04);
    const cols = [[66, 148, 255], [255, 132, 60], [70, 196, 110], [255, 92, 140], [158, 98, 236]];
    const total = measure(word, size) * 1.1;
    let x = P.x + P.w * 0.42 - total / 2;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i], w = measure(ch, size) * 1.1;
      const y = P.y + P.h * 0.2 + Math.sin(t * 3 + i * 0.7) * size * 0.06;
      drawText(ch, x + w / 2, y, size, rgba(cols[i]), { outline: rgba(PAL.ink), outlineW: size * 0.14, shadow: true });
      x += w;
    }
    drawText('Affirmation Race', P.x + P.w * 0.42, P.y + P.h * 0.27, P.u * 4.6, '#fff', { outline: rgba(PAL.ink), outlineW: P.u });
  }
  drawCard(P, r, on, t, beat, hipsProg) {
    const c = C2(), u = P.u, it = r.it;
    const k = on ? 1.06 + beat * 0.02 : 1;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const w = r.w * k, h = r.h * k, x = cx - w / 2, y = cy - h / 2;
    c.save();
    if (on) softGlow(cx, cy, w * 0.6, [255, 230, 120], 0.35);
    const base = it.diff ? DIFF_COL[it.diff] : on ? [255, 255, 255] : [235, 230, 255];
    roundRectPath(c, x, y + h * 0.08, w, h, h * 0.4); c.fillStyle = 'rgba(20,10,50,0.5)'; c.fill();
    roundRectPath(c, x, y, w, h, h * 0.4);
    c.fillStyle = linearG(0, y, 0, y + h, [[0, rgba(lighten(base, on ? 0.4 : 0.2), on ? 1 : 0.85)], [1, rgba(base, on ? 1 : 0.8)]]); c.fill();
    c.lineWidth = on ? u * 1.1 : u * 0.6; c.strokeStyle = on ? rgba(PAL.ink) : 'rgba(45,30,80,0.6)'; c.stroke();
    c.restore();
    const ic = h * 0.85;
    it.icon && it.icon(x + h * 0.6, cy, ic, t);
    const fs = Math.min(h * 0.38, u * 6);
    const lx = x + h * 1.2;
    if (it.diff) {
      drawText(it.label, lx + u * 1, cy - h * 0.16, fitFontSize(it.label, w - h * 1.5 - u, fs * 0.9), rgba(PAL.ink), { align: 'left' });
      drawStarsRow(lx + u * 9, cy + h * 0.24, h * 0.13, DIFF_STARS[it.diff], 3, t);
      const best = History.best(it.diff, isTeam());
      if (best) { drawTrophyIcon(lx + u * 22, cy + h * 0.24, h * 0.3); drawText(best.score.toLocaleString(), lx + u * 24, cy + h * 0.24, fs * 0.55, rgba(PAL.ink), { align: 'left' }); }
    } else {
      drawText(it.label, lx, cy, fs, rgba(PAL.ink), { align: 'left' });
      if (it.value) drawText(it.value, x + w - h * 0.4, cy, fitFontSize(it.value, w * 0.5, fs * 0.85), rgba([90, 60, 180]), { align: 'right' });
      if (it.checked) { c.save(); c.beginPath(); c.arc(x + w - h * 0.5, cy, h * 0.2, 0, TWO_PI); c.fillStyle = '#50d27a'; c.fill(); c.restore(); drawText('✓', x + w - h * 0.5, cy, h * 0.3, '#fff'); }
    }
    if (on) {   // the hips guy fills up while you hold the pose
      const fx = x + w + P.w * 0.11;
      const sel = Math.max(0, 1 - (millis() - this.selectFlash) / 300);
      softGlow(fx, cy, h * 0.8, [255, 220, 100], 0.25 + hipsProg * 0.4);
      drawPoseFigure(fx, cy + h * 0.05, Math.min(h * 1.1, P.w * 0.2), 'hips', [255, 200, 40], Math.max(hipsProg, sel), sel > 0, t);
    }
    r.hit = { x, y, w, h };
  }
  drawScores(P, t) {
    const u = P.u, c = C2();
    let y = P.y + P.h * 0.2;
    // best per difficulty
    for (const team of [false, true]) {
      const rowY = y + (team ? u * 8 : 0);
      if (team) drawStarSymbol(P.x + u * 6, rowY, u * 2.5, playerCol(0), t), drawSunSymbol(P.x + u * 10, rowY, u * 2.5, playerCol(1), t);
      else drawStarSymbol(P.x + u * 8, rowY, u * 2.8, playerCol(0), t);
      ['easy', 'medium', 'hard'].forEach((d, i) => {
        const bx = P.x + u * 16 + i * u * 27;
        if (this.scoreFilter === d && !team) { c.save(); roundRectPath(c, bx - u * 1, y - u * 4, u * 26, u * 16, u * 3); c.fillStyle = 'rgba(255,230,120,0.25)'; c.fill(); c.restore(); }
        DIFF_ICON[d](bx + u * 3, rowY, u * 6, t);
        const b = History.best(d, team);
        drawText(b ? b.score.toLocaleString() : '—', bx + u * 8, rowY, u * 3.6, '#fff', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 0.7 });
      });
    }
    y += u * 13;
    // full history, newest first
    const list = this.scoreRows();
    const per = this.perPage(), start = this.scorePage * per;
    const rows = list.slice(start, start + per);
    const RH = u * 7.2;
    c.save(); roundRectPath(c, P.x + u * 3, y - u * 2, P.w - u * 6, per * RH + u * 2, u * 3); c.fillStyle = 'rgba(15,8,35,0.55)'; c.fill(); c.restore();
    if (!rows.length) drawText(History.list.length ? 'No scores for this level yet!' : 'Play a game to see your scores here!', P.x + P.w / 2, y + u * 8, u * 3.6, '#fff');
    rows.forEach((r, i) => {
      const ry = y + u * 1.8 + i * RH;
      let x0 = P.x + u * 5;
      if (r.photo) {
        const img = Photos.get(r.id);
        drawPolaroid(img, x0 + u * 3.6, ry - u * 0.3, u * 7.2, (i % 2 ? 0.06 : -0.06));
      }
      x0 += u * 10;
      DIFF_ICON[r.diff] && DIFF_ICON[r.diff](x0 + u * 2, ry, u * 3.6, 0);
      drawText(String(DIFF_STARS[r.diff] || ''), x0 + u * 5, ry, u * 2.6, rgba(DIFF_COL[r.diff] || [255, 255, 255]), { outline: rgba(PAL.ink), outlineW: u * 0.5 });
      if (r.team) { drawStarSymbol(x0 + u * 8.5, ry, u * 1.5, playerCol(0), 0); drawSunSymbol(x0 + u * 11.5, ry, u * 1.5, playerCol(1), 0); }
      else drawStarSymbol(x0 + u * 8.5, ry, u * 1.5, playerCol(0), 0);
      drawStarsRow(x0 + u * 20, ry, u * 1.2, r.stars, 3, 0);
      drawText(r.score.toLocaleString(), x0 + u * 28, ry, u * 3.4, r.newBest ? '#ffd23f' : '#fff', { align: 'left' });
      drawText(fmtDate(r.date), P.x + P.w - u * 5, ry, u * 2.4, '#c9c0ff', { align: 'right', weight: 500 });
    });
    if (list.length > per) drawText(`${start + 1}-${Math.min(start + per, list.length)} of ${list.length}`, P.x + P.w / 2, y + per * RH + u * 1.6, u * 2.4, '#c9c0ff', { weight: 500 });
  }
  click(mx, my) {
    for (const p of activePlayers()) {
      const L = this.layout(Layout.panels[p]);
      for (let i = 0; i < L.length; i++) {
        const h = L[i].hit || L[i];
        if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) { this.select(i); return true; }
      }
    }
    return false;
  }
}
MenuScene.welcomed = false;

function joinPlayer(p) {
  if (joined[p]) return;
  joined[p] = true; Sfx.join();
  Guide.show(p, p ? 'Hi Sun! Welcome, buddy!' : 'Hi Star!', 2500);
  Speech.say(p ? 'hi_sun' : 'hi_star', null, { cue: true });
  const P = Layout.panels[p]; burst(P.x + P.w / 2, P.y + P.h * 0.5, 'sparkle', 30, [playerCol(p), [255, 255, 255]]);
}
function toggleFloorMode() {
  saveCalibration();
  Settings.floorMode = !Settings.floorMode; Settings.save();
  loadCalibration(); Layout.compute();
}

/* ============================================================
   RESULTS — stars, score, NEW BEST, then play again / menu
   ============================================================ */
class ResultsScene {
  constructor(play) {
    this.play = play; this.t0 = millis(); this.idx = 0;
    this.players = play.players; this.team = play.team; this.theme = play.theme;
    const tot = { perfect: 0, great: 0, good: 0, miss: 0 };
    for (const p of this.players) for (const k in tot) tot[k] += play.tracks[p].counts[k];
    const n = tot.perfect + tot.great + tot.good + tot.miss;
    this.acc = n ? (tot.perfect + tot.great * 0.75 + tot.good * 0.5) / n : 1;
    this.stars = 1 + (this.acc >= CONFIG.STAR_2 ? 1 : 0) + (this.acc >= CONFIG.STAR_3 ? 1 : 0);
    this.score = play.teamScore();
    this.tot = tot;
    const prev = History.best(play.diff, this.team);
    this.prevBest = prev ? prev.score : null;
    this.firstWin = !prev;
    this.newBest = !!prev && this.score > prev.score;
    this.id = 'r' + Date.now();
    this.photoImg = play.photo ? Photos.toImg(play.photo) : null;
    if (play.photo) Photos.save(this.id, play.photo);
    History.add({ id: this.id, photo: !!play.photo, date: new Date().toISOString(), diff: play.diff, team: this.team, theme: this.theme.id, score: this.score, stars: this.stars,
      acc: Math.round(this.acc * 100), ...tot, maxCombo: Math.max(...this.players.map(p => play.tracks[p].maxCombo)), newBest: this.newBest, words: play.words.join(' ') });
    Music.play(this.theme, { mode: 'menu' });
    this.starTimes = [0, 1, 2].map(i => 900 + i * 450);
    this.popped = [false, false, false];
    this.lastFw = 0;
    setTimeout(() => {
      if (scene !== this) return;
      if (this.newBest) { Sfx.fanfare(true); Speech.say('new_best'); this.players.forEach(p => Guide.show(p, 'NEW BEST SCORE! Woo-hoo!', 4000)); }
      else { Speech.say(this.team ? 'finish_we' : 'finish'); this.players.forEach(p => Guide.show(p, this.firstWin ? 'You won! Now try to beat your score!' : 'You did it! Play again to beat your best!', 4000)); }
    }, 2400);
  }
  items() {
    return [
      { id: 'again', label: 'Play again', icon: drawPlayIcon, voice: 'menu_play', act: () => setScene(new PlayScene({ diff: this.play.diff })) },
      { id: 'menu', label: 'Menu', icon: drawBackIcon, voice: 'menu_back', act: () => goMenu() },
    ];
  }
  onStomp(p) { if (!this.players.includes(p)) return; this.idx = (this.idx + 1) % 2; Sfx.move(); }
  onPoseKey(p) { this.select(); }
  onPose(p, name) { if (name === 'hips' && millis() - this.t0 > 2500) this.select(); }
  posesWanted() { return millis() - this.t0 > 2500 ? ['hips'] : []; }
  select(i = this.idx) { const it = this.items()[i]; Sfx.select(); it.act(); }
  skip() { this.select(); }
  back() { goMenu(); }
  update(dt) {
    scroll += dt * 2;
    const e = millis() - this.t0;
    this.starTimes.forEach((st, i) => { if (!this.popped[i] && e > st && i < this.stars) { this.popped[i] = true; Sfx.starPop(i); } });
    if (this.newBest && e > 2400 && e < 12000 && millis() - this.lastFw > 450) {
      this.lastFw = millis();
      for (const p of this.players) { const P = Layout.panels[p]; burst(P.x + random(0.15, 0.85) * P.w, P.y + random(0.1, 0.4) * P.h, 'firework', 1, random(PAL.confetti)); }
    }
    if (e > CONFIG.RESULTS_AUTO_MENU_MS) goMenu();
  }
  draw(t) {
    const beat = Music.pulse(), mirror = Cams.rearLive;
    for (const p of [0, 1]) {
      const P = Layout.panels[p];
      if (!this.players.includes(p)) { drawDarkPanel(P, t); continue; }
      clipPanel(P);
      drawBackdrop(P, this.theme, t, beat, mirror);
      drawHighway(P, this.theme, t, beat, { mirror });
      const c = C2(); c.save(); c.fillStyle = 'rgba(15,8,35,0.5)'; c.fillRect(P.x, P.y, P.w, P.h); c.restore();
      this.drawPanel(P, t, beat);
      C2().restore();
    }
  }
  drawOverlay(t) { const beat = Music.pulse(); for (const p of this.players) { const P = Layout.panels[p]; clipPanel(P); Guide.draw(P, t, beat); C2().restore(); } }
  drawPanel(P, t, beat) {
    const u = P.u, e = millis() - this.t0, cx = P.x + P.w / 2;
    // sentence on top
    this.play.bigT = 0; this.play.drawSentence(P, t, beat);
    const pop = easeOutBack(Math.min(1, e / 500));
    const title = this.newBest ? 'NEW BEST!' : this.firstWin ? 'YOU WON!' : 'YOU DID IT!';
    if (this.newBest && e > 2000) softGlow(cx, P.y + P.h * 0.36, u * 40, [255, 220, 80], 0.4 + beat * 0.3);
    drawText(title, cx, P.y + P.h * 0.36, u * 11 * pop * (1 + beat * 0.04), this.newBest ? '#ffd23f' : '#fff', { outline: rgba(PAL.ink), outlineW: u * 2, shadow: true });
    const popU = this.starTimes.map(st => (e - st) / 400);
    drawStarsRow(cx, P.y + P.h * 0.47, u * 7, this.stars, 3, t, popU);
    const cu = constrain((e - 600) / 1800, 0, 1);
    const shown = Math.round(this.score * easeOutCubic(cu));
    drawText(shown.toLocaleString(), cx, P.y + P.h * 0.575, u * 10, '#fff', { outline: rgba(PAL.ink), outlineW: u * 1.6, shadow: true });
    if (this.photoImg) drawPolaroid(this.photoImg.complete ? this.photoImg : null, P.x + P.w * 0.8, P.y + P.h * 0.6, u * 20, 0.08 + Math.sin(t) * 0.02, constrain((e - 1200) / 400, 0, 1));
    if (this.prevBest !== null) {
      drawTrophyIcon(cx - u * 26, P.y + P.h * 0.635, u * 5);
      drawText((this.newBest ? 'Old best ' : 'Best ') + this.prevBest.toLocaleString(), cx - u * 22, P.y + P.h * 0.635, u * 3.6, '#ffe9a8', { align: 'left', outline: rgba(PAL.ink), outlineW: u * 0.6 });
    }
    // what this player smashed (shown as star badges so non-readers get it)
    const tr = this.play.tracks[P.p];
    const kinds = ['perfect', 'great', 'good'];
    kinds.forEach((k, i) => {
      const bx = P.x + P.w * (0.2 + i * 0.3), by = P.y + P.h * 0.7;
      const js = JUDGE_STYLE[k];
      for (let s = 0; s < js.stars; s++) drawStarShape(bx - u * 3 + (s - (js.stars - 1) / 2) * u * 3.2 + u * 3, by - u * 2.5, u * 1.4, '#ffd23f', u * 0.25);
      drawText(String(tr.counts[k]), bx, by + u * 2.2, u * 5, rgba(Settings.colorblind ? js.cb : js.col), { outline: rgba(PAL.ink), outlineW: u });
    });
    drawText('Best combo ' + tr.maxCombo, cx, P.y + P.h * 0.765, u * 3.4, '#fff', { outline: rgba(PAL.ink), outlineW: u * 0.6, weight: 600 });
    // buttons
    if (e > 1800) {
      const its = this.items(), hips = Math.max(PoseDetector.progress(0, 'hips'), PoseDetector.progress(1, 'hips'));
      its.forEach((it, i) => {
        const r = { it, x: P.x + P.w * 0.05, y: P.y + P.h * (0.8 + i * 0.075), w: P.w * 0.74, h: u * 11 };
        MenuScene.prototype.drawCard.call({ selectFlash: 0 }, P, r, i === this.idx, t, beat, hips);
        this.hits = this.hits || []; this.hits[i] = r.hit;
      });
    }
  }
  click(mx, my) {
    if (!this.hits) return false;
    for (let i = 0; i < this.hits.length; i++) { const h = this.hits[i]; if (h && mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) { this.select(i); return true; } }
    return false;
  }
}

/* ============================================================
   MAIN LOOP — p5 entry points, keyboard, calibration, status panel
   ============================================================ */
let scene = null;
let hudOn = false, debugFront = false, lastFrame = 0, lastError = null, fpsSmooth = 60;

function setScene(s) { if (scene && scene !== s && scene.leave) scene.leave(); scene = s; }
function goMenu() { Speech.cancel(); setScene(new MenuScene('main')); }

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  Settings.load(); History.load();
  loadCalibration(); Layout.compute();
  Speech.init();
  Arduino.init();
  PoseDetector.init();
  Cams.init();
  Mic.init();   // ask for the mic now, not in the middle of the ending
  setScene(new MenuScene('main'));
  lastFrame = millis();
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); Layout.compute(); }

function draw() {
  try { drawFrame(); }
  catch (e) { lastError = e; console.error(e); }
  if (lastError) {
    const c = drawingContext; c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = 'rgba(180,0,40,0.9)'; c.fillRect(10, 10, Math.min(width - 20, 900), 54);
    c.fillStyle = '#fff'; c.font = '14px monospace';
    c.fillText('ERROR (screenshot this, press R to clear): ' + lastError.message, 20, 32);
    c.fillText(String(lastError.stack || '').split('\n')[1] || '', 20, 52);
    c.restore();
  }
}

function drawFrame() {
  const now = millis();
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = now / 1000;
  if (dt > 0) fpsSmooth = fpsSmooth * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
  Layout.compute();
  Arduino.update();
  PoseDetector.update();
  scene.update(dt);

  background(0);
  drawMirrorFeed();
  scene.draw(t);
  updateDrawParticles(dt);
  if (scene.drawOverlay) scene.drawOverlay(t);
  // black out everything that isn't a board (outside area + the gap)
  const c = C2(), A = Layout.area, P0 = Layout.panels[0], P1 = Layout.panels[1];
  c.save(); c.fillStyle = '#000';
  c.fillRect(0, 0, width, A.y); c.fillRect(0, A.y + A.h, width, height - A.y - A.h);
  c.fillRect(0, 0, A.x, height); c.fillRect(A.x + A.w, 0, width - A.x - A.w, height);
  c.fillRect(P0.x + P0.w, A.y, P1.x - P0.x - P0.w, A.h);
  c.restore();
  if (!AudioEngine.ctx) drawText('Click or press any key to start the sound', width / 2, height - 24, 18, 'rgba(255,255,255,0.8)', { weight: 500 });
  if (calib.on) drawCalibration();
  if (debugFront) drawFrontDebug();
  if (hudOn) drawHUD();
  // projector: hide the mouse pointer when it hasn't moved for a few seconds
  const hide = !calib.on && now - lastMouseMove > 3000;
  if (hide !== cursorHidden) { cursorHidden = hide; if (hide) noCursor(); else cursor(); }
}
let lastMouseMove = 0, cursorHidden = false;
function mouseMoved() { lastMouseMove = millis(); }

// ---------------------------------------------------------------
//  Keyboard
// ---------------------------------------------------------------
function keyPressed(e) {
  AudioEngine.ensure();
  if (e && e.repeat && !calib.on) return false;   // holding a key down is one stomp, not many
  const k = (key || '').toLowerCase();
  // calibration keys first
  if (calib.on) {
    const nudge = 0.004;
    if (keyCode === LEFT_ARROW) { Settings.offX -= nudge; Settings.save(); return false; }
    if (keyCode === RIGHT_ARROW) { Settings.offX += nudge; Settings.save(); return false; }
    if (keyCode === UP_ARROW) { Settings.offY -= nudge; Settings.save(); return false; }
    if (keyCode === DOWN_ARROW) { Settings.offY += nudge; Settings.save(); return false; }
    if (k === '[') { Calib.r = Math.max(0.03, Calib.r - 0.005); saveCalibration(); return false; }
    if (k === ']') { Calib.r = Math.min(0.2, Calib.r + 0.005); saveCalibration(); return false; }
    if (k === 'g') { Settings.gap = Math.max(0, Settings.gap - 0.002); Settings.save(); return false; }
    if (k === 't') { Settings.gap = Math.min(0.2, Settings.gap + 0.002); Settings.save(); return false; }
    if (k === '-' || k === '_') { Settings.boardScale = Math.max(0.3, Settings.boardScale - 0.01); Settings.save(); return false; }
    if (k === '=' || k === '+') { Settings.boardScale = Math.min(1, Settings.boardScale + 0.01); Settings.save(); return false; }
    if (k === 'z') { Settings.fitWindow = !Settings.fitWindow; Settings.save(); return false; }
    if (k === 'x') { localStorage.removeItem(calibKey()); loadCalibration(); Settings.offX = 0; Settings.offY = 0; Settings.boardScale = 1; Settings.gap = CONFIG.DEFAULT_GAP; Settings.save(); return false; }
    if (k === 'c' || keyCode === ESCAPE || keyCode === ENTER) { calib.on = false; saveCalibration(); return false; }
  }
  // player controls
  if (k === 'a') { Input.stomp(0); return false; }
  if (k === 's') { Input.stomp(1); return false; }
  if (k === 'd') { Input.stomp(2); return false; }
  if (k === 'w') { Input.poseKey(0); return false; }
  if (keyCode === LEFT_ARROW) { Input.stomp(3); return false; }
  if (keyCode === DOWN_ARROW) { Input.stomp(4); return false; }
  if (keyCode === RIGHT_ARROW) { Input.stomp(5); return false; }
  if (keyCode === UP_ARROW) { Input.poseKey(1); return false; }
  if (keyCode === ENTER) { Input.poseKey(0); return false; }
  if (keyCode === ESCAPE) { if (scene instanceof MenuScene) scene.back(); else { Music.stop(); goMenu(); } return false; }
  switch (k) {
    case ' ': scene.skip && scene.skip(); return false;
    case 'r': lastError = null; Music.stop(); goMenu(); return false;
    case 'h': hudOn = !hudOn; return false;
    case 'c': calib.on = !calib.on; if (!calib.on) saveCalibration(); return false;
    case 'v': debugFront = !debugFront; return false;
    case 'b': Cams.cycle('rear'); return false;
    case 'n': Cams.cycle('front'); return false;
    case 'p': Arduino.connect(); return false;
    case 'f': fullscreen(!fullscreen()); return false;
    case 'm': Settings.cameraMirror = !Settings.cameraMirror; Settings.save(); return false;
    case 'o': toggleFloorMode(); return false;
    case 'k': Settings.colorblind = !Settings.colorblind; Settings.save(); return false;
    case '2': if (joined[1]) joined[1] = false; else joinPlayer(1); return false;
  }
}

// ---------------------------------------------------------------
//  Mouse: click menu items, drag calibration handles
// ---------------------------------------------------------------
function calibHandles() {
  const hs = [];
  for (const P of Layout.panels) {
    P.stones.forEach((s, i) => hs.push({ p: P.p, kind: 'stone', i, x: s.x, y: s.y }));
    hs.push({ p: P.p, kind: 'vp', x: P.vp.x, y: P.vp.y });
  }
  return hs;
}
function mousePressed() {
  AudioEngine.ensure();
  if (calib.on) {
    let best = null, bd = 50;
    for (const h of calibHandles()) { const d = dist(mouseX, mouseY, h.x, h.y); if (d < bd) { bd = d; best = h; } }
    calib.drag = best;
    return;
  }
  if (scene && scene.click) scene.click(mouseX, mouseY);
}
function mouseDragged() {
  if (!calib.on || !calib.drag) return;
  const P = Layout.panels[calib.drag.p];
  const q = { x: constrain((mouseX - P.x) / P.w, 0, 1), y: constrain((mouseY - P.y) / P.h, 0, 1) };
  if (calib.drag.kind === 'stone') Calib.stones[P.p][calib.drag.i] = q; else Calib.vp[P.p] = q;
  // keep player 2 matching player 1 while holding Shift
  if (keyIsDown(SHIFT)) { Calib.stones[1 - P.p] = Calib.stones[P.p].map(s => ({ ...s })); Calib.vp[1 - P.p] = { ...Calib.vp[P.p] }; }
}
function mouseReleased() { if (calib.drag) saveCalibration(); calib.drag = null; }

function drawCalibration() {
  const c = C2();
  for (const P of Layout.panels) {
    c.save();
    c.strokeStyle = 'rgba(255,255,0,0.9)'; c.lineWidth = 2; c.setLineDash([8, 6]);
    c.strokeRect(P.x + 1, P.y + 1, P.w - 2, P.h - 2); c.setLineDash([]);
    P.stones.forEach((s, i) => {
      c.beginPath(); c.arc(s.x, s.y, 12, 0, TWO_PI); c.fillStyle = 'rgba(255,255,0,0.85)'; c.fill();
      drawText('LCR'[i], s.x, s.y, 13, '#000');
    });
    c.beginPath(); c.arc(P.vp.x, P.vp.y, 10, 0, TWO_PI); c.fillStyle = 'rgba(0,255,255,0.9)'; c.fill();
    drawText('VP', P.vp.x, P.vp.y - 20, 13, '#0ff');
    c.restore();
  }
  const lines = [
    'SCREEN SETUP  (' + (Settings.floorMode ? 'FLOOR' : 'WALL') + ' mode)',
    'Drag yellow dots onto the real stomp buttons, cyan dot = where the road vanishes',
    'Hold Shift while dragging to copy to the other board',
    '[ ] circle size   G / T gap smaller / bigger   - / = board size',
    'Arrow keys move both boards   Z = stretch to window   X = reset',
    'C / Esc / Enter = done',
  ];
  c.save(); roundRectPath(c, 12, 12, 560, lines.length * 20 + 16, 10); c.fillStyle = 'rgba(0,0,0,0.8)'; c.fill(); c.restore();
  lines.forEach((l, i) => drawText(l, 24, 30 + i * 20, 14, i ? '#fff' : '#ff0', { align: 'left', weight: 500 }));
}

// V = pose camera view: what the pose camera sees, the skeleton of each player, and which poses it reads.
const SKELETON = [['left_shoulder', 'right_shoulder'], ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'], ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'], ['left_hip', 'left_knee'], ['right_hip', 'right_knee'], ['left_knee', 'left_ankle'], ['right_knee', 'right_ankle']];
function drawFrontDebug() {
  const v = Cams.front;
  const w = Math.min(width * 0.46, height * 0.62 / 0.75), h = w * 0.75, x = (width - w) / 2, y = height - h - 16;
  const c = C2(); c.save();
  roundRectPath(c, x - 8, y - 70, w + 16, h + 78, 12); c.fillStyle = 'rgba(10,5,25,0.9)'; c.fill();
  c.restore();
  drawText(`POSE CAMERA (V to close) · ${PoseDetector.status}`, x, y - 54, 15, '#fff', { align: 'left', weight: 600 });
  if (!v) { drawText('No pose camera. Press N to pick one.', x + w / 2, y + h / 2, 20, '#ff0'); return; }
  push(); translate(x + w, y); scale(-1, 1); image(v, 0, 0, w, h); pop();   // shown like a mirror, same as the keypoints
  const vw = v.elt.videoWidth || CONFIG.FRONT_CAM_W, vh = v.elt.videoHeight || CONFIG.FRONT_CAM_H;
  const X = px => x + px / vw * w, Y = py => y + py / vh * h;
  c.save();
  // 2-player split line
  if (activePlayers().length > 1) {
    c.setLineDash([8, 6]); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x + w * CONFIG.FRONT_SPLIT_X, y); c.lineTo(x + w * CONFIG.FRONT_SPLIT_X, y + h); c.stroke(); c.setLineDash([]);
  }
  const A = PoseDetector.assigned || [];
  for (const pose of PoseDetector.poses) {
    const owner = A[0] && A[0].pose === pose ? 0 : A[1] && A[1].pose === pose ? 1 : -1;
    const col = owner >= 0 ? rgba(playerCol(owner)) : 'rgba(180,180,180,0.7)';
    const m = {}; for (const k of pose.keypoints || []) m[k.name] = k;
    const conf = k => (k ? (k.confidence ?? k.score ?? 0) : 0);
    c.lineCap = 'round';
    for (const [a, b] of SKELETON) {
      const ka = m[a], kb = m[b];
      if (conf(ka) < CONFIG.KP_MIN_CONF || conf(kb) < CONFIG.KP_MIN_CONF) continue;
      c.beginPath(); c.moveTo(X(ka.x), Y(ka.y)); c.lineTo(X(kb.x), Y(kb.y)); c.lineWidth = owner >= 0 ? 5 : 2; c.strokeStyle = col; c.stroke();
    }
    for (const k of pose.keypoints || []) {
      const cf = conf(k);
      c.beginPath(); c.arc(X(k.x), Y(k.y), cf >= CONFIG.KP_MIN_CONF ? 5 : 3, 0, TWO_PI);
      c.fillStyle = cf >= CONFIG.KP_MIN_CONF ? '#3f6' : 'rgba(255,60,60,0.8)'; c.fill();   // green = used, red = too unsure
    }
  }
  c.restore();
  // per player: which poses it reads right now + hold progress
  const wanted = scene && scene.posesWanted ? scene.posesWanted() : [];
  for (const p of [0, 1]) {
    const L = PoseDetector.labels[p] || {}, tx = x + p * w / 2;
    const seen = A[p] ? 'seen' : 'not seen';
    drawText(`${PLAYER_INFO[p].name}: ${seen}`, tx, y - 32, 14, rgba(playerCol(p)), { align: 'left', weight: 600 });
    POSE_NAMES.forEach((n, i) => {
      const bx = tx + i * (w / 6), on = !!L[n], pr = PoseDetector.progress(p, n);
      const cc = C2(); cc.save(); roundRectPath(cc, bx, y - 22, w / 6 - 6, 16, 5);
      cc.fillStyle = on ? 'rgba(60,200,90,0.9)' : 'rgba(255,255,255,0.12)'; cc.fill();
      if (pr > 0) { roundRectPath(cc, bx, y - 22, (w / 6 - 6) * pr, 16, 5); cc.fillStyle = 'rgba(255,220,60,0.9)'; cc.fill(); }
      cc.restore();
      drawText(n + (wanted.includes(n) ? ' ★' : ''), bx + (w / 6 - 6) / 2, y - 13, 12, '#fff', { weight: 600 });
    });
  }
}

function drawHUD() {
  const lines = [
    `FPS ${Math.round(fpsSmooth)}   Scene: ${scene.constructor.name}${scene.stage ? ' / ' + scene.stage : ''}   Players: ${activePlayers().map(p => PLAYER_INFO[p].name).join(' + ')}`,
    `Mirror cam [B]: ${Cams.label('rear')} ${Settings.cameraMirror ? '' : '(off, M)'}`,
    `Pose cam [N]: ${Cams.label('front')}`,
    `Pose AI: ${PoseDetector.status}   Last photo: ${Photos.lastSource}`,
    `Arduino [P]: ${Arduino.status}${Arduino.lastLine ? '  last: ' + Arduino.lastLine : ''}`,
    `Mic: ${Mic.status}   Voice: ${Speech.voice ? Speech.voice.name : 'default'}   voice files: ${Object.keys(AudioFiles.voice).length}`,
    `Music: ${Music.fileMode ? 'file' : 'built-in'} ${Music.bpm} bpm   Theme: ${Settings.theme}   Floor: ${Settings.floorMode ? 'on' : 'off'}`,
    'P1: A S D stomp, W pose   P2: ← ↓ → stomp, ↑ pose',
    'Esc menu · Space skip · C setup · M mirror · O floor · K colorblind',
    'B/N cams · V pose view · P Arduino · F fullscreen · 2 = P2 join/leave · H hide',
  ];
  const c = C2(), fs = 13, lh = 17, w = 470, h = lines.length * lh + 14, x = width - w - 12, y = 12;
  c.save(); roundRectPath(c, x, y, w, h, 10); c.fillStyle = 'rgba(10,5,25,0.85)'; c.fill(); c.restore();
  lines.forEach((l, i) => drawText(l, x + 10, y + 14 + i * lh, fs, i < 7 ? '#fff' : '#bfb3e6', { align: 'left', weight: 500 }));
}
