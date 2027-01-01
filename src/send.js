/* ----- Sending in the chat, the way WhatsApp and Instagram do it -----
   The moment you press send, the message is in the chat: a photo from the phone's own copy, a voice message you can
   already play. A ring on it shows it going out, a clock turns into a tick when it's there, and if it can't go it stays
   where it is with "Try again". You can keep writing, switch chats or send more meanwhile.
   Every message gets its final id when you press send, so when the database's copy arrives it takes the same place
   and the bubble you're looking at isn't drawn again. */
let outbox = [];                     // {id, k, m, src, state: "up" | "save" | "ok" | "fail", pct, done: pieces sent}
const outState = id => outbox.find(o => o.id === id) || null;
const localPics = {};                // file id -> this device's own copy of a photo, so yours never turns blurry
// a chat's messages with the ones still on their way added (each only once, in order)
function withOutbox(k, list) {
  const mine = outbox.filter(o => o.k === k); if (!mine.length) return list;
  const have = new Set(list.map(m => m.id)), add = mine.filter(o => !have.has(o.id)).map(o => o.m);
  return add.length ? list.concat(add).sort((a, b) => a.at - b.at) : list;
}
// a message that has arrived and is in the chat's own list leaves the outbox
function outboxTidy(k, list) {
  if (!outbox.length) return;
  const have = new Set(list.map(m => m.id));
  outbox = outbox.filter(o => !(o.k === k && o.state === "ok" && have.has(o.id)));
}
let lastSendAt = 0;
function outMsg(k, data) {
  // several sent in the same moment keep their order
  lastSendAt = Math.max(Date.now(), lastSendAt + 1);
  return { id: uid(), by: me, at: lastSendAt, text: "", ...(k === "ideas" ? { ch: "ideas" } : {}), ...data };
}
// send anything that has no file of its own to upload (text, a poll, a task, a forwarded message)
function sendMsg(k, data) {
  const m = outMsg(k, data), o = { id: m.id, k, m, state: "save", pct: 100, born: performance.now() };
  outbox.push(o); ncToBottom = ncToBottom || chatKey() === k; renderSoon();
  return saveOut(o);
}
async function saveOut(o) {
  o.state = "save"; outPaint(o);
  const { id, ...data } = o.m;
  try { await fbReady; await setDoc(chatRef(o.k, id), data) }
  catch (e) { o.state = "fail"; o.why = e && e.code; renderSoon(); return false }
  o.state = "ok"; outPaint(o); outboxTidy(o.k, rawListOf(o.k)); renderSoon();
  afterSend(o.k, data);
  return true;
}

