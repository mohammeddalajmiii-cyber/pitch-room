/* ----- Company: Ardent Creative Studios' profile, price list, brand guidelines, and its quotations and invoices -----
   Everyone on the team can open all of it. Planners (and the admin) make and change quotations and invoices.
   Quotations and invoices live in meta/cdocs (one map, items.<id>), the company's details in meta/company.
   The PDF pages are drawn by docs-kit.js, loaded only when a quotation or invoice is opened. */

var coDetails = {}, coDocs = {}, coLoaded = false;
var coEd = null;            // the quotation or invoice being edited: { s, dirty, key }
var coPriceCur = "EGP", coDocFilter = "all", coMoreOpen = false, coPrevT = 0, coKitP = null, coSaving = false;

const CO_PARTS = { profile: "Company profile", prices: "Price list", brand: "Brand guidelines", docs: "Quotations and invoices", details: "Our details" };
const CO_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const coNum = v => { const n = parseFloat(v); return isFinite(n) ? n : 0 };
const coFmt = n => (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: (Math.round(n * 100) % 100) ? 2 : 0, maximumFractionDigits: 2 });
const coLongDate = iso => { if (!iso) return ""; const p = iso.split("-"); return (+p[2]) + " " + CO_MONTHS[+p[1] - 1] + " " + p[0] };
const coAddDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d) };
const coMoney = (n, cur) => (cur || "EGP") + " " + coFmt(n);
const canMakeDocs = () => isAdmin || ideas.some(p => (p.status === "approved" || p.status === "completed") && canPlan(p));

// the sums: one-time and monthly, the discount, VAT (EGP only), what's already paid
function coTotals(s) {
  let once = 0, month = 0;
  (s.items || []).forEach(it => { const a = coNum(it.qty || 1) * coNum(it.price); if (s.type === "quote" && it.billing === "month") month += a; else once += a });
  const disc = Math.max(0, coNum(s.discount)), t = { once, month, disc: 0, discMonth: 0, vatOnce: 0, vatMonth: 0 };
  if (once > 0) t.disc = Math.min(disc, once); else t.discMonth = Math.min(disc, month);
  const o = once - t.disc, m = month - t.discMonth;
  if (s.vat && s.currency === "EGP") { t.vatOnce = o * .14; t.vatMonth = m * .14 }
  t.totalOnce = o + t.vatOnce; t.totalMonth = m + t.vatMonth;
  t.paid = Math.max(0, coNum(s.paid)); t.balance = t.totalOnce - t.paid;
  return t;
}
window.ArdentShared = { totals: coTotals, num: coNum, fmt: coFmt, longDate: coLongDate };

/* ---------- the price list (November 2026, valid until 28 February 2027) ---------- */
const CO_VALID = "28 February 2027";
const CO_PRICES = [
  { id: "web", name: "Websites", line: "Fast, mobile-first websites that make it easy for customers to contact you. You own the site once it is paid for.", items: [
    { f: ["1 page, 1 language", "Our layout in your colours", "Mobile-friendly and fast", "WhatsApp button and contact form", "Set up for Google search", "Text: yours, edited by us"], n: "Starter", t: "One page that gets you online fast", time: "5 working days", egp: 7500, usd: 450, q: "Website · Starter", d: "One-page website, mobile-friendly, WhatsApp button and contact form, set up for Google search." },
    { f: ["Up to 6 pages, English and Arabic", "Custom design", "Mobile-friendly and fast", "WhatsApp button and contact form", "Set up for Google search", "Analytics and conversion tracking", "Text: yours, edited by us"], n: "Business", rec: 1, t: "The full company website most businesses need: up to 6 pages in English and Arabic", time: "12 working days", egp: 18000, usd: 1200, q: "Website · Business", d: "Up to 6 pages in English and Arabic, custom design, analytics and conversion tracking." },
    { f: ["Up to 12 pages, English and Arabic", "Custom design and graphics", "Mobile-friendly and fast", "WhatsApp button and contact form", "Set up for Google search", "Analytics and conversion tracking", "Blog or news section you can edit", "Text: written by our team"], n: "Pro", t: "A bigger site, up to 12 pages, with content you update yourself", time: "20 working days", egp: 35000, usd: 2400, q: "Website · Pro", d: "Up to 12 pages in English and Arabic, custom design and graphics, a blog or news section you can edit." },
    { n: "Online store", t: "Products, cart, online payment and order management. Quoted after a short call.", from: 1, egp: 45000, usd: 3000, q: "Online store", d: "Products, cart, online payment and order management." },
    { n: "Website care plan", t: "Hosting, security updates, backups and small changes. Domain renewal billed yearly, at cost.", per: "month", egp: 1500, usd: 60, q: "Website care plan", d: "Hosting, security updates, backups and small text or image changes." }] },
  { id: "ads", name: "Google Ads", line: "We set up, run and improve campaigns so clients reach people who are already searching for what they sell.", items: [
    { n: "Account setup, once", t: "Google Ads account, conversion tracking and the first campaign, ready within 5 working days", egp: 3000, usd: 200, q: "Google Ads · account setup", d: "Google Ads account, conversion tracking and the first campaign, ready to launch." },
    { f: cur => ["1 Search campaign", "Keywords and ad writing", "Conversion tracking", "Optimization every week", "Monthly report", "Suits an ad budget up to " + (cur === "USD" ? "USD 2,000" : "EGP 30,000") + " a month"], n: "Starter", t: cur => `For a first campaign. Suits an ad budget up to ${cur === "USD" ? "USD 2,000" : "EGP 30,000"} a month`, per: "month", egp: 4000, usd: 300, q: "Google Ads management · Starter", d: "1 Search campaign, keywords and ads, weekly optimization, monthly report." },
    { f: cur => ["Up to 3 campaigns, including remarketing", "Keywords and ad writing", "Conversion tracking", "Optimization twice a week", "Landing page advice", "Monthly report and monthly review call", "Suits an ad budget up to " + (cur === "USD" ? "USD 5,000" : "EGP 75,000") + " a month"], n: "Growth", rec: 1, t: cur => `Up to 3 campaigns with remarketing and a monthly call. Ad budget up to ${cur === "USD" ? "USD 5,000" : "EGP 75,000"} a month`, per: "month", egp: 7500, usd: 550, q: "Google Ads management · Growth", d: "Up to 3 campaigns including remarketing, optimization twice a week, landing page advice, monthly report and call." },
    { f: cur => ["No limit on campaigns, including YouTube", "Keywords and ad writing", "Conversion tracking", "Optimization several times a week", "Landing page advice", "Report and review call every 2 weeks", "For ad budgets above " + (cur === "USD" ? "USD 5,000" : "EGP 75,000") + " a month", "12% of the ad budget, minimum " + (cur === "USD" ? "USD 800" : "EGP 10,000") + " a month"], n: "Scale", t: "12% of the ad budget, for large budgets. Report and call every 2 weeks", per: "month", min: 1, egp: 10000, usd: 800, q: "Google Ads management · Scale", d: "12% of the monthly ad budget, minimum fee shown. Campaigns as needed, report and call every 2 weeks." },
    { n: "Ad budget", t: "Goes to Google in full, with Google's invoice", per: "month", quoteOnly: 1, egp: 0, usd: 0, q: "Google Ads budget", d: "Ad budget paid to Google in full. Google's invoice is shared with you." }],
    note: cur => `The ad budget is separate from our fee and goes to Google in full. If the client pays it through us, we pass all of it on and show Google's invoice. We recommend at least ${cur === "USD" ? "USD 300" : "EGP 6,000"} a month.` },
  { id: "brand", name: "Brand identity and company profile", line: "A logo and look that fit the business, and a company profile buyers can read on their phone.", items: [
    { f: ["Logo design, brand colours and fonts", "Logo files: PNG, SVG, PDF in colour, black and white", "Company profile: 4 pages in English", "Text: yours, edited and laid out", "Service icons and WhatsApp QR code", "PDF for WhatsApp and email"], n: "Essential", t: "Logo, colours and fonts, and a 4-page profile in English", time: "6 working days", egp: 5000, usd: 350, q: "Brand identity · Essential", d: "Logo design, brand colours and fonts, logo files, a 4-page company profile in English." },
    { f: ["Logo design, brand colours and fonts", "Logo files: PNG, SVG, PDF in colour, black and white", "Company profile: 4 pages in English and 4 in Arabic", "Text: written by our team", "3 custom graphics, such as a map or timeline", "Service icons and WhatsApp QR code", "PDF for WhatsApp and email, plus print-ready PDF and source files"], n: "Professional", rec: 1, t: "Logo and a sales profile in English and Arabic, written by our team, with 3 custom graphics", time: "7 working days", egp: 8000, usd: 600, q: "Brand identity · Professional", d: "Logo design, brand colours and fonts, a 4-page profile in English and Arabic written by our team, 3 custom graphics, print-ready and source files." },
    { n: "Extra language", t: "The company profile in another language", egp: 1500, usd: 100, q: "Extra language edition", d: "The company profile in another language." },
    { n: "Stationery set", t: "Business card, letterhead and email signature", egp: 1500, usd: 100, q: "Stationery set", d: "Business card, letterhead and email signature." },
    { n: "Editable profile", t: "In PowerPoint or Canva, to update yourself", egp: 1000, usd: 70, q: "Editable profile", d: "The company profile in PowerPoint or Canva." }] },
  { id: "social", name: "Social media", line: "Instagram and TikTok content, scripted, made and posted by our team after the client approves it. 12 posts a month.", items: [
    { f: ["3 short videos for Reels and TikTok, up to 15 seconds", "5 carousels, up to 5 slides", "4 image posts", "12 posts a month, 3 a week"], n: "Basic", t: "3 short videos, 5 carousels, 4 image posts", per: "month", egp: 8000, usd: 550, q: "Social media · Basic", d: "12 posts a month on Instagram and TikTok: 3 short videos, 5 carousels, 4 image posts." },
    { f: ["4 short videos, up to 20 seconds", "4 carousels, up to 5 slides", "4 image posts", "12 posts a month, 3 a week", "Voiceover and subtitles on every video, Arabic or English", "4 stories a month", "1 ad campaign, set up and monitored"], n: "Standard", rec: 1, t: "4 videos with voiceover, 4 carousels, 4 image posts, 4 stories, 1 ad campaign", per: "month", egp: 10000, usd: 700, q: "Social media · Standard", d: "12 posts a month: 4 short videos with voiceover, 4 carousels, 4 image posts, 4 stories, 1 ad campaign." },
    { f: ["5 short videos, up to 25 seconds", "5 carousels, up to 5 slides", "2 image posts", "12 posts a month, 3 a week", "Voiceover and subtitles on every video, Arabic or English", "8 stories a month", "1 ad campaign, set up and monitored"], n: "Premium", t: "5 longer videos with voiceover, 5 carousels, 2 image posts, 8 stories, 1 ad campaign", per: "month", egp: 12000, usd: 850, q: "Social media · Premium", d: "12 posts a month: 5 longer videos with voiceover, 5 carousels, 2 image posts, 8 stories, 1 ad campaign." }],
    every: ["Captions and hashtags in Arabic and English", "Account setup once: bio, highlights and links", "A monthly calendar the client approves before we post", "A monthly report on what worked"],
    note: () => "Ad budgets for Meta and TikTok are not included. The client pays them directly, in an amount agreed before each campaign. Packages run month to month, each month paid before it starts." }
];
const coGoodToKnow = cur => [
  ["Payment", "One-time work: 50% to start and 50% on delivery. Monthly services: paid before each month. " + (cur === "USD" ? "International bank transfer within 5 days of the invoice; transfer fees are paid by the sender." : "Bank transfer or InstaPay, within 5 days of the invoice.")],
  ["Starting", "Work starts once the first payment and the client's content arrive. Timelines are in working days, Sunday to Thursday, and pause while a draft is with the client."],
  ["Approval", "Nothing goes live or goes out without the client's approval. Approval on WhatsApp or email counts as written approval."],
  ["Changes", "Changes before approval are part of the work. New requests after approval are quoted first."],
  ["Ownership", "Once paid in full, the final files, website and accounts are the client's. We show the work in our portfolio."],
  ["Monthly services", "Month to month. Either side can stop with 15 days' written notice before the next month. Paid months are not refunded."],
  ["Results", "We commit to delivering everything in the package, on time. Sales, followers and rankings can't honestly be guaranteed."],
  ["Taxes", cur === "USD" ? "Prices don't include local taxes. Any tax that applies in the client's country is added to the invoice." : "Prices don't include VAT. If VAT applies, 14% is added to the invoice."]];

