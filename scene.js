// scene.js — The Little Christmas Corner: interactive 3D miniature village.
// Loaded as an ES module (see the import map in index.html). No build step.
//
// Talks to the rest of the page only through DOM events:
//   in : "fiveeth:wishes"   (detail: array of approved wishes)  -> hangs glowing ornaments on the tree
//        "fiveeth:focus"    (detail: "overview"|"tree"|"cabin"|"mailbox") -> camera tour
//   out: "fiveeth:open-wish" (detail: wish row)                 -> app.js opens the reader dialog
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  createTextures, createMaterials, makeEnvMap, buildSky, buildBase, buildTree, buildCabin, buildMailbox,
  buildLamp, buildSnowman, buildBush, buildForest, buildPath, buildSnowfall, buildSmoke,
} from "./scene-models.js";

const mount = document.getElementById("christmas-world");
const canvas = document.getElementById("christmas-canvas");
const loading = document.getElementById("scene-loading");
const fallback = document.getElementById("scene-fallback");
if (!mount || !canvas) throw new Error("Christmas scene mount not found.");

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const small = () => innerWidth <= 760;
let q = (small() || coarse) ? 0 : 1; // 0 = lite (phones), 1 = full

function showFallback(reason) {
  console.warn("3D scene disabled:", reason);
  document.body.classList.add("no-webgl");
  loading?.remove();
  if (fallback) fallback.hidden = false;
}

/* ---------------------------- renderer ---------------------------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, alpha: false, powerPreference: "high-performance" });
} catch (err) { showFallback(err); throw err; }
const maxDpr = q ? 1.75 : 1.4;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, maxDpr));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = q ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); renderer.setAnimationLoop(null); });
canvas.addEventListener("webglcontextrestored", () => { if (visible) renderer.setAnimationLoop(frame); });

/* ------------------------ scene, camera, lights ------------------------ */
const tex = createTextures();
const scene = new THREE.Scene();
scene.background = tex.sky;
scene.fog = new THREE.Fog(0x16301f, 15, 38);

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
const VIEWS = {
  overview: { pos: [10.6, 7.0, 13.6], target: [0, 2.5, 0] },
  tree: { pos: [2.4, 3.6, 5.4], target: [-0.9, 2.7, -0.3] },
  cabin: { pos: [7.4, 3.2, 3.6], target: [2.6, 1.1, -1.4] },
  mailbox: { pos: [5.6, 3.2, 7.2], target: [1.8, 1.4, 2.2] },
};

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 3.4;
controls.maxDistance = 24;
controls.minPolarAngle = 0.3;
controls.maxPolarAngle = 1.5;
controls.enablePan = false;
controls.rotateSpeed = 0.7;
controls.zoomSpeed = 0.8;
controls.autoRotateSpeed = 0.5;

const env = makeEnvMap(renderer, RoomEnvironment);
const M = createMaterials(env);

scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x33442c, 1.25));
const moonLight = new THREE.DirectionalLight(0xd5e2ff, 2.3);
moonLight.position.set(-6, 10, 5);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(q ? 2048 : 1024, q ? 2048 : 1024);
Object.assign(moonLight.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
moonLight.shadow.bias = -0.0005; moonLight.shadow.normalBias = 0.03;
scene.add(moonLight);
const warmFill = new THREE.PointLight(0xffc56c, 18, 14, 2);
warmFill.position.set(3, 4, 4);
scene.add(warmFill);

/* ------------------------------ the village ------------------------------ */
const sky = buildSky(tex, q); scene.add(sky.group);
const world = new THREE.Group(); scene.add(world);
world.add(buildBase(M, tex, q));

const TREE_AT = new THREE.Vector3(-0.9, 0.05, -0.3);
const CABIN_AT = new THREE.Vector3(2.9, 0.03, -1.5);
const MAILBOX_AT = new THREE.Vector3(2.0, 0.05, 2.4);
const SNOWMAN_AT = new THREE.Vector3(-2.9, 0.05, 1.9);

const tree = buildTree(M, tex, q); tree.group.position.copy(TREE_AT); world.add(tree.group);
const cabin = buildCabin(M, tex, q); cabin.group.position.copy(CABIN_AT); cabin.group.rotation.y = -0.55; world.add(cabin.group);
const mailbox = buildMailbox(M); mailbox.group.position.copy(MAILBOX_AT); mailbox.group.rotation.y = 0.35; world.add(mailbox.group);
const snowman = buildSnowman(M); snowman.position.copy(SNOWMAN_AT); snowman.rotation.y = 0.8; world.add(snowman);

const lampA = buildLamp(M, tex, true); lampA.position.set(1.15, 0.05, 1.7); world.add(lampA);
const lampB = buildLamp(M, tex, q > 0); lampB.position.set(-3.4, 0.05, 0.1); world.add(lampB);
[[4.2, -0.35, 1], [1.45, -0.95, 2], [3.7, -2.9, 3]].forEach(([x, z, s]) => { const b = buildBush(M, s); b.position.set(x, 0.05, z); world.add(b); });
world.add(buildPath(M, [[2.25, -0.15], [2.1, 0.5], [2.0, 1.15], [1.95, 1.8], [1.45, 0.75], [0.9, 1.0], [0.35, 1.2]]));
world.add(buildForest(M, [
  [TREE_AT.x, TREE_AT.z, 2.6], [CABIN_AT.x, CABIN_AT.z, 2.3], [MAILBOX_AT.x, MAILBOX_AT.z, 1.2],
  [SNOWMAN_AT.x, SNOWMAN_AT.z, 1.0], [-3.4, 0.1, 0.8], [1.15, 1.7, 0.8], [4.2, -0.35, 0.8], [3.7, -2.9, 0.8],
], q));

const smoke = buildSmoke(tex, cabin.chimneyTop.clone().applyEuler(cabin.group.rotation).add(CABIN_AT), q ? 14 : 8);
scene.add(smoke.group);

const snowCount = reduceMotion ? 220 : (q ? 900 : 380);
const snowfall = buildSnowfall(tex, snowCount); scene.add(snowfall.points);

/* --------------------------- wish ornaments --------------------------- */
// Every approved wish becomes a glowing glass bauble on the tree. Positions come from the wish id,
// so an ornament never jumps around when new wishes arrive.
const wishGroup = new THREE.Group(); tree.group.add(wishGroup);
const ornamentColors = [0xffe2a6, 0xff9aa6, 0xffd36a, 0xbfe9c8];
const ornamentMats = ornamentColors.map((c) => new THREE.MeshStandardMaterial({
  color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.18, metalness: 0.2, envMap: env, envMapIntensity: 0.8,
}));
const hash = (v) => { const s = String(v); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
let ornaments = [];
function setWishes(rows = []) {
  wishGroup.clear(); ornaments = [];
  rows.slice(0, 40).forEach((row, i) => {
    const h1 = hash(row.id + "a"), h2 = hash(row.id + "b");
    const y = 1.45 + h1 * (tree.apexY - 2.15), a = h2 * Math.PI * 2;
    const r = tree.radiusAt(y) * 0.9 + 0.2;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), ornamentMats[i % ornamentMats.length]);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8), M.gold); cap.position.y = 0.16;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow, color: ornamentColors[i % 4], transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(0.6);
    g.add(ball, cap, halo);
    g.userData = { wish: row, phase: h1 * 6.28, halo, base: 0.6 };
    wishGroup.add(g); ornaments.push(g);
  });
  const badge = document.getElementById("scene-wish-count");
  if (badge) badge.textContent = rows.length ? `${Math.min(rows.length, 40)} wish${rows.length === 1 ? "" : "es"} on the tree` : "";
}
addEventListener("fiveeth:wishes", (e) => setWishes(e.detail));
if (window.__fiveethWishes) setWishes(window.__fiveethWishes);

/* ----------------------- camera tours & intro ----------------------- */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
let tween = null;
function flyTo(name, dur = 1.5) {
  const v = VIEWS[name]; if (!v) return;
  if (reduceMotion) dur = 0.01;
  tween = {
    t: 0, dur, e: ease,
    p0: camera.position.clone(), t0: controls.target.clone(),
    p1: new THREE.Vector3(...v.pos), t1: new THREE.Vector3(...v.target),
  };
  controls.autoRotate = false;
  document.body.classList.toggle("touring", name !== "overview");
  document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === name)));
}
function applyView(name) { const v = VIEWS[name]; camera.position.set(...v.pos); controls.target.set(...v.target); }

