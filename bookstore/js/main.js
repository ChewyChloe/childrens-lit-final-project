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
  function chair(x, z, ry, color, seatH = 0.45) {
    const g = new THREE.Group();
    const add = (w, h, d, px, py, pz) => { const m = new THREE.Mesh(unit, mat(color)); m.scale.set(w, h, d); m.position.set(px, py + h / 2, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    add(0.42, 0.06, 0.42, 0, seatH, 0); add(0.42, 0.5, 0.05, 0, seatH + 0.06, -0.19);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(0.04, seatH, 0.04, a * 0.18, 0, b * 0.18);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); collide(x - 0.22, x + 0.22, z - 0.22, z + 0.22);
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

  /* ---------- 地板、牆、天花板 ---------- */
  const floor = plane(9, 7, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 }), 0, 0, 0, 0, -Math.PI / 2);
  const pave = plane(40, 14, new THREE.MeshStandardMaterial({ map: brickTex(40, 14, '#b9705a'), roughness: 0.95 }), 0, -0.16, 10.4, 0, -Math.PI / 2);
  plane(60, 40, mat(0x9aa39a), 0, -0.17, -22, 0, -Math.PI / 2);          // 後方街道地面
  box(9.6, 0.16, 0.9, 0xd8d2c4, 0, -0.16, 3.95);                         // 門口台階
  box(11.4, 0.1, 7.3, 0xfbf7e6, 0, H, 0, { cast: true });                // 天花板

  // 南牆（正面）：門和兩側的窗
  const DOOR = { a: 0.6, b: 2.0, y0: 0, y1: 2.25, door: true };
  wallX(3.5, -5.7, 5.7, [
    { a: -3.9, b: -0.2, y0: 0.85, y1: 2.15, m: 3 }, DOOR, { a: 2.6, b: 4.0, y0: 0.85, y1: 2.15, m: 1 },
  ], 0xf6f1dc, new THREE.MeshStandardMaterial({ map: plankTex(1), color: 0xffffff, roughness: 0.9 }), -1, 4.6);
  collide(-5.7, DOOR.a, 3.38, 3.62); collide(DOOR.b, 5.7, 3.38, 3.62);
  // 北牆（店底）：靠窗
  wallX(-3.5, -4.5, 4.5, [{ a: 0.9, b: 4.0, y0: 1.0, y1: 2.2, m: 3 }], C.wall, 0xe9e4d2, 1);
  collide(-4.6, 4.6, -3.62, -3.38);
  // 西牆（白色木板）、東牆（黃）
  box(0.12, H, 7, new THREE.MeshStandardMaterial({ map: plankTex(14), roughness: 0.9 }), -4.56, 0, 0, { cast: true });
  box(0.12, H, 7, C.wall, 4.56, 0, 0);
  collide(-4.7, -4.44, -3.6, 3.6); collide(4.44, 4.7, -3.6, 3.6);
  // 建築外側往兩邊延伸，擋住視線
  box(1.2, 4.6, 7.2, 0xe9e4d2, -5.15, 0, 0); box(1.2, 4.6, 7.2, 0xe9e4d2, 5.15, 0, 0);
  // 打開的綠色門扇
  for (const s of [-1, 1]) {
    const hinge = s < 0 ? DOOR.a : DOOR.b;
    const g = new THREE.Group(); g.position.set(hinge, 0, 3.6); g.rotation.y = s * 1.25;
    const leaf = (w, h, d, px, py, pz, m) => { const b = new THREE.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(px, py + h / 2, pz); b.castShadow = true; g.add(b); };
    const gm = mat(C.green);
    leaf(0.07, 2.18, 0.05, -s * 0.035, 0, 0, gm); leaf(0.07, 2.18, 0.05, -s * 0.665, 0, 0, gm);
    for (const y of [0, 0.7, 1.4, 2.11]) leaf(0.7, 0.07, 0.05, -s * 0.35, y, 0, gm);
    leaf(0.05, 2.18, 0.04, -s * 0.35, 0, 0, gm);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.1), glass); gl.position.set(-s * 0.35, 1.09, 0); g.add(gl);
    scene.add(g);
  }

  /* ---------- 店外 ---------- */
  const signTex = textTex(2048, 220, '#6fb9d6', (g) => {
    g.font = `700 150px ${FONT}`; g.lineJoin = 'round'; g.strokeStyle = '#2f6f8c'; g.lineWidth = 14; g.strokeText('小兔子書坊', 1024, 112);
    g.fillStyle = '#ffffff'; g.fillText('小兔子書坊', 1024, 112);
    g.font = `700 62px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText('Bunny Book', 330, 118); g.fillText('Store', 1700, 118);
  });
  plane(9.4, 1.0, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), 0, 3.05, 3.66);
  box(9.6, 0.08, 0.5, 0x8cc3d8, 0, 3.56, 3.75);
  for (const [x, s] of [[-4.2, 1.2], [-3.4, 0.9], [-2.7, 1.3], [-1.9, 1], [-0.9, 0.85], [0.1, 1.1], [2.5, 1.2], [3.2, 0.9], [3.9, 1.3], [4.4, 1]]) plant(x, 0, 3.95 + rand() * 0.2, s);
  box(0.9, 0.04, 0.5, C.woodLight, -3.2, 0.62, 4.6); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.05, 0.62, 0.05, C.woodLight, -3.2 + a * 0.4, 0, 4.6 + b * 0.2);
  collide(-3.7, -2.7, 4.3, 4.9);
  for (let i = 0; i < 4; i++) addBook(-3.45 + i * 0.17, 0.66, 4.6, 0.15, 0.012, 0.21, pick(BOOK_COLORS), rand() * 0.4 - 0.2);
  // 對街的房子，只是讓窗外有景深
  for (const [x, w, h, c] of [[-9, 6, 7, 0xd9d4c7], [-2, 7, 9, 0xcfc8ba], [6, 6, 6.5, 0xe0d8c8], [13, 7, 8, 0xd3cdbf]]) box(w, h, 5, c, x, 0, -16, { cast: false });
  for (const [x, w, h, c] of [[-11, 7, 8, 0xd9d4c7], [-3, 7, 10, 0xd6cdbd], [5, 7, 7, 0xcfc8ba], [13, 8, 9, 0xe0d8c8]]) box(w, h, 5, c, x, 0, 21, { cast: false });

  /* ---------- 櫃檯、黑板、繪本桌 ---------- */
  box(0.6, 1.0, 2.8, new THREE.MeshStandardMaterial({ map: plankTex(6), roughness: 0.9 }), 3.6, 0, 0.8);
  box(0.7, 0.05, 2.9, C.woodLight, 3.6, 1.0, 0.8);
  collide(3.3, 3.9, -0.6, 2.2);
  box(0.28, 0.36, 0.3, 0x3a3a3a, 3.65, 1.05, -0.2); cyl(0.05, 0.05, 0.08, 0xd9d9d9, 3.65, 1.41, -0.2, 12);  // 咖啡機
  for (let i = 0; i < 4; i++) cyl(0.04, 0.03, 0.09, [0xffffff, C.pink, C.blue, 0xf6d55c][i], 3.55 + (i % 2) * 0.12, 1.05, 0.25 + Math.floor(i / 2) * 0.12, 12);
  const boardTex = textTex(1024, 640, '#2e4a3c', (g) => {
    g.fillStyle = '#f4f1e4'; g.font = `700 78px ${FONT}`; g.fillText('近期活動', 512, 80);
    g.font = `700 50px ${FONT}`; g.textAlign = 'left';
    ['龍岡國中校園書展', '新住民繪本工作坊', '性別思辨講座', '松脂膏手作', '走讀速寫工作坊'].forEach((t, i) => {
      g.fillStyle = ['#f9e58a', '#f4f1e4', '#f6b8c8', '#b9e3f2', '#f4f1e4'][i]; g.fillText(t, 110, 190 + i * 88);
      g.beginPath(); g.arc(70, 190 + i * 88, 9, 0, 7); g.fill();
    });
  });
  box(0.05, 1.15, 1.9, C.woodDark, 4.47, 1.3, 0.8);
  plane(1.76, 1.02, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.95 }), 4.44, 1.875, 0.8, -Math.PI / 2);
  // 櫃檯前的繪本桌
  box(0.7, 0.05, 2.0, C.woodLight, 2.95, 0.7, 0.6); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.06, 0.7, 0.06, C.woodLight, 2.95 + a * 0.3, 0, 0.6 + b * 0.92);
  collide(2.6, 3.3, -0.4, 1.6);

  /* ---------- 中央木書櫃、淺綠矮櫃 ---------- */
  shelf({ cx: 0.3, cz: 0.58, len: 1.8, depth: 0.5, h: 1.5, levels: 4, color: C.wood, both: true, skip: [1] });
  const mint = shelf({ cx: -1.75, cz: -0.65, len: 1.7, depth: 0.5, h: 0.95, levels: 3, color: C.mint, both: true });
  { // 六角形木書架
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 6, 1, true), mat(C.woodLight, { side: THREE.DoubleSide }));
    hex.rotation.x = Math.PI / 2; hex.rotation.y = Math.PI / 6; hex.position.set(-2.2, 0.95 + 0.36, -0.65); hex.castShadow = true; scene.add(hex);
    for (let i = 0; i < 7; i++) addBook(-2.38 + i * 0.05, 0.99, -0.65, 0.04, 0.2 + rand() * 0.06, 0.16, pick(BOOK_COLORS));
    for (let i = 0; i < 9; i++) addBook(-1.6 + i * 0.045, 0.98, -0.65, 0.035, 0.2 + rand() * 0.07, 0.17, pick(BOOK_COLORS));
  }

  /* ---------- 靠窗圓桌、彩色方格書架 ---------- */
  { const side = checkerTex.clone(); side.wrapS = side.wrapT = THREE.RepeatWrapping; side.repeat.set(10, 0.6); side.needsUpdate = true;
    const top = checkerTex.clone(); top.wrapS = top.wrapT = THREE.RepeatWrapping; top.repeat.set(3, 3); top.needsUpdate = true;
    const sm = new THREE.MeshStandardMaterial({ map: side, roughness: 0.9 }), tm = new THREE.MeshStandardMaterial({ map: top, roughness: 0.9 });
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.8, 0.22, 32), [sm, tm, sm]); t.position.set(0.3, 0.65, -2.4); t.castShadow = true; t.receiveShadow = true; scene.add(t); }
  cyl(0.05, 0.05, 0.54, C.woodDark, 0.3, 0, -2.4, 12); cyl(0.3, 0.34, 0.04, C.woodDark, 0.3, 0, -2.4, 16);
  collide(-0.4, 1.0, -3.1, -1.7);
  const cubes = [[-1.25, 1.2, 0.5, C.blue], [-0.75, 1.8, 0.46, C.pink], [-1.3, 2.05, 0.4, 0xf6e08a], [-0.5, 1.2, 0.46, 0xf6e08a], [0.2, 1.9, 0.44, C.blue], [0.35, 1.3, 0.36, C.pink]];
  for (const [x, y, s, c] of cubes) {
    box(s, 0.03, 0.22, c, x, y, -3.34); box(s, 0.03, 0.22, c, x, y + s - 0.03, -3.34);
    box(0.03, s, 0.22, c, x - s / 2 + 0.015, y, -3.34); box(0.03, s, 0.22, c, x + s / 2 - 0.015, y, -3.34);
    let u = x - s / 2 + 0.05; while (u < x + s * 0.15) { const t = 0.025 + rand() * 0.03; addBook(u + t / 2, y + 0.03, -3.34, t, s * 0.5 + rand() * s * 0.2, 0.15, pick(BOOK_COLORS)); u += t + 0.002; }
  }
  const pinkSign = textTex(512, 128, '#f6c5d3', (g) => { g.fillStyle = '#5a3b46'; g.font = `700 78px ${FONT}`; g.fillText('小兔子書坊', 256, 66); });
  plane(1.2, 0.3, new THREE.MeshStandardMaterial({ map: pinkSign }), -0.3, 2.56, -3.41);

  /* ---------- 磚牆書架 ---------- */
  shelf({ cx: 4.3, cz: -1.75, len: 0.7, depth: 0.34, h: 2.3, levels: 6, color: C.wood, rot: 1, face: -1 });
  shelf({ cx: 4.3, cz: -2.95, len: 0.7, depth: 0.34, h: 2.3, levels: 6, color: C.wood, rot: 1, face: -1 });
  box(0.3, 1.0, 0.5, 0xf4e7a6, 4.3, 0, -2.35);
  box(0.06, 1.25, 0.5, new THREE.MeshStandardMaterial({ map: brickTex(1, 2.5), roughness: 0.95 }), 4.42, 1.0, -2.35);
  box(0.3, 0.03, 0.5, C.wood, 4.3, 1.0, -2.35); box(0.3, 0.03, 0.5, C.wood, 4.3, 1.55, -2.35); box(0.3, 0.05, 0.5, C.wood, 4.3, 2.25, -2.35);
  collide(4.1, 4.5, -3.3, -1.4);
  { // 頂端的布偶
    const fur = mat(0xd9c2a3), dress = mat(0x3e3a48);
    const sp = (r, x, y, z, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.set(x, y, z); s.castShadow = true; scene.add(s); return s; };
    sp(0.13, 4.25, 2.44, -2.35, dress); sp(0.1, 4.22, 2.63, -2.35, fur);
    for (const dz of [-0.05, 0.05]) { const e = sp(0.035, 4.22, 2.77, -2.35 + dz, fur); e.scale.y = 2.6; const l = sp(0.04, 4.1, 2.3, -2.35 + dz * 1.6, fur); l.scale.y = 2.8; }
  }
  chair(3.75, -2.35, Math.PI / 2, C.white);

  /* ---------- 西牆：綠色櫃子和原畫、文學書壁架 ---------- */
  const cab = shelf({ cx: -4.22, cz: -1.0, len: 2.4, depth: 0.45, h: 1.15, levels: 3, color: C.mint, rot: 1, face: 1 });
  const cabTex = textTex(1024, 160, '#bfe3cf', (g) => { g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `700 112px ${FONT}`; g.fillText('小兔子書坊', 512, 84); });
  plane(2.4, 0.26, new THREE.MeshStandardMaterial({ map: cabTex, roughness: 0.85 }), -3.985, 1.02, -1.0, Math.PI / 2);
  box(2.44, 0.26, 0.02, C.mint, -3.99, 0.89, -1.0, { ry: Math.PI / 2, cast: false });
  const artTex = photo('art');
  { // 靠牆的裱框原畫
    const g = new THREE.Group();
    const fr = new THREE.Mesh(unit, mat(C.woodLight)); fr.scale.set(1.75, 0.86, 0.04); g.add(fr);
    const mt = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.76), mat(0xfaf8f2)); mt.position.z = 0.021; g.add(mt);
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.62), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.7 })); ar.position.z = 0.023; g.add(ar);
    g.position.set(-4.36, 1.15 + 0.43, -0.75); g.rotation.set(-0.16, Math.PI / 2, 0, 'YXZ'); fr.castShadow = true; scene.add(g);
    const g2 = new THREE.Group();
    const f2 = new THREE.Mesh(unit, mat(C.woodLight)); f2.scale.set(0.62, 0.8, 0.04); g2.add(f2);
    const a2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.68), new THREE.MeshStandardMaterial({ map: canvasTex(128, 174, (c, w, h) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, w, h); c.fillStyle = '#d98a4e'; c.beginPath(); c.arc(50, 120, 62, 0, 7); c.fill(); c.fillStyle = '#b7c96a'; c.fillRect(30, 0, 70, 30); c.fillStyle = '#6d6a64'; c.fillRect(0, 40, 60, 40); }) })); a2.position.z = 0.021; g2.add(a2);
    g2.position.set(-4.36, 1.15 + 0.4, -1.95); g2.rotation.set(-0.16, Math.PI / 2, 0, 'YXZ'); scene.add(g2);
  }
  box(0.2, 0.03, 2.2, C.woodDark, -4.4, 1.55, 1.9);                        // 壁架
  box(0.03, 0.14, 2.2, C.woodDark, -4.31, 1.55, 1.9);
  [['動物|農莊', '#7a2e2e'], ['人鼠|之間', '#3d4a52'], ['科學|怪人', '#8b927d'], ['異鄉客', '#f1efe9', '#222'], ['暴風雪', '#e9eef2', '#2a6aa8']].forEach(([t, bg, fg], i) => {
    cover(colorCover(t, bg, fg), -4.38, 1.6, 2.75 - i * 0.42, Math.PI / 2, 0.36, -0.12);
  });

  /* ---------- 屋形書架（店主提到的書） ---------- */
  function house(cx, w, h, color) {
    const s = shelf({ cx, cz: -3.3, len: w, depth: 0.32, h, levels: Math.round(h / 0.36), color, hb: [0.2, 0.28], skip: [Math.round(h / 0.36) - 2] });
    for (const d of [-1, 1]) { const r = box(w * 0.74, 0.03, 0.32, color, cx + d * w * 0.25, h + w * 0.22, -3.3); r.rotation.z = -d * 0.72; }
    return s;
  }
  const h1 = house(-3.9, 0.95, 1.85, C.pink), h2 = house(-2.95, 0.85, 1.5, C.blue);
  const pickTex = ['c-frederick', 'c-qianyu', 'c-boy', 'c-butterfly', 'c-shanzhong'].map(photo);
  cover(pickTex[0], -4.15, h1.gap * 3 + 0.03, -3.22, 0, 0.26); cover(pickTex[1], -3.85, h1.gap * 3 + 0.03, -3.22, 0, 0.26); cover(pickTex[2], -3.58, h1.gap * 3 + 0.03, -3.22, 0, 0.26);
  cover(pickTex[3], -3.12, h2.gap * 2 + 0.03, -3.22, 0, 0.24); cover(pickTex[4], -2.8, h2.gap * 2 + 0.03, -3.22, 0, 0.26);
  // 第六組的合照
  box(0.98, 0.6, 0.03, C.woodLight, -2.05, 1.38, -3.4);
  plane(0.9, 0.506, new THREE.MeshStandardMaterial({ map: photo('group'), roughness: 0.7 }), -2.05, 1.68, -3.38);

  /* ---------- 訪談的大桌子 ---------- */
  box(2.0, 0.06, 1.1, C.woodDark, -2.6, 0.72, 1.9); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.08, 0.72, 0.08, C.woodDark, -2.6 + a * 0.9, 0, 1.9 + b * 0.45);
  collide(-3.6, -1.6, 1.35, 2.45);
  chair(-3.1, 1.1, 0, C.red); chair(-2.1, 1.1, 0, C.red); chair(-3.1, 2.7, Math.PI, C.red); chair(-2.1, 2.7, Math.PI, C.red);
  cyl(0.04, 0.04, 0.1, 0xb7a4dd, -2.25, 0.78, 1.95, 14); cyl(0.04, 0.04, 0.1, 0xf5c3cf, -2.25, 0.88, 1.95, 14); cyl(0.03, 0.035, 0.035, 0xf5c3cf, -2.25, 0.98, 1.95, 12);  // 粉紫色水壺
  box(0.2, 0.012, 0.14, 0xffffff, -2.75, 0.78, 2.05, { ry: 0.3 }); box(0.13, 0.012, 0.012, 0x2b4c9b, -2.72, 0.792, 2.03, { ry: 0.9 });        // 筆記和筆

  /* ---------- 窗邊長台 ---------- */
  box(3.7, 0.05, 0.32, C.woodLight, -2.05, 0.8, 3.26); collide(-3.9, -0.2, 3.1, 3.4);
  plant(-3.5, 0.85, 3.26, 0.9); plant(-0.6, 0.85, 3.26, 0.8);
  box(0.5, 0.36, 0.03, C.woodLight, -1.6, 0.85, 3.3, { ry: 0.0 }); box(0.42, 0.28, 0.035, 0x6f8f6a, -1.6, 0.89, 3.3);

  /* ---------- 桌上與圓桌上的繪本 ---------- */
  const allCovers = [...pickTex, photo('c-tongku')];
  for (let i = 0; i < 6; i++) cover(i % 2 ? allCovers[(i + 2) % 6] : colorCover(['月亮|上的書', '生氣的|男人', '小雞的|秘密', '鬼王|鍾馗', '鏡子|面具', '西遊記'][i], ['#2a4d7a', '#3f8f84', '#e2b33c', '#b03a2e', '#5d5a66', '#c8572f'][i]), 2.82, 0.76, -0.25 + i * 0.34, -Math.PI / 2, 0.3, -0.35);
  for (let i = 0; i < 5; i++) addBook(3.1, 0.75, -0.2 + i * 0.4, 0.2, 0.014 + rand() * 0.02, 0.26, pick(BOOK_COLORS), rand() * 0.3);
  const flatM = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  [['抵岸', '#6b5a3c'], ['遷徙者', '#2c2c2c'], ['逃難者', '#7a3b2e'], ['山中', null], ['東谷沙飛', null], ['田鼠阿佛', null]].forEach(([t, bg], i) => {
    const a = i / 6 * Math.PI * 2 + 0.4, r = 0.46;
    const tex = bg ? colorCover(t, bg) : allCovers[[4, 5, 0][i - 3]];
    const m = plane(0.22, 0.3, flatM(tex), 0.3 + Math.cos(a) * r, 0.775 + i * 0.001, -2.4 + Math.sin(a) * r, 0, -Math.PI / 2); m.rotation.z = a + 1.2; m.castShadow = true;
  });
  cover(colorCover('抵岸', '#6b5a3c'), 0.3, 0.76, -2.45, 0.4, 0.3, -0.25);

  // 送出所有書本
  const inst = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ roughness: 0.8 }), books.length);
  { const o = new THREE.Object3D(), col = new THREE.Color();
    books.forEach((b, i) => { o.position.set(b.x, b.y + b.h / 2, b.z); o.scale.set(b.w, b.h, b.d); o.rotation.set(0, b.ry, b.rz); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, col.setHex(b.color)); }); }
  inst.receiveShadow = true; inst.castShadow = false; scene.add(inst);

  /* ---------- 燈光 ---------- */
  scene.add(new THREE.HemisphereLight(0xfff4d6, 0x9c8a6c, 1.25));
  const sun = new THREE.DirectionalLight(0xfff1d0, 2.4);
  sun.position.set(-5, 9, 11); sun.target.position.set(0, 0, 0.5); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  for (const [x, z] of [[-2.4, 1.6], [2.4, 1.2], [-2.4, -1.8], [2.2, -2.0]]) {
    const p = new THREE.PointLight(0xffd9a0, 9, 8, 1.6); p.position.set(x, H - 0.25, z); scene.add(p);
    cyl(0.12, 0.12, 0.03, new THREE.MeshBasicMaterial({ color: 0xfff3cf }), x, H - 0.03, z, 16);
  }

  /* ---------- 展點 ---------- */
  const ST = [
    { id: 'door',    stand: [1.3, 6.3],   look: [1.3, 2.2, 3.5],    mark: [1.3, 1.75, 4.5] },
    { id: 'counter', stand: [2.9, 2.75],  look: [4.4, 1.8, 0.8],    mark: [3.6, 1.72, 1.6] },
    { id: 'books',   stand: [1.85, 0.6],  look: [2.95, 0.85, 0.6],  mark: [2.95, 1.35, 0.6] },
    { id: 'shelf',   stand: [0.3, 2.2],   look: [0.3, 1.0, 0.6],    mark: [0.3, 1.8, 0.58] },
    { id: 'table',   stand: [1.25, -1.0], look: [0.3, 0.8, -2.4],   mark: [0.3, 1.3, -2.4] },
    { id: 'brick',   stand: [2.6, -2.2],  look: [4.4, 1.4, -2.35],  mark: [3.95, 1.85, -1.75] },
    { id: 'art',     stand: [-3.0, -0.9], look: [-4.4, 1.6, -0.85], mark: [-3.85, 1.42, 0.05] },
    { id: 'talk',    stand: [-1.0, 1.9],  look: [-2.6, 0.8, 1.9],   mark: [-2.6, 1.3, 1.9] },
    { id: 'picks',   stand: [-3.4, -2.0], look: [-3.5, 1.1, -3.4],  mark: [-3.45, 2.25, -3.2] },
    { id: 'team',    stand: [-2.05, -1.95], look: [-2.05, 1.65, -3.4], mark: [-2.05, 2.2, -3.3] },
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
  const me = { x: 1.3, z: 8.2, yaw: 0, pitch: 0.06 };
  const keys = new Set();
  let glide = null, panelOpen = false, started = false, near = null;
  const R = 0.28;
  const blocked = (x, z) => {
    if (x < -5.3 || x > 5.3 || z > 9.6 || z < -3.3) return true;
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
    goTo({ stand: [1.3, 6.0], look: [1.3, 1.9, 3.5] });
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
    let best = null, bd = 2.1;
    for (const s of ST) {
      const d = Math.hypot(s.mark[0] - me.x, s.mark[2] - me.z); if (d < bd) { bd = d; best = s; }
      if (!reduceMotion) s.sprite.position.y = s.mark[1] + Math.sin(time * 2 + s.mark[0]) * 0.035;
    }
    if (best !== near || prompt.hidden === (started && !!best && !panelOpen && !glide)) {
      near = best; const show = started && !!best && !panelOpen && !glide;
      if (show) prompt.textContent = `看「${best.name}」`;
      prompt.hidden = !show;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  window.__bookstore = { me, ST, goTo, openPanel, closePanel, colliders };
  tick();
}
