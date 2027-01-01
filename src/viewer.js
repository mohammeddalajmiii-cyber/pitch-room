/* The viewer: photos, videos, PDFs and text files, opened on a calm black screen like WhatsApp and Instagram.
   A photo grows out of its place in the chat and goes back into it. Swipe or use the arrows for the next one, pinch or
   double-tap to zoom, drag down to close. Documents show as real pages with a page counter and zoom. */
const VW_IC = {
  close: '<path d="M6 6l12 12M18 6 6 18"/>', save: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>', prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>',
  plus: '<path d="M12 6v12M6 12h12"/>', minus: '<path d="M6 12h12"/>', zoom: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8.5v5M8.500 11h5"/>', open: '<path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5"/>', sound: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>'
};
const vwBtn = (ic, label, onclick, cls) => { const b = el("button", { type: "button", class: "vw-b" + (cls ? " " + cls : ""), "aria-label": label, title: label, onclick: e => { e.stopPropagation(); onclick(e) } }); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${VW_IC[ic]}</svg>`; return b };
const vwCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function vwWhen(at) {
  if (!at) return "";
  const d = new Date(at), days = Math.round((dayStart() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5), time = dtf({ hour: "numeric", minute: "2-digit" }).format(d);
  return (days === 0 ? "Today" : days === 1 ? "Yesterday" : dtf({ day: "numeric", month: "short" }).format(d)) + ", " + time;
}
let vwClose = null;   // closes whatever is open now

/* the shell everything opens in: the bar, the middle, and what goes under it */
function vwShell({ av: face, title, sub, tools }) {
  if (vwClose) vwClose(true);
  const lb = $("#lightbox"), body = el("div", { class: "lb-body" }), foot = el("div", { class: "vw-foot" }), subEl = el("small", {}, sub || ""), titleEl = el("b", { dir: "auto" }, title), faceEl = el("span", { class: "vw-face" }, face || null);
  const back = document.activeElement;
  let done = false;
  const s = { lb, body, foot, closing: null, keys: null,
    head(a, t, b) { faceEl.replaceChildren(...(a ? [a] : [])); faceEl.hidden = !a; titleEl.textContent = t; subEl.textContent = b || ""; subEl.hidden = !b },
    swap(n) { s.body.replaceWith(n); s.body = n },
    close(now) {
      if (done) return; done = true; if (vwClose === s.close) vwClose = null;
      document.removeEventListener("keydown", key, true);
      const end = () => { if (vwClose) return; lb.hidden = true; lb.className = "lightbox"; lb.style.opacity = ""; lb.replaceChildren() };
      if (now === true) { lb.replaceChildren(); return end() }
      try { if (back && back.isConnected) back.focus({ preventScroll: true }) } catch { }
      if (vwCalm()) return end();
      lb.classList.add("out"); if (s.closing) s.closing(); setTimeout(end, 200);
    } };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); s.close() } else if (s.keys) s.keys(e) };
  document.addEventListener("keydown", key, true);
  s.head(face, title, sub);
  lb.className = "lightbox"; lb.style.opacity = ""; lb.hidden = false; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", title);
  const x = vwBtn("close", "Close", () => s.close(), "lb-x");
  lb.replaceChildren(el("div", { class: "vw-bar" }, x, faceEl, el("span", { class: "vw-t" }, titleEl, subEl), ...tools.filter(Boolean)), body, foot);
  lb.onclick = null; vwClose = s.close; lb.tabIndex = -1; lb.focus({ preventScroll: true });
  return s;
}

/* f: the file. o.m: the message it came with. o.node: what was tapped, so it can open from there */
function openViewer(f, o = {}) {
  // every photo and video on the same page of chat, oldest first, to move through
  const box = o.node && o.node.closest("#chatlog,.chatlog,.nc-grid3");
  let list = box ? [...box.querySelectorAll(".att-img,.ph")].filter(n => n._f).map(n => ({ f: n._f, m: n._m, node: n })) : [];
  if (box && box.classList.contains("nc-grid3")) list.reverse();
  let i = list.findIndex(x => x.f.id === f.id); if (i < 0) { list = [{ f, m: o.m, node: o.node }]; i = 0 }
  const look = x => { const f = x.f, m = x.m, who = m && (m.by === me ? "You" : m.name || chatName(m.by)), doc = !isPic(f) && !/^video\//.test(f.type) || isPdf(f);
    return { doc, av: m ? (m.photo ? postAv(m.photo) : chatAv(m.by)) : null, title: doc || !who ? f.name : who, sub: doc || !who ? [who, m && vwWhen(m.at), fmtSize(f.size || 0)].filter(Boolean).join(" · ") : vwWhen(m.at) } };
  const first = look(list[i]), many = list.length > 1;
  const zoomB = vwBtn("zoom", "Zoom", () => s.body.dispatchEvent(new Event("lb-zoom")), "vw-zoom");
  const s = vwShell({ av: first.doc ? null : first.av, title: first.title, sub: first.sub, tools: [zoomB, vwBtn("save", "Download", () => downloadFile(list[i].f))] }), { lb } = s;
  const strip = many ? el("div", { class: "vw-strip" }, list.map((x, n) => el("button", { type: "button", "aria-label": `Photo ${n + 1} of ${list.length}`, onclick: () => show(n) }, localPics[x.f.id] || x.f.thumb ? el("img", { src: localPics[x.f.id] || x.f.thumb, alt: "", draggable: false }) : nIc("image")))) : null;
  const prev = many ? vwBtn("prev", "Previous", () => go(-1), "vw-nav prev") : null, next = many ? vwBtn("next", "Next", () => go(1), "vw-nav next") : null;
  if (many) lb.append(prev, next);
  const go = d => { const n = i + d; if (n < 0 || n >= list.length) return false; show(n, d); return true };
  s.keys = e => { if (e.key === "ArrowLeft") { if (go(-1)) e.preventDefault() } else if (e.key === "ArrowRight" && go(1)) e.preventDefault() };
  // going back into the chat: the photo shrinks to where it came from, when that place is still on screen
  s.closing = () => {
    const im = s.body.querySelector("img"), n = list[i].node; if (!im || !n || !n.isConnected) return;
    const a = im.getBoundingClientRect(), b = n.getBoundingClientRect(); if (!a.width || !b.width || b.bottom < 0 || b.top > innerHeight) return;
    im.style.transition = "transform .2s cubic-bezier(.3,0,.2,1),opacity .2s"; im.style.transform += ` `;
    const k = Math.max(b.width / a.width, b.height / a.height), was = new DOMMatrix(getComputedStyle(im).transform);
    im.style.transform = `translate(${was.e + b.x + b.width / 2 - a.x - a.width / 2}px,${was.f + b.y + b.height / 2 - a.y - a.height / 2}px) scale(${was.a * k})`; im.style.opacity = ".2";
  };
  async function show(n, dir) {
    i = n; const x = list[n], f = x.f, L = look(x), pic = isPic(f) && !isPdf(f);
    s.head(L.doc ? null : L.av, L.title, L.sub);
    const small = localPics[f.id] || f.thumb, body = el("div", { class: "lb-body" }, pic && small ? el("img", { src: small, alt: f.name, draggable: false, width: f.w || null, height: f.h || null }) : waitRing("Opening"));
    s.swap(body); lb.classList.toggle("is-pic", pic); lb.classList.toggle("is-doc", L.doc); zoomB.hidden = !pic;
    s.foot.replaceChildren(...[x.m && x.m.text && !L.doc ? el("p", { class: "vw-cap", dir: "auto" }, x.m.text) : null, strip].filter(Boolean));
    if (many) { prev.disabled = !n; next.disabled = n === list.length - 1; [...strip.children].forEach((b, k) => b.setAttribute("aria-current", String(k === n))); const c = strip.children[n]; strip.scrollTo({ left: c.offsetLeft - strip.clientWidth / 2 + c.offsetWidth / 2, behavior: dir && !vwCalm() ? "smooth" : "auto" }) }
    if (pic) { enableZoom(body, lb, s.close, go); const im = body.querySelector("img");
      if (im && !vwCalm()) {
        if (dir) im.animate([{ transform: `translateX(${dir * 46}px)`, opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 200, easing: "cubic-bezier(.2,.8,.2,1)" });
        else if (dir == null && x.node && x.node.isConnected) requestAnimationFrame(() => { const a = im.getBoundingClientRect(), b = x.node.getBoundingClientRect(); if (a.width && b.width) im.animate([{ transform: `translate(${b.x + b.width / 2 - a.x - a.width / 2}px,${b.y + b.height / 2 - a.y - a.height / 2}px) scale(${Math.max(b.width / a.width, b.height / a.height)})` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.85,.25,1)" }) });
      } }
    // while it comes in: a ring that fills (a photo keeps its small preview, with the ring over it)
    let wait = null;
    if (!fileBlobs[f.id]) { const over = pic && small; wait = over ? waitRing("") : body.querySelector(".wait-ring"); if (over) { wait.classList.add("over"); body.append(wait) } else wait.say("Getting the file") }
    const here = () => !lb.hidden && body.isConnected;
    try {
      const url = await loadFile(f, pc => { if (wait && pc < 100) wait.pct(pc) });
      if (!here()) return;
      if (wait) wait.pct(100);
      if (isPdf(f)) return await showPdf(url, body, s);
      if (isText(f) && !isPic(f)) {
        const t = await (await fetch(url)).text(); if (!here()) return;
        body.classList.add("lb-doc"); body.replaceChildren(el("pre", { class: "lb-text", dir: "auto" }, t.length > 300000 ? t.slice(0, 300000) + "\n\n… (download the file to see the rest)" : t));
        return;
      }
      if (/^video\//.test(f.type)) return body.replaceChildren(el("video", { src: url, controls: true, autoplay: true, playsinline: true }));
      if (/^audio\//.test(f.type)) { const ic = el("span", {}); ic.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${VW_IC.sound}</svg>`; return body.replaceChildren(el("div", { class: "vw-audio" }, ic, el("b", {}, f.name), el("audio", { src: url, controls: true, autoplay: true }))) }
      // the full photo takes the preview's place only when it's ready to draw, so nothing blinks
      const full = new Image(); full.src = url; try { await full.decode() } catch { await new Promise((ok, no) => { if (full.complete && full.naturalWidth) ok(); else { full.onload = ok; full.onerror = () => no(new Error("not a picture")) } }) }
      if (!here()) return;
      const im = body.querySelector("img"); if (wait) wait.remove();
      if (im) { im.removeAttribute("width"); im.removeAttribute("height"); im.src = url } else { const g = el("img", { src: url, alt: f.name, draggable: false }); body.replaceChildren(g) }
    } catch (e) {
      if (!here()) return;
      // the file never arrived: say so, and offer to try again. It arrived but can't be shown here: offer to download it
      const got = !!fileBlobs[f.id]; body.classList.remove("lb-doc"); lb.querySelectorAll(".vw-pages").forEach(x => x.remove());
      body.replaceChildren(el("div", { class: "lb-fail" },
        el("p", {}, got ? "This file can't be shown here. Download it to open it on your device." : fileErr(e)),
        got ? el("button", { class: "btn primary", onclick: () => downloadFile(f) }, "Download") : e && e.message === "missing" ? null : el("button", { class: "btn primary", onclick: () => show(n, 0) }, "Try again")));
    }
  }
  show(i);
}

