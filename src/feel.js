/* ===== How the app moves, as in Hamo's phone sample (Dec 28) =====
   - Swipe left or right on a main page to go to the next or previous place.
   - The tab bar has a glass lens that springs to the open place, follows your finger when you drag along the bar
     (let go on a place to open it) and follows the mouse on a computer. The open place's symbol gives a small bounce.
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
const lens = { el: null, x: 0, w: 0, vx: 0, vw: 0, raf: 0, until: 0, slideEnd: 0, drag: null, hover: null, placed: false };
function lensEnsure() {
  const n = feelNav(); if (!n) return null;
  if (!lens.el || !n.contains(lens.el)) { lens.el = document.createElement("i"); lens.el.className = "lens"; lens.el.setAttribute("aria-hidden", "true"); n.prepend(lens.el); lens.placed = false }
  return n;
}
function lensTarget() {
  const n = feelNav(); if (!n) return null;
  if (lens.drag && lens.drag.on) return { x: lens.drag.x, w: lens.drag.w };
  const V = !feelPhone(), b = (V ? null : lens.hover) || [...n.querySelectorAll('.tab[aria-selected="true"]')].find(x => x.offsetParent);
  if (!b || b.offsetParent === null) return null;
  // on a computer the places stand in a column, so the lens moves up and down instead
  if (V) return { x: b.offsetTop, w: b.offsetHeight, l: b.offsetLeft, ww: b.offsetWidth };
  const r = b.getBoundingClientRect(), nr = n.getBoundingClientRect();
  return { x: r.left - nr.left, w: r.width };
}
function lensFrame() {
  lens.raf = 0;
  if (!lensEnsure()) return;
  // measure where the lens goes once, not on every frame: each measure made the browser lay the page out again
  // on a phone the open tab widens for .45s, so its spot is read again, but at most every 90 ms: reading it every frame made the
  // browser lay the whole page out again each frame while it was still busy drawing the new page
  // the spot is read just after the frame is drawn (a timeout from here runs then), when reading it costs nothing; reading it
  // inside the frame made the browser lay the whole page out an extra time while the new page was opening
  const now = performance.now();
  if ((lens.drag && lens.drag.on) || (!lens.tc && !lens.placed)) { lens.tc = lensTarget(); lens.tcAt = now }
  else if ((!lens.tc || (feelPhone() && now - (lens.tcAt || 0) > 90)) && !lens.mq) lens.mq = setTimeout(() => { lens.mq = 0; const v = lensTarget(); lens.tc = v; if (!v && lens.el) { lens.el.style.opacity = "0"; lens.placed = false } lens.tcAt = performance.now(); if (v && !lens.raf) lens.raf = requestAnimationFrame(lensFrame) }, 0);
  const t = lens.tc; if (!t) { if (!lens.mq) lens.el.style.opacity = "0"; return }
  const V = !feelPhone(); if (lens.v !== V) { lens.v = V; lens.placed = false; lens.el.style.cssText = "" }
  lens.el.style.opacity = "1";
  if (!lens.placed) { lens.x = t.x; lens.w = t.w; lens.vx = lens.vw = 0; lens.placed = true; setTimeout(lensMeasure, 0) }
  // stiffness and damping chosen to overshoot a touch (the sample's cubic-bezier(.34,1.45,.5,1) feel)
  const k = V ? 110 : 330, c = V ? 12.5 : 23, dt = 1 / 60;
  for (let i = 0; i < 2; i++) {
    lens.vx += (k * (t.x - lens.x) - c * lens.vx) * dt / 2; lens.x += lens.vx * dt / 2;
    lens.vw += (k * (t.w - lens.w) - c * lens.vw) * dt / 2; lens.w += lens.vw * dt / 2;
  }
  if (lens.drag && lens.drag.on) { lens.x = t.x; lens.w += (t.w - lens.w) * .35 }
  if (V) { const st = Math.min(.42, Math.abs(lens.vx) / 1900); lens.el.style.transform = `translate(${t.l}px,${lens.x.toFixed(2)}px) scale(${(1 - st * .22).toFixed(3)},${(1 + st).toFixed(3)})`; lens.el.style.height = Math.max(0, lens.w).toFixed(2) + "px"; lens.el.style.width = t.ww + "px" }
  else { lens.el.style.transform = `translateX(${lens.x.toFixed(2)}px)`; lens.el.style.width = Math.max(0, lens.w).toFixed(2) + "px" }
  const moving = Math.abs(t.x - lens.x) > .3 || Math.abs(t.w - lens.w) > .3 || Math.abs(lens.vx) > .5 || Math.abs(lens.vw) > .5;
  // the open tab widens over .45s, so the target moves too: keep following for a moment after it settles
  if (moving || performance.now() < lens.until || (lens.drag && lens.drag.on)) lens.raf = requestAnimationFrame(lensFrame);
}
addEventListener("resize", () => { lens.tc = null; lensGeo = null; setTimeout(lensMeasure, 200) });
function lensKick(ms = 700) { lens.tc = null; lens.until = Math.max(lens.until, performance.now() + ms); if (!lens.raf) lens.raf = requestAnimationFrame(lensFrame) }
let lensSel = null;
/* A tap on a phone's tab bar: where everything ends up is worked out once, then the lens and the tabs slide there as plain
   moves the phone's graphics chip does alone. Moving them from script made the browser lay out and paint the page again on
   each of the 40 frames after a tap, just while the new page was opening. Dragging still follows the finger by script. */
