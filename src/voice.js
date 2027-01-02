/* Voice messages, from the first touch of the mic to the bubble in the chat.
   The bar opens in the message box's own place the moment the mic is touched; the microphone opens behind it.
   hold   : the finger is on the mic. Let go to send, slide left to cancel, slide up to lock.
   free   : hands-free (a tap, or locked). The bin deletes, the round button sends.
   gone   : just cancelled, the bar is leaving.
   Everything that moves is a transform, opacity or one small canvas, so it keeps up with the finger. */
const REC_MAX = 290, REC_STEP = 70;      // seconds at most; one bar of the wave every 70 ms
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let recGoneT = 0;

// what the message box shows, worked out from `rec` (safe to call at any time, also from a page redraw)
function recUi() {
  const box = $("#nc-compose"), want = rec ? (rec.hold ? "hold" : "free") : recGoneT ? "gone" : "";
  if ((box.dataset.rec || "") !== want) {
    if (want) box.dataset.rec = want; else delete box.dataset.rec;
    const talk = !!rec; for (const id of ["#chat-attach", "#chat-emoji", "#nc-bulb", "#chat-input"]) { const n = $(id); if (talk) n.setAttribute("tabindex", "-1"); else n.removeAttribute("tabindex") }
    if (rec) recFit(rec);
    updateSendBtn();
  }
  box.classList.toggle("rec-wait", !!(rec && !rec.start));
}
// the wave fills whatever room the bar leaves it
function recFit(r) {
  const cv = $("#nc-recwave"), w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 3);
  cv.width = Math.round(w * d); cv.height = Math.round(h * d); r.cv = cv; r.cx = cv.getContext("2d"); r.cx.scale(d, d); r.w = w; r.h = h; r.ink = getComputedStyle(cv).color;
}
function recSlide(dx, dy) {
  const s = $("#nc-compose").style;
  s.setProperty("--rx", dx + "px"); s.setProperty("--ry", dy + "px");
  s.setProperty("--rc", String(Math.min(1, -dx / 110))); s.setProperty("--rl", String(Math.min(1, -dy / 80)));
}
const recFree = (stream, ac) => { if (stream) stream.getTracks().forEach(t => t.stop()); if (ac) try { ac.close() } catch { } };

async function startRec(hold) {
  if (rec) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("Voice messages need a newer browser. Try Chrome or Safari"); return }
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null; try { ac = AC ? new AC() : null } catch { }   // made inside the tap, so phones let it run
  const r = rec = { k: chatKey(), hold: !!hold, start: 0, chunks: [], pcm: [], bars: [], lvl: 0, peak: 0 };
  clearTimeout(recGoneT); recGoneT = 0; recSlide(0, 0); $("#nc-rect").textContent = "0:00"; $("#nc-recsay").textContent = "Recording a voice message";
  if (!ncAudio.a.paused) ncAudio.a.pause();
  closeMentions(); ncPlusOpen = false; renderPlus(); recUi(); recDraw(r);
  if (addWide()) $("#chat-send").focus({ preventScroll: true });   // on a computer Enter sends and Esc deletes
  try { if (navigator.vibrate) navigator.vibrate(12) } catch { }
  const woke = ac && ac.state === "suspended" ? ac.resume().catch(() => {}) : null;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) }
  catch (e) { recFree(null, ac); if (rec === r) { rec = null; recUi(); $("#nc-recsay").textContent = ""; micHelp(e) } return }
  // deleted, or let go, before the microphone was ready
  if (rec !== r) { recFree(stream, ac); return }
  let ok = false;
  if (ac && ac.createScriptProcessor) try {
    if (woke) await Promise.race([woke, new Promise(go => setTimeout(go, 800))]);
    if (rec !== r) { recFree(stream, ac); return }
    const src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(4096, 1, 1), mute = ac.createGain(), ear = ac.createAnalyser(); mute.gain.value = 0; ear.fftSize = 1024;
    proc.onaudioprocess = e => { if (rec === r) r.pcm.push(new Float32Array(e.inputBuffer.getChannelData(0))) };
    src.connect(ear); src.connect(proc); proc.connect(mute); mute.connect(ac.destination);
    Object.assign(r, { ac, rate: ac.sampleRate, src, proc, mute, ear, buf: new Uint8Array(ear.fftSize) }); ok = true;
  } catch { }
  r.stream = stream;
  if (!ok) {   // very old browsers: use the browser's own recorder
    recFree(null, ac);
    if (!window.MediaRecorder) { recFree(stream); rec = null; recUi(); toast("Voice messages need a newer browser. Try Chrome or Safari"); return }
    const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    let mr; try { mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined) } catch { mr = new MediaRecorder(stream) }
    Object.assign(r, { mr, type: mr.mimeType || type || "audio/webm" });
    mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data) };
    mr.start(250);
  }
  r.start = Date.now(); recUi();   // the clock counts only what is really being recorded
}

