/* One look for everything that is on its way.
   skel…     : the shape of what is coming, with a soft light passing over it (pages, lists, chats)
   waitRing  : a thin ring, for one thing being fetched; with a percentage it fills instead of turning
   busyLabel : the small ring inside a button that is working
   failCard  : it didn't come. What happened, and one button to try again */
const ringEl = cls => el("span", { class: "ring" + (cls ? " " + cls : ""), "aria-hidden": "true" });
const busyLabel = t => el("span", { class: "busy-l" }, ringEl(), t.replace(/…$/, ""));
const skBar = (w, h) => el("i", { class: "wt", style: `width:${w};height:${h || 12}px` });
const skelWrap = (cls, label, ...kids) => el("div", { class: "skel " + cls, role: "status", "aria-label": label || "Loading" }, ...kids);
const skRow = i => el("div", { class: "wt-row" }, el("i", { class: "wt wt-ic" }), el("div", {}, skBar(["58%", "44%", "66%", "50%"][i % 4], 13), skBar(["82%", "70%", "60%", "76%"][i % 4], 10)));
const skelRows = (n, label) => skelWrap("wt-card", label, Array.from({ length: n || 4 }, (_, i) => skRow(i)));
const skelPage = label => skelWrap("wt-page", label,
  el("div", { class: "wt-head" }, skBar("46%", 26), skBar("30%", 12)),
  el("div", { class: "wt-tiles" }, [0, 1, 2].map(i => el("div", { class: "wt-card" }, skBar("36%", 22), skBar("70%", 10)))),
  el("div", { class: "wt-cols" }, [4, 3].map(n => el("div", { class: "wt-card" }, skBar("34%", 15), Array.from({ length: n }, (_, i) => skRow(i))))));
const skelChat = label => skelWrap("wt-chat", label, [["a", "62%", 44], ["a", "40%", 38], ["b", "54%", 62], ["a", "70%", 58], ["b", "34%", 38], ["b", "60%", 44]].map(([s, w, h]) => el("i", { class: "wt " + s, style: `width:${w};height:${h}px` })));
const skelPaper = label => skelWrap("wt-paper", label, skBar("38%", 20), skBar("24%", 10), el("span", {}), skBar("100%", 10), skBar("92%", 10), skBar("96%", 10), skBar("58%", 10), el("span", {}), skBar("100%", 44), skBar("44%", 12));

const RING_LEN = 2 * Math.PI * 20;
function waitRing(label) {
  const n = el("div", { class: "wait-ring", role: "status" }); n.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" stroke-dasharray="${RING_LEN}" stroke-dashoffset="${RING_LEN * .72}"/></svg>`;
  const t = el("p", {}, label || ""); n.append(t);
  n.pct = pc => { if (pc >= 100) { n.classList.remove("fills"); n.querySelector(".v").style.strokeDashoffset = String(RING_LEN * .72); return }   // here, and now opening
    n.classList.add("fills"); n.querySelector(".v").style.strokeDashoffset = String(RING_LEN * (1 - Math.max(.05, pc / 100))) };
  n.say = s => { t.textContent = s };
  return n;
}
function failCard(title, text, retry, more) {
  return el("div", { class: "fail-card", role: "alert" }, el("span", { class: "fail-ic", "aria-hidden": "true" }, nIc("refresh")), el("b", {}, title), text ? el("p", {}, text) : null,
    el("div", { class: "fail-btns" }, retry ? el("button", { type: "button", class: "btn primary", onclick: retry }, "Try again") : null, more || null));
}

/* the first opening on a device, before the board has answered */
var boardStuck = false, boardT = 0, pageBroke = "";
const boardWaiting = () => !live && !ideas.length && !partnerMode && !clientMode;
function renderWait() {
  const box = document.getElementById("app-wait"), on = boardWaiting();
  document.documentElement.classList.toggle("app-wait", on);
  if (!on) { clearTimeout(boardT); boardT = 0; if (box.firstChild) box.replaceChildren(); box.dataset.s = ""; return on }
  // the database keeps trying by itself for as long as it takes; after 12 seconds we say so
  if (!boardT) boardT = setTimeout(() => { boardStuck = true; if (me && boardWaiting()) renderWait() }, 12000);
  const s = boardStuck ? "stuck" : "load"; if (box.dataset.s === s) return on; box.dataset.s = s;
  box.replaceChildren(boardStuck ? failCard("This is taking longer than usual", "Check your internet connection. Pitch Room opens by itself when it's back.", () => location.reload()) : skelPage("Loading Pitch Room"));
  return on;
}
/* a page that stops with a mistake in our code shows this instead of an empty screen */
function pageFailed(e) {
  const r = route(), v = document.getElementById("view-" + r.view), key = location.hash;
  if (!v || v.innerText.trim().length > 20) return;   // the page is there; only a small part of it stopped
  if (r.view !== "chat") document.documentElement.classList.remove("nc-full", "nc-lock");   // the menu stays there to leave by
  pageBroke = key; v.classList.add("broke");
  const old = document.getElementById("page-broke"); if (old) old.remove();
  const card = failCard("This page didn't open", "Nothing you saved is lost. Try again, or ask Help.", () => location.reload(), canUseHelp() ? el("button", { type: "button", class: "btn", onclick: () => openHelp({ ask: "A page didn't open and says try again. What do I do?" }) }, "Ask Help") : null);
  card.id = "page-broke"; v.after(card);
}
const pageFine = () => { if (!pageBroke) return; pageBroke = ""; const c = document.getElementById("page-broke"); if (c) c.remove(); for (const v of document.querySelectorAll(".broke")) v.classList.remove("broke") };