/* photos, videos, files and voice: shown at once, uploaded behind */
// src: { blob, name, type, w, h, thumb, url, prep } (prep is the photo being made smaller, started when it was picked)
function sendFile(k, src, extra = {}) {
  const fid = uid(), url = src.url || URL.createObjectURL(src.blob);
  const m = outMsg(k, { ...extra, file: { id: fid, name: src.name, type: src.type, size: src.blob.size, parts: 0, ...(src.w ? { w: src.w, h: src.h } : {}), ...(src.thumb ? { thumb: src.thumb } : {}), ...(src.voice ? { voice: src.voice } : {}), ...(src.wave ? { wave: src.wave } : {}) } });
  const pic = /^image\//.test(src.type) && !src.plain;
  if (pic) localPics[fid] = url;
  fileBlobs[fid] = src.blob; fileCache[fid] = Promise.resolve(src.voice || !pic ? URL.createObjectURL(src.blob) : url);   // opening, playing or saving it needs no download
  const o = { id: m.id, k, m, src, state: "up", pct: 0, done: 0, born: performance.now() };
  outbox.push(o); ncToBottom = true; renderSoon(); outRun();
  return o;
}
// one file at a time, in the order they were sent
let outBusy = false;
async function outRun() {
  if (outBusy) return;
  const o = outbox.find(x => x.state === "up" && x.src); if (!o) return;
  outBusy = true;
  try { await outUpload(o) }
  catch (e) { if (!o.gone) { o.state = "fail"; o.why = e && (e.code || e.message); renderSoon() } }
  outBusy = false; outRun();
}
async function outUpload(o) {
  const tick = setInterval(() => outPaint(o), 180);
  try {
    await fbReady;
    const p = o.ready || (o.ready = await (o.src.prep || prepareFile(o.src.blob)));
    if (o.gone) return;
    const buf = new Uint8Array(await p.blob.arrayBuffer()), id = o.m.file.id, parts = Math.max(1, Math.ceil(buf.length / PART)), more = extraFor(o.k);
    o.parts = parts;
    for (let n = o.done; n < parts; n++) {
      o.pieceAt = performance.now();
      await setDoc(doc(db, "fileparts", `${id}_${n}`), { ...more, by: me, fileId: id, n, data: Bytes.fromUint8Array(buf.subarray(n * PART, (n + 1) * PART)) });
      o.done = n + 1; outPaint(o);
      if (o.gone) { outClean(o); return }
    }
    const f = o.m.file; f.parts = parts; f.size = buf.length; f.type = p.type; f.name = o.src.voice ? f.name : p.name;
    if (p.thumb) { f.thumb = p.thumb; f.w = p.w; f.h = p.h }
    // if others wrote while a big file was going out, it belongs after what they already read
    if (listOf(o.k).some(m => m.at > o.m.at && m.by !== me)) o.m.at = lastSendAt = Math.max(Date.now(), lastSendAt + 1);
    await saveOut(o);
  } finally { clearInterval(tick) }
}
function outClean(o) { for (let n = 0; n < (o.parts || 0); n++) deleteDoc(doc(db, "fileparts", `${o.m.file.id}_${n}`)).catch(() => {}) }
function outCancel(id) {
  const o = outState(id); if (!o) return;
  o.gone = true; outbox = outbox.filter(x => x !== o);
  if (o.src && o.done) outClean(o);
  renderSoon();
}
function outRetry(id) {
  const o = outState(id); if (!o || o.state !== "fail") return;
  o.m.at = lastSendAt = Math.max(Date.now(), lastSendAt + 1); ncToBottom = true;
  if (o.src && o.done < (o.parts || 1)) { o.state = "up"; renderSoon(); outRun() } else { renderSoon(); saveOut(o) }
}
// back online: try the ones that failed again, without anyone asking
addEventListener("online", () => { for (const o of outbox) if (o.state === "fail" && o.why !== "permission-denied") outRetry(o.id) });
addEventListener("beforeunload", e => { if (outbox.some(o => o.state === "up")) { e.preventDefault(); e.returnValue = "" } });

