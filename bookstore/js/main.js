// 小兔子書坊 3D 踏查：第一人稱走進書坊，靠近兔子標記可以看該角落的踏查內容
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.getElementById('scene');
const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { renderer = null; }

if (renderer) start();

async function start() {
  root.classList.add('is3d');

  /* ---------- 基本設定 ---------- */
  const H = 2.9;            // 天花板高度
  const EYE = 1.5;          // 視線高度
  const C = {
    wall: 0xf4ecb4, plank: 0xf2efe6, mint: 0xbfe3cf, mintDark: 0x9fd0b6, green: 0x4fb878,
    wood: 0xc98f52, woodDark: 0x6b4226, woodLight: 0xe2bd8a, white: 0xf7f4ec, red: 0x9b3b3b,
    pink: 0xf3c1cf, blue: 0xb9dff0, brick: 0xa5533c, terracotta: 0xc8744c, leaf: 0x4f9a5b,
  };
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe0ee);
  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 80);
  camera.rotation.order = 'YXZ';

  let seed = 20261107;
  const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rand() * a.length)];

  /* ---------- 字型與貼圖 ---------- */
  const FONT = '"LXGW WenKai TC","Noto Serif TC",serif';
  const SIGN_TEXT = '小兔子書坊BunnyBookStore近期活動龍岡國中校園書展新住民繪本工作坊性別思辨講座松脂膏手作走讀速寫第六組動物農莊人鼠之間科學怪異鄉客暴風雪';
  try {
    await Promise.race([
      document.fonts.load(`700 64px "LXGW WenKai TC"`, SIGN_TEXT),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch (e) { /* 字型載不到就用備用字型 */ }

  const manager = new THREE.LoadingManager();
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const photo = (name) => { const t = loader.load(`assets/${name}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };

  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9a274'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const y = i * 64; g.fillStyle = ['#c59b6b', '#d0aa7c', '#bf9463', '#cba377'][i % 4]; g.fillRect(0, y, w, 62);
      g.fillStyle = 'rgba(90,60,30,.35)'; g.fillRect(0, y + 62, w, 2);
      const off = (i % 2) * 200 + 60; g.fillRect(off, y, 2, 62); g.fillRect((off + 290) % w, y, 2, 62);
    }
  }, [5, 4]);
  const plankTex = (rx) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(120,120,110,.28)'; g.fillRect(i * 64 + 62, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(i * 64, 0, 2, h); }
  }, [rx, 1]);
  const brickTex = (rx, ry, base = '#a5533c') => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9cfc0'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
      g.fillStyle = base; g.globalAlpha = 0.82 + ((r * 7 + c * 3) % 5) * 0.04;
      g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
    }
    g.globalAlpha = 1;
  }, [rx, ry]);
  const checkerTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c2c2c'; g.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); }
  });
  const textTex = (w, h, bg, draw) => canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); });

  /* ---------- 建模小工具 ---------- */
  const mats = new Map();
  const mat = (color, extra) => {
    if (extra) return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
    if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    return mats.get(color);
  };
  const colliders = [];
  const collide = (x0, x1, z0, z1) => colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  // 以底面中心為基準放一個方塊
  function box(w, h, d, material, x, y, z, o = {}) {
    const m = new THREE.Mesh(unit, typeof material === 'number' ? mat(material) : material);
    m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
    if (o.ry) m.rotation.y = o.ry;
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    scene.add(m); return m;
  }
  function cyl(rt, rb, h, material, x, y, z, seg = 20) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof material === 'number' ? mat(material) : material);
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  }
  function plane(w, h, material, x, y, z, ry = 0, rx = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = true; scene.add(m); return m;
  }

  // 書本用 InstancedMesh 一次畫完
  const books = [];
  const BOOK_COLORS = [0xd9534f, 0xf0ad4e, 0x5bc0de, 0x6fbf73, 0xf7f1e3, 0x34495e, 0xe8a87c, 0xc38d9e, 0x41b3a3, 0xffffff, 0xe27d60, 0x85cdca, 0xf6d55c, 0x3caea3, 0xed553b, 0x2a5a7a, 0xf3e9d2, 0xb5c9e8];
  const addBook = (x, y, z, w, h, d, color, ry = 0, rz = 0) => books.push({ x, y, z, w, h, d, color, ry, rz });

  // 一般書櫃：len 是長邊，rot=1 時長邊沿 z 軸；face=1 朝 +z（或 +x），-1 朝反方向；both 兩面都放書
  function shelf({ cx, cz, len, depth = 0.32, h, levels, color, rot = 0, face = 1, both = false, hb = [0.18, 0.26], fill = 0.92, skip = [] }) {
    const L = (u, v) => rot ? [cx + v * face, cz + u] : [cx + u, cz + v * face];
    const lb = (u, y, v, lu, hh, lv, col) => { const [x, z] = L(u, v); return box(rot ? lv : lu, hh, rot ? lu : lv, col, x, y, z); };
    lb(-len / 2 + 0.015, 0, 0, 0.03, h, depth, color); lb(len / 2 - 0.015, 0, 0, 0.03, h, depth, color);
    if (!both) lb(0, 0, -depth / 2 + 0.01, len, h, 0.02, color); else lb(0, 0, 0, len, h, 0.02, color);
    const gap = (h - 0.03) / levels;
    for (let i = 0; i <= levels; i++) lb(0, i * gap, 0, len, 0.03, depth, color);
    const rows = both ? [depth / 4 + 0.005, -depth / 4 - 0.005] : [0.02];
    const bd = both ? depth / 2 - 0.03 : depth - 0.08;
    for (let i = 0; i < levels; i++) {
      if (skip.includes(i)) continue;
      for (const v of rows) {
        let u = -len / 2 + 0.05; const end = -len / 2 + 0.05 + (len - 0.1) * fill;
        while (u < end) {
          const t = 0.02 + rand() * 0.035, hh = Math.min(gap - 0.06, hb[0] + rand() * (hb[1] - hb[0]));
          if (rand() < 0.06) { u += 0.08; continue; }
          const [x, z] = L(u + t / 2, v);
          addBook(x, i * gap + 0.03, z, rot ? bd : t, hh, rot ? t : bd, pick(BOOK_COLORS));
          u += t + 0.002;
        }
      }
    }
    const [xa, za] = L(-len / 2, -depth / 2), [xb, zb] = L(len / 2, depth / 2);
    collide(xa, xb, za, zb);
    return { L, gap };
  }
  // 封面朝外的書
  function cover(tex, x, y, z, ry, hh = 0.26, tilt = -0.14) {
    const img = tex.image; const ar = img && img.width ? img.width / img.height : 0.75;
    const m = new THREE.Mesh(unit, [mat(0xffffff), mat(0xffffff), mat(0xffffff), mat(0xffffff), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), mat(0xffffff)]);
    m.scale.set(hh * ar, hh, 0.018); m.position.set(x, y + hh / 2, z); m.rotation.set(tilt, ry, 0, 'YXZ');
    m.castShadow = true; scene.add(m);
    if (!img || !img.width) tex.onUpdate = () => { m.scale.x = hh * tex.image.width / tex.image.height; };
    return m;
  }
  const colorCover = (title, bg, fg = '#fff') => textTex(256, 360, bg, (g) => {
    g.fillStyle = fg; g.font = `700 ${title.length > 6 ? 30 : 46}px ${FONT}`;
    const lines = title.split('|'); lines.forEach((l, i) => g.fillText(l, 128, 150 + (i - (lines.length - 1) / 2) * 54));
    g.fillRect(40, 300, 176, 4);
  });
  function chair(x, z, ry, color, seatH = 0.45, ghost = false) {
    const g = new THREE.Group();
    const add = (w, h, d, px, py, pz) => { const m = new THREE.Mesh(unit, mat(color)); m.scale.set(w, h, d); m.position.set(px, py + h / 2, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    add(0.42, 0.06, 0.42, 0, seatH, 0); add(0.42, 0.5, 0.05, 0, seatH + 0.06, -0.19);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(0.04, seatH, 0.04, a * 0.18, 0, b * 0.18);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); if (!ghost) collide(x - 0.22, x + 0.22, z - 0.22, z + 0.22);
  }
  function plant(x, y, z, s = 1) {
    cyl(0.1 * s, 0.075 * s, 0.16 * s, C.terracotta, x, y, z, 10);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17 * s, 0), mat(C.leaf));
    m.position.set(x, y + 0.3 * s, z); m.rotation.set(rand() * 3, rand() * 3, 0); m.castShadow = true; scene.add(m);
  }
  // 沿 x 軸的牆，可開門窗
  function wallX(z, x0, x1, ops, colorIn, colorOut, inDir, yTop = H) {
    const seg = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      box(b - a, y1 - y0, 0.08, colorIn, (a + b) / 2, y0, z + inDir * 0.04, { cast: false });
      box(b - a, y1 - y0, 0.08, colorOut, (a + b) / 2, y0, z - inDir * 0.04);
    };
    let cur = x0;
    for (const o of [...ops].sort((p, q) => p.a - q.a)) {
      seg(cur, o.a, 0, yTop); seg(o.a, o.b, 0, o.y0); seg(o.a, o.b, o.y1, yTop); cur = o.b;
      // 綠色窗框
      const F = 0.07, w = o.b - o.a, hh = o.y1 - o.y0, fm = mat(C.green);
      box(F, hh, 0.2, fm, o.a + F / 2, o.y0, z); box(F, hh, 0.2, fm, o.b - F / 2, o.y0, z);
      box(w, F, 0.2, fm, (o.a + o.b) / 2, o.y1 - F, z);
      if (!o.door) {
        box(w, F, 0.24, fm, (o.a + o.b) / 2, o.y0, z);
        for (let i = 1; i < (o.m || 1); i++) box(F * 0.8, hh, 0.12, fm, o.a + (w * i) / o.m, o.y0, z);
        box(w, F * 0.7, 0.12, fm, (o.a + o.b) / 2, o.y0 + hh * 0.5, z);
        plane(w, hh, glass, (o.a + o.b) / 2, o.y0 + hh / 2, z);
      }
    }
    seg(cur, x1, 0, yTop);
  }
  const glass = new THREE.MeshBasicMaterial({ color: 0xdff3fb, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });

  /* ---------- 地板、牆、天花板（左淺右深，後牆分三段） ---------- */
  const woodFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 });
  plane(6.6, 6.2, woodFloor, 0, 0, -0.1, 0, -Math.PI / 2);
  plane(40, 12, new THREE.MeshStandardMaterial({ map: brickTex(40, 12, '#b9705a'), roughness: 0.95 }), 0, -0.16, 9, 0, -Math.PI / 2);
  plane(60, 30, mat(0x8fa58c), 0, -0.17, -18, 0, -Math.PI / 2);
  box(7.2, 0.16, 0.8, 0xd8d2c4, 0, -0.16, 3.4);                           // 門口台階
  box(9.4, 0.1, 6.5, 0xfbf7e6, 0, H, -0.1);                               // 天花板
  const plankIn = new THREE.MeshStandardMaterial({ map: plankTex(9), roughness: 0.9 });
  // 正面：三扇窗、斜柱、綠門、一扇窗
  const DOOR = { a: 0.6, b: 1.9, y0: 0, y1: 2.25, door: true };
  wallX(3.0, -4.6, 4.6, [
    { a: -2.95, b: -2.1, y0: 0.85, y1: 2.1 }, { a: -1.95, b: -1.1, y0: 0.85, y1: 2.1 }, { a: -0.95, b: -0.1, y0: 0.85, y1: 2.1 },
    DOOR, { a: 2.25, b: 3.0, y0: 0.85, y1: 2.1 },
  ], 0xf3efe2, new THREE.MeshStandardMaterial({ map: plankTex(1), color: 0xffffff, roughness: 0.9 }), -1, 4.4);
  collide(-4.6, DOOR.a, 2.9, 3.1); collide(DOOR.b, 4.6, 2.9, 3.1);
  box(1.3, 4.4, 6.3, 0xe9e4d2, -4.03, 0, -0.15); box(1.3, 4.4, 6.3, 0xe9e4d2, 4.03, 0, -0.15);       // 左右鄰棟
  box(2.78, H, 2.1, 0xe9e4d2, -2.03, 0, -2.29); box(1.78, H, 1.18, 0xe9e4d2, 2.53, 0, -2.73);       // 店外的兩個角
  // 室內牆面（薄板貼在外牆內側）
  box(0.06, H, 4.2, plankIn, -3.33, 0, 0.9, { cast: false });              // 左：白木板牆
  box(2.7, H, 0.06, C.wall, -1.95, 0, -1.23, { cast: false });             // 紅磚書架那面
  box(0.06, H, 2.0, C.wall, -0.63, 0, -2.2, { cast: false });              // 凹區左牆
  box(0.06, H, 1.1, C.wall, 1.63, 0, -2.65, { cast: false });              // 凹區右牆
  box(1.7, H, 0.06, C.wall, 2.45, 0, -2.13, { cast: false });              // 時鐘牆
  box(0.06, H, 5.1, C.wall, 3.33, 0, 0.45, { cast: false });               // 右：櫃檯後的黃牆
  wallX(-3.2, -0.6, 1.6, [{ a: 0.0, b: 1.1, y0: 0.06, y1: 2.2, m: 2 }], C.wall, 0xe9e4d2, 1);   // 最裡面：玻璃門
  collide(-3.4, -3.3, -1.3, 3.0); collide(-3.4, -0.6, -1.4, -1.2); collide(-0.7, -0.6, -3.3, -1.2); collide(-0.7, 1.7, -3.4, -3.2);
  collide(1.6, 1.7, -3.3, -2.1); collide(1.6, 3.4, -2.2, -2.1); collide(3.3, 3.4, -2.2, 3.0);
  for (const s of [-1, 1]) {   // 玻璃門兩側的白窗簾
    const cur = plane(0.34, 2.15, new THREE.MeshStandardMaterial({ color: 0xf7f5ee, transparent: true, opacity: 0.9, side: THREE.DoubleSide }), 0.55 + s * 0.42, 1.13, -3.1);
    cur.castShadow = false;
  }
  for (const [x, z, s] of [[-0.2, -4.6, 2.4], [0.9, -5.0, 3], [1.9, -4.4, 2.2], [0.4, -6.2, 3.4]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * s, 0), mat(C.leaf)); m.position.set(x, 0.9 * s * 0.6, z); scene.add(m); }
  // 打開的綠色門扇
  for (const s of [-1, 1]) {
    const hinge = s < 0 ? DOOR.a : DOOR.b, LW = 0.65;
    const g = new THREE.Group(); g.position.set(hinge, 0, 3.1); g.rotation.y = s * 1.25;
    const leaf = (w, h, d, px, py, pz, m) => { const b = new THREE.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(px, py + h / 2, pz); b.castShadow = true; g.add(b); };
    const gm = mat(C.green);
    leaf(0.07, 2.18, 0.05, -s * 0.035, 0, 0, gm); leaf(0.07, 2.18, 0.05, -s * (LW - 0.035), 0, 0, gm);
    for (const y of [0, 0.7, 1.4, 2.11]) leaf(LW, 0.07, 0.05, -s * LW / 2, y, 0, gm);
    leaf(0.05, 2.18, 0.04, -s * LW / 2, 0, 0, gm);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(LW - 0.08, 2.1), glass); gl.position.set(-s * LW / 2, 1.09, 0); g.add(gl);
    scene.add(g);
  }

  /* ---------- 店外 ---------- */
  const signTex = textTex(2048, 260, '#6fb9d6', (g) => {
    g.font = `700 170px ${FONT}`; g.lineJoin = 'round'; g.strokeStyle = '#2f6f8c'; g.lineWidth = 14; g.strokeText('小兔子書坊', 1024, 132);
    g.fillStyle = '#ffffff'; g.fillText('小兔子書坊', 1024, 132);
    g.font = `700 70px ${FONT}`; g.fillText('Bunny Book', 300, 138);
  });
  plane(6.9, 0.88, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), 0, 2.86, 3.17);
  box(7.1, 0.08, 0.5, 0x8cc3d8, 0, 3.32, 3.25);
  { const p = box(0.2, 2.4, 0.2, 0xf2efe6, 0.28, 0, 3.25); p.rotation.z = -0.07; }     // 門左邊的斜柱
  for (const [x, s] of [[-2.9, 1.1], [-2.3, 0.9], [-1.7, 1.2], [-1.1, 0.95], [-0.5, 1.1], [2.4, 1.1], [2.95, 0.9]]) plant(x, 0, 3.4 + rand() * 0.15, s);
  for (const [x, w, h, c] of [[-11, 7, 8, 0xd9d4c7], [-3, 7, 10, 0xd6cdbd], [5, 7, 7, 0xcfc8ba], [13, 8, 9, 0xe0d8c8]]) box(w, h, 5, c, x, 0, 19, { cast: false });

  /* ---------- 左邊白木板牆：布簾、屋形書架、掛畫木架、綠櫃、暗門 ---------- */
  box(0.03, 2.3, 0.36, 0xf7f5ee, -3.27, 0.1, 2.8, { cast: false });
  function house(cz, w, h, color, skip = []) {
    const lv = Math.max(2, Math.round(h / 0.38));
    const s = shelf({ cx: -3.15, cz, len: w, depth: 0.3, h, levels: lv, color, rot: 1, face: 1, hb: [0.2, 0.28], skip });
    for (const d of [-1, 1]) { const r = box(0.3, 0.03, w * 0.74, color, -3.15, h + w * 0.22, cz + d * w * 0.25); r.rotation.x = d * 0.72; }
    return s;
  }
  const h1 = house(2.34, 0.52, 1.95, C.blue, [3]), h2 = house(1.82, 0.48, 1.6, C.pink, [2]); house(1.41, 0.3, 1.1, C.blue);
  const pickTex = ['c-frederick', 'c-qianyu', 'c-boy', 'c-butterfly', 'c-shanzhong'].map(photo);
  cover(pickTex[0], -3.08, h1.gap * 3 + 0.03, 2.45, Math.PI / 2, 0.24); cover(pickTex[1], -3.08, h1.gap * 3 + 0.03, 2.23, Math.PI / 2, 0.24);
  cover(pickTex[2], -3.08, h2.gap * 2 + 0.03, 1.92, Math.PI / 2, 0.24); cover(pickTex[4], -3.08, h2.gap * 2 + 0.03, 1.72, Math.PI / 2, 0.24);
  for (const y of [1.72, 2.12]) {   // 牆上兩層掛畫的木架
    box(0.03, 0.34, 1.0, C.woodLight, -3.28, y, 1.2); box(0.08, 0.03, 1.0, C.woodLight, -3.25, y, 1.2);
    for (let i = 0; i < 3; i++) { box(0.02, 0.24, 0.26, 0xfaf8f2, -3.24, y + 0.04, 0.88 + i * 0.32); box(0.022, 0.16, 0.18, [0xd98a4e, 0x6d8f6a, 0x8aa7c4, 0xc96f6f, 0xe2c15a, 0x7a6f8f][(i + (y > 2 ? 3 : 0))], -3.238, y + 0.08, 0.88 + i * 0.32); }
  }
  shelf({ cx: -3.09, cz: 0.45, len: 1.6, depth: 0.42, h: 1.15, levels: 3, color: C.mint, rot: 1, face: 1 });
  const cabTex = textTex(1024, 160, '#bfe3cf', (g) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `700 112px ${FONT}`; g.fillText('小兔子書坊', 512, 84); });
  box(0.02, 0.24, 1.62, C.mint, -2.875, 0.9, 0.45, { cast: false });
  plane(1.5, 0.22, new THREE.MeshStandardMaterial({ map: cabTex, roughness: 0.85 }), -2.862, 1.02, 0.45, Math.PI / 2);
  { // 綠櫃上靠牆的裱框原畫
    const g = new THREE.Group();
    const fr = new THREE.Mesh(unit, mat(C.woodLight)); fr.scale.set(1.0, 0.52, 0.04); fr.castShadow = true; g.add(fr);
    const mt = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.46), mat(0xfaf8f2)); mt.position.z = 0.021; g.add(mt);
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.372), new THREE.MeshStandardMaterial({ map: photo('art'), roughness: 0.7 })); ar.position.z = 0.023; g.add(ar);
    g.position.set(-3.2, 1.15 + 0.26, 0.6); g.rotation.set(-0.16, Math.PI / 2, 0, 'YXZ'); scene.add(g);
    const g2 = new THREE.Group();
    const f2 = new THREE.Mesh(unit, mat(C.woodLight)); f2.scale.set(0.4, 0.5, 0.04); g2.add(f2);
    const a2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), new THREE.MeshStandardMaterial({ map: canvasTex(128, 168, (c, w, h) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d98a4e'; c.beginPath(); c.arc(50, 116, 60, 0, 7); c.fill(); c.fillStyle = '#b7c96a'; c.fillRect(30, 0, 70, 30); c.fillStyle = '#6d6a64'; c.fillRect(0, 40, 60, 40); }) })); a2.position.z = 0.021; g2.add(a2);
    g2.position.set(-3.2, 1.15 + 0.25, -0.1); g2.rotation.set(-0.16, Math.PI / 2, 0, 'YXZ'); scene.add(g2);
  }
  // 暗門：和牆同樣的白木板，只多一圈門縫和小把手
  box(0.02, 2.02, 0.74, 0xb9b4a8, -3.295, 0, -0.76, { cast: false }); box(0.025, 1.99, 0.7, plankIn, -3.29, 0, -0.76, { cast: false });
  cyl(0.02, 0.02, 0.05, 0x9a8f7a, -3.26, 1.0, -0.48, 10).rotation.z = Math.PI / 2;

  /* ---------- 紅磚書架那面牆 ---------- */
  shelf({ cx: -2.27, cz: -1.05, len: 0.55, depth: 0.3, h: 2.1, levels: 5, color: C.wood });
  for (let i = 0; i < 4; i++) plane(0.2, 0.26, mat([0xf4f1e6, 0xe9e2cf, 0xf7f3ea, 0xe4dcc8][i]), -1.994, 1.9 - i * 0.33, -1.05, Math.PI / 2);   // 側面的剪報
  shelf({ cx: -1.72, cz: -1.04, len: 0.45, depth: 0.32, h: 2.2, levels: 6, color: C.wood });
  shelf({ cx: -0.9, cz: -1.04, len: 0.45, depth: 0.32, h: 2.2, levels: 6, color: C.wood });
  box(0.37, 0.95, 0.3, 0xf4e7a6, -1.31, 0, -1.04);
  box(0.37, 1.22, 0.05, new THREE.MeshStandardMaterial({ map: brickTex(1, 2.5), roughness: 0.95 }), -1.31, 0.95, -1.16);
  box(0.37, 0.03, 0.3, C.wood, -1.31, 0.95, -1.04); box(0.37, 0.03, 0.3, C.wood, -1.31, 1.5, -1.04); box(0.37, 0.05, 0.3, C.wood, -1.31, 2.15, -1.04);
  collide(-1.95, -0.68, -1.2, -0.88);
  { const fur = mat(0xd9c2a3), dress = mat(0x3e3a48);
    const sp = (r, x, y, z, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.set(x, y, z); s.castShadow = true; scene.add(s); return s; };
    sp(0.13, -1.31, 2.34, -1.02, dress); sp(0.1, -1.31, 2.53, -0.99, fur);
    for (const dx of [-0.05, 0.05]) { const e = sp(0.035, -1.31 + dx, 2.67, -0.99, fur); e.scale.y = 2.6; const l = sp(0.04, -1.31 + dx * 1.6, 2.2, -0.87, fur); l.scale.y = 2.8; } }

  /* ---------- 兩張頭尾相接的大桌 ---------- */
  const tableAt = (cz, len, color) => { box(1.0, 0.06, len, color, -1.8, 0.7, cz); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.07, 0.7, 0.07, color, -1.8 + a * 0.43, 0, cz + b * (len / 2 - 0.07)); collide(-2.3, -1.3, cz - len / 2, cz + len / 2); };
  tableAt(0.45, 1.4, C.woodDark); tableAt(1.79, 1.24, C.woodLight);
  chair(-1.8, -0.5, 0, C.red, 0.45, true);                                         // 店長受訪時坐的位置
  for (const z of [0.15, 0.75]) { chair(-2.52, z, Math.PI / 2, C.red, 0.45, true); chair(-1.08, z, -Math.PI / 2, C.red, 0.45, true); }
  for (const z of [1.5, 2.08]) { chair(-2.52, z, Math.PI / 2, C.white, 0.45, true); chair(-1.08, z, -Math.PI / 2, C.white, 0.45, true); }
  cyl(0.04, 0.04, 0.1, 0xb7a4dd, -1.6, 0.76, 0.05, 14); cyl(0.04, 0.04, 0.1, 0xf5c3cf, -1.6, 0.86, 0.05, 14); cyl(0.03, 0.035, 0.035, 0xf5c3cf, -1.6, 0.96, 0.05, 12);
  box(0.2, 0.012, 0.14, 0xffffff, -1.95, 0.76, 0.05, { ry: 0.3 }); box(0.13, 0.012, 0.012, 0x2b4c9b, -1.92, 0.772, 0.03, { ry: 0.9 });

  /* ---------- 窗下木檯面、電視、圓凳 ---------- */
  box(3.0, 0.05, 0.28, C.woodLight, -1.4, 0.8, 2.84); collide(-2.9, 0.1, 2.7, 3.0);
  box(0.62, 0.38, 0.04, 0x2b2b2b, -2.45, 0.87, 2.86, { ry: 0.15 }); box(0.56, 0.32, 0.045, 0x4a6a8a, -2.45, 0.9, 2.86, { ry: 0.15 });
  for (const x of [-2.65, -0.95, -0.45]) { cyl(0.15, 0.15, 0.04, C.woodLight, x, 0.42, 2.5, 18); cyl(0.03, 0.05, 0.42, C.woodLight, x, 0, 2.5, 8); }
  plant(-0.2, 0.85, 2.84, 0.7);
  for (const [x, c] of [[-1.7, 0xd98a4e], [-1.3, 0x7fa7c9], [-0.8, 0x8fb37a]]) { const f = box(0.3, 0.24, 0.03, C.woodLight, x, 0.85, 2.9); f.rotation.x = 0.2; const a = box(0.24, 0.18, 0.032, c, x, 0.88, 2.89); a.rotation.x = 0.2; }

  /* ---------- 店中間：長板凳、兩座木書櫃、淺綠矮櫃和六角架 ---------- */
  box(0.33, 0.05, 2.0, C.woodLight, -0.21, 0.4, 0.9); for (const z of [0.05, 0.9, 1.75]) box(0.3, 0.4, 0.05, C.woodLight, -0.21, 0, z);
  collide(-0.38, -0.05, -0.1, 1.9);
  shelf({ cx: 0.25, cz: 0.9, len: 2.2, depth: 0.5, h: 1.3, levels: 3, color: C.wood, rot: 1, both: true });
  box(0.5, 1.3, 0.03, C.wood, 0.25, 0, 0.9);
  shelf({ cx: 0.25, cz: -0.675, len: 0.85, depth: 0.5, h: 0.9, levels: 2, color: C.mint, rot: 1, both: true });
  { const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 6, 1, true), mat(C.woodLight, { side: THREE.DoubleSide }));
    hex.rotation.z = Math.PI / 2; hex.rotation.x = Math.PI / 6; hex.position.set(0.25, 0.9 + 0.3, -0.72); hex.castShadow = true; scene.add(hex);
    for (let i = 0; i < 6; i++) addBook(0.25, 0.93, -0.87 + i * 0.05, 0.15, 0.2 + rand() * 0.05, 0.04, pick(BOOK_COLORS)); }
  const allCovers = [...pickTex, photo('c-tongku')];
  [['鏡子|面具', '#5d5a66'], ['西遊記', '#c8572f'], ['鬼王|鍾馗', '#b03a2e'], ['聽黑鳥|歌唱', '#2a4d7a']].forEach(([t, bg], i) => cover(colorCover(t, bg), 0.25, 1.33, 0.2 + i * 0.45, i % 2 ? Math.PI / 2 : -Math.PI / 2, 0.22, -0.2));

  /* ---------- 中間凹進去那一區：圓桌、方格書架、布簾門 ---------- */
  { const side = checkerTex.clone(); side.wrapS = side.wrapT = THREE.RepeatWrapping; side.repeat.set(8, 0.6); side.needsUpdate = true;
    const top = checkerTex.clone(); top.wrapS = top.wrapT = THREE.RepeatWrapping; top.repeat.set(2.4, 2.4); top.needsUpdate = true;
    const sm = new THREE.MeshStandardMaterial({ map: side, roughness: 0.9 }), tm = new THREE.MeshStandardMaterial({ map: top, roughness: 0.9 });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.57, 0.2, 32), [sm, tm, sm]); t.position.set(0.5, 0.64, -2.45); t.castShadow = true; t.receiveShadow = true; scene.add(t); }
  cyl(0.05, 0.05, 0.54, C.woodDark, 0.5, 0, -2.45, 12); cyl(0.26, 0.3, 0.04, C.woodDark, 0.5, 0, -2.45, 16);
  collide(0.1, 0.9, -2.85, -2.05);
  const flatM = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  [['抵岸', '#6b5a3c'], ['遷徙者', '#2c2c2c'], ['逃難者', '#7a3b2e'], [null, 4], [null, 5]].forEach(([t, bg], i) => {
    const a = i / 5 * Math.PI * 2 + 0.4, r = 0.32;
    const m = plane(0.18, 0.25, flatM(t ? colorCover(t, bg) : allCovers[bg]), 0.5 + Math.cos(a) * r, 0.745 + i * 0.001, -2.45 + Math.sin(a) * r, 0, -Math.PI / 2); m.rotation.z = a + 1.2; m.castShadow = true;
  });
  cover(colorCover('抵岸', '#6b5a3c'), 0.5, 0.74, -2.5, 0.5, 0.26, -0.25);
  for (const [z, y, s, c] of [[-1.75, 1.2, 0.44, C.blue], [-2.3, 1.75, 0.42, C.pink], [-1.8, 2.0, 0.36, 0xf6e08a], [-2.75, 1.15, 0.42, 0xf6e08a], [-2.85, 1.85, 0.38, C.blue]]) {
    box(0.2, 0.03, s, c, -0.5, y, z); box(0.2, 0.03, s, c, -0.5, y + s - 0.03, z); box(0.2, s, 0.03, c, -0.5, y, z - s / 2 + 0.015); box(0.2, s, 0.03, c, -0.5, y, z + s / 2 - 0.015);
    let u = z - s / 2 + 0.05; while (u < z + s * 0.15) { const t = 0.025 + rand() * 0.03; addBook(-0.5, y + 0.03, u + t / 2, 0.14, s * 0.5 + rand() * s * 0.2, t, pick(BOOK_COLORS)); u += t + 0.002; }
  }
  const pinkSign = textTex(512, 128, '#f6c5d3', (g) => { g.fillStyle = '#5a3b46'; g.font = `700 78px ${FONT}`; g.fillText('小兔子書坊', 256, 66); });
  plane(1.0, 0.25, new THREE.MeshStandardMaterial({ map: pinkSign }), -0.595, 2.55, -2.3, Math.PI / 2);
  box(0.03, 2.05, 0.74, 0x26303f, 1.59, 0, -2.65, { cast: false }); box(0.02, 1.25, 0.7, 0x4b6a9a, 1.57, 0.8, -2.65, { cast: false });   // 布簾門

  /* ---------- 時鐘牆：時鐘和第六組合照 ---------- */
  { const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), [mat(C.woodDark), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#f3ead6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3a2f24'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 24); g.moveTo(64, 64); g.lineTo(92, 74); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = '#3a2f24'; g.fillRect(64 + Math.cos(a) * 52 - 2, 64 + Math.sin(a) * 52 - 2, 4, 4); } }) }), mat(C.woodDark)]);
    ck.rotation.x = Math.PI / 2; ck.position.set(3.0, 2.15, -2.08); scene.add(ck); }
  box(0.98, 0.6, 0.03, C.woodLight, 2.25, 1.42, -2.08);
  plane(0.9, 0.506, new THREE.MeshStandardMaterial({ map: photo('group'), roughness: 0.7 }), 2.25, 1.72, -2.06);

  /* ---------- 右邊：櫃檯、放書的木檯面、牆上的黑板冷氣壁櫃 ---------- */
  box(0.55, 1.0, 3.25, new THREE.MeshStandardMaterial({ map: plankTex(7), roughness: 0.9 }), 2.475, 0, -0.325);
  box(0.62, 0.05, 3.3, C.woodLight, 2.475, 1.0, -0.325);
  box(0.36, 0.04, 3.0, C.woodLight, 2.0, 0.7, -0.3); box(0.34, 0.03, 3.0, C.woodLight, 2.0, 0.3, -0.3);
  for (const z of [-1.76, -0.3, 1.16]) box(0.34, 0.7, 0.04, C.woodLight, 2.0, 0, z);
  collide(1.82, 2.75, -1.95, 1.3);
  for (let i = 0; i < 9; i++) cover(i % 3 === 1 ? allCovers[(i + 1) % 6] : colorCover(['月亮|上的書', '', '小雞的|秘密', '生氣的|男人', '', '西遊記', '仲夏夜|之夢', '', '尋寶記'][i], ['#2a4d7a', '', '#e2b33c', '#3f8f84', '', '#c8572f', '#7a5a9a', '', '#b0672e'][i]), 2.1, 0.74, -1.6 + i * 0.33, -Math.PI / 2, 0.27, -0.3);
  { let u = -1.7; while (u < 1.1) { const t = 0.02 + rand() * 0.03; addBook(2.0, 0.33, u + t / 2, 0.24, 0.22 + rand() * 0.08, t, pick(BOOK_COLORS)); u += t + 0.002; } }
  box(0.3, 0.36, 0.28, 0x3a3a3a, 2.5, 1.05, -1.0); cyl(0.05, 0.05, 0.08, 0xd9d9d9, 2.5, 1.41, -1.0, 12);      // 咖啡機
  for (let i = 0; i < 4; i++) cyl(0.04, 0.03, 0.09, [0xffffff, C.pink, C.blue, 0xf6d55c][i], 2.42 + (i % 2) * 0.12, 1.05, -0.5 + Math.floor(i / 2) * 0.12, 12);
  const boardTex = textTex(1024, 640, '#2e4a3c', (g) => {
    g.fillStyle = '#f4f1e4'; g.font = `700 78px ${FONT}`; g.fillText('近期活動', 512, 80);
    g.font = `700 50px ${FONT}`; g.textAlign = 'left';
    ['龍岡國中校園書展', '新住民繪本工作坊', '性別思辨講座', '松脂膏手作', '走讀速寫工作坊'].forEach((t, i) => {
      g.fillStyle = ['#f9e58a', '#f4f1e4', '#f6b8c8', '#b9e3f2', '#f4f1e4'][i]; g.fillText(t, 110, 190 + i * 88);
      g.beginPath(); g.arc(70, 190 + i * 88, 9, 0, 7); g.fill();
    });
  });
  box(0.04, 0.92, 1.42, C.woodDark, 3.28, 1.45, -0.35);
  plane(1.34, 0.84, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.95 }), 3.255, 1.91, -0.35, -Math.PI / 2);
  box(0.24, 0.28, 0.95, 0xf5f5f2, 3.18, 2.2, 0.85); box(0.02, 0.04, 0.8, 0xd0d0cc, 3.06, 2.22, 0.85);            // 冷氣
  for (const [z, c] of [[-1.5, 0xf7f4ec], [0.85, C.wood]]) {                                                    // 左右各一個壁櫃
    box(0.2, 0.5, 0.8, c, 3.2, 1.45, z); box(0.22, 0.03, 0.84, c, 3.19, 1.95, z); box(0.18, 0.02, 0.76, 0xe8e2d2, 3.19, 1.68, z);
    for (let i = 0; i < 4; i++) cyl(0.04, 0.035, 0.08, [0xffffff, 0xc96f6f, 0x8aa7c4, 0xe2c15a][i], 3.12, i < 2 ? 1.48 : 1.7, z - 0.25 + (i % 2) * 0.45 + 0.02, 10);
  }
  // 門邊的海報櫃和乾洗手
  shelf({ cx: 3.13, cz: 2.25, len: 1.05, depth: 0.34, h: 1.6, levels: 4, color: C.wood, rot: 1, face: -1, fill: 0.6 });
  for (const [z, c] of [[1.95, 0x2a4d7a], [2.5, 0x3f8f84]]) plane(0.4, 0.55, mat(c), 2.955, 1.25, z, -Math.PI / 2);
  box(0.12, 0.2, 0.1, 0xffffff, 2.9, 0.95, 2.82);


  /* ---------- 裝飾：照店內照片和影片擺的小東西 ---------- */
  const sph = (r, x, y, z, m, sy = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), typeof m === 'number' ? mat(m) : m); o.position.set(x, y, z); o.scale.y = sy; o.castShadow = true; scene.add(o); return o; };
  const wreath = (x, y, z, ry) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 8, 18), mat(0x3f7d4a)); t.position.set(x, y, z); t.rotation.y = ry; scene.add(t); for (let i = 0; i < 5; i++) { const a = i * 1.26; sph(0.022, x + (ry ? 0.04 : Math.cos(a) * 0.13), y + Math.sin(a) * 0.13, z + (ry ? Math.cos(a) * 0.13 : 0.04), 0xc8423a); } };
  // 店外：招牌小字、小黑板架、踏墊
  plane(1.9, 0.3, new THREE.MeshStandardMaterial({ map: textTex(1024, 160, '#6fb9d6', (g) => { g.fillStyle = '#ffffff'; g.font = `700 70px ${FONT}`; g.fillText('兒童文學閱讀・講座・藝文活動', 512, 84); }), roughness: 0.8 }), 2.35, 2.78, 3.172);
  box(0.9, 0.012, 0.5, 0x5b6a5a, 1.25, 0.0, 3.5, { cast: false });
  for (const [x, t] of [[2.35, '今日|營業'], [2.85, '歡迎|進來看書']]) { const b = box(0.4, 0.5, 0.03, C.woodDark, x, 0.75, 3.22); b.rotation.x = -0.12; const pl = plane(0.34, 0.44, new THREE.MeshStandardMaterial({ map: textTex(256, 330, '#2e4a3c', (g) => { g.fillStyle = '#f4f1e4'; g.font = `700 54px ${FONT}`; t.split('|').forEach((l, i) => g.fillText(l, 128, 130 + i * 70)); }) }), x, 1.0, 3.25); pl.rotation.x = -0.12; }
  box(1.0, 0.04, 0.3, 0xf2efe6, 2.6, 0.7, 3.3); for (const dx of [-0.45, 0.45]) box(0.04, 0.7, 0.28, 0xf2efe6, 2.6 + dx, 0, 3.3);
  // 白木板牆角落：鐵皮復古招牌、藍色掛袋
  plane(0.26, 0.4, new THREE.MeshStandardMaterial({ map: textTex(256, 400, '#e9dcc0', (g) => { g.fillStyle = '#5a2f22'; g.font = '700 44px serif'; g.fillText('Old', 128, 60); g.fillText('Tonic', 128, 110); g.fillRect(104, 150, 48, 150); g.fillRect(116, 130, 24, 30); g.font = '700 22px serif'; g.fillText('NATURAL TONIC', 128, 340); }), roughness: 0.6 }), -3.29, 2.0, -0.2, Math.PI / 2);
  box(0.03, 0.42, 0.3, 0x2f57a8, -3.27, 1.25, -0.22, { cast: false }); sph(0.1, -3.25, 1.4, -0.22, 0xd9a25a);
  // 綠櫃頂板兩端的兔子剪影
  for (const z of [-0.22, 1.12]) plane(0.12, 0.16, new THREE.MeshBasicMaterial({ map: canvasTex(64, 86, (g) => { g.clearRect(0, 0, 64, 86); g.fillStyle = '#3d6b54'; g.beginPath(); g.ellipse(24, 26, 6, 20, -0.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(40, 26, 6, 20, 0.15, 0, 7); g.fill(); g.beginPath(); g.arc(32, 58, 20, 0, 7); g.fill(); }), transparent: true }), -2.86, 1.02, z, Math.PI / 2);
  // 紅磚書架：小燈塔、花圈、側面橘色海報
  cyl(0.035, 0.05, 0.2, 0xf2efe6, -1.75, 2.2, -1.02, 10); cyl(0.045, 0.045, 0.03, 0xc8423a, -1.75, 2.3, -1.02, 10); cyl(0.0, 0.05, 0.06, 0x3a4a6a, -1.75, 2.4, -1.02, 10);
  wreath(-2.27, 2.25, -0.95, 0);
  plane(0.24, 0.34, new THREE.MeshStandardMaterial({ map: textTex(256, 360, '#f08a24', (g) => { g.fillStyle = '#2b2b2b'; g.fillRect(40, 30, 176, 110); g.fillStyle = '#fff'; g.font = `700 34px ${FONT}`; g.fillText('閱讀', 128, 86); g.fillStyle = '#2b2b2b'; g.font = `700 30px ${FONT}`; g.fillText('給家長的', 128, 200); g.fillText('一封信', 128, 250); }) }), -1.993, 0.95, -1.05, Math.PI / 2);
  // 窗邊檯面：小屋形書架、綠檯燈、電風扇、空氣清淨機
  box(0.34, 0.22, 0.2, 0xf7f4ec, -1.95, 0.85, 2.86); for (const d of [-1, 1]) { const r = box(0.2, 0.02, 0.2, 0xdfe8ea, -1.95 + d * 0.085, 1.1, 2.86); r.rotation.z = -d * 0.75; }
  for (let i = 0; i < 6; i++) addBook(-2.08 + i * 0.045, 0.87, 2.86, 0.035, 0.14 + rand() * 0.04, 0.14, pick(BOOK_COLORS));
  cyl(0.06, 0.07, 0.02, 0xb08d3a, -1.05, 0.85, 2.86, 14); cyl(0.012, 0.012, 0.22, 0xb08d3a, -1.05, 0.87, 2.86, 8); { const sh = cyl(0.05, 0.05, 0.2, 0x2f7d55, -1.05, 1.06, 2.86, 12); sh.rotation.z = Math.PI / 2; }
  cyl(0.11, 0.11, 0.04, 0xf2f2f0, -0.6, 0.98, 2.88, 16).rotation.x = Math.PI / 2; cyl(0.015, 0.015, 0.16, 0xd0d0cc, -0.6, 0.85, 2.88, 8); cyl(0.07, 0.07, 0.02, 0xd0d0cc, -0.6, 0.85, 2.88, 12);
  box(0.3, 0.55, 0.2, 0xf5f5f2, 0.0, 0, 2.6); box(0.22, 0.02, 0.14, 0x555555, 0.0, 0.55, 2.6);
  // 店中間：木書櫃頂上的木箱和書、淺綠矮櫃上的粉紅毛線兔
  box(0.36, 0.26, 0.4, C.woodLight, 0.25, 1.33, 1.75); box(0.3, 0.2, 0.36, 0x6b4226, 0.25, 1.36, 1.75);
  for (let i = 0; i < 6; i++) addBook(0.25, 1.38, 1.62 + i * 0.05, 0.22, 0.24 + rand() * 0.05, 0.04, pick(BOOK_COLORS));
  sph(0.05, 0.25, 0.97, -0.38, 0xf0b8c0, 1.2); sph(0.04, 0.25, 1.06, -0.38, 0xf0b8c0); for (const d of [-0.02, 0.02]) sph(0.012, 0.25 + d, 1.13, -0.38, 0xf0b8c0, 3);
  // 凹區：WELCOME 木牌、花圈、圓桌上的檯燈
  plane(0.7, 0.14, new THREE.MeshStandardMaterial({ map: textTex(512, 100, '#8a6a4a', (g) => { g.fillStyle = '#f1e7d2'; g.font = '700 62px serif'; g.fillText('WELCOME', 256, 54); }) }), 0.55, 2.42, -3.13);
  wreath(1.3, 1.9, -3.12, 0);
  cyl(0.05, 0.06, 0.02, 0x9a9a9a, 0.82, 0.74, -2.2, 12); cyl(0.01, 0.01, 0.24, 0x9a9a9a, 0.82, 0.76, -2.2, 8); cyl(0.04, 0.09, 0.1, 0xb8b8b8, 0.82, 1.0, -2.2, 14);
  // 時鐘牆：橘色公告、小相框
  box(0.26, 0.2, 0.01, 0xf2a23a, 2.95, 1.6, -2.09, { cast: false }); for (const [x, y] of [[1.9, 2.25], [2.6, 2.3]]) { box(0.16, 0.2, 0.02, C.woodDark, x, y, -2.09); box(0.11, 0.15, 0.022, 0xe9e2cf, x, y + 0.025, -2.088); }
  // 櫃檯：紅色咖啡機、白色冰箱、藤籃、寫字的小黑板和黃銅檯燈
  box(0.34, 0.3, 0.3, 0xb5332b, 2.5, 1.05, -1.4); box(0.36, 0.05, 0.32, 0xd9d9d9, 2.5, 1.35, -1.4); for (const dz of [-0.07, 0.07]) cyl(0.012, 0.012, 0.1, 0x999999, 2.33, 1.12, -1.4 + dz, 8);
  box(0.5, 1.5, 0.5, 0xf7f7f5, 3.03, 0, 1.5); box(0.02, 0.3, 0.02, 0xbdbdbd, 2.77, 0.9, 1.34); collide(2.78, 3.3, 1.25, 1.75);
  cyl(0.12, 0.1, 0.1, 0xb98a4e, 2.5, 1.05, 0.5, 12);
  { const qb = box(0.34, 0.24, 0.02, C.woodLight, 2.45, 1.05, 1.05); qb.rotation.x = -0.15; const qp = plane(0.3, 0.2, new THREE.MeshStandardMaterial({ map: textTex(512, 340, '#2f3a34', (g) => { g.fillStyle = '#f1efe4'; g.font = `700 40px ${FONT}`; ['世界上任何書', '都不能帶給你好運', '但是它們能讓你', '悄悄成為自己'].forEach((l, i) => g.fillText(l, 256, 70 + i * 66)); }) }), 2.45, 1.17, 1.066, 0, -0.15); }
  cyl(0.06, 0.07, 0.02, 0xb08d3a, 2.5, 1.05, 0.8, 14); cyl(0.012, 0.012, 0.2, 0xb08d3a, 2.5, 1.07, 0.8, 8); cyl(0.03, 0.09, 0.08, 0xb08d3a, 2.5, 1.27, 0.8, 14);
  // 天花板：一圈間接照明和吊扇
  { const glow = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
    for (const [w, d, x, z] of [[4.6, 0.12, -0.6, 2.3], [4.6, 0.12, -0.6, -0.6], [0.12, 2.9, -2.9, 0.85], [0.12, 2.9, 1.7, 0.85]]) box(w, 0.02, d, glow, x, H - 0.02, z, { cast: false });
    box(4.5, 0.06, 2.8, 0xfdfaf0, -0.6, H - 0.01, 0.85, { cast: false }); }
  const fan = new THREE.Group();
  { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), mat(0xf2f2f0)); fan.add(hub);
    for (let i = 0; i < 3; i++) { const bl = new THREE.Mesh(unit, mat(0xf7f5ee)); bl.scale.set(0.62, 0.012, 0.13); bl.position.set(Math.cos(i * 2.094) * 0.38, 0, Math.sin(i * 2.094) * 0.38); bl.rotation.y = -i * 2.094; fan.add(bl); }
    fan.position.set(1.15, H - 0.32, -1.4); scene.add(fan); cyl(0.02, 0.02, 0.26, 0xf2f2f0, 1.15, H - 0.28, -1.4, 8); }

  // 送出所有書本
  const inst = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ roughness: 0.8 }), books.length);
  { const o = new THREE.Object3D(), col = new THREE.Color();
    books.forEach((b, i) => { o.position.set(b.x, b.y + b.h / 2, b.z); o.scale.set(b.w, b.h, b.d); o.rotation.set(0, b.ry, b.rz); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, col.setHex(b.color)); }); }
  inst.receiveShadow = true; inst.castShadow = false; scene.add(inst);

  /* ---------- 燈光 ---------- */
  scene.add(new THREE.HemisphereLight(0xfff4d6, 0x9c8a6c, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d0, 2.4);
  sun.position.set(-4, 9, 10); sun.target.position.set(0, 0, 0.5); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  for (const [x, z] of [[-1.8, 0.9], [1.2, 1.2], [0.5, -2.3], [2.4, -0.6]]) {
    const p = new THREE.PointLight(0xffd9a0, 6, 7, 1.6); p.position.set(x, H - 0.25, z); scene.add(p);
    cyl(0.12, 0.12, 0.03, new THREE.MeshBasicMaterial({ color: 0xfff3cf }), x, H - 0.03, z, 16);
  }

  /* ---------- 展點 ---------- */
  const ST = [
    { id: 'door',    stand: [1.25, 5.3],   look: [1.25, 2.0, 3.0],    mark: [1.25, 1.75, 3.95] },
    { id: 'counter', stand: [1.3, 0.3],    look: [3.25, 1.75, -0.3],  mark: [2.47, 1.6, 0.3] },
    { id: 'books',   stand: [1.3, -1.2],   look: [2.05, 0.8, -1.2],   mark: [2.0, 1.2, -1.3] },
    { id: 'shelf',   stand: [1.3, 1.3],    look: [0.25, 0.9, 1.1],    mark: [0.25, 1.75, 1.3] },
    { id: 'table',   stand: [1.1, -1.5],   look: [0.5, 0.75, -2.45],  mark: [0.5, 1.25, -2.45] },
    { id: 'brick',   stand: [-0.62, -0.25], look: [-1.3, 1.45, -1.15], mark: [-1.0, 1.8, -0.8] },
    { id: 'talk',    stand: [-0.62, 0.55], look: [-1.8, 0.8, 0.45],   mark: [-1.8, 1.2, 0.5] },
    { id: 'art',     stand: [-2.6, -0.57], look: [-3.2, 1.45, 0.35],  mark: [-2.92, 1.8, 0.2] },
    { id: 'secret',  stand: [-2.45, -0.57], look: [-3.3, 1.3, -0.76], mark: [-3.12, 1.75, -0.76] },
    { id: 'picks',   stand: [-2.64, 2.1],  look: [-3.2, 1.25, 2.1],   mark: [-3.0, 2.3, 2.1] },
    { id: 'team',    stand: [1.25, -1.55], look: [2.25, 1.7, -2.1],   mark: [1.85, 2.15, -2.0] },
  ];
  const markTex = canvasTex(160, 160, (g) => {
    g.fillStyle = '#2f7d55'; g.beginPath(); g.arc(80, 80, 74, 0, 7); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.arc(80, 80, 70, 0, 7); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(64, 58, 12, 30, -0.18, 0, 7); g.fill(); g.beginPath(); g.ellipse(96, 58, 12, 30, 0.18, 0, 7); g.fill();
    g.beginPath(); g.arc(80, 100, 30, 0, 7); g.fill();
    g.fillStyle = '#2f7d55'; g.beginPath(); g.arc(70, 96, 4, 0, 7); g.fill(); g.beginPath(); g.arc(90, 96, 4, 0, 7); g.fill();
  });
  const markDone = canvasTex(160, 160, (g) => {
    g.fillStyle = '#f3faf5'; g.beginPath(); g.arc(80, 80, 74, 0, 7); g.fill();
    g.strokeStyle = '#2f7d55'; g.lineWidth = 8; g.beginPath(); g.arc(80, 80, 70, 0, 7); g.stroke();
    g.fillStyle = '#2f7d55';
    g.beginPath(); g.ellipse(64, 58, 12, 30, -0.18, 0, 7); g.fill(); g.beginPath(); g.ellipse(96, 58, 12, 30, 0.18, 0, 7); g.fill();
    g.beginPath(); g.arc(80, 100, 30, 0, 7); g.fill();
  });
  const markers = [];
  for (const s of ST) {
    const art = $('st-' + s.id); s.name = art.dataset.name; s.el = art; s.seen = false;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthTest: true }));
    sp.scale.set(0.3, 0.3, 1); sp.position.set(...s.mark); sp.userData.st = s; s.sprite = sp; scene.add(sp); markers.push(sp);
  }

  /* ---------- 玩家 ---------- */
  const me = { x: 1.25, z: 7.4, yaw: 0, pitch: 0.06 };
  const keys = new Set();
  let glide = null, panelOpen = false, started = false, near = null;
  const R = 0.2;
  const blocked = (x, z) => {
    if (x < -4.4 || x > 4.4 || z > 8.6 || z < -3.1) return true;
    for (const c of colliders) if (x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R) return true;
    return false;
  };
  const aim = (s) => { const dx = s.look[0] - s.stand[0], dz = s.look[2] - s.stand[1]; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(s.look[1] - EYE, Math.hypot(dx, dz)) }; };
  function goTo(s, then) {
    const a = aim(s); let dy = a.yaw - me.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const to = { x: s.stand[0], z: s.stand[1], yaw: me.yaw + dy, pitch: a.pitch };
    if (reduceMotion) { Object.assign(me, to); then && then(); return; }
    glide = { from: { ...me }, to, t: 0, dur: Math.min(2.2, 0.7 + Math.hypot(to.x - me.x, to.z - me.z) * 0.18), then };
  }

  /* ---------- 介面 ---------- */
  const panel = $('panel'), panelBody = $('panel-body'), prompt = $('prompt'), guide = $('guide'), guideBtn = $('guide-btn');
  let lastFocus = null;
  function openPanel(s) {
    panelBody.replaceChildren(s.el.cloneNode(true));
    const art = panelBody.firstElementChild; art.removeAttribute('id'); art.querySelector('h2').id = 'panel-title';
    panel.hidden = false; panelOpen = true; prompt.hidden = true; lastFocus = document.activeElement;
    panel.scrollTop = 0; panelBody.focus({ preventScroll: true });
    if (!s.seen) { s.seen = true; s.sprite.material.map = markDone; s.btn.querySelector('small').textContent = '看過了'; }
  }
  function closePanel() { panel.hidden = true; panelOpen = false; if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); }
  $('panel-close').addEventListener('click', closePanel);
  prompt.addEventListener('click', () => near && openPanel(near));

  const list = $('guide-list');
  for (const s of ST) {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.innerHTML = `<span></span><small></small>`; b.firstChild.textContent = s.name; s.btn = b;
    b.addEventListener('click', () => { toggleGuide(false); closePanel(); goTo(s, () => openPanel(s)); });
    li.append(b); list.append(li);
  }
  function toggleGuide(on) { guide.hidden = !on; guideBtn.setAttribute('aria-expanded', String(on)); }
  guideBtn.addEventListener('click', () => toggleGuide(guide.hidden));
  $('read-all').addEventListener('click', () => { toggleGuide(false); closePanel(); root.classList.add('reading'); $('back-3d').hidden = false; scrollTo(0, 0); });
  $('back-3d').addEventListener('click', () => { root.classList.remove('reading'); resize(); });
  document.querySelector('.wordmark').addEventListener('click', (e) => { e.preventDefault(); $('read-all').click(); });

  const enter = $('enter');
  let assetsReady = false;
  const ready = () => { if (assetsReady) return; assetsReady = true; enter.disabled = false; enter.textContent = '走進書坊'; };
  manager.onLoad = ready; manager.onError = () => {}; setTimeout(ready, 8000);
  enter.addEventListener('click', () => {
    $('start').hidden = true; $('hud').hidden = false; $('dpad').hidden = false; started = true; canvas.focus();
    goTo({ stand: [1.25, 5.3], look: [1.25, 1.9, 3.0] });
  });

  /* ---------- 操作 ---------- */
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
  addEventListener('keydown', (e) => {
    if (!started || root.classList.contains('reading')) return;
    if (e.key === 'Escape') { if (panelOpen) closePanel(); else toggleGuide(false); return; }
    if (e.target.closest('#panel, #guide') || e.metaKey || e.ctrlKey) return;
    if ((e.code === 'KeyE' || e.key === 'Enter') && near && !panelOpen && (e.target === document.body || e.target === canvas)) { openPanel(near); e.preventDefault(); return; }
    if (KEY[e.code]) { keys.add(KEY[e.code]); glide = null; if (e.code.startsWith('Arrow')) e.preventDefault(); }
  });
  addEventListener('keyup', (e) => KEY[e.code] && keys.delete(KEY[e.code]));
  addEventListener('blur', () => keys.clear());
  for (const b of $('dpad').querySelectorAll('button')) {
    const k = b.dataset.k;
    const on = (e) => { e.preventDefault(); keys.add(k); b.classList.add('on'); glide = null; try { b.setPointerCapture(e.pointerId); } catch (err) { /* 沒有可捕捉的指標就算了 */ } };
    const off = () => { keys.delete(k); b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  let drag = null;
  const ray = new THREE.Raycaster();
  canvas.tabIndex = -1;
  canvas.addEventListener('pointerdown', (e) => { if (!started) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); toggleGuide(false); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 4) glide = null;
    const k = e.pointerType === 'touch' ? 0.0055 : 0.0038;
    me.yaw -= dx * k; me.pitch = Math.max(-1.1, Math.min(1.1, me.pitch - dy * k));
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    canvas.classList.remove('dragging');
    if (drag.moved < 6) {
      ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
      const hit = ray.intersectObjects(markers)[0];
      if (hit) { const s = hit.object.userData.st; closePanel(); goTo(s, () => openPanel(s)); }
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

  /* ---------- 迴圈 ---------- */
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 78 : 68; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();
  const clock = new THREE.Clock();
  let time = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.1); time += dt;
    if (glide) {
      glide.t += dt / glide.dur; const t = Math.min(1, glide.t), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      for (const k of ['x', 'z', 'yaw', 'pitch']) me[k] = glide.from[k] + (glide.to[k] - glide.from[k]) * e;
      if (t >= 1) { const fn = glide.then; glide = null; fn && fn(); }
    } else if (started && !root.classList.contains('reading')) {
      if (keys.has('tl')) me.yaw += dt * 1.9; if (keys.has('tr')) me.yaw -= dt * 1.9;
      const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
      if (f || s) {
        const n = Math.hypot(f, s), sp = 2.3 * dt / n, sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
        const dx = (-sin * f + cos * s) * sp, dz = (-cos * f - sin * s) * sp;
        if (!blocked(me.x + dx, me.z)) me.x += dx;
        if (!blocked(me.x, me.z + dz)) me.z += dz;
      }
    }
    const moving = !glide && (keys.has('f') || keys.has('b') || keys.has('l') || keys.has('r'));
    const bob = moving && !reduceMotion ? Math.sin(time * 9) * 0.018 : 0;
    camera.position.set(me.x, EYE + bob, me.z); camera.rotation.set(me.pitch, me.yaw, 0);
    // 最近的展點
    let best = null, bd = 1.7;
    for (const s of ST) {
      const d = Math.hypot(s.mark[0] - me.x, s.mark[2] - me.z); if (d < bd) { bd = d; best = s; }
      if (!reduceMotion) s.sprite.position.y = s.mark[1] + Math.sin(time * 2 + s.mark[0]) * 0.035;
    }
    if (best !== near || prompt.hidden === (started && !!best && !panelOpen && !glide)) {
      near = best; const show = started && !!best && !panelOpen && !glide;
      if (show) prompt.textContent = `看「${best.name}」`;
      prompt.hidden = !show;
    }
    if (!reduceMotion) fan.rotation.y += dt * 1.6;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  window.__bookstore = { me, ST, goTo, openPanel, closePanel, colliders, blocked };
  tick();
}