/* ---------- quotations and invoices: wording ---------- */
const CO_LETTER = "In accordance with the information that was given to us, we hereby present to you our proposal: each service, what it includes, and its price.";
function coStdTerms(cur, until) {
  const pay = cur === "USD" ? "International bank transfer, within 5 days of each invoice. Transfer fees are paid by the sender." : "Bank transfer or InstaPay, within 5 days of each invoice.";
  const tax = cur === "USD" ? "Prices do not include local taxes. Any tax that applies in your country is added to the invoice." : "Prices do not include VAT unless it is shown above. If VAT applies, 14% is added to the invoice.";
  return [
    "Payment: One-time work is paid 50% on signing and 50% on delivery. Monthly services are paid before each month starts. " + pay,
    "Starting: Work starts once the first payment and your content arrive. Timelines are in working days, Sunday to Thursday, and pause while a draft is with you.",
    "Approval: Nothing goes live or goes out without your approval. Approval on WhatsApp or email counts as written approval.",
    "Changes: Changes before you approve are part of the work. New requests after approval are quoted first.",
    "Ownership: Once paid in full, the final files, your website and your accounts are yours. We show the work in our portfolio.",
    "Monthly services: These run month to month. Either side can stop with 15 days' written notice before the next month. Paid months are not refunded.",
    "Ad budgets: Ad budgets are separate from our fees and go to the ad platform in full.",
    "Results: We commit to delivering everything in this quotation, on time. Sales, followers and rankings depend on many things, so nobody can honestly guarantee them.",
    "Taxes: " + tax,
    "Validity: This quotation is valid until " + (coLongDate(until) || "the date shown above") + "."
  ].join("\n");
}
const coStdPayNote = cur => cur === "USD"
  ? "Please pay within 5 days by international bank transfer, using the invoice number as the payment reference. Transfer fees are paid by the sender."
  : "Please pay within 5 days by bank transfer or InstaPay, using the invoice number as the payment reference.";
const CO_STATUS = { quote: [["Draft", "Draft"], ["Sent", "Sent"], ["Accepted", "Client said yes"], ["Declined", "Client said no"]], invoice: [["Draft", "Draft"], ["Sent", "Sent"], ["Partly paid", "Partly paid"], ["Paid", "Paid"]] };
const coStatusName = d => ((CO_STATUS[d.type] || []).find(x => x[0] === d.status) || [0, d.status || "Draft"])[1];
const coKind = t => t === "invoice" ? "invoice" : "quotation";

function coBlank(type) {
  const iso = todayStr();
  const s = { id: null, type: type === "invoice" ? "invoice" : "quote", currency: "EGP", number: "", autoNumber: true, status: "Draft", issue: iso,
    until: coAddDays(iso, type === "invoice" ? 5 : 30), client: { name: "", company: "", contact: "" }, project: "", intro: CO_LETTER, summary: "", rev: "", qref: "",
    items: [], discount: "", paid: "", vat: false, terms: "", termsEdited: false, payNote: "", payEdited: false, notes: "" };
  s.terms = coStdTerms(s.currency, s.until); s.payNote = coStdPayNote(s.currency);
  return s;
}
// REF/ARD/YY/CLIENT-001 (counted per client) and INV/ARD/YY/001 (one count that never repeats)
const coClientCode = s => ((s.client.company || s.client.name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "CLT").padEnd(3, "X");
function coNextNumber(s) {
  const yy = (s.issue || todayStr()).slice(2, 4), others = Object.entries(coDocs).filter(([id]) => id !== s.id).map(([, d]) => d.number || "");
  let max = 0;
  if (s.type === "invoice") { for (const n of others) { const m = /^INV\/ARD\/\d{2}\/(\d+)$/.exec(n); if (m) max = Math.max(max, +m[1]) } return `INV/ARD/${yy}/${String(max + 1).padStart(3, "0")}` }
  const c = coClientCode(s), re = new RegExp(`^REF/ARD/${yy}/${c}-(\\d+)$`);
  for (const n of others) { const m = re.exec(n); if (m) max = Math.max(max, +m[1]) }
  return `REF/ARD/${yy}/${c}-${String(max + 1).padStart(3, "0")}`;
}
const coCfg = () => ({ whatsapp: "", email: "", website: "", instagram: "", sign: "", bank: "", accname: "", accno: "", iban: "", instapay: "", ...coDetails });
const coDocList = () => Object.entries(coDocs).map(([id, d]) => ({ ...d, id })).filter(d => d.type).sort((a, b) => (b.updated || 0) - (a.updated || 0));

/* ---------- the PDF tools: loaded the first time a quotation or invoice is opened ---------- */
function coLoadScript(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("load")) }; document.head.append(s) }) }
function coKit() {
  if (window.ArdentDocs) return window.ArdentDocs.ready.then(() => window.ArdentDocs);
  if (!coKitP) coKitP = coLoadScript(DOCS_KIT).then(() => window.ArdentDocs.ready).then(() => window.ArdentDocs)
    .catch(e => { coKitP = null; throw e });
  return coKitP;
}

/* ---------- small pieces ---------- */
const coBack = (href, label) => el("div", { class: "sp-top" }, el("a", { class: "pp-back", href }, nIc("back"), label));
// quotations and invoices live in Sales, so their pages go back there
const coBackSales = () => el("div", { class: "sp-top" }, el("a", { class: "pp-back", href: "#partners", onclick: () => { phTab = "docs" } }, nIc("back"), "Sales"));
const coRow = (icon, label, val, href, attn) => el("a", { class: "setrow2", href }, icon ? el("span", { class: "seticon2 s3", "aria-hidden": "true" }, IC[icon] != null ? i3(icon, 32) : i3("doc", 32)) : null,
  el("span", { class: "setrow2-name" }, label), val ? el("span", { class: "setrow2-val" + (attn ? " attn" : "") }, val) : null, el("span", { class: "chev2", "aria-hidden": "true" }, "›"));