/* what a bubble shows about its sending. Only these small parts change; the photo itself is never drawn again. */
const RING = 2 * Math.PI * 19;
// pieces that are there count fully; within the piece on its way the ring keeps creeping, so it never looks stuck
function outPct(o) {
  const n = o.parts || 1, within = o.pieceAt ? 1 - Math.exp(-(performance.now() - o.pieceAt) / 2600) : 0;
  return Math.min(.97, Math.max(.04, (o.done + within * .88) / n));
}
function outPaint(o) { const n = document.getElementById("msg-" + o.id); if (n) ncSendUi(n, o.m) }
function ncSendUi(node, m) {
  const o = outState(m.id), st = o && o.state !== "ok" ? o.state : "";
  const b = node.querySelector(".nc-b"), tick = node.querySelector(".nc-tick");
  if (node.dataset.send !== st) {
    const was = node.dataset.send; node.dataset.send = st;
    if (tick && !tick.classList.contains("read")) { tick.replaceChildren(nIc(st === "fail" ? "no" : st ? "clock" : "check")); if (was && !st) { tick.classList.remove("in"); void tick.offsetWidth; tick.classList.add("in") } }
    b.setAttribute("aria-busy", String(st === "up" || st === "save"));
    const old = node.querySelector(".up"); if (old && st !== "up") { old.classList.add("done"); setTimeout(() => old.remove(), 260) }
    if (st === "up" && m.file) {
      const host = node.querySelector(".att-img, .att-file, .nc-voice"), r = document.createElement("span");
      r.className = "up"; r.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="v" cx="22" cy="22" r="19" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg>`;
      const x = el("span", { class: "up-x", role: "button", tabindex: "0", "aria-label": "Stop sending", title: "Stop sending", onclick: e => { e.stopPropagation(); e.preventDefault(); outCancel(m.id) } }, nIc("x")); r.append(x);
      if (host) host.append(r);
    }
    const f = node.querySelector(".nc-fail"); if (f) f.remove();
    if (st === "fail") node.querySelector(".nc-bw").append(el("div", { class: "nc-fail", role: "alert" }, el("span", {}, o.why === "permission-denied" ? "Not allowed to send here" : "Not sent"),
      el("button", { type: "button", onclick: e => { e.stopPropagation(); outRetry(m.id) } }, "Try again"), el("button", { type: "button", onclick: e => { e.stopPropagation(); outCancel(m.id) } }, "Delete")));
  }
  if (st === "up") { const v = node.querySelector(".up .v"); if (v) v.style.strokeDashoffset = String(RING * (1 - outPct(o))) }
  // a message you just sent rises into place, once
  if (o && !o.shown) { o.shown = true; if (o.src && o.src.from && performance.now() - o.born < 900) flyFrom(node, o.src.from); else if (performance.now() - o.born < 900) { node.classList.add("fly"); node.addEventListener("animationend", () => node.classList.remove("fly"), { once: true }) } }
}

/* picking photos: they're measured and made smaller while you look at them, so pressing send has nothing to wait for */
let prepLine = Promise.resolve();
function pickPrep(p) {
  if (!/^(image|video)\//.test(p.f.type)) return;
  p.prep = prepLine = prepLine.catch(() => {}).then(() => prepareFile(p.f));
  p.prep.then(r => { p.w = r.w; p.h = r.h; p.thumb = r.thumb; p.plain = !r.thumb }, () => { p.plain = true });
  if (p.url && /^image\//.test(p.f.type)) { const i = new Image(); i.onload = () => { if (!p.w) { p.w = i.naturalWidth; p.h = i.naturalHeight } }; i.onerror = () => { p.plain = true }; i.src = p.url }
}
// a picture from inside a video, to show while it isn't playing (nothing if the browser can't read it in time)
function videoThumb(f) {
  return new Promise(ok => {
    const v = document.createElement("video"), url = URL.createObjectURL(f), end = r => { clearTimeout(t); v.removeAttribute("src"); URL.revokeObjectURL(url); ok(r) }, t = setTimeout(() => end(null), 4000);
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.onerror = () => end(null);
    v.onloadeddata = () => { v.currentTime = Math.min(.3, (v.duration || 1) / 2) };
    v.onseeked = async () => { try { const s = await canvasJpeg({ width: v.videoWidth, height: v.videoHeight, el: v }, 480, .6); end({ thumb: s.canvas.toDataURL("image/jpeg", .6), w: v.videoWidth, h: v.videoHeight }) } catch { end(null) } };
    v.src = url;
  });
}

/* the same idea for files added to a task or a project: each one is there as soon as it's picked, and fills as it goes */
const upJobs = {};                   // where -> [{f, pct, url}], pct null when that one is done
function upStep(key, f, pct) {
  const j = (upJobs[key] || []).find(x => x.f === f); if (!j) return; j.pct = pct;
  const n = document.querySelector(`[data-up="${CSS.escape(key)}"] [data-n="${upJobs[key].indexOf(j)}"]`);
  if (!n) return; if (pct == null) n.remove(); else n.style.setProperty("--p", pct + "%");
}
function upChips(key) {
  return el("span", { class: "up-chips", "data-up": key }, (upJobs[key] || []).map((j, i) => { if (j.pct == null) return null;
    if (!j.url && j.f.type.startsWith("image/")) { j.url = URL.createObjectURL(j.f); setTimeout(() => URL.revokeObjectURL(j.url), 6e5) }
    return el("span", { class: "linkchip filechip upchip", "data-n": String(i), style: `--p:${j.pct}%`, title: "Uploading " + j.f.name }, j.url ? el("img", { src: j.url, alt: "", class: "fthumb" }) : el("span", { class: "fext" }, extOf(j.f.name)), el("span", {}, j.f.name)) }));
}