applyView("overview");
if (!reduceMotion) {
  camera.position.set(17, 13, 21); controls.target.set(0, 0.5, 0);
  tween = { t: 0, dur: 3.4, e: easeOut, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...VIEWS.overview.pos), t1: new THREE.Vector3(...VIEWS.overview.target), intro: true };
}
let spinOn = !reduceMotion, resumeTimer = 0;
controls.addEventListener("start", () => { tween = null; document.body.classList.remove("touring"); controls.autoRotate = false; clearTimeout(resumeTimer); });
controls.addEventListener("end", () => { clearTimeout(resumeTimer); if (spinOn) resumeTimer = setTimeout(() => (controls.autoRotate = true), 4500); });

document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => flyTo(b.dataset.view)));
const spinBtn = document.getElementById("scene-spin");
spinBtn?.addEventListener("click", () => {
  spinOn = !spinOn; controls.autoRotate = spinOn && !tween;
  spinBtn.setAttribute("aria-pressed", String(spinOn));
});
spinBtn?.setAttribute("aria-pressed", String(spinOn));
addEventListener("fiveeth:focus", (e) => { flyTo(e.detail || "overview"); });

/* --------------------------- HTML pins --------------------------- */
const pinHost = document.getElementById("scene-pins");
const pins = [
  { label: "Make a wish", href: "#wishes", cls: "pin-wish", anchor: new THREE.Vector3(TREE_AT.x, tree.apexY + 1.15, TREE_AT.z) },
  { label: "Letters to Santa", href: "#letters", cls: "pin-letter", anchor: new THREE.Vector3(MAILBOX_AT.x, 2.2, MAILBOX_AT.z) },
].map((p) => {
  const a = document.createElement("a"); a.href = p.href; a.className = `scene-pin ${p.cls}`;
  a.innerHTML = `<i></i><span>${p.label}</span>`;
  pinHost?.appendChild(a); p.el = a; return p;
});
const pv = new THREE.Vector3();
function updatePins(w, h) {
  for (const p of pins) {
    pv.copy(p.anchor).project(camera);
    const behind = pv.z > 1;
    p.el.style.opacity = behind ? 0 : 1;
    p.el.style.pointerEvents = behind ? "none" : "auto";
    p.el.style.transform = `translate3d(${(pv.x * 0.5 + 0.5) * w}px, ${(-pv.y * 0.5 + 0.5) * h}px, 0)`;
  }
}

/* --------------------------- picking --------------------------- */
const raycaster = new THREE.Raycaster(); raycaster.params.Points.threshold = 0.01;
const pointer = new THREE.Vector2();
function pick(ev) {
  const r = canvas.getBoundingClientRect();
  pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  // Glow sprites are decoration, except the ones belonging to wish ornaments (they make the target easier to hit).
  const hit = raycaster.intersectObjects([tree.group, mailbox.group, cabin.group], true)
    .find((h) => !h.object.isSprite || h.object.parent?.userData?.wish);
  if (!hit) return null;
  for (let o = hit.object; o; o = o.parent) {
    if (o.userData?.wish) return { type: "wish", obj: o };
    if (o === mailbox.group) return { type: "mailbox" };
    if (o === cabin.group) return { type: "cabin" };
    if (o === tree.group) return { type: "tree" };
  }
  return null;
}
let down = null, hovered = null;
canvas.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
  if (moved > 6 || dt > 600) return;
  const hit = pick(e); if (!hit) return;
  if (hit.type === "wish") dispatchEvent(new CustomEvent("fiveeth:open-wish", { detail: hit.obj.userData.wish }));
  else if (hit.type === "mailbox") document.querySelector("#letters")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  else if (hit.type === "tree") document.querySelector("#wishes")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  else if (hit.type === "cabin") flyTo("cabin");
});
let lastMove = 0;
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" || e.buttons || performance.now() - lastMove < 60) return;
  lastMove = performance.now();
  const hit = pick(e);
  const next = hit?.type === "wish" ? hit.obj : null;
  if (next !== hovered) { hovered = next; }
  canvas.style.cursor = hit ? "pointer" : "";
});