let lensGeo = null;   // { w, tabs }: the bar's inner width and its tabs, read when nothing is moving
function lensMeasure() { const n = feelNav(); lensGeo = n && feelPhone() && n.offsetWidth ? { w: n.clientWidth - 8, tabs: feelTabs() } : null }
// the same sums as the stylesheet: 4 px at each end, the open tab 2.5 shares wide, the others one share and at least 44 px
function lensPlaces(sel) {
  const n = lensGeo.tabs.length, one = Math.max(44, lensGeo.w / (n + 1.5)), open = lensGeo.w - one * (n - 1); let x = 4;
  return lensGeo.tabs.map(b => { const w = b === sel ? open : one, r = { x, w }; x += w; return r });
}
function lensSlide(from, to) {
  if (!lensGeo || !lens.placed || !lens.el || !lens.el.animate || !feelPhone() || (lens.drag && lens.drag.on)) return false;
  const a = lensGeo.tabs.indexOf(from), b = lensGeo.tabs.indexOf(to); if (a < 0 || b < 0) return false;
  const old = lensPlaces(from), now = lensPlaces(to), t = now[b], still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // tapped again while still moving: carry on from where the lens is
  const x0 = performance.now() < lens.slideEnd ? new DOMMatrix(getComputedStyle(lens.el).transform).m41 : lens.x;
  cancelAnimationFrame(lens.raf); lens.raf = 0; clearTimeout(lens.mq); lens.mq = 0; lens.until = 0;
  Object.assign(lens, { x: t.x, w: t.w, vx: 0, vw: 0, tc: t, tcAt: performance.now(), slideEnd: still ? 0 : performance.now() + 480 });
  lens.el.style.opacity = "1"; lens.el.style.transform = `translateX(${t.x.toFixed(2)}px)`; lens.el.style.width = t.w.toFixed(2) + "px";
  for (const m of lens.slides || []) m.cancel(); lens.slides = [];
  if (still) return true;
  lens.slides.push(lens.el.animate([{ transform: `translateX(${x0}px)` }, { transform: `translateX(${t.x}px)` }], { duration: 460, easing: "cubic-bezier(.34,1.35,.5,1)" }));
  lensGeo.tabs.forEach((el, i) => { const d = old[i].x + old[i].w / 2 - now[i].x - now[i].w / 2; if (Math.abs(d) > .5) lens.slides.push(el.animate([{ transform: `translateX(${d}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" })) });
  clearTimeout(lens.slideT); lens.slideT = setTimeout(() => { lensMeasure(); lensSync() }, 520);   // settled: check the spot once
  return true;
}
// called after every page change: the lens goes to the open place, and its symbol bounces once
function lensSync() {
  const n = feelNav(); if (!n) return;
  const sel = n.querySelector('.tab[aria-selected="true"]');
  const changed = sel !== lensSel, was = lensSel;
  if (!changed && performance.now() < lens.slideEnd) return;   // already on its way there
  if (changed) {
    // restart the bounce without asking the browser to lay the page out first (that forced layout cost 20 to 100 ms per switch)
    if (lensSel && sel && lens.placed) { const ic = sel.querySelector(".ico"); if (ic) { ic.classList.remove("bump"); requestAnimationFrame(() => ic.classList.add("bump")) } }
    lensSel = sel;
    if (was && sel && lensSlide(was, sel)) return;
  }
  lens.tc = null;
  // follow the widening tab for a moment only when the place changed on a phone; any other redraw checks the spot once and stops
  // (every redraw used to keep the lens drawing for 0.7 s, so the page never sat still)
  if (changed && feelPhone()) lens.until = Math.max(lens.until, performance.now() + 700);
  if (!lens.raf) lens.raf = requestAnimationFrame(lensFrame);
}

/* ---- dragging along the bar, rings where you tap, the mouse hovering ---- */
let lensSwallow = false, lensTapped = 0;
function lensTabAt(x) {
  let best = null, bd = 1e9;
  for (const b of feelTabs()) { const r = b.getBoundingClientRect(), d = Math.abs(x - (r.left + r.width / 2)); if (d < bd) { bd = d; best = b } }
  return best;
}
function feelRings(n, x, y) {
  const nr = n.getBoundingClientRect();
  for (const [cls, delay] of [["", 0], ["r2", 90], ["r3", 180]]) {
    const r = document.createElement("i"); r.className = "wring " + cls; r.style.left = (x - nr.left) + "px"; r.style.top = (y - nr.top) + "px"; r.style.animationDelay = delay + "ms";
    n.appendChild(r); setTimeout(() => r.remove(), 1100 + delay);
  }
}
function feelNavSetup() {
  const n = feelNav(); if (!n || n.dataset.feel) return; n.dataset.feel = "1";
  lensEnsure();
  n.addEventListener("pointerdown", e => {
    if (!feelPhone() || e.button > 0) return;
    const t = lensTabAt(e.clientX); if (!t) return;
    const r = t.getBoundingClientRect(), nr = n.getBoundingClientRect();
    lens.drag = { id: e.pointerId, x0: e.clientX, on: false, x: r.left - nr.left, w: r.width, start: (e.target.closest && e.target.closest(".tab")) || t };
    feelRings(n, e.clientX, e.clientY);
  });
  n.addEventListener("pointermove", e => {
    const d = lens.drag;
    if (!d) {   // the mouse on a computer-sized window narrower than the side bar layout: the lens follows it
      if (e.pointerType === "mouse" && feelPhone()) { const t = lensTabAt(e.clientX); if (t !== lens.hover) { if (lens.hover) lens.hover.classList.remove("hov"); lens.hover = t; if (t) t.classList.add("hov"); lensKick(400) } }
      return;
    }
    if (d.id !== e.pointerId) return;
    if (!d.on && Math.abs(e.clientX - d.x0) > 8) { d.on = true; for (const m of lens.slides || []) m.finish(); lens.slideEnd = 0; try { n.setPointerCapture(e.pointerId) } catch { } if (lens.el) lens.el.classList.add("held") }
    if (!d.on) return;
    const nr = n.getBoundingClientRect(), t = lensTabAt(e.clientX);
    if (t) { d.w = t.getBoundingClientRect().width }
    d.x = Math.min(Math.max(e.clientX - nr.left - d.w / 2, 4), nr.width - d.w - 4);
    for (const b of feelTabs()) b.classList.toggle("hov", b === t);
    lensKick(200);
  });
  const end = e => {
    const d = lens.drag; if (!d || (e.pointerId != null && d.id !== e.pointerId)) return;
    lens.drag = null; if (lens.el) lens.el.classList.remove("held");
    for (const b of feelTabs()) b.classList.remove("hov");
    if (d.on) {
      lensSwallow = true; setTimeout(() => { lensSwallow = false }, 350);
      const t = lensTabAt(e.clientX);
      if (t && t.getAttribute("aria-selected") !== "true") { feelNextDir = feelDirTo(t.dataset.view); location.hash = t.dataset.view }
      lensKick();
    } else if (e.type === "pointerup" && e.pointerType === "touch") {
      // a tap opens the tab the finger touched, the moment it lifts. The tabs slide after a tap, and a browser can drop or
      // misplace the click of a quick second tap on something that's moving
      lensTapped = performance.now(); d.start.click();
    }
  };
  n.addEventListener("pointerup", end); n.addEventListener("pointercancel", end);
  n.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !lens.drag && lens.hover) { lens.hover.classList.remove("hov"); lens.hover = null; lensKick(400) } });
  // a drag that ends on a tab mustn't also count as a tap on the tab it started on
  n.addEventListener("click", e => { if (lensSwallow) { e.stopPropagation(); e.preventDefault(); lensSwallow = false; return }
    if (e.isTrusted && e.detail && performance.now() - lensTapped < 600) { e.stopPropagation(); e.preventDefault() }   // already opened when the finger lifted
  }, true);
  for (const b of n.querySelectorAll(".tab")) b.addEventListener("click", () => { if (b.dataset.view) feelNextDir = feelDirTo(b.dataset.view) }, true);
  addEventListener("resize", () => { lens.placed = false; lensKick() });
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

function feelStart() { feelNavSetup(); lensSync(); setTimeout(lensMeasure, 1500) }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", feelStart); else feelStart();
new MutationObserver(() => lensSync()).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
