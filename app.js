import * as THREE from 'three';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/environments/RoomEnvironment.js';
const {} = THREE;

// ===== js/mat.js =====
// Procedural PBR-ish textures + material helpers. Everything is generated at
// runtime on a canvas so the build carries no image files.


const cache = new Map();

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(c, { repeat = [1, 1], srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function rnd(seed) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function noise(ctx, size, amount, alpha = 0.05, seed = 7) {
  const r = rnd(seed);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount * 255;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- wood
function woodTexture({ base = '#7a4d29', dark = '#5a361b', light = '#9c6a3c', planks = 5, seed = 3, repeat = [1, 1] } = {}) {
  const key = 'wood' + base + planks + repeat.join();
  if (cache.has(key)) return cache.get(key);
  const S = 512, c = makeCanvas(S), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  const r = rnd(seed);
  const ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    // plank tone variation
    x.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.09})`;
    x.fillRect(0, y0, S, ph);
    x.fillStyle = `rgba(255,220,180,${0.02 + r() * 0.05})`;
    x.fillRect(0, y0 + 1, S, ph * 0.4);
    // grain
    for (let i = 0; i < 90; i++) {
      const yy = y0 + r() * ph;
      x.strokeStyle = `rgba(${30 + r() * 40},${18 + r() * 20},${8 + r() * 12},${0.05 + r() * 0.16})`;
      x.lineWidth = 0.6 + r() * 1.6;
      x.beginPath();
      let px = -10, py = yy;
      x.moveTo(px, py);
      while (px < S + 10) {
        px += 20 + r() * 30;
        py += (r() - 0.5) * 2.2;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    // knots
    if (r() > 0.45) {
      const kx = r() * S, ky = y0 + ph * (0.3 + r() * 0.4), kr = 3 + r() * 6;
      for (let k = 0; k < 5; k++) {
        x.strokeStyle = `rgba(60,34,16,${0.22 - k * 0.03})`;
        x.lineWidth = 1;
        x.beginPath();
        x.ellipse(kx, ky, kr + k * 2.4, (kr + k * 2.4) * 0.55, 0, 0, Math.PI * 2);
        x.stroke();
      }
    }
    // plank seam
    x.fillStyle = dark; x.globalAlpha = 0.85;
    x.fillRect(0, y0, S, 2);
    x.globalAlpha = 1;
  }
  noise(x, S, 0.09, 0.05, seed + 11);
  const t = finish(c, { repeat });
  cache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- tile
function tileTexture({ base = '#e8e2d6', grout = '#b9b1a3', n = 4, repeat = [1, 1], seed = 5 } = {}) {
  const key = 'tile' + base + n + repeat.join();
  if (cache.has(key)) return cache.get(key);
  const S = 512, c = makeCanvas(S), x = c.getContext('2d');
  x.fillStyle = grout; x.fillRect(0, 0, S, S);
  const cell = S / n, gap = 3;
  const r = rnd(seed);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = 0.94 + r() * 0.12;
    x.fillStyle = base;
    x.globalAlpha = 1;
    x.fillRect(i * cell + gap, j * cell + gap, cell - gap * 2, cell - gap * 2);
    x.fillStyle = `rgba(255,255,255,${(v - 0.94) * 1.2})`;
    x.fillRect(i * cell + gap, j * cell + gap, cell - gap * 2, cell - gap * 2);
    // faint veining
    x.strokeStyle = 'rgba(150,140,125,.16)';
    x.lineWidth = 0.8;
    x.beginPath();
    const sx = i * cell + gap + r() * cell, sy = j * cell + gap;
    x.moveTo(sx, sy);
    x.bezierCurveTo(sx + (r() - 0.5) * 40, sy + cell * 0.4, sx + (r() - 0.5) * 40, sy + cell * 0.6, sx + (r() - 0.5) * 24, sy + cell - gap * 2);
    x.stroke();
  }
  noise(x, S, 0.05, 0.03, seed);
  const t = finish(c, { repeat });
  cache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- plaster wall
function wallTexture({ base = '#e9dcc6', repeat = [1, 1], seed = 9 } = {}) {
  const key = 'wall' + base + repeat.join();
  if (cache.has(key)) return cache.get(key);
  const S = 512, c = makeCanvas(S), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  const r = rnd(seed);
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(${r() > 0.5 ? 255 : 120},${r() > 0.5 ? 250 : 110},${r() > 0.5 ? 235 : 95},${r() * 0.05})`;
    const s = 2 + r() * 26;
    x.fillRect(r() * S, r() * S, s, s);
  }
  noise(x, S, 0.05, 0.02, seed + 3);
  const t = finish(c, { repeat });
  cache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- fabric / rug
function fabricTexture({ base = '#8d4a3a', line = '#c98a6a', n = 24, repeat = [1, 1], seed = 4 } = {}) {
  const key = 'fab' + base + n + repeat.join();
  if (cache.has(key)) return cache.get(key);
  const S = 512, c = makeCanvas(S), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  const step = S / n;
  x.strokeStyle = line;
  for (let i = 0; i < n; i++) {
    x.globalAlpha = 0.16; x.lineWidth = step * 0.35;
    x.beginPath(); x.moveTo(i * step + step / 2, 0); x.lineTo(i * step + step / 2, S); x.stroke();
    x.beginPath(); x.moveTo(0, i * step + step / 2); x.lineTo(S, i * step + step / 2); x.stroke();
  }
  x.globalAlpha = 1;
  noise(x, S, 0.1, 0.04, seed);
  const t = finish(c, { repeat });
  cache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- stone counter
function stoneTexture({ base = '#3a3733', repeat = [1, 1], seed = 12 } = {}) {
  const key = 'stone' + base + repeat.join();
  if (cache.has(key)) return cache.get(key);
  const S = 512, c = makeCanvas(S), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  const r = rnd(seed);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${200 + r() * 55},${195 + r() * 55},${185 + r() * 55},${r() * 0.16})`;
    const s = 1 + r() * 5;
    x.beginPath(); x.arc(r() * S, r() * S, s, 0, 6.283); x.fill();
  }
  for (let i = 0; i < 14; i++) {
    x.strokeStyle = `rgba(230,225,215,${0.05 + r() * 0.1})`;
    x.lineWidth = 0.7 + r() * 2;
    x.beginPath();
    let px = r() * S, py = r() * S;
    x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (r() - 0.5) * 130; py += (r() - 0.5) * 130; x.lineTo(px, py); }
    x.stroke();
  }
  noise(x, S, 0.07, 0.03, seed);
  const t = finish(c, { repeat });
  cache.set(key, t);
  return t;
}

// ---------------------------------------------------------------- materials
function standard(opts) { return new THREE.MeshStandardMaterial(opts); }

function matWood({ base = '#7a4d29', planks = 5, repeat = [1, 1], rough = 0.62 } = {}) {
  const map = woodTexture({ base, planks, repeat });
  return standard({ map, roughness: rough, metalness: 0.02, bumpMap: map, bumpScale: 0.4 });
}

function matTile(opts = {}) {
  const map = tileTexture(opts);
  return standard({ map, roughness: 0.28, metalness: 0.02, bumpMap: map, bumpScale: 0.25 });
}

function matWall(opts = {}) {
  const map = wallTexture(opts);
  return standard({ map, roughness: 0.92, metalness: 0 });
}

function matFabric({ base = '#8d4a3a', line = '#c98a6a', rough = 0.95, repeat = [1, 1] } = {}) {
  const map = fabricTexture({ base, line, repeat });
  return standard({ map, roughness: rough, metalness: 0, bumpMap: map, bumpScale: 0.6 });
}

function matStone({ base = '#3a3733', repeat = [1, 1], rough = 0.22 } = {}) {
  const map = stoneTexture({ base, repeat });
  return standard({ map, roughness: rough, metalness: 0.04, bumpMap: map, bumpScale: 0.15 });
}

function matPaint(color, rough = 0.45, metal = 0.05) {
  return standard({ color: new THREE.Color(color), roughness: rough, metalness: metal });
}

function matMetal(color = '#c9ccd1', rough = 0.24) {
  return standard({ color: new THREE.Color(color), roughness: rough, metalness: 0.92 });
}

function matGlass(tint = '#cfe6ea', opacity = 0.22) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tint), metalness: 0, roughness: 0.06,
    transparent: true, opacity, transmission: 0, side: THREE.DoubleSide,
    envMapIntensity: 1.6,
  });
}

function matEmissive(color, intensity = 1) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color), emissive: new THREE.Color(color),
    emissiveIntensity: intensity, roughness: 0.5,
  });
}

function disposeCache() { cache.clear(); }


// ===== js/props.js =====
// Procedural furniture + food. Units: 1 = 1 cm.



const G = (name) => { const g = new THREE.Group(); g.name = name || 'prop'; return g; };

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(r1, r2, h, mat, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function sph(r, mat, seg = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg / 2)), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

const Materials = {
  woodDark: matWood({ base: '#5c3a1e', planks: 4, rough: 0.55 }),
  woodMid: matWood({ base: '#8a5c33', planks: 4, rough: 0.6 }),
  woodLight: matWood({ base: '#b98a52', planks: 3, rough: 0.62 }),
  counter: matStone({ base: '#3b3835', rough: 0.18 }),
  counterLight: matStone({ base: '#cfc7b8', rough: 0.3 }),
  steel: matMetal('#cfd3d6', 0.28),
  steelDark: matMetal('#8d9298', 0.35),
  white: matPaint('#f2ede4', 0.42),
  cream: matPaint('#e6dcc8', 0.5),
  black: matPaint('#1b1b1e', 0.35),
  charcoal: matPaint('#33343a', 0.5),
  red: matPaint('#a8342c', 0.45),
  green: matPaint('#4e7a3f', 0.6),
  yellow: matPaint('#e8b93a', 0.45),
  glass: matGlass(),
  lamp: matEmissive('#ffd9a0', 1.6),
};

// ------------------------------------------------------------------ kitchen
function counterRun(len, depth = 60, height = 90) {
  const g = G('counter');
  const body = box(len, height - 6, depth, Materials.woodMid, 0, (height - 6) / 2, 0);
  g.add(body);
  const top = box(len + 4, 6, depth + 4, Materials.counter, 0, height - 3, 0);
  g.add(top);
  // cabinet fronts + handles
  const doors = Math.max(1, Math.round(len / 60));
  for (let i = 0; i < doors; i++) {
    const w = len / doors - 4;
    const x = -len / 2 + (i + 0.5) * (len / doors);
    g.add(box(w, height - 16, 2.5, Materials.cream, x, (height - 10) / 2 + 2, depth / 2 + 1));
    const h = cyl(1.2, 1.2, 14, Materials.steel, 8);
    h.rotation.z = Math.PI / 2;
    h.position.set(x + w * 0.28, height - 16, depth / 2 + 3);
    g.add(h);
  }
  // kick plate
  g.add(box(len, 8, depth - 6, Materials.charcoal, 0, 4, -3));
  return g;
}

function upperCabinets(len, height = 60, depth = 34, y = 175) {
  const g = G('upper');
  g.add(box(len, height, depth, Materials.cream, 0, y, 0));
  const doors = Math.max(1, Math.round(len / 50));
  for (let i = 0; i < doors; i++) {
    const w = len / doors - 4;
    const x = -len / 2 + (i + 0.5) * (len / doors);
    g.add(box(w, height - 6, 2, Materials.white, x, y, depth / 2 + 1));
    const h = cyl(1, 1, 10, Materials.steel, 8);
    h.rotation.z = Math.PI / 2;
    h.position.set(x + w * 0.3, y - height / 2 + 12, depth / 2 + 2.5);
    g.add(h);
  }
  return g;
}

function fridge() {
  const g = G('fridge');
  g.add(box(78, 190, 68, Materials.steel, 0, 95, 0));
  g.add(box(76, 2.5, 2, Materials.steelDark, 0, 128, 34.5));
  const h1 = box(2.5, 40, 3, Materials.steelDark, 34, 150, 35.5);
  const h2 = box(2.5, 40, 3, Materials.steelDark, 34, 100, 35.5);
  g.add(h1, h2);
  // magnets / notes for scale detail
  const note = box(14, 18, 0.6, Materials.white, -20, 150, 34.6);
  g.add(note);
  const mag = cyl(3, 3, 1.2, Materials.red, 10);
  mag.rotation.x = Math.PI / 2; mag.position.set(18, 160, 34.8);
  g.add(mag);
  return g;
}

function oven() {
  const g = G('oven');
  g.add(box(80, 88, 62, Materials.steelDark, 0, 44, 0));
  g.add(box(74, 46, 3, Materials.black, 0, 52, 32));
  const handle = cyl(1.6, 1.6, 66, Materials.steel, 10);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 84, 34);
  g.add(handle);
  // glass door sheen
  const glass = box(70, 42, 1.2, Materials.glass, 0, 52, 34);
  g.add(glass);
  // stove top
  g.add(box(80, 4, 62, Materials.black, 0, 90, 0));
  for (const [x, z] of [[-20, -12], [20, -12], [-20, 14], [20, 14]]) {
    const b = cyl(9, 9, 1.4, Materials.steelDark, 20);
    b.position.set(x, 92, z);
    g.add(b);
  }
  return g;
}

function basbousaTray(size = 42) {
  const g = G('basbousa');
  const tray = box(size, 3.4, size, Materials.steel, 0, 0, 0);
  g.add(tray);
  const rimH = 5;
  for (const [x, z, w, d] of [[0, size / 2, size, 2], [0, -size / 2, size, 2], [size / 2, 0, 2, size], [-size / 2, 0, 2, size]]) {
    g.add(box(w, rimH, d, Materials.steel, x, rimH / 2 - 1, z));
  }
  // basbousa: golden semolina squares with almond on each
  const cakeMat = new THREE.MeshStandardMaterial({ color: '#d9a04a', roughness: 0.78, metalness: 0 });
  const cakeTop = new THREE.MeshStandardMaterial({ color: '#f0c274', roughness: 0.62, metalness: 0 });
  const almond = new THREE.MeshStandardMaterial({ color: '#f2e2c4', roughness: 0.5, metalness: 0 });
  const n = 3, cell = size / n;
  const pieces = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const px = -size / 2 + cell * (i + 0.5);
    const pz = -size / 2 + cell * (j + 0.5);
    const piece = new THREE.Group();
    const body = box(cell - 4, 9, cell - 4, cakeMat, 0, 4.5, 0);
    const top = box(cell - 5, 2.2, cell - 5, cakeTop, 0, 9.6, 0);
    const al = sph(2.4, almond, 10);
    al.scale.set(1, 0.55, 1.4);
    al.position.set(0, 11, 0);
    piece.add(body, top, al);
    piece.position.set(px, 1.6, pz);
    piece.userData.home = piece.position.clone();
    g.add(piece);
    pieces.push(piece);
  }
  g.userData.pieces = pieces;
  return g;
}

function sink() {
  const g = G('sink');
  const basin = box(56, 16, 44, Materials.steel, 0, 6, 0);
  g.add(basin);
  const hole = box(48, 12, 36, matPaint('#6b7075', 0.4), 0, 8, 0);
  g.add(hole);
  const tap = cyl(2.2, 2.2, 26, Materials.steel, 12);
  tap.position.set(0, 24, -16);
  g.add(tap);
  const spout = cyl(2, 2, 16, Materials.steel, 12);
  spout.rotation.x = Math.PI / 2.4;
  spout.position.set(0, 34, -9);
  g.add(spout);
  return g;
}

function kettle() {
  const g = G('kettle');
  const b = cyl(9, 11, 18, Materials.red, 20);
  b.position.y = 9; g.add(b);
  const lid = cyl(6, 6, 3, Materials.black, 16); lid.position.y = 19; g.add(lid);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(6, 1.2, 6, 14, Math.PI), Materials.black);
  handle.position.y = 20; g.add(handle);
  const spout = cyl(1.6, 2.4, 12, Materials.red, 10);
  spout.rotation.z = -0.5; spout.position.set(9, 14, 0); g.add(spout);
  return g;
}

function toaster() {
  const g = G('toaster');
  g.add(box(24, 16, 14, Materials.steel, 0, 8, 0));
  g.add(box(18, 1.6, 3, Materials.black, 0, 16.2, -2));
  g.add(box(18, 1.6, 3, Materials.black, 0, 16.2, 3));
  return g;
}

function cuttingBoard() {
  const g = G('board');
  const b = box(34, 3, 22, Materials.woodLight, 0, 1.5, 0);
  g.add(b);
  // tomato slices
  const red = matPaint('#b8402f', 0.55);
  for (let i = 0; i < 3; i++) {
    const s = cyl(4.5, 4.5, 2, red, 14);
    s.position.set(-9 + i * 9, 4, 2 + (i % 2) * 4);
    g.add(s);
  }
  return g;
}

function plateOfFood(kind = 'taco') {
  const g = G('food_' + kind);
  const plate = cyl(17, 14, 2.4, Materials.white, 24);
  plate.position.y = 1.2;
  g.add(plate);
  const food = new THREE.Group();
  if (kind === 'taco') {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(9, 9, 14, 18, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#e0a94a', roughness: 0.72, side: THREE.DoubleSide })
    );
    shell.rotation.z = Math.PI / 2; shell.rotation.y = Math.PI / 2;
    shell.position.y = 9;
    food.add(shell);
    const meat = box(12, 4, 8, matPaint('#8a4a2a', 0.7), 0, 6, 0);
    const lettuce = box(13, 2.4, 9, matPaint('#6da33f', 0.75), 0, 8.6, 0);
    food.add(meat, lettuce);
  } else if (kind === 'cake') {
    const c = box(20, 12, 14, matPaint('#e8c9a0', 0.7), 0, 7, 0);
    const ic = box(21, 4, 15, matPaint('#f7efe2', 0.55), 0, 14.5, 0);
    const cherry = sph(3, matPaint('#c0392b', 0.35), 12); cherry.position.y = 18;
    food.add(c, ic, cherry);
  } else if (kind === 'apple') {
    const a = sph(8, matPaint('#b8322a', 0.35), 18);
    a.scale.set(1, 0.92, 1); a.position.y = 8.5;
    const stem = cyl(0.7, 0.7, 4, matPaint('#5a3a20', 0.8), 6);
    stem.position.y = 16.5;
    food.add(a, stem);
  } else if (kind === 'banana') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-9, 4, 0), new THREE.Vector3(-3, 8, 0),
      new THREE.Vector3(3, 8, 0), new THREE.Vector3(9, 4, 0)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 3.4, 8, false), matPaint('#e8c94a', 0.62));
    tube.position.y = 4;
    food.add(tube);
  }
  g.add(food);
  g.userData.food = food;
  g.userData.kind = kind;
  return g;
}

function fruitBowl() {
  const g = G('bowl');
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.35, side: THREE.DoubleSide }));
  bowl.rotation.x = Math.PI;
  bowl.position.y = 16;
  bowl.castShadow = true;
  g.add(bowl);
  const cols = ['#b8322a', '#e0a23a', '#7aa83f', '#c94a2a'];
  for (let i = 0; i < 5; i++) {
    const s = sph(5.2, matPaint(cols[i % cols.length], 0.42), 14);
    const a = i * 1.9;
    s.position.set(Math.cos(a) * 6, 13 + (i % 2) * 2, Math.sin(a) * 6);
    g.add(s);
  }
  return g;
}

function mug(color = '#c9553f') {
  const g = G('mug');
  const b = cyl(4.6, 4.2, 10, matPaint(color, 0.35), 16);
  b.position.y = 5; g.add(b);
  const in_ = cyl(4, 4, 1, matPaint('#3a2418', 0.3), 14);
  in_.position.y = 9.6; g.add(in_);
  const h = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.9, 6, 12, Math.PI * 1.2), matPaint(color, 0.35));
  h.position.set(4.8, 5.5, 0); h.rotation.y = Math.PI / 2; g.add(h);
  return g;
}

function glassOfMilk() {
  const g = G('milkglass');
  const glass = cyl(5, 4.4, 16, Materials.glass, 18);
  glass.position.y = 8; g.add(glass);
  const milk = cyl(4.4, 4, 12, matPaint('#f6f1e6', 0.55), 18);
  milk.position.y = 6.6; g.add(milk);
  return g;
}

function jar(color = '#8a5a2a') {
  const g = G('jar');
  const b = cyl(6, 6, 16, matPaint(color, 0.4), 14);
  b.position.y = 8; g.add(b);
  const lid = cyl(6.4, 6.4, 3, Materials.steel, 14);
  lid.position.y = 17; g.add(lid);
  return g;
}

function bread() {
  const g = G('bread');
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(9, 22, 6, 12), matPaint('#c98b48', 0.72));
  b.rotation.z = Math.PI / 2; b.position.y = 9; b.castShadow = true;
  g.add(b);
  return g;
}

// ------------------------------------------------------------------ living room
function sofa(w = 190, d = 85, fabric = { base: '#5d6b57', line: '#8fa383' }) {
  const g = G('sofa');
  const m = matFabric({ base: fabric.base, line: fabric.line, repeat: [2, 1] });
  g.add(box(w, 24, d, m, 0, 22, 0));           // seat base
  g.add(box(w, 46, 18, m, 0, 55, -d / 2 + 9)); // back
  g.add(box(16, 34, d, m, -w / 2 + 8, 42, 0)); // arms
  g.add(box(16, 34, d, m, w / 2 - 8, 42, 0));
  for (let i = 0; i < 2; i++) {
    const cush = box(w / 2 - 22, 12, d - 22, m, (i - 0.5) * (w / 2), 39, 4);
    g.add(cush);
  }
  for (const x of [-w / 4, w / 4]) {
    const leg = cyl(3, 2.4, 12, Materials.woodDark, 8);
    leg.position.set(x, 6, d / 2 - 12); g.add(leg);
    const leg2 = leg.clone(); leg2.position.z = -d / 2 + 12; g.add(leg2);
  }
  // throw pillow
  const pil = box(30, 30, 10, matFabric({ base: '#c9772f', line: '#e8b16a' }), -w / 2 + 32, 52, -8);
  pil.rotation.z = 0.2;
  g.add(pil);
  return g;
}

function coffeeTable(w = 110, d = 60, h = 42) {
  const g = G('coffeeTable');
  g.add(box(w, 4, d, Materials.woodLight, 0, h, 0));
  for (const x of [-w / 2 + 8, w / 2 - 8]) for (const z of [-d / 2 + 8, d / 2 - 8]) {
    const leg = box(5, h - 4, 5, Materials.woodDark, x, (h - 4) / 2, z);
    g.add(leg);
  }
  g.add(box(w - 16, 3, d - 16, Materials.woodMid, 0, 16, 0));
  return g;
}

function tvUnit(w = 150) {
  const g = G('tvUnit');
  g.add(box(w, 40, 42, Materials.woodMid, 0, 20, 0));
  // screen
  g.add(box(120, 70, 4, Materials.black, 0, 82, -6));
  const scr = box(114, 64, 0.8, matEmissive('#243a4a', 0.55), 0, 82, -3.6);
  g.add(scr);
  g.add(box(10, 8, 6, Materials.charcoal, 0, 46, -6));
  // remote
  const rem = box(4, 2, 13, Materials.charcoal, 30, 42, 12);
  g.add(rem);
  return g;
}

function rug(w = 260, d = 180, c1 = '#8d4a3a', c2 = '#c98a6a') {
  const g = G('rug');
  const m = matFabric({ base: c1, line: c2, repeat: [3, 2] });
  const base = box(w, 1.6, d, m, 0, 0.8, 0);
  base.receiveShadow = true;
  g.add(base);
  const border = box(w - 30, 1.2, d - 30, matFabric({ base: c2, line: c1, repeat: [3, 2] }), 0, 1.7, 0);
  g.add(border);
  const inner = box(w - 46, 1, d - 46, m, 0, 2.1, 0);
  g.add(inner);
  return g;
}

function floorLamp() {
  const g = G('floorLamp');
  const base = cyl(14, 16, 3, Materials.charcoal, 20);
  base.position.y = 1.5; g.add(base);
  const pole = cyl(1.6, 1.6, 150, Materials.steel, 10);
  pole.position.y = 76; g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(15, 21, 24, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: '#f3e2c0', roughness: 0.85, side: THREE.DoubleSide, emissive: '#ffcf92', emissiveIntensity: 0.35 }));
  shade.position.y = 158; g.add(shade);
  const bulb = sph(5, Materials.lamp, 10);
  bulb.position.y = 150; g.add(bulb);
  return g;
}

function plant(h = 120) {
  const g = G('plant');
  const pot = cyl(16, 12, 26, matPaint('#b06a4a', 0.7), 18);
  pot.position.y = 13; g.add(pot);
  const soil = cyl(14, 14, 3, matPaint('#3a2a1c', 0.95), 16);
  soil.position.y = 25; g.add(soil);
  const leafMat = matPaint('#3f7a34', 0.75);
  const leafMat2 = matPaint('#579a42', 0.7);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const l = new THREE.Mesh(new THREE.SphereGeometry(9 + Math.random() * 4, 10, 8), i % 2 ? leafMat : leafMat2);
    l.scale.set(0.55, 1.5, 0.3);
    l.position.set(Math.cos(a) * (5 + Math.random() * 8), 34 + Math.random() * (h - 40), Math.sin(a) * (5 + Math.random() * 8));
    l.rotation.set(Math.random() * 0.6 - 0.3, a, Math.cos(a) * 0.5);
    l.castShadow = true;
    g.add(l);
  }
  const stem = cyl(1.6, 2.2, h - 30, leafMat, 8);
  stem.position.y = 30 + (h - 30) / 2; g.add(stem);
  return g;
}

function booksStack(n = 4) {
  const g = G('books');
  const cols = ['#7a3b2e', '#2f4a5a', '#6b6b2f', '#4a2f5a', '#8a5a2a'];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 4 + Math.random() * 3;
    const b = box(26 - i * 2, h, 19 - i, matPaint(cols[i % cols.length], 0.65), (Math.random() - 0.5) * 3, y + h / 2, 0);
    b.rotation.y = (Math.random() - 0.5) * 0.18;
    g.add(b);
    y += h;
  }
  return g;
}

function pizzaBox() {
  const g = G('pizzaBox');
  g.add(box(52, 7, 52, matPaint('#c9a06a', 0.85), 0, 3.5, 0));
  g.add(box(50, 0.6, 50, matPaint('#a8804a', 0.85), 0, 7.1, 0));
  return g;
}

// ------------------------------------------------------------------ structure
function windowUnit(w = 130, h = 140, { open = 0 } = {}) {
  const g = G('window');
  const frameMat = Materials.white;
  g.add(box(w + 12, 10, 12, frameMat, 0, h + 5, 0));
  g.add(box(w + 12, 10, 12, frameMat, 0, -5, 0));
  g.add(box(10, h, 12, frameMat, -w / 2 - 5, h / 2, 0));
  g.add(box(10, h, 12, frameMat, w / 2 + 5, h / 2, 0));
  g.add(box(8, h, 10, frameMat, 0, h / 2, 0)); // centre mullion
  const glass = box(w - 6, h - 6, 1.2, Materials.glass, 0, h / 2, 0);
  g.add(glass);
  // sash that swings open
  const sash = G('sash');
  sash.position.set(-w / 2 - 5, h / 2, 0);
  const sf = box(w / 2, h, 8, frameMat, w / 4, 0, 0);
  sash.add(sf);
  const sg = box(w / 2 - 12, h - 12, 1, Materials.glass, w / 4, 0, 0);
  sash.add(sg);
  sash.rotation.y = -open;
  g.add(sash);
  g.userData.sash = sash;
  // outside light card (bright daylight seen through the glass)
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(w - 8, h - 8),
    new THREE.MeshBasicMaterial({ color: '#cfe6f2' }));
  sky.position.set(0, h / 2, -14);
  g.add(sky);
  g.userData.sky = sky;
  return g;
}

function doorFrame(w = 95, h = 210) {
  const g = G('door');
  g.add(box(w + 14, 10, 14, Materials.woodDark, 0, h + 5, 0));
  g.add(box(10, h, 14, Materials.woodDark, -w / 2 - 5, h / 2, 0));
  g.add(box(10, h, 14, Materials.woodDark, w / 2 + 5, h / 2, 0));
  const door = box(w, h, 5, Materials.woodMid, 0, h / 2, 0);
  g.add(door);
  const knob = sph(3.2, Materials.steel, 10);
  knob.position.set(w / 2 - 12, h / 2, 4);
  g.add(knob);
  g.userData.door = door;
  return g;
}

function ceilingLamp() {
  const g = G('ceilLamp');
  const cord = cyl(0.8, 0.8, 26, Materials.charcoal, 6);
  cord.position.y = 13; g.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(24, 18, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.8, side: THREE.DoubleSide }));
  shade.position.y = -6; g.add(shade);
  const bulb = sph(6, Materials.lamp, 12);
  bulb.position.y = -10; g.add(bulb);
  return g;
}

function wallArt(w = 60, h = 80) {
  const g = G('art');
  g.add(box(w, h, 4, Materials.woodDark, 0, 0, 0));
  g.add(box(w - 10, h - 10, 1, matPaint('#2f5a6a', 0.6), 0, 0, 2.6));
  g.add(box(w - 26, h - 40, 1, matPaint('#d9b45a', 0.6), 0, -8, 3.2));
  return g;
}




// ===== js/house.js =====
// Level 1: the house. Builds geometry, colliders, food and human spawn points.




const C = (cx, cy, cz, w, h, d) => ({
  min: new THREE.Vector3(cx - w / 2, cy - h / 2, cz - d / 2),
  max: new THREE.Vector3(cx + w / 2, cy + h / 2, cz + d / 2),
});

function buildHouse(scene, ctx) {
  const { colliders } = ctx;
  const root = new THREE.Group();
  root.name = 'house';
  scene.add(root);

  const W = 640, D = 700;          // interior width/depth (cm)
  const X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2;
  const H = 300;                    // ceiling
  const cx = 0, cz = 30;            // centre

  // ---------------------------------------------------------------- shell
  const floorWood = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matWood({ base: '#8a5f36', planks: 6, repeat: [3, 3], rough: 0.5 }));
  floorWood.rotation.x = -Math.PI / 2;
  floorWood.position.set(cx, 0, cz);
  floorWood.receiveShadow = true;
  root.add(floorWood);

  // kitchen tile patch
  const tile = new THREE.Mesh(new THREE.PlaneGeometry(W, 300), matTile({ base: '#e6dfd0', grout: '#b3aa9a', n: 4, repeat: [4, 2] }));
  tile.rotation.x = -Math.PI / 2;
  tile.position.set(cx, 0.6, Z1 - 150);
  tile.receiveShadow = true;
  root.add(tile);

  const wallMat = matWall({ base: '#efe3cd', repeat: [2, 1] });
  const wallMat2 = matWall({ base: '#e3d3b8', repeat: [2, 1] });
  const wallT = 20;

  // back wall (behind kitchen) with a window cut-out is complex; keep solid + window unit in front
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W + 40, H, wallT), wallMat);
  backWall.position.set(cx, H / 2, Z1 + wallT / 2);
  backWall.receiveShadow = true; backWall.castShadow = false;
  root.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W + 40, H, wallT), wallMat2);
  frontWall.position.set(cx, H / 2, Z0 - wallT / 2);
  frontWall.receiveShadow = true; frontWall.castShadow = false;
  root.add(frontWall);

  // left wall
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, D + 40), wallMat2);
  leftWall.position.set(X0 - wallT / 2, H / 2, cz);
  leftWall.receiveShadow = true; leftWall.castShadow = false;
  root.add(leftWall);

  // right wall: has the escape window opening
  const winZ = 240, winW = 150, winH = 150, sill = 145;
  const rw = (z0, z1, y0, y1) => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(wallT, y1 - y0, z1 - z0), wallMat);
    g.position.set(X1 + wallT / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.receiveShadow = true; g.castShadow = false;
    root.add(g);
  };
  rw(Z0 - 20, winZ - winW / 2, 0, H);
  rw(winZ + winW / 2, Z1 + 20, 0, H);
  rw(winZ - winW / 2, winZ + winW / 2, 0, sill);
  rw(winZ - winW / 2, winZ + winW / 2, sill + winH, H);

  // ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matWall({ base: '#fbf4e6', repeat: [3, 3] }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, H, cz);
  root.add(ceil);

  // baseboards
  const baseMat = matPaint('#efe9dc', 0.6);
  const bb = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 12, d), baseMat);
    m.position.set(x, 6, z);
    root.add(m);
  };
  bb(W, 6, cx, Z1 - 3); bb(W, 6, cx, Z0 + 3);
  bb(6, D, X0 + 3, cz); bb(6, D, X1 - 3, cz);

  // window unit (escape)
  const win = windowUnit(winW, winH, { open: 0 });
  win.rotation.y = -Math.PI / 2;
  win.position.set(X1 - 4, sill, winZ);
  root.add(win);
  ctx.exitWindow = win;

  // outside view: a bright card + sky so the escape reads
  const skyCard = new THREE.Mesh(new THREE.PlaneGeometry(600, 400),
    new THREE.MeshBasicMaterial({ color: '#bcdcee' }));
  skyCard.rotation.y = -Math.PI / 2;
  skyCard.position.set(X1 + 160, 220, winZ);
  root.add(skyCard);

  // ---------------------------------------------------------------- kitchen
  const counter_o = counterRun(340, 62, 92);
  counter_o.position.set(-130, 0, Z1 - 42);
  root.add(counter_o);
  colliders.push(C(-130, 46, Z1 - 42, 344, 92, 66));

  const upper_o = upperCabinets(200, 62, 34, 200);
  upper_o.position.set(-190, 0, Z1 - 20);
  root.add(upper_o);

  const oven_o = oven();
  oven_o.position.set(105, 0, Z1 - 42);
  root.add(oven_o);
  colliders.push(C(105, 46, Z1 - 42, 84, 92, 66));

  const fridge_o = fridge();
  fridge_o.position.set(235, 0, Z1 - 45);
  root.add(fridge_o);
  colliders.push(C(235, 95, Z1 - 45, 82, 190, 72));

  const sink_o = sink();
  sink_o.position.set(-190, 92, Z1 - 42);
  root.add(sink_o);

  const kettle_o = kettle();
  kettle_o.position.set(-120, 92, Z1 - 46);
  root.add(kettle_o);

  const toaster_o = toaster();
  toaster_o.position.set(-60, 92, Z1 - 44);
  root.add(toaster_o);

  const board_o = cuttingBoard();
  board_o.position.set(-250, 92, Z1 - 40);
  root.add(board_o);

  const mug_o = mug('#2f6f8f');
  mug_o.position.set(-30, 92, Z1 - 40);
  root.add(mug_o);

  const jar_o = jar();
  jar_o.position.set(-275, 92, Z1 - 52);
  root.add(jar_o);

  // the tray_o of basbousa on the oven_o — the main food source
  const tray_o = basbousaTray(46);
  tray_o.position.set(105, 93, Z1 - 42);
  root.add(tray_o);
  for (const piece of tray_o.userData.pieces) {
    ctx.foods.push({ obj: piece, kind: 'basbousa', units: 1, taken: false });
  }

  const fruit_o = fruitBowl();
  fruit_o.position.set(60, 92, Z1 - 46);
  root.add(fruit_o);
  // treat the fruit_o as one item that shrinks
  ctx.foods.push({ obj: fruit_o, kind: 'fruit_o', units: 4, taken: false });

  // ---------------------------------------------------------------- dining
  const tableTop = new THREE.Group();
  const tMat = matWood({ base: '#9a6a3c', planks: 3, repeat: [1, 1], rough: 0.5 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(210, 6, 110), tMat);
  top.position.set(-20, 76, 190);
  top.castShadow = true; top.receiveShadow = true;
  tableTop.add(top);
  for (const [x, z] of [[-100, 145], [80, 145], [-100, 235], [80, 235]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(8, 74, 8), matWood({ base: '#6b4523', planks: 2 }));
    leg.position.set(-20 + x, 37, z);
    leg.castShadow = true;
    tableTop.add(leg);
  }
  root.add(tableTop);
  colliders.push(C(-20, 40, 190, 214, 80, 114));

  const taco_o = plateOfFood('taco');
  taco_o.position.set(-60, 79, 185);
  root.add(taco_o);
  ctx.foods.push({ obj: taco_o, kind: 'taco_o', units: 2, taken: false });

  const cake_o = plateOfFood('cake');
  cake_o.position.set(40, 79, 200);
  root.add(cake_o);
  ctx.foods.push({ obj: cake_o, kind: 'cake_o', units: 2, taken: false });

  const milk_o = glassOfMilk();
  milk_o.position.set(-5, 79, 215);
  root.add(milk_o);

  const mug2 = mug('#c9553f');
  mug2.position.set(-110, 79, 210);
  root.add(mug2);

  const books_o = booksStack(3);
  books_o.position.set(60, 79, 165);
  root.add(books_o);

  // chairs
  const chair = (x, z, rot) => {
    const g = new THREE.Group();
    const m = matWood({ base: '#7d5230', planks: 2 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(46, 5, 46), m);
    seat.position.y = 45; seat.castShadow = true; seat.receiveShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(46, 52, 5), m);
    back.position.set(0, 72, -20); back.castShadow = true;
    g.add(back);
    for (const [dx, dz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(5, 45, 5), m);
      l.position.set(dx, 22, dz); l.castShadow = true;
      g.add(l);
    }
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    root.add(g);
    colliders.push(C(x, 45, z, 50, 90, 50));
  };
  chair(-120, 190, Math.PI / 2);
  chair(80, 190, -Math.PI / 2);
  chair(-20, 130, 0);
  chair(-20, 250, Math.PI);

  // pendant lamp_o over the table
  const pend_o = ceilingLamp();
  pend_o.position.set(-20, H - 20, 190);
  root.add(pend_o);
  const pendLight = new THREE.PointLight('#ffcf9a', 5200, 750, 2);
  pendLight.position.set(-20, H - 55, 190);
  pendLight.castShadow = false;
  root.add(pendLight);
  ctx.lights.push(pendLight);

  // ---------------------------------------------------------------- living room
  const rug_o = rug(320, 230, '#6b4433', '#a5805c');
  rug_o.position.set(0, 0, -150);
  root.add(rug_o);

  const sofa_o = sofa(200, 90, { base: '#54604e', line: '#88957a' });
  sofa_o.rotation.y = Math.PI / 2;
  sofa_o.position.set(200, 0, -150);
  root.add(sofa_o);
  colliders.push(C(200, 45, -150, 92, 90, 204));

  const coffee_o = coffeeTable(120, 66, 44);
  coffee_o.position.set(0, 0, -150);
  root.add(coffee_o);
  colliders.push(C(0, 22, -150, 124, 46, 70));

  const tv_o = tvUnit(160);
  tv_o.rotation.y = -Math.PI / 2;
  tv_o.position.set(-290, 0, -150);
  root.add(tv_o);
  colliders.push(C(-290, 25, -150, 46, 50, 164));

  const pizza_o = pizzaBox();
  pizza_o.position.set(-40, 45, -150);
  root.add(pizza_o);
  ctx.foods.push({ obj: pizza_o, kind: 'pizza_o', units: 3, taken: false });

  const lamp_o = floorLamp();
  lamp_o.position.set(280, 0, -270);
  root.add(lamp_o);
  colliders.push(C(280, 80, -270, 34, 160, 34));
  const lampLight = new THREE.PointLight('#ffcf96', 3000, 520, 2);
  lampLight.position.set(280, 158, -270);
  root.add(lampLight);
  ctx.lights.push(lampLight);

  const plant_o = plant(130);
  plant_o.position.set(-260, 0, -290);
  root.add(plant_o);
  colliders.push(C(-260, 60, -290, 40, 120, 40));

  const art_o = wallArt(70, 90);
  art_o.position.set(-X0 - 0, 190, -290);
  art_o.rotation.y = Math.PI / 2;
  art_o.position.x = X0 + 12;
  root.add(art_o);

  // ceiling lights
  const cl_o = ceilingLamp();
  cl_o.position.set(0, H, 190);
  const cl2_o = ceilingLamp();
  cl2_o.position.set(0, H, -150);
  root.add(cl2_o);
  const livLight = new THREE.PointLight('#ffdcb0', 4200, 750, 2);
  livLight.position.set(0, H - 45, -150);
  root.add(livLight);
  ctx.lights.push(livLight);

  // ---------------------------------------------------------------- humans
  ctx.spawns = [
    { url: 'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Barbarian.glb', name: 'saber', role: 'swat', pos: new THREE.Vector3(-215, 0, -40), face: Math.PI * 0.6 },
    { url: 'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb', name: 'hend', role: 'flee', pos: new THREE.Vector3(120, 0, -230), face: -Math.PI / 2 },
    { url: 'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb', name: 'fouad', role: 'window', pos: new THREE.Vector3(210, 0, 240), face: Math.PI / 2 },
  ];

  // ---------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight('#dfe9ff', '#6b4a2c', 0.22);
  root.add(new THREE.AmbientLight('#ffe9cf', 0.06));
  root.add(hemi);

  // daylight from the window side
  const sun = new THREE.DirectionalLight('#ffe9c4', 5.2);
  sun.position.set(760, 700, 420);
  sun.target.position.set(-40, 0, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 200;
  sun.shadow.camera.far = 2200;
  sun.shadow.camera.left = -820;
  sun.shadow.camera.right = 820;
  sun.shadow.camera.top = 820;
  sun.shadow.camera.bottom = -820;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 1.6;
  root.add(sun);
  root.add(sun.target);

  const fill = new THREE.DirectionalLight('#b9d2ff', 0.7);
  fill.position.set(-380, 260, -320);
  root.add(fill);
  ctx.sun = sun;

  // window light shaft
  const winLight = new THREE.PointLight('#d6ecff', 2600, 700, 2);
  winLight.position.set(X1 - 60, sill + winH / 2, winZ);
  root.add(winLight);
  ctx.lights.push(winLight);

  ctx.bounds = { x0: X0 + 30, x1: X1 - 30, y0: 6, y1: H - 20, z0: Z0 + 30, z1: Z1 - 30 };
  ctx.start = { pos: new THREE.Vector3(0, 165, 265), yaw: Math.PI };
  ctx.exitPos = new THREE.Vector3(X1 - 20, sill + winH / 2, winZ);
  return root;
}


// ===== js/human.js =====
// Rigged CC0 characters (KayKit, CC0) + behaviour state machines.


const GEAR = /Axe|Shield|Sword|Mug|Knife|Crossbow|Throwable|Spellbook|Wand|Staff|Hat|Cape|Helmet|Badge|Rectangle|Spike|Round_|Quiver|Arrow/i;

const FACE_OFFSET = 0; // model forward axis correction

function loadCharacter(loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf), undefined, reject);
  });
}

class Human {
  constructor(gltf, { role, name, pos, face }) {
    this.role = role;
    this.name = name;
    this.root = new THREE.Group();
    this.root.name = 'human_' + name;
    this.root.position.copy(pos);
    this.root.rotation.y = face || 0;

    const model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          o.material.roughness = Math.min(1, (o.material.roughness ?? 0.8));
          o.material.metalness = o.material.metalness ?? 0;
        }
      }
      if (GEAR.test(o.name)) o.visible = false;
    });

    // normalise height to 172cm
    const box = new THREE.Box3().setFromObject(model);
    const h = Math.max(1, box.max.y - box.min.y);
    const s = 172 / h;
    model.scale.setScalar(s);
    model.position.y = -box.min.y * s;
    this.root.add(model);
    this.model = model;

    this.mixer = new THREE.AnimationMixer(model);
    this.clips = {};
    for (const clip of gltf.animations) this.clips[clip.name] = clip;
    this.current = null;

    // useful anchors
    this.head = model.getObjectByName('head');
    this.handR = model.getObjectByName('hand.r');
    this.handL = model.getObjectByName('hand.l');
    this.worldHead = new THREE.Vector3();
    this.worldHand = new THREE.Vector3();

    this.state = 'idle';
    this.timer = 0;
    this.cool = 0;
    this.swatT = -1;
    this.hasHit = false;
    this.fleeDir = new THREE.Vector3();
    this.target = new THREE.Vector3().copy(pos);
    this.saidAt = 0;
    this.speedMul = 1;
    this.walkPhase = Math.random() * 10;
    this.play('Idle');
  }

  play(name, { fade = 0.22, once = false, timeScale = 1, clamp = false } = {}) {
    const clip = this.clips[name] || this.clips[name + '_Pose'];
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    if (this.current && this.current._clip === clip) {
      this.current.setEffectiveTimeScale(timeScale);
      return;
    }
    action.reset();
    action.setEffectiveTimeScale(timeScale);
    action.setEffectiveWeight(1);
    action.clampWhenFinished = clamp || once;
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    if (this.current) {
      action.crossFadeFrom(this.current, fade, false);
    }
    action.play();
    action._clip = clip;
    this.current = action;
  }

  faceToward(x, z, dt, rate = 8) {
    const want = Math.atan2(x - this.root.position.x, z - this.root.position.z) + FACE_OFFSET;
    let d = want - this.root.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.root.rotation.y += d * Math.min(1, dt * rate);
  }

  tryMove(dx, dz, colliders) {
    const p = this.root.position;
    const R = 26;
    const blocked = (x, z) => {
      for (const c of colliders) {
        if (x + R > c.min.x && x - R < c.max.x && z + R > c.min.z && z - R < c.max.z &&
          c.min.y < 150 && c.max.y > 20) return true;
      }
      return false;
    };
    let nx = p.x + dx, nz = p.z + dz;
    if (!blocked(nx, p.z)) p.x = nx;
    if (!blocked(p.x, nz)) p.z = nz;
  }

  update(dt, ctx) {
    this.mixer.update(dt);
    this.cool = Math.max(0, this.cool - dt);
    const p = this.root.position;
    const fly = ctx.flyPos;
    const flat = Math.hypot(fly.x - p.x, fly.z - p.z);
    const chaos = ctx.chaos;

    // world anchors
    if (this.head) { this.head.getWorldPosition(this.worldHead); }
    else { this.worldHead.set(p.x, p.y + 160, p.z); }
    if (this.handR) { this.handR.getWorldPosition(this.worldHand); }
    else { this.worldHand.set(p.x, p.y + 110, p.z); }

    switch (this.role) {
      case 'swat': this.updateSwat(dt, ctx, flat, chaos); break;
      case 'flee': this.updateFlee(dt, ctx, flat, chaos); break;
      case 'window': this.updateWindow(dt, ctx, flat, chaos); break;
    }

    // swat hit window
    if (this.swatT >= 0) {
      this.swatT += dt;
      if (!this.hasHit && this.swatT > 0.26 && this.swatT < 0.46) {
        const d = this.worldHand.distanceTo(fly);
        if (d < 62) { this.hasHit = true; ctx.onSwat(this, d); }
      }
      if (this.swatT > 0.95) { this.swatT = -1; }
    }
  }

  doSwat(ctx, flat) {
    if (this.cool > 0) return;
    this.cool = 1.5;
    this.swatT = 0;
    this.hasHit = false;
    const clip = this.clips['Unarmed_Melee_Attack_Punch_A'] ? 'Unarmed_Melee_Attack_Punch_A' : '1H_Melee_Attack_Chop';
    this.play(clip, { once: true, fade: 0.08 });
    ctx.sfx.swat();
    if (Math.random() < 0.45) ctx.say(this, pick(['هيّه!', 'خدها!', 'على فين يا ابن الـ…', 'اموت يا وش الشؤم']));
    // return to chase anim after
    setTimeout(() => { if (this.swatT < 0) this.play('Idle'); }, 700);
  }

  updateSwat(dt, ctx, flat, chaos) {
    const p = this.root.position;
    const fly = ctx.flyPos;
    const active = chaos || ctx.annoyance > 28;
    const reach = 66;
    if (!active || flat > (chaos ? 900 : 520)) {
      this.state = 'idle';
      this.play('Idle');
      // slow wander
      if (Math.random() < 0.002) this.play('Cheer', { once: true });
      return;
    }
    if (fly.y > 235 && flat < 120) {
      // too high to reach: taunt
      this.play('Cheer', { once: false });
      this.faceToward(fly.x, fly.z, dt);
      if (ctx.now - this.saidAt > 4) { this.saidAt = ctx.now; ctx.say(this, pick(['انزل يا جبان!', 'طير طير… هتلاقيني هنا', 'أنا مش لاحقك'])); }
      return;
    }
    if (flat > reach) {
      this.state = 'chase';
      const sp = (chaos ? 210 : 150) * dt;
      const dx = (fly.x - p.x), dz = (fly.z - p.z);
      const len = Math.hypot(dx, dz) || 1;
      this.tryMove((dx / len) * sp, (dz / len) * sp, ctx.colliders);
      this.faceToward(fly.x, fly.z, dt);
      this.play(chaos ? 'Running_A' : 'Walking_A', { timeScale: chaos ? 1.25 : 1.1 });
    } else {
      this.state = 'swat';
      this.faceToward(fly.x, fly.z, dt, 12);
      this.doSwat(ctx, flat);
    }
  }

  updateFlee(dt, ctx, flat, chaos) {
    const p = this.root.position;
    const fly = ctx.flyPos;
    const trigger = chaos ? 620 : 300;
    if (flat < trigger) {
      this.state = 'flee';
      const dx = p.x - fly.x, dz = p.z - fly.z;
      const len = Math.hypot(dx, dz) || 1;
      const sp = (chaos ? 260 : 200) * dt;
      this.tryMove((dx / len) * sp, (dz / len) * sp, ctx.colliders);
      this.faceToward(fly.x, fly.z, dt, 4); // keeps facing the fly while backing off
      this.play('Running_A', { timeScale: 1.35 });
      ctx.addAnnoyance(dt * (chaos ? 4 : 2.2), 'flee');
      if (ctx.now - this.saidAt > 3.2) {
        this.saidAt = ctx.now;
        ctx.say(this, pick(['يااااه!', 'بعد عني!', 'ماما!', 'في حاجة بتطير في وشي', 'الحقووو']));
      }
    } else {
      this.state = 'idle';
      this.play('Idle');
      if (Math.random() < 0.004) this.play('Cheer', { once: true });
    }
  }

  updateWindow(dt, ctx, flat, chaos) {
    const p = this.root.position;
    if (!ctx.foodGone) {
      this.state = 'idle';
      this.play('Idle');
      // paces near the window
      if (Math.random() < 0.003) {
        const ang = Math.random() * Math.PI * 2;
        this.target.set(210 + Math.cos(ang) * 90, 0, 240 + Math.sin(ang) * 70);
      }
      const dx = this.target.x - p.x, dz = this.target.z - p.z;
      if (Math.hypot(dx, dz) > 14) {
        const sp = 110 * dt, len = Math.hypot(dx, dz);
        this.tryMove((dx / len) * sp, (dz / len) * sp, ctx.colliders);
        this.faceToward(this.target.x, this.target.z, dt);
        this.play('Walking_A');
      }
      return;
    }
    // food is gone: go open the window and wave the fly out
    this.state = 'open';
    const win = ctx.exitPos;
    const dx = win.x - p.x, dz = win.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 70) {
      const sp = 180 * dt;
      this.tryMove((dx / dist) * sp, (dz / dist) * sp, ctx.colliders);
      this.faceToward(win.x, win.z, dt);
      this.play('Running_A', { timeScale: 1.2 });
      if (ctx.now - this.saidAt > 3) { this.saidAt = ctx.now; ctx.say(this, pick(['افتح الشباك', 'بره يا وش الشؤم', 'هطيرك من هنا'])); }
    } else {
      this.faceToward(win.x + 200, win.z, dt);
      this.play('Interact', { once: false, timeScale: 0.9 });
      ctx.openExit(dt);
    }
  }
}

function pick(a) { return a[(Math.random() * a.length) | 0]; }


// ===== js/audio.js =====
// All sound is synthesised at runtime (no audio files).
class Sfx {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.musicOn = false;
    this.step = 0;
    this.nextNote = 0;
  }

  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    // --- fly buzz: two detuned saws through a lowpass, amplitude wobble
    this.buzzGain = ctx.createGain();
    this.buzzGain.gain.value = 0;
    this.buzzFilter = ctx.createBiquadFilter();
    this.buzzFilter.type = 'lowpass';
    this.buzzFilter.frequency.value = 900;
    this.buzzFilter.Q.value = 6;
    this.buzzGain.connect(this.buzzFilter);
    this.buzzFilter.connect(this.master);

    this.buzzOsc = ctx.createOscillator();
    this.buzzOsc.type = 'sawtooth';
    this.buzzOsc.frequency.value = 165;
    this.buzzOsc.connect(this.buzzGain);
    this.buzzOsc.start();

    this.buzzOsc2 = ctx.createOscillator();
    this.buzzOsc2.type = 'square';
    this.buzzOsc2.frequency.value = 83;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    this.buzzOsc2.connect(g2); g2.connect(this.buzzGain);
    this.buzzOsc2.start();

    // wobble LFO
    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = 7.5;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.35;
    this.lfo.connect(lfoGain); lfoGain.connect(this.buzzGain.gain);
    this.lfo.start();

    // noise buffer for impacts / crunch
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this.ready = true;
    this.musicOn = true;
    this.nextNote = ctx.currentTime + 0.2;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  resume() {
    if (!this.ready) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  buzz(level, pitch) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const g = 0.02 + level * 0.075;
    this.buzzGain.gain.setTargetAtTime(this.muted ? 0 : g, t, 0.08);
    this.buzzOsc.frequency.setTargetAtTime(pitch, t, 0.06);
    this.buzzOsc2.frequency.setTargetAtTime(pitch * 0.5, t, 0.06);
    this.buzzFilter.frequency.setTargetAtTime(700 + level * 1600, t, 0.1);
  }

  noise({ dur = 0.2, type = 'bandpass', freq = 1200, q = 1, gain = 0.3, sweep = 0 }) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  tone({ freq = 440, dur = 0.2, type = 'triangle', gain = 0.18, slide = 0, delay = 0 }) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  swat() { this.noise({ dur: 0.22, type: 'bandpass', freq: 2600, q: 0.8, gain: 0.32, sweep: -2000 }); }
  hit() {
    this.noise({ dur: 0.16, type: 'lowpass', freq: 700, gain: 0.5, sweep: -500 });
    this.tone({ freq: 190, dur: 0.35, type: 'square', gain: 0.16, slide: 0.4 });
  }
  eat() {
    this.noise({ dur: 0.11, type: 'bandpass', freq: 3200, q: 2, gain: 0.16, sweep: -1400 });
    this.tone({ freq: 520 + Math.random() * 240, dur: 0.09, type: 'triangle', gain: 0.09 });
  }
  ding() { this.tone({ freq: 880, dur: 0.1, type: 'sine', gain: 0.12 }); this.tone({ freq: 1320, dur: 0.14, type: 'sine', gain: 0.08, delay: 0.05 }); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.28, type: 'triangle', gain: 0.16, delay: i * 0.11 }));
  }
  lose() {
    [392, 330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.3, type: 'sawtooth', gain: 0.12, delay: i * 0.13 }));
  }
  pop() { this.tone({ freq: 660, dur: 0.07, type: 'sine', gain: 0.1 }); }

  // ---- tiny comedic loop: bass + plucks
  schedule() {
    if (!this.ready || !this.musicOn || this.muted) return;
    const ctx = this.ctx;
    const spb = 60 / 112 / 2; // 8th notes
    while (this.nextNote < ctx.currentTime + 0.35) {
      const s = this.step % 32;
      const t = this.nextNote;
      const bass = [55, 0, 55, 0, 82.4, 0, 55, 0, 73.4, 0, 73.4, 0, 65.4, 0, 65.4, 0,
        55, 0, 55, 0, 82.4, 0, 55, 0, 49, 0, 49, 0, 61.7, 0, 73.4, 0][s];
      if (bass) this.pluck(bass, t, 0.22, 'sine', 0.1);
      const mel = [0, 0, 659, 0, 0, 587, 0, 0, 0, 0, 784, 0, 0, 0, 698, 0,
        0, 0, 659, 0, 0, 523, 0, 0, 0, 0, 587, 0, 0, 659, 0, 0][s];
      if (mel && Math.random() > 0.15) this.pluck(mel, t, 0.13, 'triangle', 0.055);
      this.nextNote += spb;
      this.step++;
    }
  }

  pluck(freq, t, dur, type, gain) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }
}


// ===== js/game.js =====
// BUZZ OFF — main game loop.









// ---------------------------------------------------------------- boot
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171310');

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.2, 4200);
const sfx = new Sfx();

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- state
const S = {
  phase: 'load',
  annoyance: 0,
  hunger: 100,
  blood: 100,
  lives: 3,
  chaos: false,
  foodGone: false,
  exitOpen: 0,
  camMode: 'third',
  now: 0,
  landed: null,
  landT: 0,
  warned: 0,
};

const fly = {
  pos: new THREE.Vector3(0, 100, 200),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  yawT: 0,
  pitchT: 0,
  yawRate: 0,
  burst: 0,
  burstCd: 0,
  boost: false,
  jitterSeed: Math.random() * 100,
  surface: null,
  surfaceT: 0,
  surfaceCd: 0,
};

const world = new THREE.Group();
scene.add(world);

let humans = [];
let foods = [];
let colliders = [];
let ctx = null;
let flyModel = null;
let blob = null;
let exitPos = new THREE.Vector3();
let bounds = { x0: -300, x1: 300, y0: 10, y1: 280, z0: -300, z1: 300 };

// ---------------------------------------------------------------- UI refs
const $ = (id) => document.getElementById(id);
const ui = {
  hud: $('hud'), fill: $('fill'), pct: $('pct'), bar: $('bar'),
  flies: $('flies'), lvl: $('lvlname'), toast: $('toast'), chaos: $('chaos'),
  bubbles: $('bubbles'), load: $('load'), loadtxt: $('loadtxt'),
  start: $('start'), over: $('over'), overTitle: $('overTitle'), overSub: $('overSub'),
  boost: $('boost'), cam: $('cam'), hint: $('hint'), next: $('next'),
  stick: $('stick'), knob: $('knob'), howto: $('howto'), fov: $('fov'),
};

function toast(text, ms = 1700) {
  ui.toast.textContent = text;
  ui.toast.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => ui.toast.classList.remove('on'), ms);
}

function popAt(worldPos, text, cls = '') {
  const v = worldPos.clone().project(camera);
  if (v.z > 1) return;
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.textContent = text;
  el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
  ui.bubbles.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

const bubbles = [];
function say(human, text) {
  if (bubbles.length > 3) { const b = bubbles.shift(); b.el.remove(); }
  const el = document.createElement('div');
  el.className = 'bub';
  el.textContent = text;
  ui.bubbles.appendChild(el);
  bubbles.push({ human, el, t: 2.2 });
}

function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.t -= dt;
    const p = b.human.worldHead.clone();
    p.y += 26;
    const v = p.project(camera);
    if (b.t <= 0 || v.z > 1) { b.el.remove(); bubbles.splice(i, 1); continue; }
    b.el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
    b.el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
    b.el.style.opacity = Math.min(1, b.t * 1.6);
  }
}

// ---------------------------------------------------------------- fly model
function buildFly() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#3a3229', roughness: 0.24, metalness: 0.62 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#171512', roughness: 0.5, metalness: 0.3 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#6e1018', roughness: 0.08, metalness: 0.15,
    emissive: '#42050a', emissiveIntensity: 0.8,
  });

  // abdomen: elongated, tapering
  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), bodyMat);
  abdomen.scale.set(0.82, 0.74, 1.95);
  abdomen.position.z = -0.78;
  g.add(abdomen);

  // thorax with a hump
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 16), bodyMat);
  thorax.scale.set(0.95, 1, 1.2);
  thorax.position.z = 0.18;
  g.add(thorax);

  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), darkMat);
  head.position.z = 0.86;
  head.scale.set(1.05, 1, 0.9);
  g.add(head);

  // compound eyes: big, glossy, angled forward
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), eyeMat);
    eye.position.set(sx * 0.27, 0.09, 0.99);
    eye.scale.set(0.85, 1.2, 0.75);
    eye.rotation.y = sx * 0.35;
    g.add(eye);
  }

  // thin dark bands on the abdomen
  for (let i = 0; i < 3; i++) {
    const s2 = new THREE.Mesh(new THREE.TorusGeometry(0.5 - i * 0.07, 0.028, 6, 20), darkMat);
    s2.rotation.x = Math.PI / 2;
    s2.position.set(0, 0.02, -0.45 - i * 0.36);
    s2.scale.set(1, 1.6, 1);
    g.add(s2);
  }

  // wings
  const wingTex = (() => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 80;
    const x = c.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 160, 0);
    grd.addColorStop(0, 'rgba(215,232,255,.42)');
    grd.addColorStop(1, 'rgba(190,220,255,.10)');
    x.fillStyle = grd;
    x.beginPath(); x.ellipse(80, 40, 76, 34, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.30)'; x.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(8, 40); x.lineTo(150, 8 + i * 16); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.6;
    x.beginPath(); x.ellipse(80, 40, 76, 34, 0, 0, Math.PI * 2); x.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTex, transparent: true, opacity: 0.9, roughness: 0.15,
    metalness: 0.2, side: THREE.DoubleSide, depthWrite: false,
  });
  g.userData.wings = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.16, 0.4, 0.24);
    pivot.rotation.z = sx * 0.30;
    pivot.rotation.y = sx * -0.22;
    const wing = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.15), wingMat);
    wing.position.set(sx * 1.2, 0, -0.2);
    wing.rotation.y = sx * 0.10;
    pivot.add(wing);
    pivot.userData.sx = sx;
    g.add(pivot);
    g.userData.wings.push(pivot);
  }

  // legs: three pairs with a knee bend
  for (let i = 0; i < 3; i++) {
    for (const sx of [-1, 1]) {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.36, 6), darkMat);
      upper.position.set(sx * 0.42, -0.28, 0.42 - i * 0.3);
      upper.rotation.z = sx * 0.7;
      g.add(upper);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.024, 0.38, 6), darkMat);
      lower.position.set(sx * 0.6, -0.52, 0.42 - i * 0.3);
      lower.rotation.z = sx * 0.25;
      g.add(lower);
    }
  }

  // rim light so the body reads against the dark floor
  const rim = new THREE.PointLight('#ffe2b0', 40, 26, 2);
  rim.position.set(0, 1.1, 0.9);
  g.add(rim);

  g.scale.setScalar(1.85);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

function buildBlobShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,.55)');
  grd.addColorStop(0.5, 'rgba(0,0,0,.22)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = grd;
  x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// ---------------------------------------------------------------- input
let pointerDown = false;
let lastX = 0, lastY = 0, stickX0 = 0, stickY0 = 0;
let dragSpeed = 0;
const keys = {};

const STICK_R = 56;
function showStick(x, y) {
  if (!ui.stick) return;
  ui.stick.style.left = x + 'px';
  ui.stick.style.top = y + 'px';
  ui.stick.classList.add('on');
  if (ui.knob) ui.knob.style.transform = 'translate(0px,0px)';
}
function hideStick() {
  if (ui.stick) ui.stick.classList.remove('on');
  fly.stickX = 0; fly.stickY = 0;
}
canvas.addEventListener('pointerdown', (e) => {
  pointerDown = true; lastX = e.clientX; lastY = e.clientY;
  stickX0 = e.clientX; stickY0 = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  showStick(e.clientX, e.clientY);
  hideHowto();
  sfx.resume();
});
canvas.addEventListener('pointerup', () => { pointerDown = false; hideStick(); });
canvas.addEventListener('pointercancel', () => { pointerDown = false; hideStick(); });
canvas.addEventListener('pointermove', (e) => {
  if (!pointerDown) return;
  let dx = e.clientX - stickX0, dy = e.clientY - stickY0;
  const len = Math.hypot(dx, dy);
  if (len > STICK_R) { dx = dx / len * STICK_R; dy = dy / len * STICK_R; }
  if (ui.knob) ui.knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
  fly.stickX = dx / STICK_R;
  fly.stickY = dy / STICK_R;
  dragSpeed = len;
  fly.dragAt = performance.now();
});

addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.key === ' ') e.preventDefault(); });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

let boostHeld = false;
ui.boost.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  boostHeld = true;
  fly.boost = true;
  ui.boost.classList.add('on');
  sfx.resume();
  if (fly.burstCd <= 0) { fly.burst = 0.3; fly.burstCd = 1.1; sfx.tone({ freq: 320, dur: 0.18, type: 'sawtooth', gain: 0.1, slide: 2.2 }); }
});
const boostOff = () => { boostHeld = false; fly.boost = false; ui.boost.classList.remove('on'); };
$('howtoGo').addEventListener('click', () => hideHowto());
$('cam').addEventListener('pointerdown', (e) => { e.preventDefault(); ui.cam.classList.add('on'); sfx.resume(); toggleCam(); });
$('cam').addEventListener('pointerup', () => ui.cam.classList.remove('on'));
$('cam').addEventListener('pointercancel', () => ui.cam.classList.remove('on'));
ui.boost.addEventListener('pointerup', boostOff);
ui.boost.addEventListener('pointercancel', boostOff);
ui.boost.addEventListener('pointerleave', boostOff);

// camera mode toggle (double tap on the canvas, or 'c' key)
let lastTap = 0;
canvas.addEventListener('pointerup', (e) => {
  const t = performance.now();
  if (t - lastTap < 280) toggleCam();
  lastTap = t;
});
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'c') toggleCam(); });

function toggleCam() {
  S.camMode = S.camMode === 'third' ? 'first' : 'third';
  if (flyModel) flyModel.visible = S.camMode === 'third';
  toast(S.camMode === 'first' ? '👁️ عين الذبابة' : '🎥 الكاميرا العادية', 900);
  sfx.pop();
}

// ---------------------------------------------------------------- level
async function boot() {
  const loader = new GLTFLoader();
  const assets = [
    'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Barbarian.glb',
    'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb',
    'https://cdn.jsdelivr.net/gh/kaykit-game-assets/kaykit-character-pack-adventures-1.0@main/addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb',
  ];
  const loaded = {};
  let done = 0;
  for (const url of assets) {
    ui.loadtxt.textContent = `بيجهّز البيت… ${Math.round((done / assets.length) * 100)}%`;
    loaded[url] = await loadCharacter(loader, url).catch((e) => { console.error(e); return null; });
    done++;
  }

  ctx = {
    scene: world,
    colliders,
    foods,
    lights: [],
    now: 0,
    flyPos: fly.pos,
    annoyance: 0,
    chaos: false,
    foodGone: false,
    exitPos,
    sfx,
    addAnnoyance(v) { addAnnoyance(v); },
    say,
    onSwat(h, d) { onSwatted(h, d); },
    openExit(dt) { openExit(dt); },
  };

  buildHouse(world, ctx);
  foods = ctx.foods;
  bounds = ctx.bounds;
  exitPos.copy(ctx.exitPos);

  humans = ctx.spawns.map((sp) => {
    const g = loaded[sp.url];
    if (!g) return null;
    const h = new Human(g, sp);
    world.add(h.root);
    return h;
  }).filter(Boolean);

  // environment map should add sheen, not flat fill light
  world.traverse((o) => {
    if (o.isMesh && o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && 'envMapIntensity' in m) m.envMapIntensity = 0.32;
    }
  });

  flyModel = buildFly();
  world.add(flyModel);
  blob = buildBlobShadow();
  world.add(blob);

  fly.pos.copy(ctx.start.pos);
  fly.yaw = ctx.start.yaw;

  ui.load.classList.add('hide');
  S.phase = 'menu';
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- game actions
function addAnnoyance(v) {
  if (S.phase !== 'play') return;
  S.annoyance = Math.min(100, S.annoyance + v);
}

function onSwatted(human, dist) {
  if (S.lives <= 0) return;
  S.lives--;
  sfx.hit();
  toast('اتخبطت! 💥', 1200);
  // knockback
  const dir = fly.pos.clone().sub(human.root.position).normalize();
  fly.vel.addScaledVector(dir, 320);
  fly.vel.y += 60;
  S.landed = null;
  S.annoyance = Math.max(0, S.annoyance - 18);
  updateLives();
  if (S.lives <= 0) lose();
}

function updateLives() {
  const spans = ui.flies.querySelectorAll('span');
  spans.forEach((s, i) => s.classList.toggle('dead', i >= S.lives));
}

function openExit(dt) {
  if (S.exitOpen >= 1) return;
  S.exitOpen = Math.min(1, S.exitOpen + dt * 0.7);
  const win = ctx.exitWindow;
  if (win && win.userData.sash) win.userData.sash.rotation.y = -1.35 * S.exitOpen;
  if (S.exitOpen > 0.05 && !S.exitNotified) {
    S.exitNotified = true;
    toast('الشباك اتفتح… اهرب! 🪟', 2200);
    sfx.ding();
  }
}

function win() {
  S.phase = 'over';
  sfx.win();
  ui.overTitle.textContent = 'خلصت البيت!';
  ui.overSub.innerHTML = 'خدت <b>' + Math.round(S.annoyance) + '%</b> رخامة وطلعت من الشباك.<br>المرحلة الجاية: الشارع.';
  ui.over.classList.remove('hide');
  ui.next.style.display = 'inline-block';
  ui.hud.classList.remove('on');
}

function lose() {
  S.phase = 'over';
  sfx.lose();
  ui.overTitle.textContent = 'انتهى الأمر 🪰';
  ui.overSub.innerHTML = 'البيت كسب الجولة دي.<br>بس الذبابة عمرها ما بتستسلم.';
  ui.over.classList.remove('hide');
  ui.next.style.display = 'none';
  ui.hud.classList.remove('on');
}

const HOWTO_KEY = 'buzzoff.howto.v1';
function maybeShowHowto() {
  try { if (localStorage.getItem(HOWTO_KEY)) return; } catch (e) {}
  if (ui.howto) ui.howto.classList.remove('hide');
}
function hideHowto() {
  if (!ui.howto || ui.howto.classList.contains('hide')) return;
  ui.howto.classList.add('hide');
  try { localStorage.setItem(HOWTO_KEY, '1'); } catch (e) {}
}

function startGame() {
  S.phase = 'play';
  S.annoyance = 0; S.hunger = 100; S.blood = 100; S.lives = 3;
  S.chaos = false; S.foodGone = false; S.exitOpen = 0; S.exitNotified = false;
  S.landed = null;
  fly.pos.copy(ctx.start.pos);
  fly.vel.set(0, 0, 0);
  fly.yaw = ctx.start.yaw; fly.pitch = 0;
  fly.yawT = ctx.start.yaw; fly.pitchT = 0;
  // restore food
  for (const f of foods) {
    f.taken = false;
    f.obj.visible = true;
    if (f.obj.userData.pieces) f.obj.userData.pieces.forEach((p) => { p.visible = true; });
  }
  ui.start.classList.add('hide');
  ui.over.classList.add('hide');
  ui.hud.classList.add('on');
  updateLives();
  sfx.resume();
  maybeShowHowto();
}

// ---------------------------------------------------------------- fly physics
const _dir = new THREE.Vector3();
const _target = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function dirFromAngles(yaw, pitch, out) {
  const cp = Math.cos(pitch);
  out.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
  return out;
}

// ---------------------------------------------------------------- surface attachment
const _sv = new THREE.Vector3();

function probeSurface(pos) {
  const reach = 3.2;
  let best = null;
  const consider = (n, dist) => {
    if (dist > reach) return;
    if (!best || dist < best.gap) best = { n: n.clone(), gap: dist };
  };
  consider(new THREE.Vector3(0, 1, 0), pos.y - bounds.y0);
  consider(new THREE.Vector3(0, -1, 0), bounds.y1 - pos.y);
  consider(new THREE.Vector3(1, 0, 0), pos.x - bounds.x0);
  consider(new THREE.Vector3(-1, 0, 0), bounds.x1 - pos.x);
  consider(new THREE.Vector3(0, 0, 1), pos.z - bounds.z0);
  consider(new THREE.Vector3(0, 0, -1), bounds.z1 - pos.z);
  for (const c of colliders) {
    const cx = Math.max(c.min.x, Math.min(c.max.x, pos.x));
    const cy = Math.max(c.min.y, Math.min(c.max.y, pos.y));
    const cz = Math.max(c.min.z, Math.min(c.max.z, pos.z));
    const dx = pos.x - cx, dy = pos.y - cy, dz = pos.z - cz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.001 || d > reach) continue;
    const n = new THREE.Vector3(dx / d, dy / d, dz / d);
    const big = Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
    if (big < 0.94) continue;
    consider(n, d);
  }
  return best;
}

function attachToSurface(surf) {
  fly.surface = { n: surf.n, gap: Math.max(1.1, surf.gap) };
  fly.surfaceT = 0;
  fly.vel.set(0, 0, 0);
  S.landed = null;
  if (S.phase === 'play') toast(surf.n.y > 0.9 ? 'واقف على الأرض 🪰' : (surf.n.y < -0.9 ? 'ماشي على السقف 🙃' : 'ماشي على الحيطة'), 900);
}

function detachFromSurface(push) {
  if (!fly.surface) return;
  fly.vel.addScaledVector(fly.surface.n, push || 70);
  fly.surface = null;
  fly.surfaceT = 0;
  fly.surfaceCd = 0.7;
}

function boostingNow() { return !!keys['shift'] || boostHeld; }

function updateAttached(dt) {
  const surf = fly.surface;
  fly.surfaceT += dt;
  dirFromAngles(fly.yaw, fly.pitch, _dir);
  const d = _sv.copy(_dir).addScaledVector(surf.n, -_dir.dot(surf.n));
  if (d.lengthSq() > 0.0001) d.normalize(); else d.set(0, 0, 0);
  const thrusting = pointerDown || keys['w'] || keys['a'] || keys['s'] || keys['d'] || boostingNow();
  fly.vel.lerp(d.multiplyScalar(thrusting ? 26 : 0), 1 - Math.exp(-dt * 9));
  fly.vel.addScaledVector(surf.n, -fly.vel.dot(surf.n));
  fly.pos.addScaledVector(fly.vel, dt);
  const gapNow = surf.n.x ? (surf.n.x > 0 ? fly.pos.x - bounds.x0 : bounds.x1 - fly.pos.x)
    : surf.n.y ? (surf.n.y > 0 ? fly.pos.y - bounds.y0 : bounds.y1 - fly.pos.y)
    : (surf.n.z > 0 ? fly.pos.z - bounds.z0 : bounds.z1 - fly.pos.z);
  fly.pos.addScaledVector(surf.n, surf.gap - gapNow);
  if (fly.burst > 0) detachFromSurface(110);
}

function updateFly(dt) {
  dt = Math.min(dt, 1 / 30);
  fly.burst = Math.max(0, fly.burst - dt);
  fly.burstCd = Math.max(0, fly.burstCd - dt);
  if (fly.surface) {
    updateAttached(dt);
    if (flyModel) {
      flyModel.position.copy(fly.pos);
      flyModel.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), fly.surface.n), 1 - Math.exp(-dt * 8));
    }
    updateCamera(dt);
    return;
  }
  const kx = (keys['arrowleft'] || keys['a'] ? 1 : 0) - (keys['arrowright'] || keys['d'] ? 1 : 0);
  const ky = (keys['arrowup'] || keys['w'] ? 1 : 0) - (keys['arrowdown'] || keys['s'] ? 1 : 0);
  if (fly.stickX || fly.stickY) {
    fly.yawT -= fly.stickX * 2.6 * dt;
    fly.pitchT = Math.max(-1.1, Math.min(1.1, fly.pitchT - fly.stickY * 1.9 * dt));
  }

  // ---- attitude: keyboard feeds a turn rate, drag feeds an absolute target,
  // both smoothed so the heading never snaps or oscillates.
  if (kx || ky) {
    fly.yawT -= kx * dt * 2.2;
    fly.pitchT = Math.max(-1.1, Math.min(1.1, fly.pitchT + ky * dt * 1.5));
  }
  const att = 1 - Math.exp(-dt * 13);
  fly.yaw += (fly.yawT - fly.yaw) * att;
  fly.pitch += (fly.pitchT - fly.pitch) * att;
  fly.yawRate = (fly.yawT - fly.yaw);

  fly.boost = !!keys['shift'] || boostHeld;
  dirFromAngles(fly.yaw, fly.pitch, _dir);

  const boosting = fly.boost;

  // ---- velocity: thrust only while the player asks for it, so releasing means hover.
  // finger down (or a key held) means flight; letting go means hover
  const thrusting = pointerDown || kx !== 0 || ky !== 0 || boosting || fly.burst > 0;
  const maxSpeed = !thrusting ? 0 : (fly.burst > 0 ? 330 : (boosting ? 250 : 150));
  const accelGain = !thrusting ? 7 : (fly.burst > 0 ? 9 : (boosting ? 7.5 : 6));
  _target.copy(_dir).multiplyScalar(maxSpeed);
  const k = 1 - Math.exp(-dt * accelGain);
  fly.vel.lerp(_target, k);

  // speed limit: never let a burst or a slide overshoot the ceiling
  const sp = fly.vel.length();
  if (sp > maxSpeed) fly.vel.multiplyScalar(maxSpeed / sp);

  // drag: bleeding speed when the fly is not driving forward
  const dragK = Math.exp(-dt * 1.6);
  if (sp > 1) fly.vel.multiplyScalar(1 - (1 - dragK) * 0.35);

  // altitude hold assist: gentle vertical damping when the fly is nearly level and slow
  if (!ky && Math.abs(fly.pitch) < 0.25 && sp < 90) {
    fly.vel.y *= Math.exp(-dt * 2.2);
  }

  fly.pos.addScaledVector(fly.vel, dt);

  // bounds + wall bounce
  // walls: slide along the surface, never bounce the player back
  const b = bounds;
  if (fly.pos.x < b.x0) { fly.pos.x = b.x0; if (fly.vel.x < 0) fly.vel.x = 0; }
  if (fly.pos.x > b.x1) { fly.pos.x = b.x1; if (fly.vel.x > 0) fly.vel.x = 0; }
  if (fly.pos.z < b.z0) { fly.pos.z = b.z0; if (fly.vel.z < 0) fly.vel.z = 0; }
  if (fly.pos.z > b.z1) { fly.pos.z = b.z1; if (fly.vel.z > 0) fly.vel.z = 0; }
  if (fly.pos.y < b.y0) { fly.pos.y = b.y0; if (fly.vel.y < 0) fly.vel.y = 0; }
  if (fly.pos.y > b.y1) { fly.pos.y = b.y1; if (fly.vel.y > 0) fly.vel.y = 0; }

  // furniture collision (sphere vs AABB, push out on the shallowest axis)
  const R = 1.6;
  for (const c of colliders) {
    const p = fly.pos;
    if (p.x + R > c.min.x && p.x - R < c.max.x &&
        p.y + R > c.min.y && p.y - R < c.max.y &&
        p.z + R > c.min.z && p.z - R < c.max.z) {
      const dx1 = (c.max.x - (p.x - R)), dx2 = ((p.x + R) - c.min.x);
      const dy1 = (c.max.y - (p.y - R)), dy2 = ((p.y + R) - c.min.y);
      const dz1 = (c.max.z - (p.z - R)), dz2 = ((p.z + R) - c.min.z);
      const m = Math.min(dx1, dx2, dy1, dy2, dz1, dz2);
      if (m === dx1) { p.x = c.max.x + R; if (fly.vel.x < 0) fly.vel.x = 0; }
      else if (m === dx2) { p.x = c.min.x - R; if (fly.vel.x > 0) fly.vel.x = 0; }
      else if (m === dy1) { p.y = c.max.y + R; if (fly.vel.y < 0) fly.vel.y = 0; }
      else if (m === dy2) { p.y = c.min.y - R; if (fly.vel.y > 0) fly.vel.y = 0; }
      else if (m === dz1) { p.z = c.max.z + R; if (fly.vel.z < 0) fly.vel.z = 0; }
      else { p.z = c.min.z - R; if (fly.vel.z > 0) fly.vel.z = 0; }
    }
  }

  if (!fly.surface && fly.vel.length() < 45 && fly.surfaceCd <= 0) {
    const surf = probeSurface(fly.pos);
    if (surf && surf.gap < 2.4) attachToSurface(surf);
  }
  fly.surfaceCd = Math.max(0, (fly.surfaceCd || 0) - dt);

  // model transform
  if (flyModel) {
    const hoverBob = fly.vel.length() < 40 ? Math.sin(S.now * 7.5) * 0.35 : 0;
    flyModel.position.copy(fly.pos);
    flyModel.position.y += hoverBob;
    const bank = Math.max(-0.7, Math.min(0.7, -fly.vel.x * 0.004));
    const targetYaw = Math.atan2(fly.vel.x, fly.vel.z);
    if (fly.vel.lengthSq() > 40) fly.yawVis = lerpAngle(fly.yawVis ?? targetYaw, targetYaw, 1 - Math.exp(-dt * 12));
    flyModel.rotation.set(0, fly.yawVis ?? fly.yaw, bank);
    flyModel.rotation.x = -Math.max(-0.6, Math.min(0.6, fly.vel.y * 0.0035));
    // wings
    const flap = Math.sin(S.now * 140) * 0.9;
    for (const w of flyModel.userData.wings) {
      w.rotation.z = w.userData.sx * (0.35 + flap * 0.5);
      w.rotation.x = flap * 0.25;
    }
  }

  // blob shadow on the floor under the fly
  if (blob) {
    blob.position.set(fly.pos.x, 0.9, fly.pos.z);
    const h = Math.max(0, fly.pos.y - 6);
    const s = 1 + h * 0.0032;
    blob.scale.setScalar(s);
    blob.material.opacity = Math.max(0.08, 0.75 - h * 0.0012);
  }

  // camera
  updateCamera(dt);
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const _look = new THREE.Vector3();
function updateCamera(dt) {
  if (window.__freeCam) return;
  const sp = fly.vel.length();
  if (S.camMode === 'first') {
    const eye = fly.pos.clone().addScaledVector(_dir, 0.9);
    eye.y += 0.35;
    camera.position.lerp(eye, 1 - Math.exp(-dt * 30));
    _look.copy(eye).addScaledVector(_dir, 60);
    camera.up.set(0, 1, 0);
    camera.lookAt(_look);
    camera.rotation.z += Math.max(-0.35, Math.min(0.35, fly.vel.x * 0.0015));
    camera.fov = 78 + Math.min(22, sp * 0.055);
  } else {
    const back = 24 + Math.min(10, sp * 0.03);
    const desired = fly.pos.clone()
      .addScaledVector(_dir, -back)
      .add(new THREE.Vector3(0, 8, 0));
    // keep the camera inside the room: when a wall squeezes it in, lift it instead of
    // letting it jam against the fly's back
    const bx0 = bounds.x0 - 8, bx1 = bounds.x1 + 8;
    const bz0 = bounds.z0 - 8, bz1 = bounds.z1 + 8;
    const cx = Math.max(bx0, Math.min(bx1, desired.x));
    const cz = Math.max(bz0, Math.min(bz1, desired.z));
    const squeezed = Math.hypot(cx - desired.x, cz - desired.z);
    desired.x = cx; desired.z = cz;
    desired.y = Math.min(bounds.y1 - 4, desired.y + squeezed * 0.9);
    desired.y = Math.max(bounds.y0 + 6, desired.y);
    camera.position.lerp(desired, 1 - Math.exp(-dt * 14));
    if (window.__camlog && window.__camlog.length < 40) window.__camlog.push([S.now.toFixed(2), dt.toFixed(3), camera.position.toArray().map(v => v.toFixed(0)).join('|'), desired.toArray().map(v => v.toFixed(0)).join('|'), back.toFixed(1)]);
    _look.copy(fly.pos).addScaledVector(_dir, 14);
    _look.y += 2;
    camera.up.set(0, 1, 0);
    camera.lookAt(_look);
    camera.fov = 70 + Math.min(8, sp * 0.02);
  }
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- interactions
function updateInteractions(dt) {
  const p = fly.pos;

  // ---- food
  for (const f of foods) {
    if (f.units <= 0) continue;
    const obj = f.obj;
    if (!obj.visible) continue;
    const wp = new THREE.Vector3();
    obj.getWorldPosition(wp);
    if (f.kind === 'basbousa') wp.y += 6;
    const d = wp.distanceTo(p);
    const reach = f.kind === 'basbousa' ? 11 : 20;
    if (d < reach) {
      f.cool = (f.cool || 0) - dt;
      if (f.cool <= 0) {
        f.cool = 0.34;
        f.units--;
        S.hunger = Math.min(100, S.hunger + 13);
        addAnnoyance(3.5);
        sfx.eat();
        popAt(wp, '+13 🍽️');
        if (f.kind === 'basbousa' && obj.userData.pieces) {
          const pieces = obj.userData.pieces.filter((x) => x.visible);
          if (pieces.length) {
            const piece = pieces[pieces.length - 1];
            piece.visible = false;
          }
        } else {
          obj.scale.multiplyScalar(0.82);
        }
        if (f.units <= 0) {
          if (f.kind === 'basbousa') { /* the tray stays, empty */ }
          else obj.visible = false;
        }
      }
    }
  }

  const remaining = foods.reduce((a, f) => a + Math.max(0, f.units), 0);
  if (remaining === 0 && !S.foodGone) {
    S.foodGone = true;
    ctx.foodGone = true;
    toast('الأكل خلص… دور على حاجة تانية', 2400);
  }

  // ---- faces
  let nearest = null, nearestD = 1e9;
  for (const h of humans) {
    const face = h.worldHead.clone();
    face.y += 6;
    const d = face.distanceTo(p);
    if (d < nearestD) { nearestD = d; nearest = h; }
  }

  S.landed = null;
  if (nearest && nearestD < 13) {
    const h = nearest;
    S.landed = h;
    S.landT += dt;
    addAnnoyance(dt * 34);
    S.blood = Math.min(100, S.blood + dt * 16);
    if (S.landT > 0.55 && h.cool <= 0 && h.role !== 'window') {
      h.cool = 2.4;
      h.play('Hit_A', { once: true, fade: 0.1 });
      ctx.say(h, pickOne(['حاجة على وشي!', 'يا نهار!', 'في حاجة على وشي!!']));
      sfx.tone({ freq: 620, dur: 0.2, type: 'square', gain: 0.12, slide: 0.6 });
      // they will swat after a short beat
      setTimeout(() => { if (S.landed === h) h.doSwat(ctx, 0); }, 420);
    }
    if (S.landT > 1.6) {
      // too greedy: they swat hard
      h.cool = 0;
      h.doSwat(ctx, 0);
    }
  } else {
    S.landT = Math.max(0, S.landT - dt * 2);
  }

  // ---- buzzing near people
  for (const h of humans) {
    const d = h.worldHead.distanceTo(p);
    if (d < 90 && fly.vel.length() > 40) addAnnoyance(dt * 1.6);
  }

  // ---- chaos
  if (!S.chaos && S.annoyance >= 100) {
    S.chaos = true;
    ctx.chaos = true;
    ui.chaos.classList.add('on');
    ui.bar.classList.add('hot');
    toast('البيت اتجنن! 🏃‍♂️💨', 2600);
    sfx.noise({ dur: 0.6, type: 'bandpass', freq: 900, q: 0.6, gain: 0.3, sweep: 1800 });
  }

  // ---- hunger + blood clocks
  S.hunger = Math.max(0, S.hunger - dt * 1.35);
  S.blood = Math.max(0, S.blood - dt * 0.9);
  if (S.hunger <= 0 && !S.hungerWarn) {
    S.hungerWarn = true;
    S.lives--; updateLives();
    toast('جعت خالص… الأكل بيفتح الحياة', 2000);
    sfx.lose();
    S.hunger = 45;
    setTimeout(() => { S.hungerWarn = false; }, 4000);
    if (S.lives <= 0) lose();
  }
  if (S.blood <= 0 && !S.bloodWarn) {
    S.bloodWarn = true;
    S.lives--; updateLives();
    toast('الدم خلص… لازم تعضّ حد', 2000);
    S.blood = 40;
    setTimeout(() => { S.bloodWarn = false; }, 4000);
    if (S.lives <= 0) lose();
  }

  // ---- exit
  if (S.foodGone && S.exitOpen > 0.5) {
    const d = exitPos.distanceTo(p);
    if (d < 42) win();
  }
}

function pickOne(a) { return a[(Math.random() * a.length) | 0]; }

// ---------------------------------------------------------------- HUD
let hudAcc = 0;
function updateHud(dt) {
  hudAcc += dt;
  if (hudAcc < 0.1) return;
  hudAcc = 0;
  const a = Math.round(S.annoyance);
  ui.fill.style.width = a + '%';
  ui.pct.textContent = a + '%';
  ui.hint.style.opacity = S.now > 14 ? 0 : 1;
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  S.now += dt;
  ctx && (ctx.now = S.now);

  if (S.phase === 'play') {
    updateFly(dt);
    ctx.annoyance = S.annoyance;
    for (const h of humans) h.update(dt, ctx);
    updateInteractions(dt);
    updateBubbles(dt);
    updateHud(dt);
    // buzz sound
    const sp = fly.vel.length();
    sfx.buzz(Math.min(1, sp / 240), 150 + Math.min(90, sp * 0.28));
  } else {
    // idle menu camera drift
    const t = S.now * 0.22;
    camera.position.set(Math.sin(t) * 60, 150 + Math.sin(t * 1.7) * 18, 120 + Math.cos(t) * 90);
    camera.lookAt(0, 90, 200);
    if (flyModel) {
      flyModel.position.copy(fly.pos);
      flyModel.rotation.y = S.now * 0.6;
      const flap = Math.sin(S.now * 140) * 0.9;
      for (const w of flyModel.userData.wings) {
        w.rotation.z = w.userData.sx * (0.35 + flap * 0.5);
      }
    }
    sfx.buzz(0.08, 165);
  }

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- wiring
$('play').addEventListener('click', () => { sfx.resume(); startGame(); });
$('again').addEventListener('click', () => startGame());
ui.next.addEventListener('click', () => {
  toast('الشارع جاي في التحديث اللي بعده 🚧', 2200);
});

window.__step = (n = 1, dt = 1 / 60) => {
  for (let i = 0; i < n; i++) {
    S.now += dt;
    if (ctx) ctx.now = S.now;
    if (S.phase === 'play') {
      updateFly(dt);
      ctx.annoyance = S.annoyance;
      for (const h of humans) h.update(dt, ctx);
      updateInteractions(dt);
      updateBubbles(dt);
      updateHud(dt);
    }
  }
  renderer.render(scene, camera);
  return { phase: S.phase, ann: Math.round(S.annoyance), hunger: Math.round(S.hunger), blood: Math.round(S.blood), lives: S.lives, cam: camera.position.toArray().map(v => Math.round(v)) };
};
window.__G = { S, fly, renderer, get ctx() { return ctx; }, get humans() { return humans; }, get foods() { return foods; }, get camera() { return camera; }, get scene() { return scene; }, startGame, toggleCam, win, lose };

boot().catch((e) => {
  console.error(e);
  ui.loadtxt.textContent = 'حصلت مشكلة في التحميل';
});