const coKick = (t, extra) => el("div", { class: "mx-k" }, el("span", {}, t), extra || null);
function coCopy(text, ok) {
  const done = () => toast(ok || "Copied");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => toast("Couldn't copy. Press and hold to copy it yourself."));
  else toast("Couldn't copy. Press and hold to copy it yourself.");
}
function coTorch(onDark, size) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 60 100"); svg.setAttribute("width", size * .6); svg.setAttribute("height", size); svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<path d="M30 2C40 12 45 22 45 34A15 15 0 0 1 15 34C15 22 20 12 30 2Z" fill="${onDark ? "#5FB3A8" : "#0F5E57"}"/><path d="M30 21C34.5 26.5 36.5 31 36.5 38A6.5 6.5 0 0 1 23.5 38C23.5 31 25.5 26.5 30 21Z" fill="${onDark ? "#A8D8D0" : "#3E9C8F"}"/><path d="M20 66A10 10 0 0 1 40 66L36.5 92A6.5 6.5 0 0 1 23.5 92Z" fill="${onDark ? "#F2F4F5" : "#2B2E33"}"/>`;
  return svg;
}
const coLockup = (onDark, size = 34) => el("span", { class: "co-lockup" + (onDark ? " dark" : "") }, coTorch(onDark, size), el("span", { class: "co-word" }, el("b", {}, "Ardent"), " ", el("span", {}, "Creative Studios")));
// the official files, kept with the site in files/. A share link added in Our details takes their place.
const CO_FILES = [
  { key: "profile", name: "Company profile", file: "Ardent-Creative-Studios-Company-Profile.pdf", note: "For clients · 2026", size: "6.7 MB" },
  { key: "priceEGP", name: "Price list, EGP", file: "Ardent-Creative-Studios-Price-List-EGP.pdf", note: "For clients · valid until 28 Feb 2027", size: "0.5 MB" },
  { key: "priceUSD", name: "Price list, USD", file: "Ardent-Creative-Studios-Price-List-USD.pdf", note: "For clients · valid until 28 Feb 2027", size: "0.5 MB" },
  { key: "brand", name: "Brand guidelines", file: "Ardent-Creative-Studios-Brand-Guidelines.pdf", note: "For the team · version 1, Nov 2026", size: "0.5 MB" },
  { key: "priceBlank", name: "Price list, blank", file: "Ardent-Creative-Studios-Price-List-Blank.pdf", note: "For the team · empty prices to fill in", size: "0.5 MB" },
  { key: "example", name: "Example quotation", file: "Ardent-Creative-Studios-Example-Quotation.pdf", note: "For the team · how a finished quote looks", size: "0.3 MB" }];
const coFileUrl = key => {
  const own = ((coDetails.links || {})[key] || "").trim(), f = CO_FILES.find(x => x.key === key);
  return /^https?:\/\//i.test(own) ? own : f ? "files/" + f.file : "";
};
function coPdfLink(key, label) {
  const url = coFileUrl(key); if (!url) return null;
  return el("a", { class: "btn small primary co-pdf", href: url, target: "_blank", rel: "noopener" }, nIc("file"), label || "Open the PDF");
}
// one file as a row: tap to open it, the arrow to save it
function coFileRow(f) {
  const url = coFileUrl(f.key);
  return el("div", { class: "setrow2 static co-file" },
    el("a", { class: "co-file-main", href: url, target: "_blank", rel: "noopener" },
      el("span", { class: "seticon2 s3", "aria-hidden": "true" }, i3("doc", 32)),
      el("span", { class: "setrow2-name" }, el("b", {}, f.name), el("span", { class: "co-t" }, "PDF · " + f.size + " · " + f.note))),
    el("a", { class: "co-x", href: url, download: f.file, "aria-label": "Save " + f.name }, nIc("down")));
}
const coFileList = keys => el("div", { class: "setlist2 co-files" }, CO_FILES.filter(f => !keys || keys.includes(f.key)).map(coFileRow));

/* ---------- the page ---------- */
function renderCompany() {
  const box = $("#company"), r = route(), part = r.part || "";
  if (part === "doc" || part === "new") return renderCoEditor(box, r);
  coEd = null;
  box.classList.remove("co-has-bar");
  box.dataset.k = part; box.replaceChildren();
  if (CO_PARTS[part]) {
    box.append(part === "docs" ? coBackSales() : coBack("#company", "Company"), el("header", { class: "sp-head" }, el("h1", {}, CO_PARTS[part])));
    const body = el("div", { class: "sp-part co-part" }); box.append(body);
    return ({ profile: coProfile, prices: coPrices, brand: coBrand, docs: coAllDocs, details: coDetailsPage })[part](body);
  }
  const make = canMakeDocs(), docs = coDocList();
  // as in the laptop sample: a short head, the hero line, then three columns with 3D symbols
  const sym = n => typeof i3 === "function" ? i3(n, 28) : el("span", { class: "seticon2" }, nIc("file"));
  const head = (t, right) => el("div", { class: "cg-h" }, el("h2", {}, t), right || null);
  const link = (ic, t, sub, href, attn) => el("a", { class: "cg-row", href }, sym(ic), el("span", { class: "cg-t" }, el("b", {}, t), sub ? el("small", { class: attn ? "attn" : "" }, sub) : null), el("span", { class: "chev2", "aria-hidden": "true" }, "›"));
  const fileRow = f => { const url = coFileUrl(f.key); return el("div", { class: "cg-row" }, el("a", { class: "cg-main", href: url, target: "_blank", rel: "noopener" }, sym("doc"), el("span", { class: "cg-t" }, el("b", {}, f.name), el("small", {}, "PDF · " + f.size + (f.note ? " · " + f.note : "")))),
    el("a", { class: "cg-dl", href: url, download: f.file, "aria-label": "Save " + f.name, title: "Save" }, nIc("down"))) };
  const hasDetails = coDetails.whatsapp || coDetails.email;
  const colAbout = el("section", { class: "cg-col" }, head("About the company"), el("div", { class: "cg-list" },
    link("pencil", "Our details", hasDetails ? "Phone, email, address" : "Still empty", "#company-details", !hasDetails && make),
    link("building", "Company profile", "Who we are and our work", "#company-profile"),
    link("sheet", "Price list", "EGP and USD", "#company-prices"),
    link("star", "Brand guidelines", "Logo, colours, type", "#company-brand")));
  const forC = CO_FILES.filter(f => /^For clients/.test(f.note)), forT = CO_FILES.filter(f => !/^For clients/.test(f.note));
  const colFiles = el("section", { class: "cg-col" }, head("Files", el("span", { class: "cg-n" }, String(CO_FILES.length))),
    el("p", { class: "cg-sub" }, "For clients"), el("div", { class: "cg-list" }, forC.map(fileRow)),
    el("p", { class: "cg-sub" }, "For the team"), el("div", { class: "cg-list" }, forT.map(fileRow)));
  // as in the laptop sample: the company card, then About the company (quotations now live in Sales) and Files
  const salesRow = make && typeof phTab !== "undefined" ? el("div", { class: "cg-list cg-sales" }, el("a", { class: "cg-row", href: "#partners", onclick: () => { phTab = "docs" } }, sym("doc"), el("span", { class: "cg-t" }, el("b", {}, "Quotations and invoices are in Sales now")), el("span", { class: "chev2", "aria-hidden": "true" }, "›"))) : null;
  colAbout.append(salesRow || "");
  colFiles.append(el("p", { class: "cg-note" }, "The official PDFs. Click one to open it, or the arrow to save it and send it on WhatsApp or email."));
  box.append(el("header", { class: "cg-head" }, el("h1", {}, "Company"), el("p", {}, hasDetails ? "Everything a client might ask for." : make ? "Our details are still empty. Add them so every quotation carries them." : "Our details are still empty. Only an admin can add them.")),
    el("section", { class: "cg-hero" }, coMarkOnly(), el("div", {}, el("h2", {}, "Ardent Creative Studios"), el("p", { class: "cg-tag" }, "We make businesses easy to find and easy to choose."),
      el("p", {}, "Websites · Web apps · Google Ads · Brand identity · Social media"), el("p", {}, "Egypt · Europe · Gulf · English and Arabic"))),
    el("div", { class: "cg-cols cg-two" }, colAbout, colFiles));
}
// the torch on its own, for the Company hero
function coMarkOnly() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 60 100"); s.setAttribute("class", "cg-mark"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = '<path fill="#0F5E57" d="M30 2C40 12 45 22 45 34A15 15 0 0 1 15 34C15 22 20 12 30 2Z"/><path fill="#3E9C8F" d="M30 21C34.5 26.5 36.5 31 36.5 38A6.5 6.5 0 0 1 23.5 38C23.5 31 25.5 26.5 30 21Z"/><path fill="#2B2E33" d="M20 66A10 10 0 0 1 40 66L36.5 92A6.5 6.5 0 0 1 23.5 92Z"/>';
  return s;
}
function coDocRows(docs) {
  return el("div", { class: "setlist2" }, docs.map(d => {
    const t = coTotals(d), inv = d.type === "invoice", amount = inv && t.paid ? t.balance : t.totalOnce;
    const big = amount || !t.totalMonth ? coMoney(amount, d.currency) : coMoney(t.totalMonth, d.currency);
    const small = amount && t.totalMonth ? "+ " + coMoney(t.totalMonth, d.currency) + " a month" : !amount && t.totalMonth ? "a month" : inv && t.paid ? "still to pay" : "";
    return el("a", { class: "setrow2 co-doc", href: "#company-doc-" + d.id },
      el("span", { class: "setrow2-name" }, el("b", { class: "mo-name" }, d.client.company || d.client.name || "No client yet"),
        el("span", { class: "co-num" }, d.number || ""),
        el("span", { class: "co-meta" }, el("span", { class: "co-tag" + (inv ? " inv" : "") }, inv ? "Invoice" : "Quotation"), coStatusName(d))),
      el("span", { class: "co-sum" }, el("b", {}, big), small ? el("small", {}, small) : null),
      el("span", { class: "chev2", "aria-hidden": "true" }, "›"));
  }));
}
function coAllDocs(body) {
  const all = coDocList(), list = all.filter(d => coDocFilter === "all" || d.type === coDocFilter);
  if (canMakeDocs()) body.append(el("div", { class: "co-make" },
    el("a", { class: "btn primary", href: "#company-new-quote" }, nIc("plus"), "New quotation"),
    el("a", { class: "btn", href: "#company-new-invoice" }, nIc("plus"), "New invoice")));
  body.append(el("div", { class: "seg seg-wide", role: "group", "aria-label": "Show" },
    [["all", "All"], ["quote", "Quotations"], ["invoice", "Invoices"]].map(([v, l]) => el("button", { "aria-pressed": String(coDocFilter === v), onclick: () => { coDocFilter = v; render() } },
      l + " (" + (v === "all" ? all.length : all.filter(d => d.type === v).length) + ")"))));
  body.append(list.length ? coDocRows(list) : el("div", { class: "mx-card mx-empty" }, el("b", {}, "Nothing here yet"), el("span", {}, "Saved quotations and invoices show up here, newest first.")));
  body.append(coKick("How a finished quotation looks"), coFileList(["example"]),
    el("p", { class: "co-small" }, "Quotations are numbered REF/ARD/YY/CLIENT-001, invoices INV/ARD/YY/001. One-time work is paid 50% to start and 50% on delivery, monthly services before each month. Documents are signed only, never stamped."));
}

