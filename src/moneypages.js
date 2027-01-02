/* ===================== Money, Team fund and goals, Money rules (Jan 2027) =====================
   Laid out like the laptop sample: big numbers first, then boxes that each say one thing. The same parts on a phone, in one column.
   Nothing here works out money: the numbers come from allMoney() and fundState(), as before. */

const mpSec = (title, right) => el("div", { class: "mp-h" }, el("h2", {}, title), right == null || right === "" ? null : typeof right === "string" ? el("span", {}, right) : right);
function mpHead(box, title, lede, ...right) {
  box.append(el("a", { class: "mp-back", href: "#money" }, nIc("back"), "Money"),
    el("header", { class: "mp-head" }, el("div", {}, el("h1", { tabindex: "-1" }, title), lede ? el("p", {}, lede) : null), right.some(Boolean) ? el("div", { class: "mp-do" }, right) : null));
}
const mpTile = (icon, k, title, val, attn) => el("a", { class: "mp-tile", href: "#money-" + k }, el("i", { class: "mp-ic" }, nIc(icon)), nIc("arrow", "mp-go"),
  el("b", {}, title), el("small", { class: attn ? "attn" : "" }, val));

/* ----- Money ----- */
function moneyHome(box, all, F, agreed) {
  const me1 = all.me, bits = [me1.earned ? `You have earned ${fmtEGP(me1.earned)} in all.` : "", me1.back ? `${fmtEGP(me1.back)} of costs paid back.` : "", me1.paid ? `${fmtEGP(me1.paid)} already handed to you.` : ""].filter(Boolean);
  const months = F.perMonth > 0 ? Math.floor(Math.max(0, F.balance) / F.perMonth) : 0;
  const deals = all.projects.slice().sort((a, b) => (b.r.late.length - a.r.late.length) || (a.r.proposal - b.r.proposal) || ((b.r.expected > b.r.received) - (a.r.expected > a.r.received))), show = deals.slice(0, 3);
  const deal = ({ p, r }) => {
    const cur = r.currency, left = r.expected - r.received, late = r.late.reduce((s, x) => s + x.expected - x.received, 0), [st, cls] = moneyStatus(p, r);
    const sub = r.expected > 0 ? `${fmtN(r.received)} of ${fmtCur(r.expected, cur)}` : r.received > 0 ? `${fmtCur(r.received, cur)} in` : st;
    return el("a", { class: "mp-deal", href: "#part-money-" + p.id }, el("span", {}, el("b", {}, p.title), el("small", {}, sub)),
      late > 0 ? el("i", { class: "late" }, `${fmtCur(late, cur)} late`) : cls === "paid" || r.proposal || p.money.hold || !(left > 0) ? el("i", { class: cls === "paid" ? "ok" : "" }, st) : el("i", { class: "due" }, `${fmtCur(left, cur)} to come`));
  };
  box.append(el("div", { class: "mp-top" },
    el("section", { class: "mp-card mp-hero" }, el("span", {}, me1.balance > 0 ? "You're owed" : "Your balance"), el("b", { class: "mp-big" }, fmtEGP(me1.balance)),
      el("p", {}, bits.length ? bits.join(" ") : "Your share shows here once a project you work on gets paid.")),
    el("section", { class: "mp-card" }, el("span", {}, "Team fund"), el("b", { class: "mp-big" }, fmtEGP(F.balance)),
      el("p", {}, F.perMonth > 0 ? `Covers ${months} ${months === 1 ? "month" : "months"} of subscriptions.` : "Saves for our goals and pays subscriptions."),
      el("a", { class: "mp-link", href: "#money-fund" }, "Team fund and goals")),
    el("section", { class: "mp-card mp-deals" }, el("div", { class: "mp-dh" }, el("h2", {}, "Deals"), el("button", { class: "btn small", onclick: () => openAdd({ kind: "money" }) }, nIc("plus"), "Money in")),
      show.length ? show.map(deal) : el("p", {}, "No deals yet. Open a project, then Money, to set one up."),
      deals.length > show.length ? el("a", { class: "mp-link", href: "#money-phases" }, `All ${deals.length} deals`) : null)));
  const m = all.month, saving = F.goals.filter(g => goalState(g) !== "done").length, now = dtf({ month: "long" }).format(new Date());
  box.append(el("div", { class: "mp-two" },
    el("section", {}, mpSec("Where it went"), el("div", { class: "mp-tiles" },
      mpTile("cal", "month", "This month", m.expected ? `${fmtEGP(m.received)} of ${fmtEGP(m.expected)}` : `${now}, nothing due`),
      mpTile("board", "flow", "Where the money went", all.flow.received > 0 ? fmtEGP(all.flow.received) + " in" : "No money in yet"),
      mpTile("folder", "phases", "By project", deals.length ? `${deals.length} ${deals.length === 1 ? "deal" : "deals"}` : "No deals yet"),
      mpTile("users", "everyone", "Everyone's balance", "Open to the whole team"))),
    el("section", {}, mpSec("The team"), el("div", { class: "mp-tiles" },
      mpTile("star", "fund", "Team fund and goals", saving ? `${saving} ${saving === 1 ? "goal" : "goals"}` : "No goals yet"),
      mpTile("checks", "rules", "Money rules", agreed ? "You agreed" : "Please agree", !agreed)))));
}