/* links that can be read here: Google Drive, Docs, Sheets and Slides, and PDFs */
async function openLinkViewer(url, label, pv) {
  const host = hostOf(url), s = vwShell({ title: label || host, sub: label && label !== host ? host : "", tools: [vwBtn("open", "Open in a new tab", () => window.open(url, "_blank", "noopener"))] }), body = s.body;
  s.lb.classList.add("is-doc"); body.append(waitRing("Opening"));
  const frame = src => { body.classList.remove("lb-doc"); body.classList.add("lb-fill"); body.replaceChildren(el("iframe", { class: "lb-frame", src, title: label || "Preview", allow: "autoplay; fullscreen", referrerpolicy: "no-referrer" })) };
  if (pv.frame) return frame(pv.frame);
  try { await showPdf(pv.pdf, body, s) }
  catch { if (body.isConnected) frame("https://docs.google.com/viewer?embedded=true&url=" + encodeURIComponent(pv.pdf)) }   // the site doesn't let us read it directly
}

/* a PDF: every page has its place from the start; a page is drawn when it's about to be seen */
let pdfjsLib = null;
async function showPdf(url, body, s) {
  if (!pdfjsLib) {
    pdfjsLib = await import(new URL("vendor/pdfjs/pdf.min.mjs", location.href).href);
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
  }
  // never wait forever on the viewer either: after 30 seconds it offers the download instead
  const pdf = await Promise.race([pdfjsLib.getDocument({ url }).promise, new Promise((_, no) => setTimeout(() => no(new Error("pdf slow")), 30000))]);
  const p1 = await pdf.getPage(1), v1 = p1.getViewport({ scale: 1 }), N = pdf.numPages; if (!body.isConnected) return;
  const wide = v1.width > v1.height, base = Math.min(body.clientWidth - (innerWidth < 700 ? 16 : 48), wide ? 1100 : 820); let z = 1;
  const pages = el("div", { class: "lb-pages", style: `--w:${Math.round(base)}px;--z:1` });
  const sheets = Array.from({ length: N }, (_, i) => el("div", { class: "lb-page", role: "img", "aria-label": `Page ${i + 1} of ${N}`, style: `aspect-ratio:${v1.width}/${v1.height}` }));
  const draw = async (i, page) => {
    const sh = sheets[i]; if (sh._on) return; sh._on = true;
    page = page || await pdf.getPage(i + 1); const v = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: base / v.width * Math.min(2, Math.max(1.6, devicePixelRatio || 1)) });
    const c = el("canvas", { "aria-hidden": "true" }); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); sh.style.aspectRatio = `${v.width}/${v.height}`;
    await page.render({ canvasContext: c.getContext("2d"), canvas: c, viewport: vp }).promise; sh.replaceChildren(c);
  };
  pages.append(...sheets); body.classList.add("lb-doc"); body.replaceChildren(pages);
  await draw(0, p1);
  if (!body.isConnected) return;
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const i = sheets.indexOf(e.target); io.unobserve(e.target); draw(i).catch(() => { e.target.classList.add("bad"); e.target.textContent = "This page couldn't be drawn" }) } }, { root: body, rootMargin: "900px 0px" });
  sheets.slice(1).forEach(x => io.observe(x));
  const count = el("span", {}), out = vwBtn("minus", "Zoom out", () => zoom(-1)), inn = vwBtn("plus", "Zoom in", () => zoom(1));
  const tell = () => { const mid = body.scrollTop + body.clientHeight * .45; let n = 0; while (n < N - 1 && sheets[n + 1].offsetTop <= mid) n++; if (N > 1 && body.scrollTop + body.clientHeight >= body.scrollHeight - 4 && body.scrollTop > 0) n = N - 1; count.textContent = N === 1 ? "1 page" : `${n + 1} of ${N}` };
  const zoom = d => { const was = z, y = (body.scrollTop + body.clientHeight / 2) / body.scrollHeight; z = Math.min(2.5, Math.max(.5, Math.round((z + d * .25) * 100) / 100)); if (z === was) return; pages.style.setProperty("--z", z); body.scrollTop = y * body.scrollHeight - body.clientHeight / 2; body.scrollLeft = (body.scrollWidth - body.clientWidth) / 2; out.disabled = z <= .5; inn.disabled = z >= 2.5; tell() };
  let raf = 0; body.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; tell() }) }, { passive: true });
  tell(); s.foot.replaceChildren(el("div", { class: "vw-pages" }, out, count, inn));
  body.tabIndex = 0; body.focus({ preventScroll: true });   // arrows and Page Down scroll it
}

