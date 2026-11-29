/* Ardent Creative Studios: the quotation and invoice pages (preview and PDF). Loaded only when someone opens a
   quotation or invoice, together with the fonts and background map in window.ARDENT_ASSETS (added by build.py).
   The numbers and wording come from Pitch Room (window.ArdentShared), so the page and the PDF always agree. */
(function () {
"use strict";
var A = window.ARDENT_ASSETS, S = window.ArdentShared;
var totals = S.totals, num = S.num, fmt = S.fmt, longDate = S.longDate;
var state = null;
function money(n) { return state.currency + " " + fmt(n) }
/* ---------------- palette (solid colours only: no transparency in the PDF) ---------------- */
var K = { dark: "#2A2D31", ink: "#1F262D", muted: "#59636E", line: "#D3D9DF", teal: "#0D5E63", soft: "#DCEDEE", pale: "#A8D8D0", acc: "#7AB3B6", grey: "#A3ABB4", paper: "#FFFFFF", panel: "#F3F5F7", white: "#FFFFFF" };
var PW = 595.28, PH = 841.89, L = 44, R = 551.28, CW = R - L, BOTTOM = 786;

/* ---------------- the fonts: read once, used to measure text and to build the PDF ----------------
   No outside library: the PDF is written here, with the three brand fonts built into it. */
var FONT = { D: "ArdentDisplay", R: "ArdentText", S: "ArdentTextSemi" };
var TTF = {};
function readFont(key) {
  if (TTF[key]) return TTF[key];
  var bin = atob(A.fonts[key]), n = bin.length, u = new Uint8Array(n);
  for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  var v = new DataView(u.buffer), tables = {}, count = v.getUint16(4);
  for (var t = 0; t < count; t++) { var o = 12 + t * 16; tables[bin.substr(o, 4)] = v.getUint32(o + 8) }
  var head = tables.head, hhea = tables.hhea, unitsPerEm = v.getUint16(head + 18);
  var numH = v.getUint16(hhea + 34), numGlyphs = v.getUint16(tables.maxp + 4), adv = new Array(numGlyphs), last = 0;
  for (var g = 0; g < numGlyphs; g++) { if (g < numH) last = v.getUint16(tables.hmtx + g * 4); adv[g] = last }
  // character → glyph, from the cmap (format 12 if there is one, else format 4)
  var cmap = tables.cmap, map = {}, best = -1, bestFmt = 0;
  for (var s = 0, ns = v.getUint16(cmap + 2); s < ns; s++) {
    var pid = v.getUint16(cmap + 4 + s * 8), eid = v.getUint16(cmap + 6 + s * 8), off = cmap + v.getUint32(cmap + 8 + s * 8), fmt = v.getUint16(off);
    if ((pid === 3 && (eid === 1 || eid === 10)) || pid === 0) { if ((fmt === 12 && bestFmt !== 12) || (fmt === 4 && !bestFmt)) { best = off; bestFmt = fmt } }
  }
  if (bestFmt === 4) {
    var segX2 = v.getUint16(best + 6), ends = best + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
    for (var k = 0; k < segX2 / 2; k++) {
      var end = v.getUint16(ends + k * 2), start = v.getUint16(starts + k * 2), delta = v.getInt16(deltas + k * 2), ro = v.getUint16(ranges + k * 2);
      for (var c = start; c <= end && c !== 0xFFFF; c++) {
        var gid = ro ? v.getUint16(ranges + k * 2 + ro + (c - start) * 2) : c;
        if (ro && gid) gid += delta;
        map[c] = (ro ? gid : c + delta) & 0xFFFF;
      }
    }
  } else if (bestFmt === 12) {
    for (var q = 0, ng = v.getUint32(best + 12); q < ng; q++) {
      var b = best + 16 + q * 12, sc = v.getUint32(b), ec = v.getUint32(b + 4), sg = v.getUint32(b + 8);
      for (var cc = sc; cc <= ec; cc++) map[cc] = sg + cc - sc;
    }
  }
  return TTF[key] = { bin: bin, map: map, adv: adv, em: unitsPerEm,
    asc: v.getInt16(hhea + 4), desc: v.getInt16(hhea + 6),
    bbox: [v.getInt16(head + 36), v.getInt16(head + 38), v.getInt16(head + 40), v.getInt16(head + 42)] };
}
function glyphs(f, text) { var F = readFont(f), out = []; for (var ch of String(text)) out.push([F.map[ch.codePointAt(0)] || 0, ch]); return out }
function tw(text, f, size, cs) {
  var F = readFont(f), w = 0, gl = glyphs(f, text);
  gl.forEach(function (g) { w += F.adv[g[0]] || 0 });
  return w / F.em * size + (cs || 0) * Math.max(0, gl.length - 1);
}
// lines that fit a width: keeps the line breaks that are typed, breaks between words, and splits a word only if it can't fit alone
function wrap(text, f, size, w) {
  if (!text) return [];
  var out = [];
  String(text).split(/\r?\n/).forEach(function (para) {
    var line = "";
    para.split(/ +/).forEach(function (word) {
      var tryLine = line ? line + " " + word : word;
      if (tw(tryLine, f, size) <= w) { line = tryLine; return }
      if (line) out.push(line);
      while (tw(word, f, size) > w && word.length > 1) {
        var cut = word.length - 1; while (cut > 1 && tw(word.slice(0, cut), f, size) > w) cut--;
        out.push(word.slice(0, cut)); word = word.slice(cut);
      }
      line = word;
    });
    out.push(line);
  });
  return out;
}

/* ---------------- layout: one list of drawing operations per page ----------------
   Styled like the Ardent company profile: a dark contour cover with the scan band,
   light contour pages, a running header, big section headings, white cards and teal banners. */
function layout(s, cfg) {
  var t = totals(s), pages = [], P, y, bgIx = 0;
  var isQ = s.type === "quote", title = isQ ? "Quotation" : "Invoice";
  var who = s.client.company || s.client.name || "";
  var ref = (s.number || "") + (isQ && s.rev ? " · Rev. " + s.rev : "");
  var CARD = "#FFFFFF", SOFTBOX = "#F7F8FA", EDGE = "#D3D9DF", PAGEBG = "#E9ECEF", HAIR = "#E2E6EA", LT = "#C9D0D6";
  var contacts = [["WhatsApp", cfg.whatsapp], ["Email", cfg.email], ["Website", cfg.website], ["Instagram", cfg.instagram]];

  function lightPage() {
    P = []; pages.push(P);
    P.push({ k: "rect", x: 0, y: 0, w: PW, h: PH, fill: PAGEBG });
    A.light[bgIx++ % 2].forEach(function (b) { P.push({ k: "poly", c: b[0], w: b[1], p: b[2] }) });
  }
  function running() {
    logo(L, 28, 19, false);
    P.push({ k: "text", x: R, y: 42, s: title.toUpperCase(), f: "S", z: 8, c: K.muted, cs: 1.5, a: "right" });
    P.push({ k: "line", x1: L, y1: 58, x2: R, y2: 58, c: EDGE, w: .75 });
    y = 92;
  }
  function contPage() { lightPage(); running() }
  function logo(x, top, h, onDark) {
    var sc = h / 100, tor = A.torch;
    [["flame", onDark ? "#5FB3A8" : "#0F5E57"], ["inner", onDark ? "#A8D8D0" : "#3E9C8F"], ["handle", onDark ? "#F2F4F5" : "#2B2E33"]].forEach(function (part) {
      P.push({ k: "shape", fill: part[1], p: tor[part[0]].map(function (q) { return [x + q[0] * sc, top + q[1] * sc] }) });
    });
    var tx = x + 60 * sc + 8, by = top + h * .7, fz = h * .55;
    P.push({ k: "text", x: tx, y: by, s: "Ardent", f: "D", z: fz, c: onDark ? "#F2F4F5" : K.ink });
    P.push({ k: "text", x: tx + tw("Ardent ", "D", fz), y: by, s: "Creative Studios", f: "D", z: fz, c: onDark ? K.acc : K.teal });
  }
  function kicker(x, yy, text, onDark) {
    P.push({ k: "rect", x: x, y: yy - 4, w: 21, h: 2.2, fill: onDark ? "#5FB3A8" : "#5FB3A8", r: 1 });
    P.push({ k: "text", x: x + 30, y: yy, s: text, f: "S", z: 9, c: onDark ? K.pale : K.teal, cs: 1.6 });
  }
  function small(x, yy, text, c) { P.push({ k: "text", x: x, y: yy, s: text, f: "S", z: 7.4, c: c || K.muted, cs: 1.2 }) }
  function para(x, yy, text, f, z, c, w, lh) { var ls = wrap(text, f, z, w); ls.forEach(function (ln, i) { P.push({ k: "text", x: x, y: yy + i * lh, s: ln, f: f, z: z, c: c }) }); return ls.length * lh }
  function heading(kick, head, lead) {
    kicker(L, y, kick);
    y += 34;
    y += para(L, y, head, "D", 29, K.ink, CW - 40, 32) - 6;
    if (lead) y += para(L, y + 14, lead, "R", 11.5, "#262C33", 470, 17) + 8;
    y += 26;
  }
  function need(h) { if (y + h > BOTTOM) { contPage(); return true } return false }
  function moneyMo(n, mo) { return money(n) + (mo ? " /mo" : "") }
  function banner(items) {
    /* teal banner with one or two big totals, like the profile's teal strip */
    need(70);
    P.push({ k: "rect", x: L, y: y, w: CW, h: 62, fill: K.teal, r: 12 });
    var colW = CW / items.length;
    items.forEach(function (it, i) {
      var x = L + 20 + i * colW;
      P.push({ k: "text", x: x, y: y + 24, s: it[0], f: "S", z: 9, c: "#CFE7E8" });
      P.push({ k: "text", x: x, y: y + 46, s: it[1], f: "D", z: 19, c: K.white });
    });
    y += 62;
  }
  function adjustments(rows) {
    rows.forEach(function (r) {
      need(18);
      P.push({ k: "text", x: R - 150, y: y + 12, s: r[0], f: "R", z: 9.5, c: K.muted, a: "right" });
      P.push({ k: "text", x: R, y: y + 12, s: r[1], f: "S", z: 9.5, c: K.ink, a: "right" });
      y += 18;
    });
    if (rows.length) y += 10;
  }
  function serviceCard(it, opts) {
    var q = num(it.qty || 1), amount = q * num(it.price), mo = isQ && it.billing === "month";
    var tl = wrap(it.title || "Untitled service", "D", 12.5, 340), dl = wrap(it.details || "", "R", 9.4, 340);
    var h = 18 + tl.length * 15 + (dl.length ? 5 + dl.length * 13 : 0) + 16;
    h = Math.max(h, q !== 1 ? 70 : 58);
    need(h + 10);
    P.push({ k: "rect", x: L, y: y, w: CW, h: h, fill: CARD, r: 12 });
    var ty = y + 26;
    tl.forEach(function (ln, j) { P.push({ k: "text", x: L + 20, y: ty + j * 15, s: ln, f: "D", z: 12.5, c: K.ink }) });
    dl.forEach(function (ln, j) { P.push({ k: "text", x: L + 20, y: ty + tl.length * 15 + 3 + j * 13, s: ln, f: "R", z: 9.4, c: K.muted }) });
    P.push({ k: "text", x: R - 20, y: ty + 1, s: money(amount), f: "D", z: 14, c: K.ink, a: "right" });
    P.push({ k: "text", x: R - 20, y: ty + 15, s: mo ? "a month" : "one-time", f: "R", z: 8.4, c: K.muted, a: "right" });
    if (q !== 1) P.push({ k: "text", x: R - 20, y: ty + 27, s: fmt(q) + " × " + fmt(num(it.price)), f: "R", z: 8.4, c: K.muted, a: "right" });
    if (mo) {
      var cw = tw("MONTHLY", "S", 6.8, .8) + 14;
      P.push({ k: "rect", x: R - 20 - 100 - cw, y: ty - 10, w: cw, h: 14, fill: K.soft, r: 7 });
      P.push({ k: "text", x: R - 20 - 100 - cw / 2, y: ty - .5, s: "MONTHLY", f: "S", z: 6.8, c: K.teal, cs: .8, a: "center" });
    }
    y += h + 10;
  }

  /* ======================= QUOTATION ======================= */
  if (isQ) {
    /* ---- cover: like the profile's front page ---- */
    P = []; pages.push(P);
    P.push({ k: "rect", x: 0, y: 0, w: PW, h: PH, fill: K.dark });
    A.cover.forEach(function (b) { P.push({ k: "poly", c: b[0], w: b[1], p: b[2] }) });
    logo(48, 46, 30, true);
    kicker(48, 276, "QUOTATION", true);
    var hl = wrap(s.project || "Our proposal", "D", 40, 470).slice(0, 3);
    hl.forEach(function (ln, i) { P.push({ k: "text", x: 48, y: 330 + i * 44, s: ln, f: "D", z: 40, c: K.white }) });
    var cy = 330 + (hl.length - 1) * 44 + 34;
    P.push({ k: "text", x: 48, y: cy, s: who ? "Prepared for " + who : "Prepared for", f: "S", z: 13, c: "#F2F4F5" });
    if (s.summary) para(48, cy + 24, s.summary, "R", 11.5, LT, 420, 17);
    var dy = 690, dc = [48, 228, 408];
    [["REFERENCE", ref || "—"], ["DATE OF ISSUE", longDate(s.issue)], ["VALID UNTIL", longDate(s.until)]].forEach(function (d, i) {
      small(dc[i], dy, d[0], K.pale);
      P.push({ k: "text", x: dc[i], y: dy + 18, s: wrap(d[1], "S", 10.5, 170)[0] || "", f: "S", z: 10.5, c: K.white });
    });
    P.push({ k: "line", x1: 48, y1: 752, x2: PW - 48, y2: 752, c: "#4A4F55", w: .75 });
    P.push({ k: "text", x: 48, y: 776, s: "Websites  ·  Google Ads  ·  Brand identity  ·  Social media", f: "R", z: 8.5, c: K.grey });
    P.push({ k: "text", x: PW - 48, y: 776, s: s.currency === "USD" ? "Prices in US dollars" : "Prices in Egyptian pounds", f: "R", z: 8.5, c: K.grey, a: "right" });

    /* ---- 01 proposal ---- */
    contPage();
    heading("01 · YOUR PROPOSAL", "What's included", s.intro);
    if (!s.items.length) { need(60); P.push({ k: "rect", x: L, y: y, w: CW, h: 58, fill: CARD, r: 12 }); P.push({ k: "text", x: L + CW / 2, y: y + 33, s: "Add services from the price list or a custom line.", f: "R", z: 9.5, c: K.grey, a: "center" }); y += 68 }
    s.items.forEach(function (it) { serviceCard(it) });
    y += 4;
    var adj = [];
    if (t.disc) adj.push(["Discount", "- " + money(t.disc)]);
    if (t.vatOnce) adj.push(["VAT 14%", money(t.vatOnce)]);
    if (t.discMonth) adj.push(["Discount, monthly", "- " + moneyMo(t.discMonth, 1)]);
    if (t.vatMonth) adj.push(["VAT 14%, monthly", moneyMo(t.vatMonth, 1)]);
    adjustments(adj);
    var b = [];
    if (t.once > 0 || !t.month) b.push(["Total, one-time", money(t.totalOnce)]);
    if (t.month > 0) b.push(["Total per month", moneyMo(t.totalMonth, 1)]);
    banner(b);
    if (s.notes) { y += 24; need(40); small(L, y, "NOTES"); y += 16; y += para(L, y, s.notes, "R", 9.8, K.ink, CW, 14) }

    /* ---- 02 terms: like the price list's "good to know" page ---- */
    contPage();
    heading("02 · TERMS", "Terms and conditions", "");
    var termsPage = pages.length;
    var terms = s.terms.split("\n").map(function (x) { return x.trim() }).filter(Boolean).map(function (line) {
      var m = line.match(/^([^:]{1,40}):\s*(.*)$/); return m ? [m[1], m[2]] : ["", line];
    });
    /* right column first, so the list can flow round it */
    var rx = L + 330, rw = R - rx, ry = y;
    var ord = ["Review this quotation", "Sign the acceptance page", t.totalOnce > 0 ? "Pay the first 50%" : "Pay the first month", "Work starts on the agreed date"];
    P.push({ k: "rect", x: rx, y: ry, w: rw, h: 172, fill: K.dark, r: 14 });
    P.push({ k: "text", x: rx + 18, y: ry + 28, s: "Next steps", f: "D", z: 13.5, c: K.white });
    ord.forEach(function (o, i) {
      var oy = ry + 54 + i * 29;
      P.push({ k: "circle", x: rx + 29, y: oy, r: 10, fill: K.teal });
      P.push({ k: "text", x: rx + 29, y: oy + 3.4, s: String(i + 1), f: "S", z: 9, c: K.white, a: "center" });
      wrap(o, "R", 9.5, rw - 62).slice(0, 2).forEach(function (ln, j) { P.push({ k: "text", x: rx + 48, y: oy + 3.4 + j * 11.5 - (wrap(o, "R", 9.5, rw - 62).length > 1 ? 5 : 0), s: ln, f: "R", z: 9.5, c: K.white }) });
    });
    ry += 184;
    P.push({ k: "rect", x: rx, y: ry, w: rw, h: 92, fill: SOFTBOX, r: 14, stroke: EDGE, sw: .75 });
    P.push({ k: "text", x: rx + 18, y: ry + 26, s: "Valid until", f: "S", z: 10.5, c: K.ink });
    P.push({ k: "text", x: rx + 18, y: ry + 44, s: longDate(s.until), f: "R", z: 11, c: K.ink });
    para(rx + 18, ry + 62, "Signing fixes these prices for your project.", "R", 8.8, K.muted, rw - 36, 12);
    ry += 104;
    var ch = 34 + contacts.length * 20 + 6;
    P.push({ k: "rect", x: rx, y: ry, w: rw, h: ch, fill: SOFTBOX, r: 14, stroke: EDGE, sw: .75 });
    P.push({ k: "text", x: rx + 18, y: ry + 26, s: "Contact us", f: "S", z: 10.5, c: K.ink });
    contacts.forEach(function (c, i) {
      var cyy = ry + 48 + i * 20;
      P.push({ k: "text", x: rx + 18, y: cyy, s: c[0], f: "S", z: 8.8, c: K.muted });
      if (c[1]) P.push({ k: "text", x: rx + 82, y: cyy, s: wrap(c[1], "R", 8.8, rw - 96)[0], f: "R", z: 8.8, c: K.ink });
      else P.push({ k: "line", x1: rx + 82, y1: cyy + 2, x2: rx + rw - 18, y2: cyy + 2, c: "#A9B1B9", w: .6, dash: true });
    });
    var lw = 300;
    terms.forEach(function (tm, i) {
      var bl = wrap(tm[1], "R", 9, lw - 30);
      var h = 16 + bl.length * 12 + 11;
      if (need(h)) { lw = CW }
      P.push({ k: "line", x1: L, y1: y, x2: L + lw, y2: y, c: EDGE, w: .75 });
      P.push({ k: "text", x: L, y: y + 18, s: String(i + 1).padStart(2, "0"), f: "S", z: 9, c: K.teal });
      P.push({ k: "text", x: L + 30, y: y + 18, s: tm[0] || ("Term " + (i + 1)), f: "S", z: 10.5, c: K.ink });
      bl.forEach(function (ln, j) { P.push({ k: "text", x: L + 30, y: y + 31 + j * 12, s: ln, f: "R", z: 9, c: "#262C33" }) });
      y += h;
    });

    /* ---- 03 order form ---- */
    contPage();
    heading("03 · ACCEPTANCE", "Acceptance", "Sign below to accept the services, fees and terms in this quotation.");
    function rowCard(rows, total) {
      var hh = 30 + rows.length * 23 + (total ? total.length * 28 + 8 : 0) + 6;
      need(hh);
      P.push({ k: "rect", x: L, y: y, w: CW, h: hh, fill: CARD, r: 12 });
      small(L + 20, y + 22, "SUMMARY OF FEES"); small(L + 320, y + 22, "BILLING"); P.push({ k: "text", x: R - 20, y: y + 22, s: "FEE", f: "S", z: 7.4, c: K.muted, cs: 1.2, a: "right" });
      var yy = y + 30;
      rows.forEach(function (r) {
        P.push({ k: "line", x1: L + 14, y1: yy, x2: R - 14, y2: yy, c: HAIR, w: .7 });
        P.push({ k: "text", x: L + 20, y: yy + 16, s: wrap(r[0], "R", 9.6, 290)[0] || "", f: "R", z: 9.6, c: K.ink });
        P.push({ k: "text", x: L + 320, y: yy + 16, s: r[1], f: "R", z: 9.4, c: K.muted });
        P.push({ k: "text", x: R - 20, y: yy + 16, s: r[2], f: "S", z: 9.6, c: K.ink, a: "right" });
        yy += 23;
      });
      if (total) {
        P.push({ k: "line", x1: L + 14, y1: yy, x2: R - 14, y2: yy, c: K.ink, w: 1 });
        yy += 8;
        total.forEach(function (r) {
          P.push({ k: "text", x: L + 20, y: yy + 17, s: r[0], f: "S", z: 10.5, c: K.ink });
          P.push({ k: "text", x: R - 20, y: yy + 18, s: r[1], f: "D", z: 14, c: K.ink, a: "right" });
          yy += 28;
        });
      }
      y += hh + 14;
    }
    var orows = s.items.map(function (it) { var q = num(it.qty || 1); return [(it.title || "Untitled service") + (q !== 1 ? "  (" + fmt(q) + " × " + fmt(num(it.price)) + ")" : ""), it.billing === "month" ? "Monthly" : "One-time", moneyMo(q * num(it.price), it.billing === "month")] });
    if (t.disc) orows.push(["Discount", "One-time", "- " + money(t.disc)]);
    if (t.vatOnce) orows.push(["VAT 14%", "One-time", money(t.vatOnce)]);
    if (t.discMonth) orows.push(["Discount", "Monthly", "- " + moneyMo(t.discMonth, 1)]);
    if (t.vatMonth) orows.push(["VAT 14%", "Monthly", moneyMo(t.vatMonth, 1)]);
    var tot = [];
    if (t.totalOnce > 0 || !t.month) tot.push(["Total, one-time", money(t.totalOnce)]);
    if (t.totalMonth > 0) tot.push(["Total per month", moneyMo(t.totalMonth, 1)]);
    rowCard(orows.length ? orows : [["No services yet", "", ""]], tot);
    /* payment plan in a soft teal card */
    var plan = [];
    if (t.totalOnce > 0) { plan.push(["First payment · on signing", "50%", money(t.totalOnce / 2)]); plan.push(["Final payment · on delivery of the final work", "50%", money(t.totalOnce / 2)]) }
    if (t.totalMonth > 0) plan.push(["Monthly fee · paid before each month starts", "Monthly", moneyMo(t.totalMonth, 1)]);
    if (plan.length) {
      var ph = 34 + plan.length * 20 + 8;
      need(ph);
      P.push({ k: "rect", x: L, y: y, w: CW, h: ph, fill: K.soft, r: 12 });
      P.push({ k: "text", x: L + 20, y: y + 24, s: "Payment schedule", f: "D", z: 11.5, c: K.teal });
      plan.forEach(function (p, i) {
        var py = y + 48 + i * 20;
        P.push({ k: "text", x: L + 20, y: py, s: p[0], f: "R", z: 9.6, c: K.ink });
        P.push({ k: "text", x: L + 320, y: py, s: p[1], f: "R", z: 9.4, c: K.teal });
        P.push({ k: "text", x: R - 20, y: py, s: p[2], f: "S", z: 9.6, c: K.ink, a: "right" });
      });
      y += ph + 16;
    }
    /* signatures: a real signing block, with open space to sign */
    var SH = 156;
    need(30 + SH);
    P.push({ k: "text", x: L, y: y + 6, s: "Authorised signatures", f: "D", z: 15, c: K.ink });
    P.push({ k: "text", x: R, y: y + 6, s: "Terms on page " + termsPage + "  ·  Return the signed page by WhatsApp or email", f: "R", z: 8.6, c: K.muted, a: "right" });
    y += 20;
    var bw = (CW - 16) / 2;
    [["For Ardent Creative Studios", cfg.sign], ["For " + (who || "the client"), s.client.company ? s.client.name : ""]].forEach(function (c, j) {
      var bx = L + j * (bw + 16);
      P.push({ k: "rect", x: bx, y: y, w: bw, h: SH, fill: CARD, r: 12 });
      P.push({ k: "text", x: bx + 18, y: y + 26, s: wrap(c[0], "D", 11.5, bw - 36)[0] || "", f: "D", z: 11.5, c: K.ink });
      /* open signing area */
      P.push({ k: "rect", x: bx + 14, y: y + 38, w: bw - 28, h: 58, fill: "#F5F7F9", r: 8 });
      P.push({ k: "line", x1: bx + 24, y1: y + 84, x2: bx + bw - 24, y2: y + 84, c: K.ink, w: .8 });
      P.push({ k: "text", x: bx + 24, y: y + 52, s: "Signature", f: "R", z: 8.2, c: K.muted });
      /* name and date */
      [["Name", c[1]], ["Date", ""]].forEach(function (r, k) {
        var ly = y + 118 + k * 22;
        P.push({ k: "text", x: bx + 18, y: ly, s: r[0], f: "R", z: 8.8, c: K.muted });
        if (r[1]) P.push({ k: "text", x: bx + 62, y: ly - 1, s: wrap(r[1], "S", 9.2, bw - 90)[0], f: "S", z: 9.2, c: K.ink });
        P.push({ k: "line", x1: bx + 62, y1: ly + 3, x2: bx + bw - 18, y2: ly + 3, c: "#A9B1B9", w: .6 });
      });
    });
    y += SH;
  }

  /* ======================= INVOICE ======================= */
  else {
    lightPage();
    P.push({ k: "rect", x: 0, y: 0, w: PW, h: 250, fill: K.dark });
    A.band.forEach(function (b2) { P.push({ k: "poly", c: b2[0], w: b2[1], p: b2[2] }) });
    logo(48, 40, 28, true);
    kicker(48, 140, "INVOICE", true);
    P.push({ k: "text", x: 48, y: 190, s: "Invoice", f: "D", z: 40, c: K.white });
    var meta = [s.number || "", "Issued " + longDate(s.issue), "Due " + longDate(s.until)];
    var mx = 48;
    meta.forEach(function (m, i) { P.push({ k: "text", x: mx, y: 220, s: m, f: i ? "R" : "S", z: 10, c: i ? LT : K.white }); mx += tw(m, i ? "R" : "S", 10) + 22 });
    y = 280;
    /* billed to + details, two cards */
    var cw2 = (CW - 14) / 2;
    var left = [who || "Client name"], lsub = [];
    if (s.client.company && s.client.name) lsub.push("Attn: " + s.client.name);
    if (s.client.contact) lsub = lsub.concat(wrap(s.client.contact, "R", 9.2, cw2 - 36));
    var det = [["Project", s.project || "—"], ["Quotation", s.qref || "—"], ["Currency", s.currency === "USD" ? "US dollar (USD)" : "Egyptian pound (EGP)"]];
    var detL = det.map(function (d) { return wrap(d[1], "S", 9.4, cw2 - 110) });
    var detH = detL.reduce(function (a, l) { return a + Math.max(1, l.length) * 12.5 + 7.5 }, 0);
    var chh = Math.max(64 + lsub.length * 13, 40 + detH) + 12;
    P.push({ k: "rect", x: L, y: y, w: cw2, h: chh, fill: CARD, r: 12 });
    small(L + 18, y + 24, "BILLED TO");
    P.push({ k: "text", x: L + 18, y: y + 44, s: wrap(left[0], "D", 13, cw2 - 36)[0], f: "D", z: 13, c: who ? K.ink : K.grey });
    lsub.forEach(function (ln, i) { P.push({ k: "text", x: L + 18, y: y + 62 + i * 13, s: ln, f: "R", z: 9.2, c: K.muted }) });
    var dx = L + cw2 + 14;
    P.push({ k: "rect", x: dx, y: y, w: cw2, h: chh, fill: CARD, r: 12 });
    small(dx + 18, y + 24, "DETAILS");
    var dyy = y + 46;
    det.forEach(function (d, i) {
      P.push({ k: "text", x: dx + 18, y: dyy, s: d[0], f: "R", z: 9.2, c: K.muted });
      detL[i].forEach(function (ln, j) { P.push({ k: "text", x: dx + 92, y: dyy + j * 12.5, s: ln, f: "S", z: 9.4, c: K.ink }) });
      dyy += Math.max(1, detL[i].length) * 12.5 + 7.5;
    });
    y += chh + 24;
    /* items */
    if (!s.items.length) { P.push({ k: "rect", x: L, y: y, w: CW, h: 58, fill: CARD, r: 12 }); P.push({ k: "text", x: L + CW / 2, y: y + 33, s: "Add services from the price list or a custom line.", f: "R", z: 9.5, c: K.grey, a: "center" }); y += 68 }
    s.items.forEach(function (it) { serviceCard(it) });
    y += 6;
    var adj2 = [["Subtotal", money(t.once)]];
    if (t.disc) adj2.push(["Discount", "- " + money(t.disc)]);
    if (t.vatOnce) adj2.push(["VAT 14%", money(t.vatOnce)]);
    if (t.paid) { adj2.push(["Total", money(t.totalOnce)]); adj2.push(["Already paid", "- " + money(t.paid)]) }
    var rw2 = 206, rx2 = R - rw2, lw2 = CW - rw2 - 16;
    var pd = [["Bank", cfg.bank], ["Account name", cfg.accname], ["Account number", cfg.accno], ["IBAN / SWIFT", cfg.iban], ["InstaPay", cfg.instapay]];
    var shown = pd.filter(function (p) { return p[1] });
    var rowsP = shown.length ? shown : [["Bank", ""], ["Account name", ""], ["Account number", ""]];
    var noteL = wrap(s.payNote || "", "R", 8.8, lw2 - 40);
    var bh = 46 + rowsP.length * 18 + (noteL.length ? 10 + noteL.length * 12 : 0) + 12;
    var rh = adj2.length * 19 + 10 + 74;
    need(Math.max(bh, rh) + 10);
    var top = y;
    /* right: the sums and the amount due */
    adj2.forEach(function (r) {
      P.push({ k: "text", x: rx2, y: y + 13, s: r[0], f: "R", z: 9.4, c: K.muted });
      P.push({ k: "text", x: R, y: y + 13, s: r[1], f: "S", z: 9.4, c: K.ink, a: "right" });
      y += 19;
    });
    y += 10;
    P.push({ k: "rect", x: rx2, y: y, w: rw2, h: 74, fill: K.teal, r: 12 });
    P.push({ k: "text", x: rx2 + 18, y: y + 24, s: t.paid ? "Balance due" : "Total due", f: "S", z: 9, c: "#CFE7E8" });
    P.push({ k: "text", x: rx2 + 18, y: y + 46, s: money(t.paid ? t.balance : t.totalOnce), f: "D", z: 19, c: K.white });
    P.push({ k: "text", x: rx2 + 18, y: y + 62, s: "Pay by " + longDate(s.until), f: "R", z: 8.6, c: "#CFE7E8" });
    var rightEnd = y + 74;
    /* left: payment details */
    P.push({ k: "rect", x: L, y: top, w: lw2, h: bh, fill: CARD, r: 12 });
    P.push({ k: "text", x: L + 20, y: top + 28, s: "Payment details", f: "D", z: 13, c: K.ink });
    var py2 = top + 50;
    rowsP.forEach(function (p) {
      P.push({ k: "text", x: L + 20, y: py2, s: p[0], f: "R", z: 9.2, c: K.muted });
      if (p[1]) P.push({ k: "text", x: L + 118, y: py2, s: wrap(p[1], "S", 9.4, lw2 - 138)[0], f: "S", z: 9.4, c: K.ink });
      else P.push({ k: "line", x1: L + 118, y1: py2 + 2, x2: L + lw2 - 20, y2: py2 + 2, c: "#A9B1B9", w: .6, dash: true });
      py2 += 18;
    });
    if (noteL.length) { py2 += 6; noteL.forEach(function (ln, j) { P.push({ k: "text", x: L + 20, y: py2 + j * 12, s: ln, f: "R", z: 8.8, c: "#262C33" }) }) }
    y = Math.max(rightEnd, top + bh) + 26;
    if (s.notes) { need(40); small(L, y, "NOTES"); y += 16; y += para(L, y, s.notes, "R", 9.8, K.ink, CW, 14) + 14 }
    need(30);
    P.push({ k: "text", x: L, y: y + 8, s: "Thank you for working with Ardent Creative Studios.", f: "D", z: 13, c: K.teal });
  }

  /* footer on every page but the quotation cover */
  var filled = contacts.filter(function (c) { return c[1] }).map(function (c) { return c[0] + " " + c[1] });
  pages.forEach(function (pg, i) {
    if (isQ && i === 0) return;
    pg.push({ k: "text", x: L, y: 814, s: "Ardent Creative Studios", f: "R", z: 9, c: K.muted });
    if (!isQ && filled.length) pg.push({ k: "text", x: L + CW / 2, y: 814, s: wrap(filled.join("   ·   "), "R", 8, 330)[0], f: "R", z: 8, c: K.muted, a: "center" });
    pg.push({ k: "text", x: R, y: 814, s: "Page " + (i + 1) + " of " + pages.length, f: "R", z: 9, c: K.muted, a: "right" });
  });
  return pages;
}

/* ---------------- renderer 1: SVG preview ---------------- */
var NS = "http://www.w3.org/2000/svg";
function svgPage(ops) {
  var sv = document.createElementNS(NS, "svg");
  sv.setAttribute("viewBox", "0 0 " + PW + " " + PH);
  sv.setAttribute("role", "img"); sv.setAttribute("aria-label", "Page preview");
  ops.forEach(function (o) {
    var e;
    if (o.k === "rect") { e = document.createElementNS(NS, "rect"); e.setAttribute("x", o.x); e.setAttribute("y", o.y); e.setAttribute("width", o.w); e.setAttribute("height", o.h); e.setAttribute("fill", o.fill); if (o.r) { e.setAttribute("rx", o.r) } if (o.stroke) { e.setAttribute("stroke", o.stroke); e.setAttribute("stroke-width", o.sw || .7) } }
    else if (o.k === "circle") { e = document.createElementNS(NS, "circle"); e.setAttribute("cx", o.x); e.setAttribute("cy", o.y); e.setAttribute("r", o.r); e.setAttribute("fill", o.fill) }
    else if (o.k === "line") { e = document.createElementNS(NS, "line"); e.setAttribute("x1", o.x1); e.setAttribute("y1", o.y1); e.setAttribute("x2", o.x2); e.setAttribute("y2", o.y2); e.setAttribute("stroke", o.c); e.setAttribute("stroke-width", o.w); if (o.dash) e.setAttribute("stroke-dasharray", "2 2") }
    else if (o.k === "poly") { e = document.createElementNS(NS, "polyline"); e.setAttribute("points", o.p.map(function (q) { return q[0] + "," + q[1] }).join(" ")); e.setAttribute("fill", "none"); e.setAttribute("stroke", o.c); e.setAttribute("stroke-width", o.w); e.setAttribute("stroke-linecap", "round"); e.setAttribute("stroke-linejoin", "round") }
    else if (o.k === "shape") { e = document.createElementNS(NS, "polygon"); e.setAttribute("points", o.p.map(function (q) { return q[0] + "," + q[1] }).join(" ")); e.setAttribute("fill", o.fill) }
    else if (o.k === "text") {
      // placed exactly where the PDF puts it: same widths, no kerning
      var x0 = o.x; if (o.a === "right" || o.a === "center") { var w = tw(o.s, o.f, o.z, o.cs); x0 -= o.a === "right" ? w : w / 2 }
      e = document.createElementNS(NS, "text"); e.setAttribute("x", x0); e.setAttribute("y", o.y);
      e.setAttribute("font-family", FONT[o.f]); e.setAttribute("font-size", o.z); e.setAttribute("fill", o.c);
      e.setAttribute("style", "font-kerning:none;font-variant-ligatures:none");
      if (o.cs) e.setAttribute("letter-spacing", o.cs);
      e.setAttribute("xml:space", "preserve");
      e.textContent = o.s;
    }
    if (e) sv.appendChild(e);
  });
  return sv;
}

/* ---------------- renderer 2: the PDF ---------------- */
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] }
// A small PDF writer: A4 pages, solid colours, the three fonts embedded whole (so text can be copied and searched).
function buildPDF(pages) {
  var n = function (x) { return (Math.round(x * 100) / 100).toString() };
  var col = function (h) { return hexRGB(h).map(function (c) { return n(c / 255) }).join(" ") };
  var used = { D: {}, R: {}, S: {} }, K4 = 0.5523;
  function curveRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); var k = r * K4;
    return [n(x + r), n(y), "m", n(x + w - r), n(y), "l", n(x + w - r + k), n(y), n(x + w), n(y + r - k), n(x + w), n(y + r), "c",
      n(x + w), n(y + h - r), "l", n(x + w), n(y + h - r + k), n(x + w - r + k), n(y + h), n(x + w - r), n(y + h), "c",
      n(x + r), n(y + h), "l", n(x + r - k), n(y + h), n(x), n(y + h - r + k), n(x), n(y + h - r), "c",
      n(x), n(y + r), "l", n(x), n(y + r - k), n(x + r - k), n(y), n(x + r), n(y), "c", "h"].join(" ");
  }
  var streams = pages.map(function (ops) {
    var s = ["1 0 0 -1 0 " + n(PH) + " cm"];
    ops.forEach(function (o) {
      if (o.k === "rect") {
        s.push(col(o.fill) + " rg"); if (o.stroke) s.push(col(o.stroke) + " RG " + n(o.sw || .7) + " w");
        s.push((o.r ? curveRect(o.x, o.y, o.w, o.h, o.r) : n(o.x) + " " + n(o.y) + " " + n(o.w) + " " + n(o.h) + " re") + (o.stroke ? " B" : " f"));
      } else if (o.k === "circle") {
        var k = o.r * K4, x = o.x, y = o.y, r = o.r;
        s.push(col(o.fill) + " rg " + [n(x + r), n(y), "m", n(x + r), n(y + k), n(x + k), n(y + r), n(x), n(y + r), "c", n(x - k), n(y + r), n(x - r), n(y + k), n(x - r), n(y), "c",
          n(x - r), n(y - k), n(x - k), n(y - r), n(x), n(y - r), "c", n(x + k), n(y - r), n(x + r), n(y - k), n(x + r), n(y), "c", "f"].join(" "));
      } else if (o.k === "line") {
        s.push(col(o.c) + " RG " + n(o.w) + " w 0 J " + (o.dash ? "[2 2] 0 d " : "[] 0 d ") + n(o.x1) + " " + n(o.y1) + " m " + n(o.x2) + " " + n(o.y2) + " l S [] 0 d");
      } else if (o.k === "poly" || o.k === "shape") {
        var path = o.p.map(function (q, j) { return n(q[0]) + " " + n(q[1]) + (j ? " l" : " m") }).join(" ");
        if (o.k === "poly") s.push(col(o.c) + " RG " + n(o.w) + " w 1 J 1 j " + path + " S");
        else s.push(col(o.fill) + " rg " + path + " h f");
      } else if (o.k === "text") {
        var str = String(o.s), gl = glyphs(o.f, str), x0 = o.x;
        if (!gl.length) return;
        if (o.a === "right" || o.a === "center") { var w = tw(str, o.f, o.z, o.cs); x0 -= o.a === "right" ? w : w / 2 }
        gl.forEach(function (g) { used[o.f][g[0]] = g[1] });
        s.push("BT /F" + o.f + " " + n(o.z) + " Tf " + n(o.cs || 0) + " Tc " + col(o.c) + " rg 1 0 0 -1 " + n(x0) + " " + n(o.y) + " Tm <" +
          gl.map(function (g) { return ("000" + g[0].toString(16)).slice(-4) }).join("") + "> Tj ET");
      }
    });
    return s.join("\n");
  });
  // the objects, in order
  var objs = [], add = function (body) { objs.push(body); return objs.length };
  var hex16 = function (str) { var h = "FEFF"; for (var i = 0; i < str.length; i++) h += ("000" + str.charCodeAt(i).toString(16)).slice(-4); return "<" + h.toUpperCase() + ">" };
  var stream = function (dict, data) { return "<< " + dict + " /Length " + data.length + " >>\nstream\n" + data + "\nendstream" };
  var fontRefs = {};
  ["D", "R", "S"].forEach(function (f) {
    var F = readFont(f), sc = 1000 / F.em, gids = Object.keys(used[f]).map(Number).sort(function (a, b) { return a - b });
    if (!gids.length) return;
    var file = add(stream("/Length1 " + F.bin.length, F.bin));
    var desc = add("<< /Type /FontDescriptor /FontName /" + FONT[f] + " /Flags 32 /FontBBox [" + F.bbox.map(function (b) { return Math.round(b * sc) }).join(" ") + "] /ItalicAngle 0 /Ascent " +
      Math.round(F.asc * sc) + " /Descent " + Math.round(F.desc * sc) + " /CapHeight " + Math.round(F.asc * sc) + " /StemV 80 /FontFile2 " + file + " 0 R >>");
    var widths = gids.map(function (g) { return g + " [" + Math.round((F.adv[g] || 0) * sc) + "]" }).join(" ");
    var cid = add("<< /Type /Font /Subtype /CIDFontType2 /BaseFont /" + FONT[f] + " /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor " + desc + " 0 R /W [" + widths + "] /CIDToGIDMap /Identity >>");
    var bf = gids.map(function (g) { var u = used[f][g], h = ""; for (var i = 0; i < u.length; i++) h += ("000" + u.charCodeAt(i).toString(16)).slice(-4); return "<" + ("000" + g.toString(16)).slice(-4) + "> <" + h + ">" });
    var cmapBody = "/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
    for (var i = 0; i < bf.length; i += 100) cmapBody += Math.min(100, bf.length - i) + " beginbfchar\n" + bf.slice(i, i + 100).join("\n") + "\nendbfchar\n";
    cmapBody += "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend";
    var toU = add(stream("", cmapBody));
    fontRefs[f] = add("<< /Type /Font /Subtype /Type0 /BaseFont /" + FONT[f] + " /Encoding /Identity-H /DescendantFonts [" + cid + " 0 R] /ToUnicode " + toU + " 0 R >>");
  });
  var res = "<< /Font << " + Object.keys(fontRefs).map(function (f) { return "/F" + f + " " + fontRefs[f] + " 0 R" }).join(" ") + " >> >>";
  var pagesId = objs.length + 1 + streams.length * 2; // the page tree comes after every page and its content
  var kids = streams.map(function (st) {
    var c = add(stream("", st));
    return add("<< /Type /Page /Parent " + pagesId + " 0 R /MediaBox [0 0 " + n(PW) + " " + n(PH) + "] /Resources " + res + " /Contents " + c + " 0 R >>");
  });
  add("<< /Type /Pages /Kids [" + kids.map(function (k) { return k + " 0 R" }).join(" ") + "] /Count " + kids.length + " >>");
  var catalog = add("<< /Type /Catalog /Pages " + pagesId + " 0 R >>");
  var title = (state.type === "quote" ? "Quotation " : "Invoice ") + (state.number || "");
  var info = add("<< /Title " + hex16(title) + " /Author " + hex16("Ardent Creative Studios") + " /Creator " + hex16("Ardent Creative Studios") + " >>");
  var out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", offs = [];
  objs.forEach(function (body, i) { offs.push(out.length); out += (i + 1) + " 0 obj\n" + body + "\nendobj\n" });
  var xref = out.length;
  out += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + offs.map(function (o) { return ("000000000" + o).slice(-10) + " 00000 n \n" }).join("");
  out += "trailer\n<< /Size " + (objs.length + 1) + " /Root " + catalog + " 0 R /Info " + info + " 0 R >>\nstartxref\n" + xref + "\n%%EOF";
  var bytes = new Uint8Array(out.length);
  for (var b = 0; b < out.length; b++) bytes[b] = out.charCodeAt(b) & 255;
  return { bytes: bytes, output: function (kind) { return kind === "blob" ? new Blob([bytes], { type: "application/pdf" }) : bytes } };
}

/* the fonts, for the on-screen preview (the PDF carries its own copy) */
function buf(b64) { var s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer }
var fontsReady = Promise.all([["ArdentDisplay", "D"], ["ArdentText", "R"], ["ArdentTextSemi", "S"]].map(function (f) {
  try { var ff = new FontFace(f[0], buf(A.fonts[f[1]])); return ff.load().then(function (x) { document.fonts.add(x) }).catch(function () {}) } catch (e) { return Promise.resolve() }
}));
window.ArdentDocs = {
  ready: fontsReady,
  pages: function (s, cfg) { state = s; return layout(s, cfg).map(svgPage) },
  pdf: function (s, cfg) { state = s; return buildPDF(layout(s, cfg)) }
};
})();