/* ----- Team fund and goals ----- */
function fundPage(box, all, F) {
  const today = todayStr(), soon = ymd(new Date(Date.now() + 30 * 864e5)), near3 = ymd(new Date(Date.now() + 3 * 864e5));
  const goals = F.goals.filter(g => goalState(g) !== "done"), done = F.goals.filter(g => goalState(g) === "done");
  const saving = goals.filter(g => goalState(g) === "saving"), research = goals.filter(g => goalState(g) === "research");
  const runway = F.perMonth > 0 ? Math.floor(Math.max(0, F.balance) / F.perMonth) : null;
  const say = [saving.length ? `${saving.length} ${saving.length === 1 ? "goal is" : "goals are"} saving` : "", research.length ? `${research.length} ${research.length === 1 ? "needs" : "need"} research` : ""].filter(Boolean).join(" and ");
  mpHead(box, "Team fund and goals", `${fmtEGP(F.balance)} in the fund. ${say ? say + "." : "No goals yet."}`,
    isAdmin ? el("button", { class: "btn", onclick: () => { fundForm = fundForm ? null : "spend"; render() } }, "Money in or out") : null,
    el("button", { class: "btn", onclick: () => { goalEdit = "new"; render() } }, nIc("plus"), "Goal"));
  const stat = (v, t, cls) => el("div", { class: "mp-stat " + (cls || "") }, el("b", {}, v), el("span", {}, t));
  box.append(el("div", { class: "mp-stats" }, stat(fmtEGP(F.balance), `Team fund, held by ${F.holder ? (F.holder === me ? "you" : name(F.holder)) : ADMIN_NAME}`, "soft"), stat(fmtEGP(all.fundIn), "From projects"),
    stat(fmtEGP(F.spent), "Spent" + (F.extra ? `, ${fmtEGP(F.extra)} added by hand` : "")), runway == null ? stat("0", "Subscriptions") : stat(runway > 24 ? "24+" : String(runway), runway === 1 ? "Month of subscriptions covered" : "Months of subscriptions covered", runway < 2 ? "low" : "")));
  if (isAdmin && fundForm === "spend") box.append(fundEntryForm(F));
  // the fund's own money and money it only keeps for projects are never mixed up
  if (F.balance < 0) box.append(el("div", { class: "mp-note" }, el("b", {}, `The fund spent ${fmtEGP(-F.balance)} more than its own money.`), el("span", {}, "That came from money kept for projects. It is paid back as projects are split.")));
  if (F.owes.length) box.append(el("section", {}, mpSec("The fund owes", fmtEGP(F.owed)), el("div", { class: "mp-list" }, F.owes.map(s => el("div", { class: "mp-row" }, av(s.paidBy), el("span", { class: "mp-t" }, el("b", {}, name(s.paidBy)), el("small", {}, `${s.what || "Something for the team"}, ${fmtDate(s.date)}`)), el("b", { class: "mp-n" }, fmtEGP(toP(s.amount))),
    isAdmin ? el("button", { class: "btn small", onclick: () => fundWrite({ spends: { [s.id]: { repaidAt: Date.now(), repaidBy: me } } }, `Marked as paid back to ${firstName(s.paidBy)}`) }, "Paid back") : null)))));

  /* goals: the fund fills them in order, so each card shows what it has so far */
  let left = Math.max(0, F.balance);
  const cards = saving.map((g, k) => { const t = toP(g.target), have = Math.min(left, t); left -= have; return goalCard(g, { have, t, k, list: saving }) });
  box.append(el("section", {}, mpSec("Goals", saving.length > 1 ? "The fund fills them in order" : ""),
    goalEdit === "new" ? goalForm(null) : null,
    goals.length ? el("div", { class: "mp-goals" }, cards, research.map(g => goalCard(g, {}))) : goalEdit === "new" ? null : el("div", { class: "mp-empty" }, el("b", {}, "No goals yet"), el("span", {}, "An office, equipment, a course. Add it even before you know the price."))));
  if (done.length) box.append(mpMore(`Reached (${done.length})`, el("div", { class: "mp-goals" }, done.map(g => goalCard(g, {})))));

  /* subscriptions */
  const active = F.subs.filter(s => !s.paused), due = active.filter(s => s.nextDue && s.nextDue <= soon).reduce((s, x) => s + toP(x.amount), 0);
  const sub = s => {
    if (subEdit === s.id) return subForm(s);
    const late = !s.paused && s.nextDue && s.nextDue < today, near = !s.paused && s.nextDue && s.nextDue <= near3;
    return [el("div", { class: "mp-sub" + (s.paused ? " off" : "") }, el("span", { class: "mp-t" }, el("b", {}, s.name), s.note ? el("small", {}, s.note) : null),
      el("span", { class: "mp-d" + (late || near ? " hot" : "") }, s.paused ? "Paused" : (late ? "Overdue, " : "") + payDate(s.nextDue)),
      el("b", { class: "mp-n" }, fmtEGP(toP(s.amount)), s.cycle === "year" ? el("small", {}, "a year") : null),
      isAdmin ? el("span", { class: "mp-acts" }, s.paused ? null : el("button", { class: "btn small" + (late || near ? " primary" : ""), onclick: () => { subPay = subPay === s.id ? null : s.id; render() } }, "Paid"),
        el("button", { class: "tm-m", "aria-label": "Edit " + s.name, title: "Edit", onclick: () => { subEdit = s.id; render() } }, nIc("more"))) : null),
      subPay === s.id ? subPayChooser(s, today) : null];
  };
  box.append(el("section", {}, mpSec("Subscriptions", el("span", { class: "mp-hr" }, active.length ? el("span", {}, fmtEGP(F.perMonth) + " a month") : null, isAdmin ? el("button", { class: "btn small", onclick: () => { subEdit = "new"; render() } }, nIc("plus"), "Subscription") : null)),
    subEdit === "new" ? subForm(null) : null,
    F.subs.length ? el("div", { class: "mp-list" + (isAdmin ? " adm" : "") }, el("div", { class: "mp-sub mp-th", "aria-hidden": "true" }, el("span", {}, "Subscription"), el("span", {}, "Next payment"), el("span", { class: "mp-n" }, "Price"), isAdmin ? el("span", {}) : null), F.subs.flatMap(sub))
      : subEdit === "new" ? null : el("div", { class: "mp-empty" }, el("b", {}, "No subscriptions yet"), el("span", {}, "The tools the team pays for, and when each one is due."))));
  if (due && due > F.balance) box.append(el("div", { class: "mp-note" }, el("b", {}, `${fmtEGP(due)} is due in the next 30 days.`), el("span", {}, `The fund has ${fmtEGP(F.balance)}.`)));

  /* the details, closed until someone wants them */
  const go = (p, t, v, small) => el("button", { class: "mp-row" + (small ? " in" : ""), onclick: () => moneyGo(p) }, el("span", { class: "mp-t" }, el("b", {}, t)), el("b", { class: "mp-n" }, v));
  const src = all.projects.filter(({ r }) => r.fund > 0);
  if (all.kept.length) box.append(mpMore(`Kept for projects, ${fmtEGP(all.flow.kept)}`, el("p", {}, "The fund holds this until each team decides the split. It is not part of the fund's own money."),
    all.kept.flatMap(({ p, amt }) => [go(p, p.title, fmtEGP(amt)), ...Object.values(moneyOf(p).parts || {}).filter(pt => pt.receivedEGP).map(pt => go(p, pt.name, fmtEGP(pt.receivedEGP), 1))])));
  if (src.length) box.append(mpMore("Where the fund's money came from", src.flatMap(({ p, r }) => [go(p, p.title, fmtEGP(r.fund)), ...Object.values(r.parts || {}).filter(pt => pt.fund).map(pt => go(p, pt.name, fmtEGP(pt.fund), 1))])));
  const hist = [...all.projects.filter(x => x.r.fund).map(({ p, r }) => ({ sign: r.fund < 0 ? "−" : "+", text: (r.fund < 0 ? "Covered a loss on " : "From ") + p.title, amount: Math.abs(r.fund), date: "" })),
    ...F.adj.map(a => ({ sign: toP(a.amount) < 0 ? "−" : "+", text: a.note || "Added to the fund", amount: Math.abs(toP(a.amount)), date: a.date, id: a.id, coll: "adjust" })),
    ...F.spends.map(s => ({ sign: "−", text: s.what || "Spent", who: s.paidBy ? `${firstName(s.paidBy)} paid, ${s.repaidAt ? "paid back" : "not paid back yet"}` : "", amount: toP(s.amount), date: s.date, id: s.id, coll: "spends" }))];
  if (hist.length) box.append(mpMore("Fund history", hist.map(h => el("div", { class: "mp-row" }, el("span", { class: "mp-t" }, el("b", {}, h.text), h.date || h.who ? el("small", {}, [h.date ? fmtDate(h.date) : "", h.who].filter(Boolean).join(", ")) : null), el("b", { class: "mp-n" }, h.sign + fmtEGP(h.amount)),
    isAdmin && h.id ? (delFund === h.id ? el("button", { class: "btn small primary", onclick: () => { delFund = null; fundWrite({ [h.coll]: { [h.id]: DEL() } }, "Removed") } }, "Remove?") : el("button", { class: "tm-m", "aria-label": "Remove " + h.text, onclick: () => { delFund = h.id; render() } }, nIc("x"))) : null))));
}
// a closed line that opens; it stays open through the page drawing itself again
const mpOpen = new Set();
function mpMore(title, ...inside) {
  const key = title.replace(/[\d,.]+/g, ""), d = el("details", { class: "mp-more", open: mpOpen.has(key) ? "" : null }, el("summary", {}, el("span", {}, title), nIc("down")), el("div", {}, inside.flat(2)));
  d.addEventListener("toggle", () => { d.open ? mpOpen.add(key) : mpOpen.delete(key) });
  return d;
}
function goalCard(g, { have, t, k, list }) {
  if (goalEdit === g.id) return goalForm(g);
  const st = goalState(g), open = !!goalOpen[g.id];
  const move = d => { const o = list[k + d]; if (o) fundWrite({ goals: { [g.id]: { order: o.order || 0 }, [o.id]: { order: g.order || 0 } } }) };
  return el("article", { class: "mp-goal" + (open ? " open" : "") }, el("h3", {}, g.name),
    st === "saving" ? [el("p", {}, `${fmtEGP(have)} of ${fmtEGP(t)}`), el("div", { class: "mp-bar", role: "progressbar", "aria-label": "Saved", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(t ? Math.round(have / t * 100) : 0) }, el("i", { style: `width:${t ? Math.min(100, have / t * 100) : 0}%` }))]
      : el("span", { class: "mp-chip" + (st === "done" ? " ok" : "") }, st === "done" ? "Reached" + (g.doneAt ? " " + fmtDay(g.doneAt) : "") : "Needs research"),
    open ? el("div", { class: "mp-gd" }, g.details ? el("div", { class: "pre" }, linkify(g.details)) : el("p", {}, "No research written yet."),
      g.by ? el("small", {}, `Added by ${g.by === me ? "you" : name(g.by)}` + (g.editedBy ? `, edited by ${g.editedBy === me ? "you" : name(g.editedBy)} ${ago(g.editedAt)}` : "")) : null) : null,
    el("div", { class: "mp-ga" },
      isAdmin && st === "saving" && have >= t ? el("button", { class: "btn small primary", onclick: () => fundWrite({ goals: { [g.id]: { doneAt: Date.now() } }, spends: { [uid()]: { amount: t / 100, what: g.name, date: todayStr(), goal: g.id, by: me, at: Date.now() } } }, `${g.name}: reached and paid from the fund`) }, "Buy it from the fund") : null,
      el("button", { class: "btn small", "aria-expanded": String(open), onclick: () => { goalOpen[g.id] = !open; render() } }, open ? "Close" : "Details"),
      open || st === "research" ? el("button", { class: "btn small", onclick: () => { goalEdit = g.id; render() } }, st === "research" ? "Add the price" : "Edit") : null,
      open && isAdmin && st !== "done" ? el("button", { class: "btn small", onclick: () => fundWrite({ goals: { [g.id]: { doneAt: Date.now() } } }, "Marked as reached") }, "Mark reached") : null,
      open && isAdmin && st === "done" ? el("button", { class: "btn small", onclick: () => fundWrite({ goals: { [g.id]: { doneAt: DEL() } } }, "Back in the goals") }, "Not reached") : null,
      open && isAdmin && st === "saving" && k > 0 ? el("button", { class: "btn small", onclick: () => move(-1) }, "Save for it sooner") : null,
      open && isAdmin && st === "saving" && k < list.length - 1 ? el("button", { class: "btn small", onclick: () => move(1) }, "Save for it later") : null,
      open && isAdmin ? (delFund === g.id ? el("button", { class: "btn small primary", onclick: () => { delFund = null; fundWrite({ goals: { [g.id]: DEL() } }, "Goal removed") } }, "Remove?") : el("button", { class: "btn small", onclick: () => { delFund = g.id; render() } }, "Remove")) : null));
}

