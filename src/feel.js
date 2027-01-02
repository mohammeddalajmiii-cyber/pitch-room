/* ===== How the app moves, as in Hamo's phone sample (Dec 28) =====
   - Swipe left or right on a main page to go to the next or previous place.
   - The phone's tab bar is Hamo's own file (Jan 2): a light that flows to the open place like water, follows your finger when
     you slide along the bar (let go on a place to open it), and leans toward the mouse. The open place's symbol bounces once.
   - Going from place to place, the old page slides out while the new one slides in from the side you're heading to.
     Opening something inside a place slides it in from the right.
   - The top bar turns to frosted glass once the page scrolls. */
const FEEL_TABS = ["me", "projects", "partners", "chat", "money"];
const feelPhone = () => matchMedia("(max-width:1023px)").matches;
const feelNav = () => document.querySelector("#app>.nav");
function feelTabs() { const n = feelNav(); return n ? [...n.querySelectorAll(".tab")].filter(b => FEEL_TABS.includes(b.dataset.view) && b.offsetParent !== null) : [] }
// the place a page belongs to, and whether it's that place's main page (only main pages swipe and slide sideways)
function feelRoot(hash) {
  const h = String(hash == null ? location.hash : hash).replace(/^#/, "");
  if (h === "" || h === "me" || h === "mine") return "me";
  if (h === "projects" || h === "current" || h === "projects-done") return "projects";
  if (h === "partners") return "partners";
  if (h === "chat") return "chat";
  if (h === "money") return "money";
  return null;
}
function feelPlaceOf(hash) {
  const r = feelRoot(hash); if (r) return r;
  const h = String(hash || "").replace(/^#/, "");
  if (/^(project-|part-|task-|plan-|build-|new-project)/.test(h)) return "projects";
  if (/^(dm-|pc-|chat-|ideas)/.test(h)) return "chat";
  if (/^money-/.test(h)) return "money";
  if (/^pg-/.test(h)) return "partners";
  return null;
}

/* ---- the lens: a small spring, so it overshoots a little and settles like the sample ---- */
const lens = { el: null, x: 0, w: 0, vx: 0, vw: 0, raf: 0, until: 0, placed: false };
function lensEnsure() {
  const n = feelNav(); if (!n) return null;
  if (!lens.el || !n.contains(lens.el)) { lens.el = document.createElement("i"); lens.el.className = "lens"; lens.el.setAttribute("aria-hidden", "true"); n.prepend(lens.el); lens.placed = false }
  return n;
}
function lensTarget() {
  const n = feelNav(); if (!n) return null;
  const b = [...n.querySelectorAll('.tab[aria-selected="true"]')].find(x => x.offsetParent);
  // on a computer the places stand in a column, so the lens moves up and down
  return b ? { x: b.offsetTop, w: b.offsetHeight, l: b.offsetLeft, ww: b.offsetWidth } : null;
}
function lensFrame() {
  lens.raf = 0;
  if (feelPhone() || !lensEnsure()) return;
  // where the lens goes is read once, just after a frame is drawn, when reading it costs nothing
  const now = performance.now();
  if (!lens.tc && !lens.placed) lens.tc = lensTarget();
  else if (!lens.tc && !lens.mq) lens.mq = setTimeout(() => { lens.mq = 0; if (feelPhone()) return; const v = lensTarget(); lens.tc = v; if (!v && lens.el) { lens.el.style.opacity = "0"; lens.placed = false } if (v && !lens.raf) lens.raf = requestAnimationFrame(lensFrame) }, 0);
  const t = lens.tc; if (!t) { if (!lens.mq) lens.el.style.opacity = "0"; return }
  lens.el.style.opacity = "1";
  if (!lens.placed) { lens.x = t.x; lens.w = t.w; lens.vx = lens.vw = 0; lens.placed = true }
  const k = 110, c = 12.5, dt = 1 / 60;
  for (let i = 0; i < 2; i++) {
    lens.vx += (k * (t.x - lens.x) - c * lens.vx) * dt / 2; lens.x += lens.vx * dt / 2;
    lens.vw += (k * (t.w - lens.w) - c * lens.vw) * dt / 2; lens.w += lens.vw * dt / 2;
  }
  const st = Math.min(.42, Math.abs(lens.vx) / 1900);
  lens.el.style.transform = `translate(${t.l}px,${lens.x.toFixed(2)}px) scale(${(1 - st * .22).toFixed(3)},${(1 + st).toFixed(3)})`; lens.el.style.height = Math.max(0, lens.w).toFixed(2) + "px"; lens.el.style.width = t.ww + "px";
  const moving = Math.abs(t.x - lens.x) > .3 || Math.abs(t.w - lens.w) > .3 || Math.abs(lens.vx) > .5 || Math.abs(lens.vw) > .5;
  if (moving || now < lens.until) lens.raf = requestAnimationFrame(lensFrame);
}
function lensKick(ms = 700) { if (feelPhone()) return; lens.tc = null; lens.until = Math.max(lens.until, performance.now() + ms); if (!lens.raf) lens.raf = requestAnimationFrame(lensFrame) }
let lensSel = null;

/* ---- the phone's tab bar ----
   The same spring as in Hamo's file, number for number. There it is worked out on every frame, and each frame lays the bar
   out again. In the app a tap also opens a page, and while a page is being built no script runs, so the light would stop
   and then jump. So for a tap the whole flow is worked out first and handed over as one finished movement, which the
   phone's graphics chip plays by itself. Sliding a finger still follows it frame by frame. */
const bar = { geo: null, x: 0, w: 0, vx: 0, vw: 0, lean: 0, run: null, off: null, tabRuns: [], drag: null, hover: null, raf: 0, last: 0, placed: false, settle: 0, go: 0 };
const barStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function barMeasure() { const n = feelNav(); bar.geo = n && feelPhone() && n.offsetWidth ? { w: n.clientWidth - 8, tabs: feelTabs() } : null; return bar.geo }
// the same sums as the stylesheet: 4 px at each end, the open tab 2.5 shares wide, the others one share and at least 44 px
function barPlaces(sel) {
  const g = bar.geo, n = g.tabs.length, one = Math.max(44, g.w / (n + 1.5)), open = g.w - one * (n - 1); let x = 4;
  return g.tabs.map(b => { const w = b === sel ? open : one, r = { c: x + w / 2, w }; x += w; return r });
}
// how far a tab has widened after t ms: the stylesheet's cubic-bezier(.2,.8,.2,1) over .45 s
function barGrow(t) {
  const p = Math.min(1, Math.max(0, t / 450)); if (p === 1) return 1;
  let u = p; for (let i = 0; i < 8; i++) { const v = 1 - u, f = 3 * v * v * u * .2 + 3 * v * u * u * .2 + u * u * u - p; u -= f / Math.max(.05, 3 * v * v * .2 + 3 * u * u * .8) }
  u = Math.min(1, Math.max(0, u)); const v = 1 - u; return 3 * v * v * u * .8 + 3 * v * u * u + u * u * u;
}
const barStretch = v => Math.min(34, Math.abs(v) * .045);
function barShape(x, w, vx, W) { const s = barStretch(vx); return `translateX(${(x - (w + s) / 2).toFixed(2)}px) scale(${((w + s) / W).toFixed(4)},${(1 - s * .006).toFixed(3)})` }
function barDraw() { const W = bar.W || 1; lens.el.style.transform = barShape(bar.x, bar.w, bar.vx, W) }
// where the light and each tab are at this moment, also in the middle of a movement
function barNow() {
  const a = bar.run; if (a) {
    const t = Math.min(a.f.length - 1, (a.an.currentTime || 0) / 1000 * 60), i = Math.floor(t), q = t - i, A = a.f[i], B = a.f[Math.min(i + 1, a.f.length - 1)];
    bar.x = A.x + (B.x - A.x) * q; bar.w = A.w + (B.w - A.w) * q; bar.vx = A.vx; bar.vw = A.vw;
  }
  const o = bar.off; return o ? o.d.map(d => d * (1 - barGrow(o.an.currentTime || 0))) : null;
}
// the other tabs slide to their new spots. Gives back how far each one starts from there
function barTabs(from, to) {
  const now = barNow(), old = barPlaces(from), nw = barPlaces(to), d = nw.map((p, i) => old[i].c + (now ? now[i] : 0) - p.c);
  for (const m of bar.tabRuns) m.cancel(); bar.tabRuns = []; bar.off = null;
  if (!barStill()) {
    bar.geo.tabs.forEach((b, i) => bar.tabRuns.push(b.animate([{ transform: `translateX(${d[i]}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.8,.2,1)" })));
    const off = bar.off = { d, an: bar.tabRuns[0] }; off.an.onfinish = () => { if (bar.off === off) { bar.off = null; bar.tabRuns = [] } };
  }
  return { d, nw };
}
function barStop() { barNow(); if (bar.run) { const a = bar.run; bar.run = null; a.an.onfinish = null; barDraw(); a.an.cancel() } }
function barPut(sel) {   // straight to its place, with no movement
  const i = bar.geo.tabs.indexOf(sel), p = barPlaces(sel)[i];
  if (bar.run) { bar.run.an.onfinish = null; bar.run.an.cancel(); bar.run = null }
  bar.x = p.c; bar.w = bar.W = p.w - 4; bar.vx = bar.vw = 0; bar.placed = true;
  lens.el.style.width = bar.W + "px"; lens.el.style.opacity = "1"; barDraw();
}
function barFlow(from, to) {
  const g = bar.geo, i = g.tabs.indexOf(to); if (i < 0) return;
  const kept = from === to, { d, nw } = kept ? { d: barNow() || g.tabs.map(() => 0), nw: barPlaces(to) } : barTabs(from, to), t0 = kept && bar.off ? bar.off.an.currentTime || 0 : 0;
  barStop(); cancelAnimationFrame(bar.raf); bar.raf = 0;
  if (barStill()) { barPut(to); return }
  const one = barPlaces(null)[0].w, open = nw[i].w, W = bar.W, f = [], h = 1 / 120; let { x, w, vx, vw } = bar;
  const at0 = kept && bar.off ? barGrow(t0) : 0;
  for (let s = 0; s < 240; s++) {   // two seconds at most; it settles in about one
    if (s % 2 === 0) f.push({ x, w, vx, vw });
    const e = kept && !bar.off ? 1 : barGrow(t0 + s * h * 1000), tx = nw[i].c + (kept ? d[i] * (1 - e) / Math.max(.001, 1 - at0) : d[i] * (1 - e)), tw = (kept && !bar.off ? open : one + (open - one) * e) - 4;
    vx += (110 * (tx - x) - 12.5 * vx) * h; x += vx * h; vw += (130 * (tw - w) - 14 * vw) * h; w += vw * h;
    if (e === 1 && s % 2 && Math.abs(tx - x) < .3 && Math.abs(vx) < .3 && Math.abs(tw - w) < .3 && Math.abs(vw) < .3) break;
  }
  f.push({ x: nw[i].c, w: open - 4, vx: 0, vw: 0 });
  const an = lens.el.animate(f.map(k => ({ transform: barShape(k.x, k.w, k.vx, W) })), { duration: (f.length - 1) * 1000 / 60, fill: "forwards" }), run = bar.run = { an, f };
  an.onfinish = () => { if (bar.run !== run) return; bar.run = null; barPut(to); an.cancel(); barSettle() };
}
function barBounce(b) {
  const ic = b && b.querySelector(".ico"); if (!ic || barStill()) return;
  ic.animate([{ transform: "scale(1.06)" }, { transform: "scale(1.28) translateY(-3px)" }, { transform: "scale(.98)" }, { transform: "scale(1.06)" }], { duration: 620, easing: "cubic-bezier(.34,1.45,.5,1)" });
}
function barMark(b) { for (const x of document.querySelectorAll("#app .tab")) { const v = String(x === b); if (x.getAttribute("aria-selected") !== v) x.setAttribute("aria-selected", v) } }
// once nothing moves: check the spot (a tab can appear or go, and the screen can turn)
function barSettle() {
  clearTimeout(bar.settle); bar.settle = setTimeout(() => {
    if (!feelPhone() || !lensEnsure() || bar.run || bar.off || bar.drag || bar.raf) return;
    const sel = lensSel; if (!barMeasure() || !sel || !bar.geo.tabs.includes(sel)) { bar.placed = false; if (lens.el) lens.el.style.opacity = "0"; return }
    barPut(sel);
  }, 250);
}
function barSync() {
  const sel = feelNav().querySelector('.tab[aria-selected="true"]');
  if (bar.drag && bar.drag.on) { if (sel !== lensSel) barMark(lensSel); return }   // the finger decides until it lifts
  const was = lensSel; if (sel === was) { barSettle(); return }
  lensSel = sel;
  if (!bar.geo || !bar.placed || !was || !sel || !bar.geo.tabs.includes(was) || !bar.geo.tabs.includes(sel)) { barSettle(); return }
  barFlow(was, sel); barBounce(sel);
}
// a finger sliding, or a mouse leaning it: the spring follows frame by frame
function barFrame(now) {
  bar.raf = 0; const d = bar.drag && bar.drag.on ? bar.drag : null, i = bar.geo ? bar.geo.tabs.indexOf(lensSel) : -1; if (i < 0) return;
  const dt = Math.min(.032, (now - bar.last) / 1000 || .016); bar.last = now;
  const p = barPlaces(lensSel)[i], off = barNow(), c = p.c + (off ? off[i] : 0);
  const tx = d ? Math.max(24, Math.min(bar.geo.w + 8 - 24, d.fx)) : c + (bar.hover === null ? 0 : Math.max(-9, Math.min(9, (bar.hover - c) * .14))), tw = d ? Math.max(46, (p.w - 4) * .82) : p.w - 4, k = d ? 220 : 110, cd = d ? 22 : 12.5;
  bar.vx += (k * (tx - bar.x) - cd * bar.vx) * dt; bar.x += bar.vx * dt; bar.vw += (130 * (tw - bar.w) - 14 * bar.vw) * dt; bar.w += bar.vw * dt; barDraw();
  if (d || Math.abs(tx - bar.x) > .3 || Math.abs(bar.vx) > .3 || Math.abs(tw - bar.w) > .3 || Math.abs(bar.vw) > .3) bar.raf = requestAnimationFrame(barFrame);
  else { bar.x = tx; bar.w = tw; bar.vx = bar.vw = 0; barDraw() }
}
function barKick() { barStop(); if (!bar.raf) { bar.last = performance.now(); bar.raf = requestAnimationFrame(barFrame) } }

// called after every page change: the light goes to the open place
function lensSync() {
  if (!lensEnsure()) return;
  const ph = feelPhone();
  if (lens.v !== !ph) {   // the window went from phone to computer width, or back
    lens.v = !ph; lens.placed = bar.placed = false; lens.tc = null; lens.el.style.cssText = ""; lensSel = null; cancelAnimationFrame(bar.raf); bar.raf = 0; bar.drag = null;
    if (bar.run) { bar.run.an.onfinish = null; bar.run.an.cancel(); bar.run = null } for (const m of bar.tabRuns) m.cancel(); bar.tabRuns = []; bar.off = null;
  }
  if (ph) { barSync(); return }
  lensSel = feelNav().querySelector('.tab[aria-selected="true"]'); lens.tc = null;
  if (!lens.raf) lens.raf = requestAnimationFrame(lensFrame);
}
addEventListener("resize", () => { lens.tc = null; lensSync(); if (feelPhone()) { bar.geo = null; barSettle() } else { lens.placed = false; lensKick() } });

/* ---- tapping the bar, and sliding along it ---- */
let lensSwallow = false, lensTapped = 0;
function lensTabAt(x) {
  let best = null, bd = 1e9;
  for (const b of feelTabs()) { const r = b.getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)); if (d < bd) { bd = d; best = b } }
  return best;
}
// the bar moves first, on the very next frame; the page opens right behind it
function barOpen(b) {
  lensTapped = performance.now(); barMark(b); lensSync();
  clearTimeout(bar.go); let gone = false; const go = () => { if (!gone) { gone = true; clearTimeout(bar.go); b.click() } };
  const mine = bar.go = setTimeout(go, 90); requestAnimationFrame(() => setTimeout(() => { if (bar.go === mine) go() }, 0));
}
function feelNavSetup() {
  const n = feelNav(); if (!n || n.dataset.feel) return; n.dataset.feel = "1";
  lensEnsure();
  const inBar = e => e.clientX - n.getBoundingClientRect().left;
  n.addEventListener("pointerdown", e => {
    if (!feelPhone() || e.button > 0 || !e.isPrimary) return;
    const t = (e.target.closest && e.target.closest(".tab")) || lensTabAt(e.clientX); if (!t) return;
    bar.drag = { id: e.pointerId, x0: e.clientX, fx: inBar(e), on: false, start: t, was: lensSel };
  });
  n.addEventListener("pointermove", e => {
    const d = bar.drag;
    if (!d) {   // a mouse: the light leans a little toward it
      if (e.pointerType === "mouse" && feelPhone() && bar.placed) { bar.hover = inBar(e); const t = lensTabAt(e.clientX); for (const b of feelTabs()) b.classList.toggle("hov", b === t); if (!bar.run) barKick() }
      return;
    }
    if (d.id !== e.pointerId) return;
    if (!d.on && Math.abs(e.clientX - d.x0) > 5 && bar.placed && bar.geo) { d.on = true; try { n.setPointerCapture(e.pointerId) } catch { } barKick() }
    if (!d.on) return;
    d.fx = inBar(e);
    const t = lensTabAt(e.clientX); if (t && t !== lensSel && bar.geo.tabs.includes(t)) { const was = lensSel; lensSel = t; barMark(t); if (bar.geo.tabs.includes(was)) barTabs(was, t) }
  });
  const end = e => {
    const d = bar.drag; if (!d || (e.pointerId != null && d.id !== e.pointerId)) return;
    bar.drag = null;
    if (d.on) {
      lensSwallow = true; setTimeout(() => { lensSwallow = false }, 350);
      const t = e.type === "pointerup" ? lensSel : d.was, was = lensSel; if (!t) return;
      lensSel = t; barMark(t); barFlow(was, t); barBounce(t);
      if (e.type === "pointerup") barOpen(t);
    } else if (e.type === "pointerup" && e.pointerType === "touch") {
      // a tap opens the tab the finger touched, the moment it lifts. The tabs slide after a tap, and a browser can drop or
      // misplace the click of a quick second tap on something that's moving
      barOpen(d.start);
    }
  };
  n.addEventListener("pointerup", end); n.addEventListener("pointercancel", end);
  n.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse" || bar.hover === null) return; bar.hover = null; for (const b of feelTabs()) b.classList.remove("hov"); if (!bar.drag && !bar.run && bar.placed && feelPhone()) barKick() });
  n.addEventListener("click", e => {
    if (!e.isTrusted) return;   // our own, from barOpen
    if (lensSwallow) { e.stopPropagation(); e.preventDefault(); lensSwallow = false; return }   // a slide mustn't also count as a tap
    if (e.detail && performance.now() - lensTapped < 600) { e.stopPropagation(); e.preventDefault() }   // already opened when the finger lifted
  }, true);
  for (const b of n.querySelectorAll(".tab")) b.addEventListener("click", () => { if (b.dataset.view) feelNextDir = feelDirTo(b.dataset.view) }, true);
}
function feelDirTo(view) {
  const tabs = feelTabs().map(b => b.dataset.view), from = tabs.indexOf(feelPlaceOf(location.hash) || "me"), to = tabs.indexOf(view);
  return from < 0 || to < 0 || from === to ? 0 : to > from ? 1 : -1;
}

/* ---- swipe between places ---- */
let feelSw = null, feelNextDir = 0;
function feelOverlayOpen() {
  return !!document.querySelector("#simple-sheet, .add-wrap:not([hidden]), #alerts:not([hidden]), #search:not([hidden]), #more:not([hidden]), #asst:not([hidden]), #lightbox:not([hidden]), dialog[open], .bs-sheet:not([hidden])");
}
function feelSwipeOk(t) {
  if (!feelPhone() || !feelRoot(location.hash) || feelOverlayOpen()) return false;
  for (let n = t; n && n !== document.body; n = n.parentElement) {
    if (n.matches && n.matches("input, textarea, select, [contenteditable], #app>.nav, .nc-compose, .nc-bar")) return false;
    if (n.scrollWidth > n.clientWidth + 2) { const ox = getComputedStyle(n).overflowX; if (ox === "auto" || ox === "scroll") return false }
  }
  return true;
}
document.addEventListener("touchstart", e => {
  if (e.touches.length !== 1 || !feelSwipeOk(e.target)) { feelSw = null; return }
  const t = e.touches[0]; feelSw = { x: t.clientX, y: t.clientY, t: Date.now() };
}, { passive: true });
document.addEventListener("touchend", e => {
  const s = feelSw; feelSw = null; if (!s) return;
  const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
  if (Date.now() - s.t > 800 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
  feelGo(dx < 0 ? 1 : -1);
}, { passive: true });
document.addEventListener("touchcancel", () => { feelSw = null }, { passive: true });
function feelGo(dir) {
  const tabs = feelTabs(), cur = tabs.findIndex(b => b.dataset.view === feelRoot(location.hash)), nx = tabs[cur + dir];
  if (cur < 0) return;
  if (!nx) {   // the end of the row: the page leans a little and comes back
    const v = feelView(); if (v && v.animate) v.animate([{ transform: "none" }, { transform: `translateX(${-dir * 18}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.3,.7,.3,1)" });
    return;
  }
  feelNextDir = dir; location.hash = nx.dataset.view;
}

/* ---- pages that slide ---- */
const feelView = () => document.querySelector('#app > section[id^="view-"]:not([hidden])');
// called by the page change just before the new page is drawn: keeps a picture of the old page to slide away
function prFlowBefore(prevHash, nextHash) {
  const dir = feelNextDir; feelNextDir = 0;
  const a = feelRoot(prevHash), b = feelRoot(nextHash);
  const v = feelView();
  if (!v) return null;
  if (a && b && a !== b) {
    const d = dir || (FEEL_TABS.indexOf(b) > FEEL_TABS.indexOf(a) ? 1 : -1);
    // no copy of the old page: copying a whole page cost a phone 60 to 130 ms on every switch
    return { kind: "side", dir: d, g: null };
  }
  // into something inside a place slides in from the right; back to a main page from the left
  return { kind: "in", dir: b && !a ? -1 : 1 };
}
function prFlowAfter(f) {
  if (!f) return;
  const v = feelView(); if (!v || !v.animate) { if (f.g) f.g.remove(); return }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ease = "cubic-bezier(.25,1,.35,1)";
  // a computer, as in the laptop sample: the new page rises 14 px into place and fades in (down the list it comes from below, back up from above)
  if (matchMedia("(min-width: 1024px)").matches) { v.animate([{ transform: `translateY(${f.dir < 0 ? -14 : 14}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" }); return }
  if (f.kind === "side") {
    v.animate([{ transform: `translateX(${f.dir * 18}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: ease });
  } else {
    v.animate([{ transform: `translateX(${f.dir * 26}px)`, opacity: .6 }, { transform: "none", opacity: 1 }], { duration: 340, easing: "cubic-bezier(.2,.9,.3,1)" });
  }
  lensSync();
}

/* ---- the top bar turns to frosted glass once the page scrolls ---- */
let feelScrolled = false;
addEventListener("scroll", () => { const s = scrollY > 6; if (s !== feelScrolled) { feelScrolled = s; document.documentElement.classList.toggle("scrolled", s) } }, { passive: true });

/* ---- sheets: drag the handle down to close ---- */
document.addEventListener("pointerdown", e => {
  const g = e.target.closest && e.target.closest(".add-grab, .add-head"); if (!g) return;
  const panel = g.closest(".add-panel"); if (!panel || !feelPhone()) return;
  const y0 = e.clientY; let dy = 0;
  const mv = ev => { dy = Math.max(0, ev.clientY - y0); panel.style.transform = `translateY(${dy}px)`; panel.style.transition = "none" };
  const up = () => {
    removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    panel.style.transition = "transform .26s cubic-bezier(.2,.8,.2,1)";
    if (dy > 90) { const x = panel.closest(".add-wrap") && panel.closest(".add-wrap").querySelector(".add-scrim"); panel.style.transform = "translateY(100%)"; setTimeout(() => { if (x) x.click(); panel.style.transform = "" }, 200) }
    else panel.style.transform = "";
  };
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
});

function feelStart() { feelNavSetup(); lensSync(); setTimeout(lensSync, 1500) }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", feelStart); else feelStart();
new MutationObserver(() => lensSync()).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
