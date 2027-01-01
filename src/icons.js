/* ----- One family of symbols for the whole site -----
   Glass, in three dimensions: every symbol is one square of a single picture (assets/icons-glass-1.webp, 6 across and 6 down),
   so the whole set is one small download and nothing has to be drawn on the phone.
   New drawings mean a new picture with a new number in its name, here, in page.html and in glass.css. */
const IC3 = Object.fromEntries("sun folder chart3 chat3 coin3 search bell person building gear help flag bulb install refresh doc sheet pencil star spark cal3 receipt3 target3 check3 hold3 brief mic camera image lock users globe quiz call info3".split(" ").map((n, i) => [n, i]));
function ico3d(n, s = 26) { const i = IC3[n]; return i == null ? "" : `<svg class="i3 g3" width="${s}" height="${s}" style="background-position:${i % 6 * 20}% ${Math.floor(i / 6) * 20}%" aria-hidden="true"></svg>` }
// the five places in the side bar are written in page.html, from the same picture

/* ----- The wall behind the pages (the light look only): a picker while Hamo chooses one; the rest go once he has ----- */
const WALLS = [["hand", "Hand plaster"], ["knock", "Knock-down"], ["sand", "Sand"], ["skim", "Skim"], ["venetian", "Venetian"], ["concrete", "Concrete"], ["limewash", "Limewash"], ["brushed", "Brushed"], ["none", "Plain"]];
const wallNow = () => document.documentElement.getAttribute("data-wall") || "skim";
function wallRow() {
  return el("div", { class: "wall-row" }, el("div", { class: "wall-h" }, el("span", { class: "set-lab" }, "Background"), el("small", {}, "Light look, this device only")),
    el("div", { class: "wall-grid", role: "group", "aria-label": "Background" }, WALLS.map(([k, l], i) => el("button", { type: "button", class: "wall-b", "data-k": k, "aria-pressed": String(wallNow() === k), onclick: e => {
      try { localStorage.setItem("wall", k) } catch (x) { }
      document.documentElement.setAttribute("data-wall", k);
      for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
    } }, el("i", { "aria-hidden": "true" }), el("span", {}, k === "none" ? l : `${i + 1}. ${l}`)))));
}