// one picture per screen frame: how loud it is now, the wave moving left, the glow around the mic
function recDraw(r) {
  const halo = $("#nc-halo"), still = calm(); let last = performance.now(), shown = "";
  const frame = now => {
    if (rec !== r) { halo.style.transform = ""; return }
    requestAnimationFrame(frame);
    let v = 0;
    if (r.ear) { r.ear.getByteTimeDomainData(r.buf); for (let i = 0; i < r.buf.length; i += 2) v = Math.max(v, Math.abs(r.buf[i] - 128)); v = Math.min(1, Math.pow(v / 128 * 1.5, .7)) }
    else if (r.start) v = .3 + .2 * Math.sin(now / 130);   // the old recorder doesn't say how loud it is
    r.lvl += (v - r.lvl) * (v > r.lvl ? .5 : .14); r.peak = Math.max(r.peak, v);
    while (now - last >= REC_STEP) { last += REC_STEP; if (r.start) { r.bars.push(r.peak); r.peak = 0 } if (now - last > 1000) last = now }
    if (!still) halo.style.transform = `scale(${(1 + r.lvl * .75).toFixed(3)})`;
    const { cx, w, h } = r, gap = 5, off = still || !r.start ? 0 : (now - last) / REC_STEP * gap, n = Math.ceil(w / gap) + 1;
    cx.clearRect(0, 0, w, h); cx.fillStyle = r.ink;
    for (let i = 0; i < n; i++) {
      const x = w - 3 - i * gap - off, b = r.bars[r.bars.length - 1 - i], tall = b == null ? 3 : 3 + b * (h - 3);
      if (x < -3) break;
      cx.globalAlpha = (b == null ? .28 : 1) * Math.min(1, Math.max(0, (x + 3) / 26));
      cx.beginPath(); if (cx.roundRect) cx.roundRect(x, (h - tall) / 2, 3, tall, 1.5); else cx.rect(x, (h - tall) / 2, 3, tall); cx.fill();
    }
    if (r.start) { const s = (Date.now() - r.start) / 1000, t = fmtSecs(s); if (t !== shown) $("#nc-rect").textContent = shown = t; if (s >= REC_MAX) stopRec(true) }
  };
  requestAnimationFrame(frame);
}
// the wave saved with the message: 34 heights from 0 to 99, so everyone sees the real one
function recWave(bars) {
  if (!bars.length) return null;
  const n = 34, top = Math.max(.12, ...bars), out = [];
  for (let i = 0; i < n; i++) {
    const a = i * bars.length / n, b = Math.max(a + 1, (i + 1) * bars.length / n); let m = 0;
    for (let j = Math.floor(a); j < b && j < bars.length; j++) m = Math.max(m, bars[j]);
    out.push(Math.round(m / top * 99));
  }
  return out;
}