/* Photo gestures: pinch or double-tap to zoom, drag to move a zoomed photo, drag down to close, drag sideways for the next
   one. One tap on a phone hides the bars; a click beside the photo on a computer closes it. */
function enableZoom(body, lb, close, go) {
  body.classList.add("lb-img");
  const pts = new Map(); let s = 1, x = 0, y = 0, base = null, moved = false, downAt = 0, lastTap = 0, drag = 0, axis = "", hit = null, tapT = 0;
  const img = () => body.querySelector("img");
  const apply = anim => { const i = img(); if (!i) return; i.style.transition = anim ? "transform .22s cubic-bezier(.2,.8,.2,1)" : "none"; i.style.transform = `translate(${x}px,${y}px) scale(${s})`; body.classList.toggle("zoomed", s > 1) };
  const clamp = () => { const i = img(); if (!i) return; const mx = Math.max(0, (i.offsetWidth * s - body.clientWidth) / 2), my = Math.max(0, (i.offsetHeight * s - body.clientHeight) / 2); x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y)) };
  const rel = p => { const r = body.getBoundingClientRect(); return { x: p.x - (r.left + r.width / 2), y: p.y - (r.top + r.height / 2) } };
  const mid = () => { const a = [...pts.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 } : { x: a[0].x, y: a[0].y } };
  const dist = () => { const a = [...pts.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0 };
  const snap = () => { base = { s, x, y, c: mid(), d: dist() } };
  const zoomAt = (p, ns) => { const r = rel(p); ns = Math.min(5, Math.max(1, ns)); x = r.x - (r.x - x) / s * ns; y = r.y - (r.y - y) / s * ns; s = ns; if (s === 1) { x = 0; y = 0 } clamp() };
  body.addEventListener("lb-zoom", () => { const r = body.getBoundingClientRect(); zoomAt({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, s > 1 ? 1 : 2.2); apply(true) });
  body.addEventListener("pointerdown", e => {
    if (e.target.closest("button, a") || e.button) return;
    if (!pts.size) { moved = false; downAt = Date.now(); drag = 0; axis = ""; hit = e.target }
    try { body.setPointerCapture(e.pointerId) } catch { }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); snap();
    if (pts.size > 1) moved = true;
  });
  body.addEventListener("pointermove", e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2 && base.d) {
      moved = true;
      const c = rel(mid()), c0 = rel(base.c), ns = Math.min(5, Math.max(1, base.s * dist() / base.d));
      x = c.x - (c0.x - base.x) / base.s * ns; y = c.y - (c0.y - base.y) / base.s * ns; s = ns; clamp(); apply(false);
    } else if (pts.size === 1) {
      const c = mid(), dx = c.x - base.c.x, dy = c.y - base.c.y;
      if (!moved && Math.hypot(dx, dy) > 8) { moved = true; axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y" }
      if (s > 1) { x = base.x + dx; y = base.y + dy; clamp(); apply(false) }
      else if (moved && axis === "x") { drag = x = dx; apply(false) }
      else if (moved) { drag = y = dy; x = dx * .4; lb.style.setProperty("--dim", String(1 - Math.min(.7, Math.abs(dy) / 420))); lb.classList.add("pulling"); apply(false) }
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return;
    const p = { x: e.clientX, y: e.clientY }; pts.delete(e.pointerId);
    if (pts.size) { snap(); return }
    if (s < 1.05) s = 1;
    if (s === 1 && axis === "y" && Math.abs(drag) > 100 && e.type === "pointerup") { close(); return }
    lb.classList.remove("pulling");
    if (s === 1 && axis === "x" && Math.abs(drag) > 60 && e.type === "pointerup" && go && go(drag < 0 ? 1 : -1)) return;
    if (s === 1) { x = 0; y = 0 }
    if (!moved && Date.now() - downAt < 300 && e.type === "pointerup") {
      if (Date.now() - lastTap < 320) { clearTimeout(tapT); lastTap = 0; zoomAt(p, s > 1 ? 1 : 2.5); apply(true); return }
      lastTap = Date.now();
      if (e.pointerType === "mouse") { if (hit && hit.tagName !== "IMG") { close(); return } }
      else tapT = setTimeout(() => lb.classList.toggle("bare"), 330);
    }
    clamp(); apply(true);
  };
  body.addEventListener("pointerup", up); body.addEventListener("pointercancel", up);
  body.addEventListener("wheel", e => { e.preventDefault(); zoomAt({ x: e.clientX, y: e.clientY }, s * (e.deltaY < 0 ? 1.12 : 1 / 1.12)); apply(false) }, { passive: false });
}