/* ---------- company profile: the same content as the official PDF (2026) ---------- */
const CO_INTRO = "Ardent Creative Studios makes businesses easy to find and easy to choose. One team builds websites and web apps, runs Google Ads, and makes brand identities, company profiles and social media for businesses in Egypt, Europe and the Gulf, in English and Arabic.";
const CO_JOURNEY = [
  ["They see you", "Social media", "Instagram and TikTok from a monthly plan you approve first."],
  ["They search", "Google Ads", "Shown the moment people search. A clear monthly report."],
  ["They visit", "Website", "English and Arabic built right to left, WhatsApp buttons, ready for Google."],
  ["They book", "Web apps and booking", "Booking flows, dashboards and front-desk systems."],
  ["They remember", "Brand identity and profiles", "Logo, colours, fonts and company profiles."]];
const CO_STEPS = [["First call", "We learn your business and your goal."], ["Written quote", "Price and timeline, before any work."], ["We build", "Follow every step on your project page."],
  ["You approve", "Nothing goes live without your yes."], ["Hand over", "Files, website and accounts are yours."]];
const CO_WORK = [
  { kick: "Recent work · 01", name: "Hainan Sino", line: "Trading and sourcing, China to Egypt and East Africa.", img: "files/work-hainan-sino.jpg", w: 1100, h: 887, alt: "Hainan Sino company profile pages: the cover with their refined logo, the route map page and the phone version",
    rows: [["The challenge", "Keep the client's own logo, and work in three languages."], ["What we did", "Refined identity, a phone-first company profile, stationery and templates."]],
    tags: ["Brand identity", "Company profile", "Stationery and templates", "EN · AR · SW"], foot: "Real delivered pages. Their palette, built to read on phones." },
  { kick: "Recent work · 02 · Rehab, Cairo", name: "Go Padel Avenue", line: "A full bilingual booking platform for a padel facility.", img: "files/work-go-padel.jpg", w: 1100, h: 1014, alt: "Go Padel Avenue booking site on a laptop and a phone, in English and Arabic",
    rows: [["What we did", "A live booking site in English and Arabic, built right to left, with user and admin dashboards."]],
    tags: ["EN / AR, right to left", "No double bookings", "User and admin dashboards"], foot: "Live site, English and Arabic, in the client's own palette." },
  { kick: "Concept project · 03 · New Cairo", name: "Trampoline park system", line: "One system for a family trampoline park. Client not named.", img: "files/work-trampoline.jpg", w: 920, h: 1060, alt: "Trampoline park front-desk screen with sessions and bar orders, and a phone shop",
    rows: [["What we did", "A website, a front-desk and bar system for sessions, bookings and orders, and an online shop concept."]],
    tags: ["Website", "Front desk and bar system", "Online shop concept"], foot: "Illustration." }];
function coProfile(body) {
  const sec = (kick, title, ...kids) => el("section", { class: "mx-card co-sec" }, el("div", { class: "co-kick" }, kick), title ? el("h2", {}, title) : null, ...kids);
  const chips = (list, cls) => el("div", { class: "co-chips" + (cls ? " " + cls : "") }, list.map(t => el("span", {}, t)));
  const link = coFileUrl("profile"), abs = link ? new URL(link, location.href).href : "";
  body.append(el("div", { class: "co-actions" }, coPdfLink("profile", "Open the profile PDF"),
    el("button", { class: "btn small", onclick: () => coCopy(CO_INTRO + (abs ? "\n\nOur company profile: " + abs : ""), "Intro copied. Paste it in WhatsApp or an email") }, nIc("copy"), "Copy a short intro")));
  body.append(
    el("section", { class: "mx-card co-cover" }, coLockup(true, 40),
      el("h2", {}, "We make businesses ", el("em", {}, "easy to find"), " and easy to choose."),
      chips(["Websites", "Web apps", "Google Ads", "Brand identity", "Social media"]),
      el("div", { class: "co-cover-foot" }, el("span", {}, "Egypt · Europe · Gulf"), el("span", {}, "English · ", el("span", { lang: "ar", dir: "rtl" }, "العربية")))),
    sec("What we do", "Your customer's journey. Built by one team.",
      el("ol", { class: "co-journey" }, CO_JOURNEY.map(([k, t, d], i) => el("li", { class: i === 4 ? "last" : "" },
        el("span", { class: "co-jn" }, String(i + 1).padStart(2, "0")), el("span", { class: "co-jk" }, k), el("b", {}, t), el("span", { class: "co-jd" }, d)))),
      el("p", { class: "co-small" }, "Google Ads: you pay the ad budget directly to Google, plus our monthly management fee.")),
    sec("How we work", "Five clear steps, from first call to launch.",
      el("ol", { class: "co-points" }, CO_STEPS.map(([t, d]) => el("li", {}, el("b", {}, t), el("span", {}, d))))),
    el("section", { class: "mx-card co-sec co-teal" }, el("div", { class: "co-kick" }, "Your project page"), el("h2", {}, "See where things stand, any time."),
      el("p", {}, "Every client gets a private page with a direct line to the team."), chips(["Progress", "Next steps", "Payments", "Message the team"], "soft")),
    ...CO_WORK.map(w => sec(w.kick, w.name, el("p", { class: "co-lead" }, w.line),
      el("img", { class: "co-shot", src: w.img, alt: w.alt, width: w.w, height: w.h, loading: "lazy", decoding: "async" }),
      el("div", { class: "co-kv stack" }, w.rows.map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v)))),
      chips(w.tags), el("p", { class: "co-small" }, w.foot))),
    sec("Prices", "Clear prices, in writing.", coPriceGlance(),
      el("p", { class: "co-small" }, "Every project starts with a written quote for its exact scope. ", el("a", { href: "#company-prices" }, "See the full price list"))),
    sec("Contact", "Let's talk about your business.", el("p", {}, "Tell us what you need. You'll get a written quote first."), coContactList(),
      el("p", { class: "co-small" }, "Ardent Creative Studios · Sunday to Thursday")));
}
// the "from" prices, both currencies, as in the profile
function coPriceGlance() {
  const from = (g, n) => CO_PRICES.find(x => x.id === g).items.find(x => x.n === n);
  const rows = [["Website", "One-time · from", from("web", "Starter")], ["Web app and booking system", "One-time · quoted after a short call", null],
    ["Google Ads management", "A month · from · ad budget paid to Google", from("ads", "Starter")], ["Brand identity and company profile", "One-time · from", from("brand", "Essential")],
    ["Social media", "A month · from", from("social", "Basic")]];
  return el("div", { class: "setlist2 co-prices" }, rows.map(([n, t, it]) => el("div", { class: "setrow2 static co-price" },
    el("span", { class: "setrow2-name" }, el("b", {}, n), el("span", { class: "co-t" }, t)),
    el("span", { class: "co-amt" }, it ? ["EGP " + coFmt(it.egp), el("small", { class: "co-usd" }, "USD " + coFmt(it.usd))] : el("small", {}, "On request")))));
}
function coContactList() {
  const rows = [["WhatsApp", coDetails.whatsapp], ["Email", coDetails.email], ["Website", coDetails.website], ["Instagram", coDetails.instagram]].filter(x => x[1]);
  if (!rows.length) return el("p", { class: "co-small" }, isAdmin ? el("span", {}, "No contact details yet. ", el("a", { href: "#company-details" }, "Add them")) : "No contact details yet.");
  return el("div", { class: "co-kv" }, rows.map(([k, v]) => el("div", {}, el("span", {}, k), el("b", {}, v))));
}