function stopRec(send, quiet) {
  const r = rec; if (!r) return;
  const bar = $("#nc-rec").getBoundingClientRect();
  rec = null;
  if (!send && !quiet && !calm()) recGoneT = setTimeout(() => { recGoneT = 0; recUi() }, 420);   // the bin catches it, then the message box is back
  recUi(); if (!recGoneT) recSlide(0, 0);
  $("#nc-recsay").textContent = send ? "Voice message sent" : "Voice message deleted";
  const secs = Math.max(1, Math.round((Date.now() - r.start) / 1000));
  const close = () => { if (r.ac) try { r.src.disconnect(); r.proc.disconnect(); r.mute.disconnect() } catch { } recFree(r.stream, r.ac) };
  if (!r.start) { close(); return }   // the microphone never opened (startRec closes it when it does)
  const done = async () => {
    close();
    if (!send || !r.k) return;
    let type, blob, len = secs;
    if (r.ac) {
      if (!r.pcm.length) { toast("No sound was recorded. Check the microphone and try again"); return }
      if (secs > 40) await new Promise(go => setTimeout(go, 30));   // a long one takes a moment to save: the message box comes back first
      const w = pcmToWav(r.pcm, r.rate); blob = w.blob; type = "audio/wav"; len = Math.max(1, Math.round(w.secs));
    } else {
      type = (r.type || "audio/webm").split(";")[0]; blob = new Blob(r.chunks, { type });
      try { const w = await voiceToWav(blob); if (w) { blob = w.blob; type = "audio/wav"; len = Math.max(1, Math.round(w.secs)) } } catch { }
    }
    if (blob.size > MAX_FILE) { toast("That voice message is too long. Keep it under 5 minutes"); return }
    const wave = recWave(r.bars);
    sendFile(r.k, { blob, name: "Voice message." + (type === "audio/wav" ? "wav" : /mp4|aac/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : "webm"), type, voice: len, from: bar, ...(wave ? { wave } : {}) });
  };
  if (r.mr) { r.mr.onstop = done; try { r.mr.stop() } catch { done() } } else done();
}
// the bar you were talking into becomes the bubble: it starts where the bar was and settles in the chat
function flyFrom(node, from) {
  const b = node.querySelector(".nc-b"); if (!b || !b.animate || calm()) return;
  queueMicrotask(() => {   // after this redraw, before it is shown
    if (!b.isConnected) return;
    const to = b.getBoundingClientRect(); if (!to.width) return;
    b.style.transformOrigin = "100% 100%";
    b.animate([{ transform: `translate(${from.right - to.right}px,${from.bottom - to.bottom}px) scale(${Math.min(1.25, from.width / to.width)},${Math.min(1, from.height / to.height)})`, opacity: .35 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.2,.85,.25,1)" });
  });
}

$("#nc-rec-x").onclick = () => stopRec(false);
addEventListener("resize", () => { if (rec) recFit(rec) });
/* The mic button. Holding never selects text or opens the phone's pop-up menu. */
(() => {
  const btn = $("#chat-send"), root = document.documentElement; let quiet = 0, g = null;
  btn.addEventListener("mousedown", e => e.preventDefault());   // sending keeps the keyboard open, so you can go on writing
  btn.addEventListener("contextmenu", e => { if (btn.dataset.ic === "mic" || rec) e.preventDefault() });
  btn.addEventListener("pointerdown", e => {
    if (btn.dataset.ic !== "mic" || rec || g || e.button > 0) return;
    e.preventDefault();   // keeps the message box from losing focus and stops long-press selection
    const me1 = g = { x: e.clientX, y: e.clientY, id: e.pointerId, at: Date.now() };
    quiet = Date.now() + 2000; root.classList.add("rec-press");
    const letGo = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end); g = null; quiet = Date.now() + 400; root.classList.remove("rec-press") };
    const move = ev => {
      if (ev.pointerId !== me1.id || me1.over) return;
      if (!rec) { me1.over = true; return }
      let dx = Math.min(0, ev.clientX - me1.x), dy = Math.min(0, ev.clientY - me1.y);
      if (-dx > -dy) dy = 0; else dx = 0;
      if (dx < -110) { me1.over = true; recSlide(-110, 0); stopRec(false); return }   // far enough: it goes at once, no need to let go
      if (dy < -80) { me1.over = true; rec.hold = false; recSlide(0, 0); recUi(); try { if (navigator.vibrate) navigator.vibrate(12) } catch { } return }
      recSlide(dx, dy);
    };
    const end = ev => {
      if (ev.pointerId !== me1.id) return;
      letGo();
      if (me1.over || !rec) return;
      const held = Date.now() - me1.at, talked = rec.start ? Date.now() - rec.start : 0;
      // a tap, or the phone took the touch for its microphone question: go on hands-free
      if (ev.type === "pointercancel" || held < 280 || (!rec.start && held > 900)) { rec.hold = false; recSlide(0, 0); recUi(); return }
      if (talked < 500) { stopRec(false); toast("Hold the mic while you talk, then let go to send") }
      else stopRec(true);
    };
    addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", end); addEventListener("pointercancel", end);
    startRec(true);
  });
  // the touch that started or locked a recording doesn't also count as a click (which would send it)
  document.addEventListener("click", e => { if (Date.now() < quiet && e.target.closest && e.target.closest("#chat-send, #nc-rec")) { e.preventDefault(); e.stopPropagation() } }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && rec) { e.preventDefault(); e.stopPropagation(); stopRec(false) } }, true);
})();