/* ------------------------ sizing & performance ------------------------ */
let W = 1, H = 1;
function resize() {
  W = mount.clientWidth; H = mount.clientHeight; if (!W || !H) return;
  const aspect = W / H;
  camera.aspect = aspect;
  camera.fov = aspect < 1.25 ? Math.min(66, (2 * Math.atan(Math.tan((35 * Math.PI) / 360) * (1.25 / aspect)) * 180) / Math.PI) : 35;
  if (W >= 900) camera.setViewOffset(W, H, -W * 0.17, H * 0.02, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(W, H, false);
}
new ResizeObserver(resize).observe(mount); resize();

let visible = true;
new IntersectionObserver(([en]) => {
  visible = en.isIntersecting;
  renderer.setAnimationLoop(visible && !document.hidden ? frame : null);
}, { threshold: 0.02 }).observe(mount);
document.addEventListener("visibilitychange", () => renderer.setAnimationLoop(visible && !document.hidden ? frame : null));

// Auto-downgrade on slow GPUs: measure frame time after the intro and drop pixel ratio / shadows if needed.
let perfFrames = 0, perfAcc = 0, perfChecks = 0;
function perfCheck(dt) {
  if (perfChecks >= 2 || tween) return;
  perfAcc += dt; perfFrames++;
  if (perfFrames < 90) return;
  const avg = perfAcc / perfFrames; perfFrames = 0; perfAcc = 0; perfChecks++;
  if (avg > 1 / 30) {
    if (perfChecks === 1) renderer.setPixelRatio(1);
    else { renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
    resize();
  }
}

/* ------------------------------ loop ------------------------------ */
const clock = new THREE.Clock(); let time = 0; const tmpScale = new THREE.Vector3();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  if (tween) {
    tween.t += dt / tween.dur;
    const k = tween.e(Math.min(tween.t, 1));
    camera.position.lerpVectors(tween.p0, tween.p1, k);
    controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) {
      const wasIntro = tween.intro; tween = null;
      if (spinOn && (wasIntro || !reduceMotion)) { clearTimeout(resumeTimer); resumeTimer = setTimeout(() => (controls.autoRotate = spinOn), wasIntro ? 600 : 5000); }
    }
  }
  controls.update();

  tree.updateLights(time);
  tree.starGlow.material.opacity = 0.65 + 0.2 * Math.sin(time * 2.2);
  tree.star.rotation.y = Math.sin(time * 0.8) * 0.5;
  tree.glow.intensity = (q ? 14 : 9) * (0.95 + 0.05 * Math.sin(time * 3.1));
  cabin.windowLight.intensity = (q ? 9 : 6) * (0.92 + 0.08 * Math.sin(time * 5.3) * Math.sin(time * 1.7));
  mailbox.flag.rotation.z = Math.sin(time * 1.6) * 0.04;
  for (const o of ornaments) {
    const u = o.userData, hot = o === hovered ? 1.35 : 1;
    const s = hot * (1 + 0.08 * Math.sin(time * 2 + u.phase));
    o.scale.lerp(tmpScale.set(s, s, s), 0.2);
    u.halo.material.opacity = 0.5 + 0.3 * Math.sin(time * 1.7 + u.phase) + (o === hovered ? 0.2 : 0);
  }
  snowfall.update(reduceMotion ? dt * 0.4 : dt, time);
  smoke.update(time);
  sky.stars.material.opacity = 0.75 + 0.15 * Math.sin(time * 0.9);

  updatePins(W, H);
  renderer.render(scene, camera);
  perfCheck(dt);
}
renderer.setAnimationLoop(frame);

// Reveal as soon as the first frames are on screen.
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (loading) { loading.classList.add("done"); setTimeout(() => loading.remove(), 700); }
  document.body.classList.add("scene-ready");
}));