/* ---------- price list ---------- */
function coPrices(body) {
  const cur = coPriceCur, price = it => cur === "USD" ? it.usd : it.egp;
  body.append(el("div", { class: "co-actions" },
    el("div", { class: "seg", role: "group", "aria-label": "Currency" }, ["EGP", "USD"].map(c => el("button", { "aria-pressed": String(cur === c), onclick: () => { coPriceCur = c; render() } }, c))),
    coPdfLink(cur === "USD" ? "priceUSD" : "priceEGP", "Open the " + cur + " PDF")));
  body.append(el("p", { class: "co-lead" }, `Prices in ${cur === "USD" ? "US dollars" : "Egyptian pounds"}, valid until ${CO_VALID}. A written quote fixes the final price for each project.`));
  for (const g of CO_PRICES) {
    body.append(coKick(g.name), el("p", { class: "co-lead" }, g.line));
    body.append(el("div", { class: "setlist2 co-prices" }, g.items.filter(it => !it.quoteOnly).map(it => {
      const f = typeof it.f === "function" ? it.f(cur) : it.f;
      return el("div", { class: "setrow2 static co-price" },
        el("span", { class: "setrow2-name" }, el("b", {}, it.n, it.rec ? el("span", { class: "co-rec" }, "Most picked") : null),
          el("span", { class: "co-t" }, typeof it.t === "function" ? it.t(cur) : it.t), it.time ? el("span", { class: "co-time" }, "Ready in " + it.time) : null,
          f ? el("details", { class: "co-inc" }, el("summary", {}, "What's included"), el("ul", {}, f.map(x => el("li", {}, x)))) : null),
        el("span", { class: "co-amt" }, it.from ? el("small", {}, "from ") : it.min ? el("small", {}, "min. ") : null, cur + " " + coFmt(price(it)), it.per === "month" ? el("small", {}, " a month") : null));
    })));
    if (g.every) body.append(el("div", { class: "mx-card co-sec" }, el("b", {}, "Included in every package"), el("ul", { class: "co-rules co-ticks" }, g.every.map(x => el("li", {}, x)))));
    if (g.note) body.append(el("p", { class: "co-small" }, g.note(cur)));
  }
  body.append(coKick("Good to know"), el("div", { class: "mx-card co-sec" }, el("ol", { class: "co-points" }, coGoodToKnow(cur).map(([t, d]) => el("li", {}, el("b", {}, t), el("span", {}, d))))));
  body.append(coKick("Next steps"), el("div", { class: "mx-card co-sec" }, el("ol", { class: "co-points" }, [
    ["Tell us about your project", ""], ["We send you a written quotation", ""], ["You approve it and pay the first 50%", ""], ["Work starts on the agreed date", ""]].map(([t]) => el("li", {}, el("b", {}, t))))),
    el("p", { class: "co-small" }, `Prices valid until ${CO_VALID}. A written quote fixes the price for that project, even if this list changes later. Not sure what a client needs? We recommend the right package, or build one around them.`));
  body.append(coKick("Files"), coFileList(["priceEGP", "priceUSD", "priceBlank"]));
}

/* ---------- brand guidelines ---------- */
const CO_COLOURS = [["Deep teal", "#0D5E63", "13, 94, 99", "Main colour: buttons, banners, highlights, links"], ["Graphite", "#2A2D31", "42, 45, 49", "Dark backgrounds: covers, headers, dark boxes"], ["Ink", "#22262B", "34, 38, 43", "Headings and main text"],
  ["Mist", "#E9ECEF", "233, 236, 239", "Page background on light pages"], ["Teal light", "#5FB3A8", "95, 179, 168", "Flame, accent lines, small details"], ["Pale teal", "#A8D8D0", "168, 216, 208", "Labels and accents on dark backgrounds"],
  ["Soft teal", "#DCEDEE", "220, 237, 238", "Highlighted rows, chips, soft panels"], ["Slate", "#59636E", "89, 99, 110", "Secondary text, captions, labels"]];
function coSvgFile(onDark) {
  const s = coTorch(onDark, 100); s.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s.outerHTML);
}
function coBrand(body) {
  const pdf = coPdfLink("brand", "Open the brand guidelines PDF"); if (pdf) body.append(el("div", { class: "co-actions" }, pdf));
  body.append(el("p", { class: "co-lead" }, "How Ardent looks, sounds and stays the same: the exact colours, fonts, logo and rules for everything we make, so every member and every document shows the same Ardent. Version 1, November 2026."));
  const card = (...kids) => el("div", { class: "mx-card co-sec" }, ...kids);
  const boxes = list => el("div", { class: "co-grid" }, list.map(([t, d]) => el("div", { class: "co-box" }, el("b", {}, t), el("span", {}, d))));
  const rules = list => el("ul", { class: "co-rules" }, list.map(t => el("li", {}, t)));
  // 01 name and voice
  body.append(coKick("01 · Name and voice"), card(el("h2", {}, "Our name, and how we sound."),
    el("div", { class: "co-name" }, el("span", { class: "co-small" }, "Our name"), el("b", {}, "Ardent Creative Studios")),
    el("p", {}, "Always written in full, with capitals, on everything a client or partner sees: documents, quotes, invoices, messages and the website. “Pitch Room” is our internal back office and never appears on client material."),
    boxes([["Clear", "Short sentences and everyday words. Say what the client gets, what it costs and when."], ["Honest", "Prices in writing before work starts. We promise the work and the dates, never results nobody can guarantee."],
      ["Warm, not casual", "Friendly and polite, with no slang, emoji or exclamation marks in client documents."]])),
    card(el("b", {}, "Rules for client documents"), boxes([["Present the work as our team's", "Client material describes what our team does. It never mentions AI tools."], ["Sign, never stamp", "Ardent has no company stamp. Documents are signed only."],
      ["Numbers the same way", "Quotes REF/ARD/YY/CLIENT-001, invoices INV/ARD/YY/001."], ["No old names", "Never “Ardent Studios” or “Ardent” alone on client documents."]])));
  // 02 logo
  const dl = (href, name, label, kind) => el("a", { class: "setrow2", href, download: name }, el("span", { class: "seticon2 s3", "aria-hidden": "true" }, i3("install", 32)),
    el("span", { class: "setrow2-name" }, label), el("span", { class: "setrow2-val" }, kind));
  const spec = list => el("div", { class: "co-kv" }, list.map(([k, v]) => el("div", {}, el("span", {}, k), el("b", { class: "co-hex" }, v))));
  body.append(coKick("02 · Logo"), el("p", { class: "co-lead" }, "The torch mark (a flame on a rounded handle) followed by the name. “Ardent” sits in ink or white, “Creative Studios” in teal."),
    el("div", { class: "co-logos" },
      el("div", { class: "co-logo light" }, coLockup(false, 46)), el("div", { class: "co-logo dark" }, coLockup(true, 46))),
    el("div", { class: "co-grid" },
      card(el("b", {}, "On light backgrounds"), spec([["Flame", "#0F5E57"], ["Inner flame", "#3E9C8F"], ["Handle", "#2B2E33"], ["“Creative Studios”", "#0D5E63"]])),
      card(el("b", {}, "On dark backgrounds"), spec([["Flame", "#5FB3A8"], ["Inner flame", "#A8D8D0"], ["Handle", "#F2F4F5"], ["“Creative Studios”", "#7AB3B6"]]))),
    el("div", { class: "setlist2 co-dl" },
      dl(coSvgFile(false), "Ardent-Creative-Studios-torch.svg", "Torch for light backgrounds", "SVG"),
      dl(coSvgFile(true), "Ardent-Creative-Studios-torch-on-dark.svg", "Torch for dark backgrounds", "SVG"),
      dl("torch-512.png", "Ardent-Creative-Studios-icon.png", "App icon", "PNG")),
    el("div", { class: "co-grid" },
      card(el("b", {}, "Space and size"), rules(["Keep clear space around the logo at least as wide as the torch.", "Never show the torch smaller than 16 px tall on screen or 6 mm in print."])),
      card(el("b", {}, "Never"), rules(["Change the torch colours", "Stretch or squash it", "Add shadows, glows or outlines", "Put it on a busy photo", "Write the name in another font", "Use the torch without enough space"]))));
  // 03 colour
  body.append(coKick("03 · Colour"), el("p", { class: "co-lead" }, "Grey grounds, deep teal, white. Most of a page is grey or white; teal is used with care, so it stands out where it matters. Use only these colours. Tap one to copy its code."),
    el("div", { class: "co-swatches" }, CO_COLOURS.map(([n, hex, rgb, use]) => el("button", { class: "co-sw", onclick: () => coCopy(hex, n + " " + hex + " copied") },
      el("span", { class: "co-chip", style: "background:" + hex }), el("b", {}, n), el("span", { class: "co-hex" }, hex), el("span", { class: "co-use" }, "RGB " + rgb), el("span", { class: "co-use" }, use)))),
    card(el("b", {}, "Balance on a page"), el("div", { class: "co-balance", "aria-hidden": "true" }, el("span", { style: "flex:80;background:#E9ECEF" }), el("span", { style: "flex:12;background:#2A2D31" }), el("span", { style: "flex:8;background:#0D5E63" })),
      rules(["Mist and white, about 80%. Graphite, about 12%. Deep teal, under 10%.", "Text is Ink on light backgrounds and white on dark ones.", "Never put teal text on graphite, and never use red, orange, navy or purple in Ardent material."])));
  // 04 type
  const size = (what, font, px) => el("div", {}, el("span", {}, what), el("b", {}, font + " · " + px));
  body.append(coKick("04 · Type"), card(el("h2", {}, "Two typefaces. Nothing else."), el("div", { class: "co-type" },
    el("div", {}, el("span", { class: "co-small" }, "Headings · Bricolage Grotesque, ExtraBold (800) for headlines and titles, Bold (700) for the name in the logo. Tight letter spacing."), el("div", { class: "co-spec-d" }, "Easy to find, easy to choose")),
    el("div", {}, el("span", { class: "co-small" }, "Text · Instrument Sans, Regular (400) for reading, SemiBold (600) and Bold (700) for labels, numbers and emphasis."), el("div", { class: "co-spec-t" }, "A written quote with everything included before any work starts."))),
    el("div", { class: "co-kv stack" }, size("Cover headline", "Bricolage Grotesque ExtraBold", "40–62 px"), size("Page heading", "Bricolage Grotesque ExtraBold", "40 px"), size("Section and card titles", "Bricolage Grotesque ExtraBold", "18–22 px"),
      size("Body text", "Instrument Sans Regular", "14–16 px"), size("Labels and kickers", "Instrument Sans Bold, spaced capitals", "11–13 px")),
    el("p", { class: "co-small" }, "Both fonts are free from Google Fonts. Install them before you design anything. If they are missing, the computer swaps in another font and the document no longer looks like Ardent.")));
  // 05 background and details
  body.append(coKick("05 · Background and details"), card(el("h2", {}, "The map and the details."),
    boxes([["Dark contour with the scan", "Covers and headers: Graphite with faint white map lines, lit in teal and white by a soft band on one side. Keep text on the calm side."], ["Light contour", "Inside pages: Mist with very faint lines, so text stays easy to read. It is the same map as on our website."],
      ["Kicker", "A short teal bar and spaced capitals above every page heading."], ["Cards", "White, rounded corners (18 px), no shadows, on the Mist background."],
      ["Teal banner", "For the one thing that matters most on a page, like a total."], ["Checks", "Teal ticks for what is included. A dash for what is not."]])),
    card(el("b", {}, "Making files"), rules(["Pages are A4, with at least 56 px of margin. Export PDFs with the fonts embedded.", "Use solid colours only in PDFs. See-through effects can turn whole pages pink in some viewers.",
      "Start from our templates: company profile, price list, quotations and invoices.", "Not sure? Ask before you send. One Ardent, every time."])));
  body.append(coKick("Files"), coFileList(["brand", "profile", "priceBlank", "example"]));
}

