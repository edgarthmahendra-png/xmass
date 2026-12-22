// app.js — page logic: Supabase wishes & letters, the SVG wishing tree, the reader dialog, UI niceties.
// Classic script (not a module). It cooperates with scene.js through DOM events (see the header there).
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------------------------- */
  /* Config & Supabase                                                 */
  /* ---------------------------------------------------------------- */
  const configured = window.KAFKA_SUPABASE_URL && window.KAFKA_SUPABASE_ANON_KEY &&
    !window.KAFKA_SUPABASE_URL.startsWith("YOUR_") && !window.KAFKA_SUPABASE_ANON_KEY.startsWith("YOUR_");
  const db = configured && window.supabase
    ? window.supabase.createClient(window.KAFKA_SUPABASE_URL, window.KAFKA_SUPABASE_ANON_KEY)
    : null;

  const LIMITS = { wishes: 40, letters: 30 };
  const PAGE = { wishes: 9, letters: 6 };
  const COOLDOWN_MS = 45000; // one submission per form every 45 s (client-side politeness, not security)

  // Shown only when Supabase isn't connected yet, so the owner can preview the experience.
  const DEMO_WISHES = [
    "I hope everyone I love is home for the holidays.", "May this winter be gentle with anyone who is tired.",
    "I wish for a quiet Christmas morning and a very warm cup of cocoa.", "Health and laughter for my whole family, always.",
    "I'd love to see my grandma's smile one more time this Christmas.", "May kindness find everyone who needs it tonight.",
    "A new beginning, a little courage, and a lot of snow.", "Peace for the world — and a good night's sleep for me.",
  ].map((message, i) => ({ id: -(i + 1), message, display_name: i % 3 === 0 ? null : ["Maya", "Rafi", "A friend", "Lina", "Ben"][i % 5], is_anonymous: i % 3 === 0, demo: true }));
  const DEMO_LETTERS = [
    { id: -1, recipient: "Santa", message: "Dear Santa,\nThank you for every small kindness this year. I don't need much — just a little peace and everyone safe at home.", display_name: "Nadia", is_anonymous: false, demo: true },
    { id: -2, recipient: "Whoever needs this", message: "You are doing better than you think.\nHappy Christmas.", display_name: null, is_anonymous: true, demo: true },
  ];

  /* ---------------------------------------------------------------- */
  /* Small helpers                                                     */
  /* ---------------------------------------------------------------- */
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const svgEl = (tag, attrs = {}) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const hash = (v) => { const s = String(v); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const storage = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const wishAuthor = (r) => (r.is_anonymous ? "Someone wishing" : (r.display_name || "A friend"));
  const letterAuthor = (r) => (r.is_anonymous ? "A secret friend" : (r.display_name || "A friend"));
  const setStatus = (id, message, kind = "") => { const n = $(id); n.textContent = message; n.dataset.kind = kind; };
  const count = (input, output, max) => { $(output).textContent = `${$(input).value.length} / ${max}`; };
  const scrollTo = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });

  /* ---------------------------------------------------------------- */
  /* Reader dialog (wishes from the tree, letters from the wall)       */
  /* ---------------------------------------------------------------- */
  const reader = $("reader");
  let lastFocus = null;
  function openReader({ kicker, title, body, from }) {
    $("reader-kicker").textContent = kicker; $("reader-title").textContent = title;
    $("reader-body").textContent = body; $("reader-from").textContent = from;
    lastFocus = document.activeElement;
    if (typeof reader.showModal === "function") { if (!reader.open) reader.showModal(); } else reader.setAttribute("open", "");
    $("reader-close").focus({ preventScroll: true });
  }
  const closeReader = () => { if (typeof reader.close === "function") reader.close(); else reader.removeAttribute("open"); };
  $("reader-close").addEventListener("click", closeReader);
  reader.addEventListener("click", (e) => { if (e.target === reader) closeReader(); }); // click on the backdrop
  reader.addEventListener("close", () => lastFocus?.focus?.({ preventScroll: true }));
  const openWish = (r) => openReader({ kicker: "A WISH FROM THE TREE", title: "“A little wish”", body: r.message, from: `— ${wishAuthor(r)}` });
  const openLetter = (r) => openReader({ kicker: "A LETTER FROM THE POSTBOX", title: `To: ${r.recipient || "Christmas"}`, body: r.message, from: `FROM ${letterAuthor(r).toUpperCase()}` });
  addEventListener("kafka:open-wish", (e) => openWish(e.detail));

  /* ---------------------------------------------------------------- */
  /* Rendering                                                         */
  /* ---------------------------------------------------------------- */
  const state = { wishes: [], letters: [], shownWishes: PAGE.wishes, shownLetters: PAGE.letters };

  function demoNotice() {
    const n = el("div", "empty-state demo-note", "Preview mode — these are sample notes. Add your Supabase keys in config.js to go live.");
    return n;
  }

  function renderWishList() {
    const host = $("wish-list"); host.replaceChildren();
    const rows = state.wishes;
    if (!rows.length) { host.append(el("div", "empty-state", "The tree is waiting for its first little wish. Will it be yours?")); $("wish-more").hidden = true; return; }
    if (!db) host.append(demoNotice());
    rows.slice(0, state.shownWishes).forEach((r) => {
      const card = el("button", "wish-note"); card.type = "button";
      card.append(el("p", "", `“${r.message}”`), el("small", "", `— ${wishAuthor(r)}`));
      card.addEventListener("click", () => openWish(r));
      host.append(card);
    });
    $("wish-more").hidden = rows.length <= state.shownWishes;
  }

  function renderLetterList() {
    const host = $("letter-list"); host.replaceChildren();
    const rows = state.letters;
    if (!rows.length) { host.append(el("div", "empty-state", "The postbox is quiet for now. Be the first to send a little kindness.")); $("letter-more").hidden = true; return; }
    if (!db) host.append(demoNotice());
    rows.slice(0, state.shownLetters).forEach((r) => {
      const card = el("button", "letter-note"); card.type = "button";
      card.append(el("h4", "", `To: ${r.recipient || "Christmas"}`), el("p", "", r.message), el("small", "", `FROM ${letterAuthor(r).toUpperCase()}`), el("span", "read-more", "Open letter →"));
      card.addEventListener("click", () => openLetter(r));
      host.append(card);
    });
    $("letter-more").hidden = rows.length <= state.shownLetters;
  }
  $("wish-more").addEventListener("click", () => { state.shownWishes += PAGE.wishes; renderWishList(); });
  $("letter-more").addEventListener("click", () => { state.shownLetters += PAGE.letters; renderLetterList(); });

  /* ---------------- SVG wishing tree (also the no-WebGL fallback) ---------------- */
  const ORN = ["#ffe2a6", "#ff9aa6", "#ffd36a", "#bfe9c8"];
  function scallop(cx, apexY, baseY, hw, bumps = 5) {
    const l = cx - hw, r = cx + hw, w = (r - l) / bumps;
    let d = `M${cx},${apexY} L${r},${baseY}`;
    for (let i = 0; i < bumps; i++) d += ` Q${r - w * (i + 0.5)},${baseY + 14} ${r - w * (i + 1)},${baseY}`;
    return d + " Z";
  }
  function buildTreeSvg() {
    const svg = $("wish-tree-svg"); svg.replaceChildren();
    const defs = svgEl("defs");
    defs.innerHTML = `<filter id="tg-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>`;
    svg.append(defs);
    // twinkling background stars
    for (let i = 0; i < 26; i++) {
      const c = svgEl("circle", { cx: hash("sx" + i) * 400, cy: hash("sy" + i) * 300, r: 0.7 + hash("sr" + i) * 1.1, fill: "#f6e7b6", class: "tw", opacity: 0.55 });
      c.style.animationDelay = `${(hash("sd" + i) * 4).toFixed(2)}s`; svg.append(c);
    }
    svg.append(svgEl("ellipse", { cx: 200, cy: 426, rx: 176, ry: 22, fill: "#e9f0ee" }), svgEl("ellipse", { cx: 200, cy: 424, rx: 176, ry: 20, fill: "#f6faf9" }));
    svg.append(svgEl("rect", { x: 186, y: 366, width: 28, height: 60, rx: 3, fill: "#4a382b" }));
    // paint bottom tier first
    for (const [cx, apex, base, hw, fill] of [[200, 160, 372, 158, "#1b5a3c"], [200, 108, 300, 128, "#18533a"], [200, 62, 228, 98, "#164a35"], [200, 28, 150, 66, "#124030"]]) {
      svg.append(svgEl("path", { d: scallop(cx, apex, base, hw), fill }));
      const sd = (base - apex) * 0.34;
      svg.append(svgEl("path", { d: scallop(cx, apex - 1, apex + sd, hw * 0.34, 3), fill: "#f3f7f8", opacity: 0.93 }));
    }
    // garland swags with warm lights
    [[118, 300, 282, 300, 322], [128, 232, 272, 232, 252], [150, 168, 250, 168, 186], [172, 108, 228, 108, 122]].forEach(([x1, y1, x2, , cy], g) => {
      svg.append(svgEl("path", { d: `M${x1},${y1} Q200,${cy + 24} ${x2},${y1}`, fill: "none", stroke: "#d9b875", "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.9 }));
      for (let i = 1; i < 7; i++) {
        const t = i / 7, x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * 200 + t * t * x2, y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (cy + 24) + t * t * y1;
        const c = svgEl("circle", { cx: x, cy: y + 3, r: 2.6, fill: ["#ffd36a", "#ff8f5a", "#fff0c9", "#ff6a5c"][(i + g) % 4], class: "tw" });
        c.style.animationDelay = `${((i * 0.37 + g * 0.8) % 3).toFixed(2)}s`; svg.append(c);
      }
    });
    // star
    const sp = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 16, a = -Math.PI / 2 + (i * Math.PI) / 5; sp.push(`${200 + Math.cos(a) * r},${22 + Math.sin(a) * r}`); }
    svg.append(svgEl("circle", { cx: 200, cy: 22, r: 20, fill: "#ffd77a", opacity: 0.7, filter: "url(#tg-glow)", class: "tw" }), svgEl("polygon", { points: sp.join(" "), fill: "#ffd777", stroke: "#fff0b8", "stroke-width": 0.8 }));
    svg.append(svgEl("g", { id: "tree-orns" }));
  }

  function placeOrnaments(rows) {
    const g = $("tree-orns"); g.replaceChildren();
    const placed = [];
    rows.slice(0, LIMITS.wishes).forEach((r, i) => {
      let pos = null;
      for (let k = 0; k < 14 && !pos; k++) { // deterministic rejection sampling: same wish, same spot
        const y = 70 + hash(`${r.id}y${k}`) * 285, hw = ((y - 28) / 344) * 150 * 0.86;
        const x = 200 + (hash(`${r.id}x${k}`) * 2 - 1) * hw;
        if (placed.every(([px, py]) => Math.hypot(px - x, py - y) > 19) || k === 13) pos = [x, y];
      }
      placed.push(pos);
      const color = ORN[i % ORN.length];
      const o = svgEl("g", { class: "orn", tabindex: 0, role: "button", "aria-label": `Read wish: ${r.message.slice(0, 50)}` });
      o.append(svgEl("circle", { cx: pos[0], cy: pos[1], r: 14, fill: color, opacity: 0.3, filter: "url(#tg-glow)", class: "orn-halo" }),
        svgEl("rect", { x: pos[0] - 2.5, y: pos[1] - 12.5, width: 5, height: 4, rx: 1, fill: "#d9b875" }),
        svgEl("circle", { cx: pos[0], cy: pos[1], r: 8.5, fill: color, stroke: "#fffbe8", "stroke-opacity": 0.6, "stroke-width": 1 }),
        svgEl("ellipse", { cx: pos[0] - 2.6, cy: pos[1] - 3, rx: 2.4, ry: 1.6, fill: "#fff", opacity: 0.6 }));
      o.style.animationDelay = `${(hash(r.id) * 3).toFixed(2)}s`;
      const show = () => showTreeWish(r);
      o.addEventListener("click", show);
      o.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } });
      g.append(o);
    });
  }
  function showTreeWish(r) {
    const box = $("tree-reader"); box.replaceChildren(el("p", "tree-reader-msg", `“${r.message}”`), el("small", "", `— ${wishAuthor(r)}`));
    box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop");
  }

  function publishWishes(rows) {
    window.__kafkaWishes = rows; // scene.js reads this if it loads after the data
    dispatchEvent(new CustomEvent("kafka:wishes", { detail: rows }));
  }

  function applyWishes(rows) {
    state.wishes = rows;
    $("wish-count").textContent = (db ? "" : "SAMPLE · ") + `${rows.length} LITTLE WISH${rows.length === 1 ? "" : "ES"}`;
    placeOrnaments(rows); renderWishList(); publishWishes(rows);
    if (!rows.length) $("tree-reader").replaceChildren(el("p", "tree-reader-hint", "The tree is waiting for its first little wish."));
  }
  function applyLetters(rows) { state.letters = rows; renderLetterList(); }

  /* ---------------------------------------------------------------- */
  /* Loading (+ realtime)                                              */
  /* ---------------------------------------------------------------- */
  async function loadAll() {
    if (!db) { applyWishes(DEMO_WISHES); applyLetters(DEMO_LETTERS); return; }
    const [wishes, letters] = await Promise.all([
      db.from("christmas_wishes").select("id,message,display_name,is_anonymous,created_at").eq("status", "approved").order("created_at", { ascending: false }).limit(LIMITS.wishes),
      db.from("christmas_letters").select("id,recipient,message,display_name,is_anonymous,created_at").eq("status", "approved").order("created_at", { ascending: false }).limit(LIMITS.letters),
    ]);
    if (wishes.error) { console.error(wishes.error); $("wish-list").replaceChildren(el("div", "empty-state", "Couldn't load wishes. Check your Supabase setup.")); $("wish-count").textContent = "UNAVAILABLE"; }
    else applyWishes(wishes.data || []);
    if (letters.error) { console.error(letters.error); $("letter-list").replaceChildren(el("div", "empty-state", "Couldn't load letters. Check your Supabase setup.")); }
    else applyLetters(letters.data || []);
  }
  let reloadTimer = 0;
  const reloadSoon = () => { clearTimeout(reloadTimer); reloadTimer = setTimeout(loadAll, 400); };

  /* ---------------------------------------------------------------- */
  /* Forms                                                             */
  /* ---------------------------------------------------------------- */
  $("wish-text").addEventListener("input", () => count("wish-text", "wish-counter", 350));
  $("letter-text").addEventListener("input", () => count("letter-text", "letter-counter", 1200));
  $("wish-anon").addEventListener("change", (e) => ($("wish-name-wrap").hidden = e.target.checked));
  $("letter-anon").addEventListener("change", (e) => ($("letter-name-wrap").hidden = e.target.checked));

  async function submit({ table, payload, statusId, formId, hpId, textId, counterId, max, nameWrap, thanks }) {
    const form = $(formId), btn = form.querySelector("button[type=submit]");
    if (!payload.message) { setStatus(statusId, "Please write a few words first.", "bad"); $(textId).focus(); return; }
    if ($(hpId).value) { setStatus(statusId, thanks, "ok"); form.reset(); return; } // honeypot: bots fill hidden fields
    const key = `kafka:last:${table}`, wait = COOLDOWN_MS - (Date.now() - Number(storage.get(key) || 0));
    if (wait > 0) { setStatus(statusId, `Thank you! Please wait ${Math.ceil(wait / 1000)} seconds before sending another one.`, "bad"); return; }
    if (!db) { setStatus(statusId, "Preview mode: connect Supabase first (see the README).", "bad"); return; }
    btn.disabled = true; setStatus(statusId, "Sending your message…");
    const { error } = await db.from(table).insert(payload);
    btn.disabled = false;
    if (error) { console.error(error); setStatus(statusId, "Sorry, your message couldn't be sent. Please try again later.", "bad"); return; }
    storage.set(key, String(Date.now()));
    form.reset(); $(nameWrap).hidden = false; count(textId, counterId, max);
    setStatus(statusId, thanks, "ok");
  }
  $("wish-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const anon = $("wish-anon").checked;
    submit({
      table: "christmas_wishes", statusId: "wish-status", formId: "wish-form", hpId: "wish-hp", textId: "wish-text", counterId: "wish-counter", max: 350, nameWrap: "wish-name-wrap",
      thanks: "Thank you! Your wish has been sent for review — it will glow on the tree once approved. ✦",
      payload: { message: $("wish-text").value.trim(), display_name: anon ? null : ($("wish-name").value.trim() || null), is_anonymous: anon },
    });
  });
  $("letter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const anon = $("letter-anon").checked;
    submit({
      table: "christmas_letters", statusId: "letter-status", formId: "letter-form", hpId: "letter-hp", textId: "letter-text", counterId: "letter-counter", max: 1200, nameWrap: "letter-name-wrap",
      thanks: "Thank you! Your letter is in the postbox and will be shared after review. ✦",
      payload: { recipient: $("letter-to").value.trim() || "Christmas", message: $("letter-text").value.trim(), display_name: anon ? null : ($("letter-name").value.trim() || null), is_anonymous: anon },
    });
  });

  /* ---------------------------------------------------------------- */
  /* Page chrome: menu, scrolled header, reveal, 3D focus buttons      */
  /* ---------------------------------------------------------------- */
  const topbar = $("topbar"), menuBtn = $("menu-btn");
  const setMenu = (open) => { topbar.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); };
  menuBtn.addEventListener("click", () => setMenu(!topbar.classList.contains("open")));
  $("site-nav").addEventListener("click", () => setMenu(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
  const onScroll = () => topbar.classList.toggle("scrolled", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  document.querySelectorAll("[data-focus]").forEach((b) => b.addEventListener("click", () => {
    scrollTo("#home"); setTimeout(() => dispatchEvent(new CustomEvent("kafka:focus", { detail: b.dataset.focus })), reduceMotion ? 0 : 450);
  }));

  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
    revealEls.forEach((n) => io.observe(n));
  } else revealEls.forEach((n) => n.classList.add("in"));

  /* ---------------------------------------------------------------- */
  buildTreeSvg();
  loadAll();
  if (db) {
    db.channel("public-christmas-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "christmas_wishes" }, reloadSoon)
      .on("postgres_changes", { event: "*", schema: "public", table: "christmas_letters" }, reloadSoon)
      .subscribe();
  }
})();