/* ----- Money rules: the short list first. The full wording (what people agree to) is moneyRulesText, one tap under it. ----- */
function rulesPage(box, all, F, R, ver, agreed) {
  const signed = teamIds().map(u => ({ u, a: (people[u] || {}).moneyAgreed || {} })).map(x => ({ ...x, ok: x.a.version === ver })), n = signed.filter(x => x.ok).length, ch = rulesChanges(R);
  const edit = isAdmin && !editRules ? el("button", { class: "btn", onclick: () => { editRules = true; render() } }, "Change the numbers") : null;
  mpHead(box, "Money rules", !agreed ? "Please read them and agree." : n === signed.length ? "Everyone agreed to these." : `You agreed. ${n} of ${signed.length} people have so far.`, edit);
  if (isAdmin) rulesAdmin(box, F, R, ver);
  if (ch.length) box.append(el("div", { class: "mp-note" }, el("b", {}, "What changed"), el("span", {}, ch.join(", "))));
  const short = [["Costs come off first", "Whoever paid from their own pocket gets it back before anything is split."],
    ["A partner's commission comes next", "Only when a partner abroad brought the client."],
    ["Whoever brought the client gets a fee", `Usually ${R.findPct}%. On deals shared by points it is 0 to 18%, by how the client came.`],
    [`${R.fundPct}% goes to the team fund`, "Of what's left. It pays for subscriptions and the goals we save for together."],
    ["The rest is split by points", "Every task has a size, and a bigger size earns more points. A deal can also pick another way."],
    ["Nobody checks their own work", "A task earns its points after a planner checks it."],
    ["Only the project's team is paid", "Leaving a team never takes away what you already earned."],
    ["Everyone can see all the money", "Every payment, every change and everyone's balance."]];
  const main = el("div", { class: "mp-rl" }, el("ol", { class: "mp-rules" }, short.map(([t, s]) => el("li", {}, el("i", {}, nIc("check")), el("div", {}, el("b", {}, t), el("span", {}, s))))),
    el("section", { class: "mp-full" }, mpSec("Every rule in full"), moneyRulesText(R).map(([h, list]) => { const steps = list.every(t => /^\d+\. /.test(t));
      return mpMore(h, el(steps ? "ol" : "ul", {}, list.map(t => el("li", {}, steps ? t.replace(/^\d+\. /, "") : t)))) })));
  const side = el("aside", { class: "mp-side" },
    agreed ? null : el("section", { class: "mp-card" }, el("h2", {}, "Do you agree?"), el("p", {}, "To all the rules on this page, the full wording too."), el("button", { class: "btn primary", id: "agree-btn", onclick: () => {
      // show it straight away; undo if the save is refused
      const before = (people[me] || {}).moneyAgreed, val = { version: ver, at: Date.now() };
      people[me] = { ...(people[me] || {}), moneyAgreed: val }; toast("Thanks, you agreed to the money rules"); render();
      write(() => setDoc(doc(db, "users", me), { moneyAgreed: val }, { merge: true })).then(ok => { if (!ok) { people[me] = { ...(people[me] || {}), moneyAgreed: before }; render() } });
    } }, "I agree")),
    el("section", { class: "mp-card" }, el("h2", {}, "Who agreed"), el("p", {}, `${n} of ${signed.length}. Version ${ver}` + ((moneyRules || {}).reviewAt ? `, next review ${fmtDate(moneyRules.reviewAt)}.` : ".")),
      el("div", { class: "mp-who" }, signed.sort((a, b) => a.ok - b.ok).map(({ u, ok, a }) => el("div", {}, av(u), el("b", {}, name(u)), el("span", { class: ok ? "ok" : "" }, ok ? (a.at ? fmtDay(a.at) : "Agreed") : "Not yet"))))));
  box.append(el("div", { class: "mp-rg" }, main, side));
}
function rulesAdmin(box, F, R, ver) {
  const due = (moneyRules || {}).reviewAt && moneyRules.reviewAt <= todayStr();
  const nextReview = n => { const d = new Date(); d.setMonth(d.getMonth() + n); return ymd(d) };
  if (!editRules) {
    if (due) box.append(el("div", { class: "mp-note" }, el("b", {}, "It's time to review the numbers."), el("button", { class: "btn small", onclick: () => write(() => setDoc(doc(db, "meta", "money"), { reviewAt: nextReview(R.reviewMonths || 2), reviewedAt: Date.now() }, { merge: true }), "Kept the same. Next review in " + (R.reviewMonths || 2) + " months") }, "Keep the same numbers")));
    return;
  }
  const num = (id, min, max, value) => el("input", { id, class: "mini pct", type: "number", min: String(min), max: String(max), value });
  const fp = num("r-fund", 0, 70, R.fundPct), fd = num("r-find", 0, 30, R.findPct), fm = num("r-fm", 0, 24, R.finderMonths), pa = num("r-pause", 1, 6, R.pauseAfterLate), rv = num("r-review", 1, 12, R.reviewMonths || 2);
  const holder = personSelect("r-holder", F.holder || me, { members: {} }, null);
  const save = () => {
    const v = { fundPct: Number(fp.value) || 0, findPct: Number(fd.value) || 0, finderMonths: Number(fm.value) || 0, pauseAfterLate: Number(pa.value) || 2, reviewMonths: Math.max(1, Number(rv.value) || 2) };
    if (v.fundPct + v.findPct > 80) { toast("Fund and finder together can't be more than 80%: the people doing the work need a share"); return }
    const changed = ["fundPct", "findPct", "finderMonths", "pauseAfterLate", "reviewMonths"].some(k => v[k] !== R[k]);
    editRules = false;
    // only a change to the numbers needs everyone to agree again; changing who holds the fund doesn't
    write(() => setDoc(doc(db, "meta", "money"), { ...v, holder: holder.value || me, updatedAt: Date.now(),
      ...(changed ? { version: ver + 1, setAt: Date.now(), reviewAt: nextReview(v.reviewMonths), prev: { fundPct: R.fundPct, findPct: R.findPct, finderMonths: R.finderMonths, pauseAfterLate: R.pauseAfterLate, reviewMonths: R.reviewMonths, version: ver, note: null } } : {}) }, { merge: true }),
      changed ? "Rules updated. Everyone will be asked to agree again" : "Saved");
  };
  box.append(el("section", { class: "mp-card mform mp-form" }, el("h2", {}, "Change the numbers"), fieldRow("Team fund, %", fp), fieldRow("Who brought the client, %", fd), fieldRow("On monthly deals they get it for (months)", fm), fieldRow("Stop work after (months late)", pa), fieldRow("Review the numbers every (months)", rv), fieldRow("Who holds the fund", holder),
    el("p", {}, "Changing a number asks everyone to agree again. Deals already set up keep their own %."),
    el("div", { class: "mp-ga end" }, el("button", { class: "btn", onclick: () => { editRules = false; render() } }, "Cancel"), el("button", { class: "btn primary", onclick: save }, "Save rules"))));
}