/* ---------- our details: contact, bank and the PDF links ---------- */
const CO_FIELDS = [["Contact", [["whatsapp", "WhatsApp", "+20 …"], ["email", "Email", ""], ["website", "Website", ""], ["instagram", "Instagram", "@…"]]],
  ["Signing", [["sign", "Name that signs quotations", ""]]],
  ["Payment details for invoices", [["bank", "Bank", ""], ["accname", "Account name", ""], ["accno", "Account number", ""], ["iban", "IBAN or SWIFT", ""], ["instapay", "InstaPay", ""]]]];
const CO_LINKS = [["profile", "Company profile PDF"], ["priceEGP", "Price list PDF, EGP"], ["priceUSD", "Price list PDF, USD"], ["brand", "Brand guidelines PDF"], ["priceBlank", "Blank price list PDF"], ["example", "Example quotation PDF"]];
function coDetailsPage(body) {
  // the bank details print on every invoice, so only the admin changes them (the database rules agree)
  const edit = isAdmin;
  body.append(el("p", { class: "co-lead" }, edit ? "These go on every quotation and invoice. Leave one empty to keep it off the page." : `These go on every quotation and invoice. Only ${ADMIN_NAME} can change them.`));
  const form = el("form", { class: "co-form", onsubmit: e => {
    e.preventDefault(); if (!edit) return;
    const data = {}, links = {};
    for (const [, fs] of CO_FIELDS) for (const [k] of fs) data[k] = (form.elements["cd-" + k].value || "").trim();
    for (const [k] of CO_LINKS) { const v = (form.elements["cl-" + k].value || "").trim(); if (v && !/^https?:\/\//i.test(v)) { toast("Links start with https://. Copy the share link from Google Drive."); form.elements["cl-" + k].focus(); return } links[k] = v }
    write(() => setDoc(doc(db, "meta", "company"), { ...data, links, updatedAt: Date.now(), updatedBy: me }, { merge: true }), "Saved. New PDFs use these details");
  } });
  const inp = (id, label, val, ph, type) => el("label", { class: "co-f" }, el("span", {}, label),
    el("input", { id, name: id, value: val || "", placeholder: ph || "", type: type || "text", disabled: !edit, autocomplete: "off" }));
  for (const [h, fs] of CO_FIELDS) form.append(el("fieldset", { class: "mx-card co-fs co-pair" }, el("legend", {}, h), fs.map(([k, l, ph]) => inp("cd-" + k, l, coDetails[k], ph))));
  form.append(el("fieldset", { class: "mx-card co-fs co-pair" }, el("legend", {}, "The official PDFs"),
    el("span", { class: "co-small" }, "The PDFs are already in Pitch Room (see Files on the Company page). Only paste a link here to use a newer version from Google Drive instead. Leave it empty to keep the built-in file."),
    CO_LINKS.map(([k, l]) => inp("cl-" + k, l, (coDetails.links || {})[k], "https://", "url"))));
  if (edit) form.append(el("button", { class: "btn primary co-save", type: "submit" }, "Save details"));
  body.append(form);
}

/* ---------- a quotation or an invoice ---------- */
function coOpen(r) {
  // the same one stays open while you work on it
  if (r.part === "doc") {
    const d = coDocs[r.id];
    if (!d) return null;
    if (coEd && coEd.s.id === r.id) return coEd;
    return coEd = { s: { ...coBlank(d.type), ...JSON.parse(JSON.stringify(d)), id: r.id, autoNumber: false }, dirty: false };
  }
  const type = r.id === "invoice" ? "invoice" : "quote";
  if (coEd && !coEd.s.id && coEd.s.type === type) return coEd;
  let draft = null; try { draft = JSON.parse(localStorage.getItem("pr-codraft") || "null") } catch { }
  if (draft && draft.type === type && !draft.id && (draft.items.length || draft.client.name || draft.client.company)) return coEd = { s: { ...coBlank(type), ...draft }, dirty: true, restored: true };
  return coEd = { s: coBlank(type), dirty: false };
}
const coKeepDraft = () => { if (coEd && !coEd.s.id) try { localStorage.setItem("pr-codraft", JSON.stringify(coEd.s)) } catch { } };
const coDropDraft = () => { try { localStorage.removeItem("pr-codraft") } catch { } };

function renderCoEditor(box, r) {
  const ed = coOpen(r);
  if (!ed) {
    box.dataset.k = ""; box.classList.remove("co-has-bar"); box.replaceChildren(coBackSales(),
      el("div", { class: "mx-card mx-empty" }, el("b", {}, coLoaded ? "This one was deleted" : "Loading…"), coLoaded ? el("span", {}, "It's no longer in the list.") : null));
    return;
  }
  const edit = canMakeDocs(), key = (ed.s.id || "new-" + ed.s.type) + (edit ? ":e" : ":v");
  // database updates elsewhere don't rebuild the form while you type
  if (box.dataset.k === key && box.querySelector(".co-ed")) { coHead(box); return }
  box.dataset.k = key; box.replaceChildren();
  const s = ed.s, isQ = () => s.type === "quote";
  box.append(coBackSales(), el("header", { class: "sp-head co-head" }));
  const wrap = el("div", { class: "co-ed" + (edit ? "" : " view") }), form = el("div", { class: "co-form-col" }), prev = el("div", { class: "co-prev-col" });
  wrap.append(form, prev); box.append(wrap);
  coHead(box);
  prev.append(el("div", { class: "co-prev-h" }, el("span", {}, "Preview"), el("span", { class: "co-small" }, "The PDF looks exactly like this")), el("div", { class: "co-pages", id: "co-pages" }, el("div", { class: "co-wait" }, "Getting the preview ready…")));
  if (!edit) { form.append(coViewSummary(s)); coPreview(); coBar(box); return }
  if (ed.restored) form.append(el("div", { class: "sp-line co-restored" }, el("span", {}, "Your unsaved " + coKind(s.type) + " is back."),
    el("button", { class: "btn small", onclick: () => { coDropDraft(); coEd = { s: coBlank(s.type), dirty: false }; box.dataset.k = ""; render() } }, "Start over")));
  const changed = (redrawForm) => { ed.dirty = true; if (s.autoNumber) s.number = coNextNumber(s); coKeepDraft(); coHead(box); coTotalsBox(); coSchedulePreview(); if (redrawForm) drawItems() };
  const txt = (id, label, get, set, opts = {}) => el("label", { class: "co-f" + (opts.wide ? " wide" : "") }, el("span", {}, label),
    el(opts.area ? "textarea" : "input", { type: opts.type || (opts.area ? null : "text"), id, "data-nokeep": true, value: get() || "", rows: opts.rows || null, inputmode: opts.inputmode || null, placeholder: opts.ph || "", min: opts.type === "number" ? "0" : null, step: opts.type === "number" ? "any" : null,
      oninput: e => { set(e.target.value); changed() } }));
  // 1. what and in which currency
  const segs = el("div", { class: "co-segs" });
  if (!s.id) segs.append(el("div", { class: "seg", role: "group", "aria-label": "Kind" }, [["quote", "Quotation"], ["invoice", "Invoice"]].map(([v, l]) => el("button", { "aria-pressed": String(s.type === v),
    onclick: () => { if (s.type === v) return; location.replace("#company-new-" + v); coEd = { s: { ...s, type: v, status: "Draft", autoNumber: true, until: coAddDays(s.issue, v === "invoice" ? 5 : 30) }, dirty: true }; coEd.s.number = coNextNumber(coEd.s); box.dataset.k = ""; render() } }, l))));
  segs.append(el("div", { class: "seg", role: "group", "aria-label": "Currency" }, ["EGP", "USD"].map(c => el("button", { "aria-pressed": String(s.currency === c), onclick: e => {
    if (s.currency === c) return; s.currency = c; if (c === "USD") s.vat = false;
    if (!s.termsEdited) s.terms = coStdTerms(c, s.until); if (!s.payEdited) s.payNote = coStdPayNote(c);
    for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b.textContent === c));
    changed(true); drawCatalog(); vatRow.hidden = c !== "EGP"; if (s.items.length) toast("Prices you already typed stay the same. Check them for " + c + ".");
  } }, c))));
  form.append(segs);
  // 2. the client
  form.append(el("section", { class: "mx-card co-fs" }, el("div", { class: "co-legend" }, isQ() ? "Prepared for" : "Billed to"),
    txt("co-cname", "Client name", () => s.client.name, v => s.client.name = v, { ph: "Who it's for" }),
    txt("co-ccompany", "Company", () => s.client.company, v => s.client.company = v),
    txt("co-ccontact", "Phone or email", () => s.client.contact, v => s.client.contact = v),
    txt("co-project", isQ() ? "Project, the big title on the cover" : "Project", () => s.project, v => s.project = v, { ph: isQ() ? "Like: A new website for Sample Bakery" : "" })));
  // 3. the services
  const items = el("div", { class: "co-items" }), cat = el("select", { id: "co-cat", "aria-label": "Add from the price list", onchange: () => {
    const [gi, ii] = (cat.value || "").split(":"); if (gi == null || ii == null) return; const it = CO_PRICES[+gi].items[+ii];
    s.items.push({ title: it.q, details: it.d, billing: isQ() ? (it.per || "once") : "once", qty: "1", price: String(s.currency === "USD" ? it.usd : it.egp) });
    cat.value = ""; changed(true);
  } });
  const drawCatalog = () => cat.replaceChildren(el("option", { value: "" }, "Add from the price list…"), ...CO_PRICES.map((g, gi) => el("optgroup", { label: g.name },
    g.items.map((it, ii) => { const p = s.currency === "USD" ? it.usd : it.egp; return el("option", { value: gi + ":" + ii }, it.q + (p ? " · " + s.currency + " " + coFmt(p) + (it.per === "month" ? " a month" : "") : "")) }))));
  const drawItems = () => {
    items.replaceChildren(...s.items.map((it, i) => {
      const num = (cls, label, k) => el("label", { class: "co-f " + cls }, el("span", {}, label), el("input", { type: "number", inputmode: "decimal", min: "0", step: "any", value: it[k] || "", oninput: e => { it[k] = e.target.value; changed() } }));
      return el("div", { class: "co-item" },
        el("div", { class: "co-item-top" }, el("span", { class: "co-n" }, i + 1),
          el("input", { class: "co-title", value: it.title, placeholder: "Service", "aria-label": "Service " + (i + 1), oninput: e => { it.title = e.target.value; changed() } }),
          el("button", { type: "button", class: "co-x", "aria-label": "Remove service " + (i + 1), onclick: () => { const gone = s.items.splice(i, 1)[0]; changed(true); toastAction("Service removed", "Undo", () => { s.items.splice(i, 0, gone); changed(true) }, 7000) } }, nIc("x"))),
        el("textarea", { rows: 2, value: it.details, placeholder: "What's included", "aria-label": "Service " + (i + 1) + ", what's included", oninput: e => { it.details = e.target.value; changed() } }),
        el("div", { class: "co-item-nums" },
          isQ() ? el("div", { class: "seg seg-sm", role: "group", "aria-label": "Billing" }, [["once", "One-time"], ["month", "Monthly"]].map(([v, l]) => el("button", { type: "button", "aria-pressed": String((it.billing || "once") === v),
            onclick: e => { it.billing = v; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); changed() } }, l))) : null,
          num("qty", "Qty", "qty"), num("price", "Price, " + s.currency, "price")));
    }));
    if (!s.items.length) items.append(el("div", { class: "co-small co-none" }, "No services yet. Add one from the price list, or write your own."));
  };
  drawCatalog(); drawItems();
  form.append(el("section", { class: "mx-card co-fs" }, el("div", { class: "co-legend" }, "Services"), items,
    el("div", { class: "co-add" }, cat, el("button", { type: "button", class: "btn", onclick: () => { s.items.push({ title: "", details: "", billing: "once", qty: "1", price: "" }); changed(true); const t = items.querySelectorAll(".co-title"); if (t.length) t[t.length - 1].focus() } }, nIc("plus"), "Your own line"))));
  // 4. the totals
  const tbox = el("div", { class: "co-sums", id: "co-sums" });
  const vatRow = el("label", { class: "co-check" }, el("input", { type: "checkbox", checked: !!s.vat, onchange: e => { s.vat = e.target.checked; changed() } }), "Add VAT at 14%");
  vatRow.hidden = s.currency !== "EGP";
  form.append(el("section", { class: "mx-card co-fs" }, el("div", { class: "co-legend" }, "Total"), tbox,
    el("div", { class: "co-two" }, txt("co-disc", "Discount", () => s.discount, v => s.discount = v, { type: "number", inputmode: "decimal", ph: "0" }),
      !isQ() ? txt("co-paid", "Already paid", () => s.paid, v => s.paid = v, { type: "number", inputmode: "decimal", ph: "0" }) : null), vatRow));
  // 5. everything else, folded away
  const more = el("div", { class: "co-more-body" });
  more.hidden = !coMoreOpen;
  const statusSel = el("select", { id: "co-status", onchange: e => { s.status = e.target.value; changed() } }, CO_STATUS[s.type].map(([v, l]) => el("option", { value: v, selected: s.status === v }, l)));
  more.append(
    el("div", { class: "co-two" },
      el("label", { class: "co-f" }, el("span", {}, "Number"), el("input", { id: "co-number", "data-nokeep": true, value: s.number || coNextNumber(s), oninput: e => { s.number = e.target.value.trim(); s.autoNumber = false; changed() } })),
      el("label", { class: "co-f" }, el("span", {}, "Status"), statusSel)),
    el("div", { class: "co-two" }, txt("co-issue", "Date", () => s.issue, v => { s.issue = v }, { type: "date" }),
      txt("co-until", isQ() ? "Valid until" : "Pay by", () => s.until, v => { s.until = v; if (!s.termsEdited) { s.terms = coStdTerms(s.currency, v); const t = $("#co-terms"); if (t) t.value = s.terms } }, { type: "date" })),
    isQ() ? txt("co-summary", "Short line on the cover", () => s.summary, v => s.summary = v, { ph: "Optional" }) : txt("co-qref", "From quotation", () => s.qref, v => s.qref = v, { ph: "REF/ARD/…" }),
    isQ() ? txt("co-rev", "Revision", () => s.rev, v => s.rev = v.replace(/^rev\.?\s*/i, ""), { ph: "Optional, like 2" }) : null,
    isQ() ? txt("co-intro", "Opening message", () => s.intro, v => s.intro = v, { area: 1, rows: 3 }) : null,
    isQ() ? el("div", { class: "co-f wide" }, el("span", { class: "co-f-h" }, "Terms, one per line as Title: text",
      el("button", { type: "button", class: "co-quiet", onclick: () => { s.terms = coStdTerms(s.currency, s.until); s.termsEdited = false; $("#co-terms").value = s.terms; changed() } }, "Use the standard terms")),
      el("textarea", { id: "co-terms", "data-nokeep": true, rows: 8, value: s.terms, "aria-label": "Terms", oninput: e => { s.terms = e.target.value; s.termsEdited = true; changed() } }))
      : txt("co-paynote", "Payment note", () => s.payNote, v => { s.payNote = v; s.payEdited = true }, { area: 1, rows: 3 }),
    txt("co-notes", "Notes", () => s.notes, v => s.notes = v, { area: 1, rows: 2, ph: "Optional" }));
  if (s.id && isAdmin) more.append(el("button", { type: "button", class: "linkdel co-del", onclick: e => {
    if (!e.currentTarget.classList.contains("sure")) { e.currentTarget.classList.add("sure"); e.currentTarget.textContent = "Delete " + (s.number || "it") + "? Tap again"; return }
    const id = s.id, keep = coDocs[id], kind = coKind(s.type);
    coEd = null; phTab = "docs"; location.hash = "partners";
    write(() => setDoc(doc(db, "meta", "cdocs"), { items: { [id]: DEL() } }, { merge: true })).then(ok => ok && toastAction(cap(kind) + " deleted", "Undo", () => write(() => setDoc(doc(db, "meta", "cdocs"), { items: { [id]: keep } }, { merge: true }), "Brought back"), 8000));
  } }, "Delete this " + coKind(s.type)));
  form.append(el("button", { type: "button", class: "tmore", "aria-expanded": String(coMoreOpen), onclick: e => { coMoreOpen = !coMoreOpen; more.hidden = !coMoreOpen; e.currentTarget.setAttribute("aria-expanded", String(coMoreOpen)); e.currentTarget.lastChild.textContent = coMoreOpen ? "Less" : "Number, dates, terms" } },
    el("span", {}, "More options"), el("span", { class: "co-small" }, coMoreOpen ? "Less" : "Number, dates, terms")), more);
  coTotalsBox(); coPreview(); coBar(box);
}
// the title, the number and whether it's saved
function coHead(box) {
  const h = box.querySelector(".co-head"); if (!h || !coEd) return;
  const s = coEd.s, kind = coKind(s.type), by = s.id && coDocs[s.id] ? coDocs[s.id].by : null;
  const num = s.number || coNextNumber(s);
  h.replaceChildren(el("h1", {}, s.id ? num : "New " + kind),
    el("p", {}, s.id ? [cap(kind), coStatusName(s), by ? "made by " + (by === me ? "you" : realName(by) || "a teammate") : ""].filter(Boolean).join(" · ") + (coEd.dirty ? " · changes not saved" : "")
      : "It will be " + num + (coEd.dirty ? " · not saved yet" : "")));
  const n = $("#co-number"); if (n && s.autoNumber && document.activeElement !== n) n.value = num;
  const sv = box.querySelector(".co-bar .co-savebtn"); if (sv) { sv.disabled = !!s.id && !coEd.dirty; sv.textContent = s.id ? (coEd.dirty ? "Save changes" : "Saved") : "Save" }
}
function coTotalsBox() {
  const box = $("#co-sums"); if (!box || !coEd) return;
  const s = coEd.s, t = coTotals(s), line = (a, b, big) => el("div", { class: big ? "big" : "" }, el("span", {}, a), el("b", {}, b));
  const rows = [];
  if (s.type === "quote") { if (t.once > 0 || !t.month) rows.push(line("Total, one-time", coMoney(t.totalOnce, s.currency), true)); if (t.month > 0) rows.push(line("Total a month", coMoney(t.totalMonth, s.currency), true)) }
  else { rows.push(line("Total", coMoney(t.totalOnce, s.currency), !t.paid)); if (t.paid) rows.push(line("Still to pay", coMoney(t.balance, s.currency), true)) }
  if (t.disc || t.discMonth) rows.push(line("Includes a discount of", coMoney(t.disc || t.discMonth, s.currency)));
  if (t.vatOnce || t.vatMonth) rows.push(line("Includes VAT 14%", coMoney(t.vatOnce || t.vatMonth, s.currency)));
  box.replaceChildren(...rows);
}
// for teammates who can't change it: who it's for and the total, then the pages themselves
function coViewSummary(s) {
  const t = coTotals(s);
  return el("section", { class: "mx-card co-fs" }, el("div", { class: "co-kv" },
    el("div", {}, el("span", {}, s.type === "quote" ? "Prepared for" : "Billed to"), el("b", {}, [s.client.name, s.client.company].filter(Boolean).join(", ") || "No client yet")),
    s.project ? el("div", {}, el("span", {}, "Project"), el("b", {}, s.project)) : null,
    el("div", {}, el("span", {}, "Total"), el("b", {}, [t.totalOnce || !t.totalMonth ? coMoney(t.totalOnce, s.currency) : "", t.totalMonth ? coMoney(t.totalMonth, s.currency) + " a month" : ""].filter(Boolean).join(" + "))),
    el("div", {}, el("span", {}, "Date"), el("b", {}, coLongDate(s.issue)))),
    el("p", { class: "co-small" }, "Planners make and change quotations and invoices. You can download this one."));
}
// the buttons at the bottom: save, see it, download it
function coBar(box) {
  const s = coEd.s, edit = canMakeDocs(), phone = matchMedia("(max-width: 1099px)").matches, wide = matchMedia("(min-width: 1024px)").matches;
  const bar = el("div", { class: "co-bar" + (edit ? "" : " solo") });
  if (edit) bar.append(el("button", { class: "btn co-savebtn", onclick: () => coSave() }, "Save"));
  if (edit && phone) bar.append(el("button", { class: "btn", onclick: coShowPreview }, nIc("eye"), "Preview"));
  const share = isAppleTouch() || (phone && navigator.canShare);
  bar.append(el("button", { class: "btn primary", onclick: () => coDownload(), "aria-label": share ? "Send or save the PDF" : "Download the PDF" }, nIc("down"), edit && phone ? "PDF" : share ? "Send or save PDF" : "Download PDF"));
  // computers: right under the title. Phones and tablets: one row that stays above the menu bar
  const head = box.querySelector(".co-head");
  if (wide && head) head.after(bar); else box.append(bar);
  box.classList.toggle("co-has-bar", !wide);
  // a saved quotation can become an invoice: a quiet link at the end of the form
  const form = box.querySelector(".co-form-col");
  if (form && !form.querySelector(".co-toinv") && edit && s.id && s.type === "quote") form.append(el("button", { type: "button", class: "co-quiet co-toinv", onclick: coToInvoice }, "Make an invoice from this quotation"));
  coHead(box);
}
function coSchedulePreview() { clearTimeout(coPrevT); coPrevT = setTimeout(coPreview, 160) }
function coPreview() {
  const box = $("#co-pages"); if (!box || !coEd) return;
  coKit().then(k => {
    if (!coEd) return;
    const s = { ...coEd.s, number: coEd.s.number || coNextNumber(coEd.s) };
    // only where it can be seen: the column beside the form, or the Preview sheet on phones
    for (const b of document.querySelectorAll("#co-pages, #simple-sheet .co-pages")) if (b.offsetParent !== null || b.closest("#simple-sheet")) b.replaceChildren(...k.pages(s, coCfg()));
  }).catch(() => { for (const b of document.querySelectorAll("#co-pages, #simple-sheet .co-pages")) b.replaceChildren(el("div", { class: "co-wait" }, "The preview didn't load. Check your connection, then ", el("button", { class: "co-quiet", onclick: coPreview }, "try again"), ".")) });
}
function coShowPreview() {
  openSimpleSheet("Preview", body => {
    // drawn once; a redraw of the page behind only refreshes the pages, without flashing
    if (!body.querySelector(".co-pages")) body.replaceChildren(el("div", { class: "co-pages" }, el("div", { class: "co-wait" }, "Getting the preview ready…")));
    coPreview();
  });
}
// save to the team's list. The first save fixes the number.
async function coSave(quiet) {
  if (!coEd || coSaving) return false;
  const s = coEd.s;
  if (!(s.client.name || s.client.company).trim()) { toast("Type the client's name first"); const n = $("#co-cname"); if (n) n.focus(); return false }
  coSaving = true;
  const first = !s.id;
  if (first) { s.id = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); if (s.autoNumber || !s.number) s.number = coNextNumber(s); s.autoNumber = false }
  else if (!s.number) s.number = coNextNumber(s);
  const prev = coDocs[s.id] || {};
  const rec = JSON.parse(JSON.stringify({ ...s, by: prev.by || me, at: prev.at || Date.now(), updated: Date.now(), updatedBy: me }));
  delete rec.id;
  coDocs[s.id] = rec;   // shows at once; the database confirms it
  const ok = await write(() => setDoc(doc(db, "meta", "cdocs"), { items: { [s.id]: rec } }, { merge: true }), quiet ? null : cap(coKind(s.type)) + " " + s.number + " saved");
  coSaving = false;
  if (!ok) { if (first) { delete coDocs[s.id]; s.id = null; s.autoNumber = true } return false }
  coEd.dirty = false;
  if (first) { coDropDraft(); const box = $("#company"); box.dataset.k = (s.id) + ":e"; location.replace("#company-doc-" + s.id) }
  const box = $("#company"); coHead(box);
  if (first) { const bar = box.querySelector(".co-bar"); if (bar) { bar.remove(); coBar(box) } }
  return true;
}
// the PDF: made on the device, then downloaded (or, on phones, the share sheet to send it on WhatsApp or save it)
function coDownload() {
  if (!coEd) return;
  const s = coEd.s, edit = canMakeDocs();
  if (edit && !(s.client.name || s.client.company).trim()) { toast("Type the client's name first"); const n = $("#co-cname"); if (n) n.focus(); return }
  if (!window.ArdentDocs) { toast("Getting the PDF tools…", 4000); coKit().then(() => toastAction("The PDF is ready to make.", "Download", coDownload, 15000)).catch(() => toast("The PDF tools didn't load. Check your connection and try again.")); return }
  if (edit && (!s.id || coEd.dirty)) { if (!s.id) s.number = s.number && !s.autoNumber ? s.number : coNextNumber(s); coSave(true) }
  let file;
  try {
    const pdf = window.ArdentDocs.pdf({ ...s, number: s.number || coNextNumber(s) }, coCfg());
    const name = "Ardent-Creative-Studios-" + (s.type === "quote" ? "Quotation" : "Invoice") + "-" + (s.number || "draft").replace(/[^A-Za-z0-9-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") + ".pdf";
    file = new File([pdf.output("blob")], name, { type: "application/pdf" });
  } catch { toast("Couldn't make the PDF. Try again."); return }
  if ((isAppleTouch() || matchMedia("(max-width: 1099px)").matches) && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: file.name }).catch(e => { if (e && e.name === "NotAllowedError") toastAction("The PDF is ready.", "Send or save", () => navigator.share({ files: [file] }).catch(() => {}), 15000); else if (e && e.name !== "AbortError") coSaveFile(file) });
    return;
  }
  coSaveFile(file);
}
function coSaveFile(file) {
  const url = URL.createObjectURL(file), a = el("a", { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast("Saved " + file.name + " to your downloads");
}
// an invoice for the 50% deposit (or the first month), from a quotation
function coToInvoice() {
  const q = coEd.s, t = coTotals(q), inv = coBlank("invoice");
  Object.assign(inv, { currency: q.currency, client: { ...q.client }, project: q.project, qref: q.number, vat: q.vat });
  inv.items = t.totalOnce > 0 && q.items.some(it => it.billing !== "month")
    ? [{ title: "Deposit, 50% on signing", details: (q.project ? q.project + ". " : "") + "As agreed in quotation " + q.number + ".", billing: "once", qty: "1", price: String(Math.round((t.once - t.disc) / 2 * 100) / 100) }]
    : q.items.map(it => ({ title: it.title + (it.billing === "month" ? ", first month" : ""), details: it.details, billing: "once", qty: it.qty, price: it.price }));
  inv.payNote = coStdPayNote(inv.currency); inv.number = coNextNumber(inv);
  coEd = { s: inv, dirty: true }; coKeepDraft();
  location.hash = "company-new-invoice";
  toast("Invoice made from " + q.number + ". It bills the 50% deposit; change the lines if you need something else.", 6000);
}
// leaving with changes that aren't saved: a new one stays on this device, a saved one asks first
addEventListener("hashchange", e => {
  if (!coEd || !coEd.dirty || !coEd.s.id || !canMakeDocs()) return;
  if (String(e.oldURL).includes("#company-doc-" + coEd.s.id) && !location.hash.includes(coEd.s.id)) {
    const keep = coEd; toastAction("Your changes to " + keep.s.number + " aren't saved.", "Save them", () => { coEd = keep; coSave() }, 12000);
  }
});
