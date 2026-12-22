// scene-models.js — builders for every object in the miniature village.
// Pure construction code: no rendering loop, no DOM besides canvas textures.
// Each builder returns plain Three.js objects (plus a few handles for animation).
import * as THREE from "three";

const TAU = Math.PI * 2;
const rand = (seed) => { // tiny deterministic PRNG so the village looks the same on every visit
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

/* ------------------------------------------------------------------ */
/* Textures (all procedural — no image downloads)                     */
/* ------------------------------------------------------------------ */
function canvasTexture(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

export function createTextures() {
  const glow = canvasTexture(64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,.55)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const flake = canvasTexture(32, 32, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.55, "rgba(255,255,255,.7)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const smoke = canvasTexture(64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(210,220,225,.85)");
    r.addColorStop(0.6, "rgba(190,205,212,.35)");
    r.addColorStop(1, "rgba(190,205,212,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const logs = canvasTexture(256, 128, (g, w, h) => {
    const rnd = rand(7);
    g.fillStyle = "#8a5b3b"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(${rnd() > .5 ? "50,30,18" : "170,120,80"},${0.12 + rnd() * 0.22})`;
      g.lineWidth = 1 + rnd() * 2;
      const y = rnd() * h;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 6 - 3, w * .7, y + rnd() * 6 - 3, w, y + rnd() * 4 - 2); g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = "rgba(40,24,14,.35)";
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 6, 3 + rnd() * 3, 0, 0, TAU); g.fill();
    }
  }, { repeat: [1, 1] });
  const sky = canvasTexture(4, 256, (g, w, h) => {
    const r = g.createLinearGradient(0, 0, 0, h);
    r.addColorStop(0, "#050f0b");
    r.addColorStop(0.45, "#0c2118");
    r.addColorStop(0.8, "#17382a");
    r.addColorStop(1, "#244c38");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const velvet = canvasTexture(128, 128, (g, w, h) => {
    const rnd = rand(3);
    g.fillStyle = "#5c1a25"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = `rgba(${rnd() > .5 ? "255,190,190" : "20,0,0"},${rnd() * 0.07})`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  }, { repeat: [6, 6] });
  return { glow, flake, smoke, logs, sky, velvet };
}

/** Procedural studio-ish environment so gold/glass baubles get real reflections. */
export function makeEnvMap(renderer, RoomEnvironment) {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pm.dispose();
  return env;
}

export function createMaterials(env) {
  const std = (color, roughness = 0.85, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return {
    snow: std(0xf2f6f8, 0.9),
    snowShade: std(0xcfdbe0, 0.95),
    soil: std(0x4b3a2c, 1),
    rock: std(0x5a5750, 1),
    greens: [std(0x14452f, 0.9), std(0x1a5738, 0.9), std(0x216845, 0.9)],
    bush: std(0x1e5a39, 0.95),
    wood: std(0x7a5236, 0.9),
    darkWood: std(0x3d2d22, 0.9),
    plank: std(0x5a3d2b, 0.9),
    stone: std(0x8b8d88, 1),
    cream: std(0xf1e6cb, 0.8),
    red: std(0x9b2a35, 0.35, 0.1, { envMap: env, envMapIntensity: 0.6 }),
    burgundy: std(0x6d1d2a, 0.55),
    gold: std(0xe6bd62, 0.28, 0.85, { envMap: env, envMapIntensity: 1.1 }),
    coal: std(0x1a1a1a, 0.6),
    carrot: std(0xe8741f, 0.7),
    ice: new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.15, transparent: true, opacity: 0.8 }),
    windowGlow: new THREE.MeshStandardMaterial({ color: 0xffc96d, emissive: 0xff9a2e, emissiveIntensity: 1.6, roughness: 0.4 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffa83d, emissiveIntensity: 2.2 }),
  };
}

function glowSprite(tex, color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.setScalar(size);
  return s;
}

function put(obj, x = 0, y = 0, z = 0, { cast = true, receive = false } = {}) {
  obj.position.set(x, y, z);
  if (obj.isMesh) { obj.castShadow = cast; obj.receiveShadow = receive; }
  return obj;
}

/** Cone with an uneven, scalloped bottom edge — reads as drooping, snow-heavy branches. */
function scallopCone(r, h, seg = 28, amp = 0.09, phase = 0) {
  const g = new THREE.ConeGeometry(r, h, seg, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < -h / 2 + 1e-4) {
      const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
      const s = 1 + amp * Math.sin(a * 7 + phase) + amp * 0.6 * Math.sin(a * 13 + phase * 2);
      p.setX(i, x * s); p.setZ(i, z * s);
      p.setY(i, y - Math.abs(Math.sin(a * 3.5 + phase)) * 0.07 * Math.min(1, r));
    }
  }
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/* Sky, stars, moon                                                    */
/* ------------------------------------------------------------------ */
export function buildSky(tex, q) {
  const group = new THREE.Group();
  const rnd = rand(11);
  const n = q ? 380 : 180;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, e = 0.12 + rnd() * 1.2, r = 48;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({
    map: tex.flake, color: 0xfff1c9, size: 0.9, transparent: true, opacity: 0.85, depthWrite: false, fog: false, sizeAttenuation: true,
  }));
  group.add(stars);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(2.1, 40), new THREE.MeshBasicMaterial({ color: 0xf3ead0, fog: false }));
  moon.position.set(-26, 30, -30); moon.lookAt(0, 0, 0);
  group.add(moon);
  const halo = glowSprite(tex.glow, 0xe9dca8, 20, 0.5);
  halo.position.copy(moon.position);
  group.add(halo);
  return { group, stars };
}

/* ------------------------------------------------------------------ */
/* Diorama base: snow cap, soil, wooden plinth, burgundy velvet        */
/* ------------------------------------------------------------------ */
export function buildBase(m, tex, q) {
  const group = new THREE.Group();
  const seg = q ? 96 : 56;
  const snowProfile = [[0, 0.06], [2.4, 0.07], [4.5, 0.04], [5.1, -0.01], [5.36, -0.13], [5.42, -0.28], [5.3, -0.4], [5.0, -0.34], [0.01, -0.34]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const snow = new THREE.Mesh(new THREE.LatheGeometry(snowProfile, seg), m.snow.clone());
  snow.material.side = THREE.DoubleSide;
  snow.receiveShadow = true; group.add(snow);

  const soilProfile = [[0, -0.34], [5.1, -0.34], [5.0, -0.62], [4.7, -0.86], [4.2, -0.96], [0, -0.96]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const soil = new THREE.Mesh(new THREE.LatheGeometry(soilProfile, seg), m.soil.clone());
  soil.material.side = THREE.DoubleSide;
  group.add(soil);

  // Pebbles in the soil band
  const rnd = rand(21);
  const pebGeo = new THREE.DodecahedronGeometry(0.16, 0);
  const pebbles = new THREE.InstancedMesh(pebGeo, m.rock, 26);
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, y = -0.45 - rnd() * 0.4, r = 5.05 - (y + 0.4) * -0.35;
    ps.set(Math.cos(a) * r, y, Math.sin(a) * r);
    qt.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3));
    sc.setScalar(0.5 + rnd() * 0.9);
    pebbles.setMatrixAt(i, mtx.compose(ps, qt, sc));
  }
  group.add(pebbles);

  // Wooden plinth + gold trim + velvet cloth
  const plinthMat = m.darkWood.clone(); plinthMat.map = tex.logs; plinthMat.color.set(0x8c6a4c);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(6.35, 6.5, 0.5, seg), plinthMat);
  plinth.position.y = -1.22; plinth.receiveShadow = true; group.add(plinth);
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.05, seg), new THREE.MeshStandardMaterial({ map: tex.velvet, roughness: 1 }));
  cloth.position.y = -0.965; cloth.receiveShadow = true; group.add(cloth);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(6.12, 0.045, 8, seg * 2), m.gold);
  trim.rotation.x = Math.PI / 2; trim.position.y = -0.95; group.add(trim);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(6.55, 6.65, 0.12, seg), m.burgundy);
  foot.position.y = -1.52; group.add(foot);

  // Gentle snow drifts
  for (let i = 0; i < 15; i++) {
    const a = i * 2.399 + 0.4, r = 2.2 + (i % 4) * 0.8;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.62 + (i % 3) * 0.16, 18, 12), m.snow);
    mound.scale.set(1.35, 0.26, 1); mound.rotation.y = a;
    mound.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r);
    mound.receiveShadow = true; group.add(mound);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* The big Christmas tree                                              */
/* ------------------------------------------------------------------ */
export function buildTree(m, tex, q) {
  const group = new THREE.Group();
  const layers = [];
  const N = 6;
  group.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.3, 14), m.darkWood), 0, 0.55, 0));
  for (let i = 0; i < N; i++) {
    const r = 1.78 - i * 0.28, h = 1.5 - i * 0.07, yb = 0.95 + i * 0.62;
    layers.push({ r, h, yb });
    const cone = new THREE.Mesh(scallopCone(r, h, q ? 36 : 24, 0.08, i * 1.7), m.greens[i % 3]);
    group.add(put(cone, 0, yb + h / 2, 0, { receive: true }));
    // snow lying on the upper half of each tier
    const cr = r * 0.62, ch = h * 0.62;
    const cap = new THREE.Mesh(scallopCone(cr * 1.03, ch, q ? 36 : 24, 0.14, i * 2.3 + 1), m.snow);
    group.add(put(cap, 0, yb + h - ch / 2 + 0.015, 0, { receive: true }));
  }
  const apexY = layers[N - 1].yb + layers[N - 1].h;
  const radiusAt = (y) => {
    let best = 0;
    for (const L of layers) {
      if (y >= L.yb && y <= L.yb + L.h) best = Math.max(best, L.r * (1 - (y - L.yb) / L.h));
    }
    return best;
  };

  // Gold garland (a tube following a helix)
  const pts = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160, y = 1.1 + t * (apexY - 1.35);
    const rr = radiusAt(Math.min(y, apexY - 0.05)) * 0.9 + 0.1 + Math.sin(t * TAU * 13) * 0.04;
    const a = t * TAU * 6.5;
    pts.push(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr));
  }
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, 0.024, 6), m.gold));

  // Fairy lights: instanced bulbs + additive halos, twinkled per frame
  const palette = [0xffd36a, 0xff9b3d, 0xfff0c9, 0xff6a5c].map((c) => new THREE.Color(c));
  const BULBS = q ? 70 : 44;
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), bulbMat, BULBS);
  const haloPos = new Float32Array(BULBS * 3), haloCol = new Float32Array(BULBS * 3);
  const baseCols = [], phases = [], mtx = new THREE.Matrix4();
  for (let i = 0; i < BULBS; i++) {
    const p = pts[Math.floor(((i + 0.5) / BULBS) * (pts.length - 1))];
    mtx.setPosition(p.x, p.y - 0.03, p.z);
    bulbMesh.setMatrixAt(i, mtx);
    const c = palette[i % palette.length]; baseCols.push(c); phases.push(i * 1.7);
    haloPos.set([p.x, p.y - 0.03, p.z], i * 3);
  }
  group.add(bulbMesh);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute("position", new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute("color", new THREE.BufferAttribute(haloCol, 3));
  const halos = new THREE.Points(haloGeo, new THREE.PointsMaterial({
    map: tex.glow, size: 0.36, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  group.add(halos);
  const tmp = new THREE.Color();
  const updateLights = (time) => {
    for (let i = 0; i < BULBS; i++) {
      const k = 0.55 + 0.45 * Math.sin(time * 2.1 + phases[i]);
      tmp.copy(baseCols[i]).multiplyScalar(k + 0.35);
      bulbMesh.setColorAt(i, tmp);
      haloCol[i * 3] = baseCols[i].r * k * 0.8; haloCol[i * 3 + 1] = baseCols[i].g * k * 0.8; haloCol[i * 3 + 2] = baseCols[i].b * k * 0.8;
    }
    bulbMesh.instanceColor.needsUpdate = true;
    haloGeo.attributes.color.needsUpdate = true;
  };
  updateLights(0);

  // Baubles (static decoration — wishes are separate, clickable ornaments)
  const rnd = rand(5);
  const BAU = q ? 38 : 24;
  const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.22, metalness: 0.7, envMap: m.gold.envMap, envMapIntensity: 1.2,
  }), BAU);
  const bauCols = [0x9b2a35, 0xe6bd62, 0xf1e6cb, 0x7d1f2b, 0xd9a441];
  for (let i = 0; i < BAU; i++) {
    const y = 1.35 + rnd() * (apexY - 1.9), a = rnd() * TAU, rr = radiusAt(y) * 0.93 + 0.06;
    mtx.setPosition(Math.cos(a) * rr, y, Math.sin(a) * rr);
    baubles.setMatrixAt(i, mtx);
    baubles.setColorAt(i, tmp.set(bauCols[i % bauCols.length]));
  }
  group.add(baubles);

  // Star topper
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.44 : 0.19, a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.035, bevelThickness: 0.035 });
  starGeo.translate(0, 0, -0.05);
  const star = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xffd777, emissive: 0xffb02e, emissiveIntensity: 1.5, metalness: 0.5, roughness: 0.3 }));
  star.position.y = apexY + 0.28;
  const starGlow = glowSprite(tex.glow, 0xffd27a, 2.6, 0.8); starGlow.position.copy(star.position);
  group.add(star, starGlow);

  // Presents under the tree
  const gifts = new THREE.Group();
  const giftDefs = [
    [1.15, 0.2, 0.6, 0.5, 0x9b2a35, 0xe6bd62, 0.4], [1.0, 0.1, -0.75, 0.4, 0x1f5c3c, 0xf1e6cb, -0.3],
    [-1.25, 0.3, 0.9, 0.55, 0xf1e6cb, 0x9b2a35, 0.2], [-0.5, 0.0, 1.45, 0.38, 0x6d1d2a, 0xe6bd62, 0.9],
    [1.55, -0.4, -0.1, 0.34, 0xe6bd62, 0x6d1d2a, 0.0], [-1.45, -0.5, 0.2, 0.3, 0x2a6b4a, 0xf1e6cb, 0.6],
  ];
  for (const [x, , z, s, c, rb, rot] of giftDefs) {
    const g = new THREE.Group(); g.position.set(x, s / 2, z); g.rotation.y = rot;
    const bx = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
    bx.castShadow = true; g.add(bx);
    const rm = new THREE.MeshStandardMaterial({ color: rb, roughness: 0.35, metalness: 0.2 });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.16), rm));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(s * 0.16, s * 1.02, s * 1.02), rm));
    for (const sg of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(s * 0.14, s * 0.035, 6, 14), rm);
      loop.position.set(sg * s * 0.14, s / 2 + s * 0.08, 0); loop.rotation.y = Math.PI / 2; loop.rotation.x = sg * 0.4; g.add(loop);
    }
    gifts.add(g);
  }
  group.add(gifts);

  const glow = new THREE.PointLight(0xffb55a, q ? 14 : 9, 7, 2);
  glow.position.set(0, 2.6, 0.2);
  group.add(glow);

  return { group, apexY, radiusAt, star, starGlow, glow, updateLights };
}

/* ------------------------------------------------------------------ */
/* Cozy log cabin                                                      */
/* ------------------------------------------------------------------ */
export function buildCabin(m, tex, q) {
  const group = new THREE.Group();
  const W = 1.9, D = 1.55, H = 1.4;
  const logMat = new THREE.MeshStandardMaterial({ map: tex.logs, roughness: 0.92 });

  // Core + stacked logs
  group.add(put(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, H, D - 0.1), m.darkWood), 0, H / 2, 0, { receive: true }));
  const rows = 7, lr = H / rows / 2;
  const longGeo = new THREE.CylinderGeometry(lr, lr, W + 0.28, 10); longGeo.rotateZ(Math.PI / 2);
  const sideGeo = new THREE.CylinderGeometry(lr, lr, D + 0.28, 10); sideGeo.rotateX(Math.PI / 2);
  const longs = new THREE.InstancedMesh(longGeo, logMat, rows * 2);
  const sides = new THREE.InstancedMesh(sideGeo, logMat, rows * 2);
  const mtx = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < rows; i++) {
    const y = lr + i * lr * 2;
    mtx.setPosition(0, y, D / 2 - 0.02); longs.setMatrixAt(i * 2, mtx);
    mtx.setPosition(0, y, -D / 2 + 0.02); longs.setMatrixAt(i * 2 + 1, mtx);
    mtx.setPosition(W / 2 - 0.02, y, 0); sides.setMatrixAt(i * 2, mtx);
    mtx.setPosition(-W / 2 + 0.02, y, 0); sides.setMatrixAt(i * 2 + 1, mtx);
    for (const k of [i * 2, i * 2 + 1]) {
      const tint = 0.85 + ((i * 37 + k * 11) % 7) * 0.04; c.setRGB(tint, tint * 0.97, tint * 0.94);
      longs.setColorAt(k, c); sides.setColorAt(k, c);
    }
  }
  longs.castShadow = sides.castShadow = true; longs.receiveShadow = sides.receiveShadow = true;
  group.add(longs, sides);

  // Roof (two slabs + snow on top) and gables
  const th = 0.62, ov = 0.22, ridge = H + (D / 2) * Math.tan(th);
  const eaveY = H - ov * Math.tan(th);
  const slabLen = Math.hypot(D / 2 + ov, ridge - eaveY), midY = (eaveY + ridge) / 2 + 0.02, midZ = (D / 2 + ov) / 2;
  const roofMat = m.plank;
  for (const s of [1, -1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.1, slabLen), roofMat);
    slab.position.set(0, midY, s * midZ); slab.rotation.x = s * th; slab.castShadow = true; group.add(slab);
    const snow = new THREE.Mesh(new THREE.BoxGeometry(W + 0.56, 0.15, slabLen + 0.04), m.snow);
    snow.position.set(0, midY + 0.1, s * midZ); snow.rotation.x = s * th; snow.castShadow = true; snow.receiveShadow = true; group.add(snow);
  }
  const ridgeSnow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, W + 0.58, 10), m.snow);
  ridgeSnow.rotation.z = Math.PI / 2; ridgeSnow.position.set(0, ridge + 0.1, 0); group.add(ridgeSnow);
  const gs = new THREE.Shape(); gs.moveTo(-D / 2, 0); gs.lineTo(D / 2, 0); gs.lineTo(0, ridge - H); gs.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gs, { depth: 0.06, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  for (const sx of [1, -1]) {
    const g = new THREE.Mesh(gableGeo, logMat); g.position.set(sx * (W / 2 - 0.08) + (sx > 0 ? 0 : 0), H, 0); group.add(g);
  }

  // Icicles
  const icGeo = new THREE.ConeGeometry(0.022, 1, 6); icGeo.rotateX(Math.PI);
  for (let i = 0; i < 12; i++) {
    const len = 0.09 + ((i * 7) % 5) * 0.035;
    const ic = new THREE.Mesh(icGeo, m.ice); ic.scale.set(1, len, 1);
    ic.position.set(-W / 2 - 0.15 + (i / 11) * (W + 0.3), eaveY - len / 2 - 0.02, D / 2 + ov - 0.02); group.add(ic);
  }

  // Chimney (stone) with snow cap — smoke is added by the scene
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.1, 0.36), m.stone);
  chimney.position.set(0.55, ridge - 0.1, -0.3); chimney.castShadow = true; group.add(chimney);
  const chCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.46), m.snow);
  chCap.position.set(0.55, ridge + 0.5, -0.3); group.add(chCap);
  const chimneyTop = new THREE.Vector3(0.55, ridge + 0.6, -0.3);

  // Windows (glowing) with cream frames and mullions
  const windows = [];
  const glowLights = [];
  for (const x of [-0.56, 0.56]) {
    const wg = new THREE.Group(); wg.position.set(x, 0.86, D / 2 + 0.005);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.44), m.windowGlow); glass.position.z = 0.02; wg.add(glass);
    const f = (w, h, px, py) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), m.cream); b.position.set(px, py, 0.035); wg.add(b); };
    f(0.5, 0.05, 0, 0.245); f(0.5, 0.05, 0, -0.245); f(0.05, 0.54, -0.225, 0); f(0.05, 0.54, 0.225, 0); f(0.03, 0.44, 0, 0); f(0.4, 0.03, 0, 0);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.12), m.snow); sill.position.set(0, -0.29, 0.07); wg.add(sill);
    const glowPlane = glowSprite(tex.glow, 0xffb04f, 1.6, 0.35); glowPlane.position.set(0, 0, 0.3); wg.add(glowPlane);
    group.add(wg); windows.push(wg);
  }
  const windowLight = new THREE.PointLight(0xffa844, q ? 9 : 6, 4.5, 2);
  windowLight.position.set(0, 0.9, D / 2 + 0.7); group.add(windowLight);

  // Door, wreath, lantern, step
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.78, 0.06), m.burgundy); door.position.set(0, 0.39, D / 2 + 0.02); door.castShadow = true; group.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), m.gold); knob.position.set(0.12, 0.38, D / 2 + 0.07); group.add(knob);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 8, 20), m.greens[1]); wreath.position.set(0, 0.58, D / 2 + 0.07); group.add(wreath);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), m.red); bow.position.set(0, 0.47, D / 2 + 0.1); group.add(bow);
  const step = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.32), m.stone); step.position.set(0, 0.05, D / 2 + 0.2); step.receiveShadow = true; group.add(step);
  const stepSnow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.34), m.snow); stepSnow.position.set(0, 0.11, D / 2 + 0.2); group.add(stepSnow);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m.lampGlow); lantern.position.set(0.38, 1.05, D / 2 + 0.1); group.add(lantern);
  const lanternGlow = glowSprite(tex.glow, 0xffbf6a, 0.55, 0.7); lanternGlow.position.copy(lantern.position); group.add(lanternGlow);

  // Garland over the door + woodpile on the side
  const garland = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 6, 30, Math.PI), m.greens[2]);
  garland.position.set(0, 0.95, D / 2 + 0.06); garland.rotation.z = Math.PI; group.add(garland);
  const woodGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.55, 8); woodGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : 1, col = row ? i - 3 : i;
    const lg = new THREE.Mesh(woodGeo, logMat);
    lg.position.set(-W / 2 - 0.12 - row * 0.02, 0.08 + row * 0.13, -0.3 + col * 0.15 + row * 0.07); lg.castShadow = true; group.add(lg);
  }
  const pileSnow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.55), m.snow); pileSnow.position.set(-W / 2 - 0.13, 0.27, -0.15); group.add(pileSnow);

  return { group, chimneyTop, windowLight, windows, bounds: { W, D, H } };
}

/* ------------------------------------------------------------------ */
/* Red mailbox on a post — the "Letters to Santa" door                 */
/* ------------------------------------------------------------------ */
export function buildMailbox(m) {
  const group = new THREE.Group();
  group.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 1.2, 10), m.wood), 0, 0.6, 0));
  const postSnow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), m.snow); postSnow.scale.y = 0.4; postSnow.position.set(0, 1.2, 0); group.add(postSnow);

  const body = new THREE.Group(); body.position.y = 1.2;
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0); s.lineTo(0.3, 0); s.lineTo(0.3, 0.28); s.absarc(0, 0.28, 0.3, 0, Math.PI, false); s.lineTo(-0.3, 0);
  const bGeo = new THREE.ExtrudeGeometry(s, { depth: 0.95, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 20 });
  bGeo.translate(0, 0, -0.475);
  const shell = new THREE.Mesh(bGeo, m.red); shell.castShadow = true; body.add(shell);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24, 0, Math.PI), m.burgundy);
  const doorBase = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.28), m.burgundy);
  const front = new THREE.Group(); front.position.z = 0.495; front.add(door, doorBase);
  door.position.y = 0.28; doorBase.position.y = 0.14; body.add(front);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), m.gold); handle.position.set(0, 0.34, 0.53); body.add(handle);
  const flagPole = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.4, 0.035), m.gold); flagPole.position.set(0.36, 0.3, -0.12); body.add(flagPole);
  const flagTip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.2), m.gold); flagTip.position.set(0.36, 0.5, -0.02); body.add(flagTip);
  const topSnow = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.62, 6, 12), m.snow);
  topSnow.rotation.x = Math.PI / 2; topSnow.scale.set(1.6, 1, 0.5); topSnow.position.set(0, 0.6, 0); body.add(topSnow);
  group.add(body);

  // Hanging sign
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshStandardMaterial({
    map: canvasTexture(256, 96, (g, w, h) => {
      g.fillStyle = "#f4e9cf"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#8e3438"; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = "#8e3438"; g.textAlign = "center"; g.font = "italic 700 30px Georgia, serif"; g.fillText("Letters to Santa", w / 2, 45);
      g.font = "600 16px Georgia, serif"; g.fillStyle = "#6b5530"; g.fillText("✦ NORTH POLE EXPRESS ✦", w / 2, 72);
    }), roughness: 0.8,
  }));
  sign.position.set(0, 0.78, 0.11); group.add(sign);
  const rope = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.02), m.darkWood); rope.position.set(0, 0.92, 0.1); group.add(rope);
  return { group, flag: flagTip };
}

/* ------------------------------------------------------------------ */
/* Lamp post, snowman, bushes, stepping stones, mini forest            */
/* ------------------------------------------------------------------ */
export function buildLamp(m, tex, withLight) {
  const g = new THREE.Group();
  g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.7, 8), m.coal), 0, 0.85, 0));
  g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), m.coal), 0, 0.03, 0));
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.3, 6), m.lampGlow); lantern.position.y = 1.85; g.add(lantern);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), m.coal); lampCap.position.y = 2.06; g.add(lampCap);
  const lampSnow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.08, 6), m.snow); lampSnow.position.y = 2.1; g.add(lampSnow);
  const halo = glowSprite(tex.glow, 0xffbf6a, 1.4, 0.55); halo.position.y = 1.85; g.add(halo);
  if (withLight) { const l = new THREE.PointLight(0xffbd67, 6, 4.5, 2); l.position.y = 1.85; g.add(l); }
  return g;
}

export function buildSnowman(m) {
  const g = new THREE.Group();
  const ball = (r, y) => g.add(put(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), m.snow), 0, y, 0, { receive: true }));
  ball(0.44, 0.38); ball(0.32, 0.98); ball(0.23, 1.45);
  for (const sx of [-1, 1]) {
    g.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), m.coal), sx * 0.085, 1.5, 0.2));
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 8), m.carrot); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.44, 0.31); g.add(nose);
  for (let i = 0; i < 3; i++) g.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), m.coal), 0, 1.0 - i * 0.12, 0.31 - i * 0.015));
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 20), m.red); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.25; g.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), m.red); tail.position.set(0.12, 1.08, 0.22); tail.rotation.z = 0.15; g.add(tail);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 14), m.coal); hat.position.y = 1.76; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 18), m.coal); brim.position.y = 1.66; g.add(brim);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.156, 0.045, 14), m.burgundy); band.position.y = 1.7; g.add(band);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.62, 5), m.darkWood);
    arm.position.set(sx * 0.4, 1.05, 0); arm.rotation.z = sx * -1.05; g.add(arm);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildBush(m, rndSeed = 1) {
  const g = new THREE.Group(); const rnd = rand(rndSeed);
  for (let i = 0; i < 4; i++) g.add(put(new THREE.Mesh(new THREE.SphereGeometry(0.2 + rnd() * 0.08, 10, 8), m.bush), (rnd() - 0.5) * 0.4, 0.17, (rnd() - 0.5) * 0.4));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), m.snow); cap.scale.set(1, 0.3, 1); cap.position.y = 0.38; g.add(cap);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), m.red);
    const a = rnd() * TAU; b.position.set(Math.cos(a) * 0.3, 0.12 + rnd() * 0.2, Math.sin(a) * 0.3); g.add(b);
  }
  return g;
}

export function buildForest(m, avoid, q) {
  const group = new THREE.Group();
  const rnd = rand(99);
  const sizes = [[0.55, 1.5], [0.45, 1.2], [0.36, 0.95]];
  const geos = sizes.map(([r, h], i) => [scallopCone(r, h, q ? 20 : 12, 0.07, i), scallopCone(r * 0.6, h * 0.6, q ? 20 : 12, 0.1, i + 2)]);
  let placed = 0, guard = 0;
  const want = q ? 17 : 11;
  while (placed < want && guard++ < 400) {
    const a = rnd() * TAU, r = 3.9 + rnd() * 1.0;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
    const k = Math.floor(rnd() * 3), [r0, h0] = sizes[k];
    const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = rnd() * TAU;
    t.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6), m.darkWood), 0, 0.15, 0));
    for (let L = 0; L < 3; L++) {
      const s = 1 - L * 0.27;
      const layer = new THREE.Mesh(geos[k][0], m.greens[(placed + L) % 3]);
      layer.scale.setScalar(s); t.add(put(layer, 0, 0.3 + h0 * 0.5 * s + L * h0 * 0.34, 0));
      const cap = new THREE.Mesh(geos[k][1], m.snow); cap.scale.setScalar(s * 1.04);
      t.add(put(cap, 0, 0.3 + h0 * 0.5 * s + L * h0 * 0.34 + h0 * s * 0.22, 0, { cast: false }));
    }
    group.add(t); placed++;
  }
  return group;
}

export function buildPath(m, points) {
  const g = new THREE.Group(); const rnd = rand(4);
  const geo = new THREE.CylinderGeometry(0.2, 0.22, 0.05, 9);
  points.forEach(([x, z]) => {
    const s = new THREE.Mesh(geo, m.stone); s.position.set(x, 0.045, z); s.rotation.y = rnd() * 3; s.scale.set(1 + rnd() * 0.3, 1, 0.8 + rnd() * 0.3); s.receiveShadow = true; g.add(s);
    const sn = new THREE.Mesh(geo, m.snow); sn.position.set(x, 0.085, z); sn.scale.set(s.scale.x * 0.85, 0.5, s.scale.z * 0.85); sn.rotation.y = s.rotation.y; g.add(sn);
  });
  return g;
}

/* ------------------------------------------------------------------ */
/* Falling snow + chimney smoke                                        */
/* ------------------------------------------------------------------ */
export function buildSnowfall(tex, count) {
  const R = 9.5, Hh = 9;
  const pos = new Float32Array(count * 3), speed = new Float32Array(count), phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * R * 2; pos[i * 3 + 1] = Math.random() * Hh; pos[i * 3 + 2] = (Math.random() - 0.5) * R * 2;
    speed[i] = 0.45 + Math.random() * 0.55; phase[i] = Math.random() * TAU;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex.flake, color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
  pts.frustumCulled = false;
  const update = (dt, t) => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] -= speed[i] * dt;
      a[i * 3] += Math.sin(t * 0.6 + phase[i]) * 0.12 * dt + 0.05 * dt;
      a[i * 3 + 2] += Math.cos(t * 0.5 + phase[i]) * 0.1 * dt;
      if (a[i * 3 + 1] < -0.1) { a[i * 3 + 1] = Hh; a[i * 3] = (Math.random() - 0.5) * R * 2; a[i * 3 + 2] = (Math.random() - 0.5) * R * 2; }
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { points: pts, update };
}

export function buildSmoke(tex, origin, n = 12) {
  const group = new THREE.Group(); const puffs = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.smoke, transparent: true, depthWrite: false, opacity: 0 }));
    group.add(s); puffs.push({ s, off: i / n });
  }
  const update = (t) => {
    for (const p of puffs) {
      const life = (t * 0.16 + p.off) % 1;
      p.s.position.set(origin.x + life * 0.55 + Math.sin(life * 6 + p.off * 9) * 0.07, origin.y + life * 1.7, origin.z + Math.cos(life * 5 + p.off * 7) * 0.05);
      p.s.scale.setScalar(0.18 + life * 0.7);
      p.s.material.opacity = Math.sin(Math.min(1, life) * Math.PI) * 0.5;
    }
  };
  return { group, update };
}
