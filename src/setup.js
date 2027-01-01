/* ----- setting up a project's money: one question at a time ----- */
const PAY_WAYS = [
  ["50", "Half now, half at the end", "A 50% deposit before we start, the rest when it's done"],
  ["30", "30% deposit, the rest at the end", "A smaller deposit first"],
  ["100", "All at once", "One payment"],
  ["months", "In equal payments", "The price split into equal payments"]];
// "every week", "every 2 weeks", and how many payments of how much, in one plain line
const everyText = (k, u) => Number(k) === 1 ? "every " + u : `every ${k} ${u}s`;
const UNIT_OPTS = [["day", "days"], ["week", "weeks"], ["month", "months"]];
const unitPick = (v, label, on, units = UNIT_OPTS) => el("select", { class: "ms-in", "aria-label": label, onchange: e => on(e.target.value) }, units.map(([k, l]) => el("option", { value: k, selected: k === v }, l)));
function repeatSay(m, r) {
  const x = r.repeat, c = v => fmtCur(v, r.currency);
  return x.open ? `${c(x.each)} ${everyText(x.every, x.unit)} since ${fmtDate(x.start)}, until you stop` : `${x.count} payment${x.count === 1 ? "" : "s"}, ${everyText(x.every, x.unit)}, from ${fmtDate(x.start)} to ${fmtDate(x.last)}`;
}
// a long list of payments: the ones around now
function payWindow(list, n = 8) { if (list.length <= n) return list; const i = list.findIndex(s => s.status !== "paid"), at = Math.max(0, Math.min((i < 0 ? list.length : i) - 2, list.length - n)); return list.slice(at, at + n) }
// each way to share, in one short line (the full words are in Edit deal)
const SHARE_SHORT = { points: ["By points", "Bigger tasks earn more"], tasks: ["By task prices", "Each task has its own price"], shares: ["By % each", "You choose everyone's part"], hold: ["Decide later", "It waits in the team fund until you split it"], fund: ["All to the team fund", "Nobody is paid from this one"] };
let setupDraft = {};
function moneySetup(p) {
  const d = setupDraft[p.id] || (setupDraft[p.id] = { step: 0, kind: "one", scope: "all", how: "50", split: "tasks", span: "", payN: 2, payU: "month", every: 1, unit: "week", odd: false, forever: false, lastN: 3, lastU: "month", start: todayStr(), cur: "EGP", client: p.client || "", proposal: false });
  if (d.scope === "part" && d.how === "months") d.how = "50";
  const team = teamOf(p), cur = d.cur, one = d.kind === "one", part = one && d.scope === "part", steps = one ? ["price", "when", "share"] : ["price", "long", "share"], step = steps[Math.min(d.step || 0, steps.length - 1)], n = steps.indexOf(step);
  // the page waits to redraw while a field is being typed in, so leave the field first
  const draw = () => { const a = document.activeElement; if (a && a.closest && a.closest("#ms-top")) a.blur(); render() };
  const set = o => { Object.assign(d, o); draw() }, cash = v => fmtCur(toP(v), cur), val = one ? d.price : d.fee;
  const go = k => { d.step = k; draw(); const t = document.getElementById("ms-top"); if (t) { const r = t.getBoundingClientRect(); if (r.top < 0) t.scrollIntoView({ block: "start" }) } };
  const opt = (on, title, sub, o) => el("button", { type: "button", role: "radio", class: "ms-o", "aria-checked": String(on), onclick: () => set(o) }, el("span", {}, el("b", {}, title), sub ? el("small", {}, sub) : null), el("i", { "aria-hidden": "true" }, nIc("check")));
  const flip = (on, title, sub, o) => el("button", { type: "button", role: "switch", class: "ms-sw", "aria-checked": String(on), onclick: () => set(o) }, el("span", {}, el("b", {}, title), sub ? el("small", {}, sub) : null), el("i", { "aria-hidden": "true" }));
  const num = (id, v, ph, k, cls) => el("input", { id, class: cls || "ms-in", type: "number", inputmode: "decimal", min: "0", step: "any", placeholder: ph, "aria-label": ph, value: v || "", oninput: e => { d[k] = Number(e.target.value) || 0 }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); next() } } });
  const lab = (t, node) => el("label", { class: "ms-l" }, el("span", {}, t), node);
  let shares = null;
  // is this step filled in? says what's missing if not
  const ready = () => {
    if (step === "price") {
      if (!(Math.round(((one ? d.price : d.fee) || 0) * 100) > 0)) { toast(one ? part ? "Enter the price of this part" : "Enter the price" : "Enter how much they pay each time"); document.getElementById("su-price").focus(); return false }
      if (cur !== "EGP" && !(d.rate > 0)) { toast(`Enter how many EGP 1 ${cur} is today`); document.getElementById("su-rate").focus(); return false }
    }
    if (!one && step === "price" && !(d.every >= 1)) { toast("Enter how often they pay"); return false }
    if (step === "long" && !d.forever && !(d.lastN >= 1)) { toast("Enter for how long they pay"); return false }
    if (step === "when" && !spanOn()) { toast("Pick how long they have to pay"); return false }
    if (step === "when" && d.span === "other" && !(d.payN >= 1)) { toast("Enter how long they have to pay"); return false }
    if ((step === "long" || step === "when" && d.span !== "none") && !d.start) { toast("Pick the day of the first payment"); return false }
    if (step === "when" && d.how === "months" && parts() < 2) { toast("That's only 1 payment. Pick a longer time, or pay more often"); return false }
    if (shares) { const x = shares.read(); if (x.total !== 100) { toast("The shares need to add up to 100%"); return false } d.shares = x.shares }
    return true;
  };
  const next = () => { if (!ready()) return; if (n < steps.length - 1) go(n + 1); else save() };
  const pcts = h => h === "30" ? [30, 70] : h === "100" ? [100] : [50, 50];
  const k = () => Math.min(365, Math.max(1, Math.round(d.every || 1))), startDay = () => d.start || todayStr();
  // one price: how long the client has to pay all of it
  const spanOn = () => !!d.span && !(d.span === "none" && d.how === "months"), spanOf = () => d.span === "other" ? [Math.max(1, Math.round(d.payN || 1)), d.payU] : [Number(d.span.split(" ")[0]), d.span.split(" ")[1]];
  const payBy = () => spanOn() && d.span !== "none" ? repeatDate(startDay(), ...spanOf(), 1) : "", parts = () => payBy() ? repeatCount(startDay(), k(), d.unit, ...spanOf()) : 0;
  const payDates = list => list.map((x, i) => ({ ...x, date: !payBy() ? "" : i === list.length - 1 ? payBy() : startDay() }));
  // every 1 month is a monthly fee: it keeps its setup fee and who worked each month
  const monthly = () => !one && k() === 1 && d.unit === "month";
  const count = () => one ? parts() : repeatCount(startDay(), k(), d.unit, Math.max(1, Math.round(d.lastN || 1)), d.lastU);
  const lastDay = () => repeatDate(startDay(), k(), d.unit, count() - 1);
  const wayText = h => { const pr = d.price || 0; if (h === "months") return pr && parts() > 1 ? `${parts()} payments of ${cash(Math.round(pr / parts() * 100) / 100)}` : "Like every week or every month"; const s = presetSteps(pr, pcts(h)).map(x => cash(x.amount)); return s.length === 1 ? `${s[0]} in one payment` + (payBy() ? ` by ${fmtDate(payBy())}` : "") : `${s[0]} now, ${s[1]} ${payBy() ? "by " + fmtDate(payBy()) : "when it's done"}` };
  // what it adds up to, in words; it follows along while the numbers are typed
  const line = () => one ? !spanOn() ? "" : d.span === "none" ? "No dates, so nothing shows as late. You can add them later." : d.how !== "months" ? (l => l.length === 1 ? `${cash(l[0].amount)} by ${fmtDate(l[0].date)}.` : `${cash(l[0].amount)} on ${fmtDate(l[0].date)}, then ${cash(l[1].amount)} by ${fmtDate(l[1].date)}.`)(payDates(presetSteps(d.price || 0, pcts(d.how)))) : parts() < 2 ? "That's only 1 payment. Pick a longer time, or pay more often." : `${parts()} payments of ${cash(Math.round((d.price || 0) / parts() * 100) / 100)}, ${everyText(k(), d.unit)}. The last one is ${fmtDate(lastDay())}.`
    : d.forever ? `${cash(d.fee || 0)} ${everyText(k(), d.unit)}, until you stop it.` : `${count()} payment${count() === 1 ? "" : "s"} of ${cash(d.fee || 0)}, ${cash((d.fee || 0) * count())} in all. The last one is ${fmtDate(lastDay())}.`;
  const say = el("p", { class: "ms-say", "aria-live": "polite" }), tell = () => { say.textContent = line(); say.hidden = !say.textContent };
  const small = (id, key, label, max) => el("input", { id, class: "ms-in", type: "number", inputmode: "numeric", min: "1", max, "aria-label": label, value: d[key] || "", oninput: e => { d[key] = Math.round(Number(e.target.value)) || 0; tell() } });
  const pill = (on, label, o) => el("button", { type: "button", role: "radio", class: "ms-p", "aria-checked": String(on), onclick: () => set(o) }, label);
  // how often: the usual ones in one tap, or any number of days, weeks or months
  const often = () => { const is = (n, u) => !d.odd && d.every === n && d.unit === u;
    return [el("div", { class: "ms-l" }, el("span", {}, "How often?"), el("div", { class: "ms-ps", role: "radiogroup", "aria-label": "How often?" },
      pill(is(1, "week"), "Every week", { odd: false, every: 1, unit: "week" }), pill(is(2, "week"), "Every 2 weeks", { odd: false, every: 2, unit: "week" }), pill(is(1, "month"), "Every month", { odd: false, every: 1, unit: "month" }), pill(!!d.odd, "Other", { odd: true }))),
      d.odd ? el("div", { class: "ms-two" }, el("span", {}, "Every"), small("su-every", "every", "Every how many", "365"), unitPick(d.unit, "Days, weeks or months", v => set({ unit: v }))) : null] };
  const firstDay = (t = "First payment") => lab(t, el("input", { id: "su-start", class: "ms-in", type: "date", value: startDay(), onchange: e => { d.start = e.target.value; if (d.start) tell() } }));
  const save = () => {
    const price = one ? Math.round((d.price || 0) * 100) / 100 : 0, fee = one ? 0 : Math.round((d.fee || 0) * 100) / 100;
    if (!(one ? price > 0 : fee > 0)) return go(0);
    const sh = d.split === "shares" && d.shares ? d.shares : {}, now = Date.now();
    const data = { type: one ? (d.how === "months" ? "installments" : "one") : monthly() ? "monthly" : "installments", currency: cur, rate: cur === "EGP" ? 1 : d.rate, partner: null, client: d.client.trim(), stage: d.proposal ? "proposal" : "agreed",
      shares: sh, finder: null, finders: [], finderTeam: false, fundCustom: false, fundPct: null, findCustom: false, findPct: null, monthShares: {}, plan: [], prices: {},
      split: d.split === "hold" ? (canTasks ? "tasks" : "shares") : d.split, hold: d.split === "hold" ? { by: me, at: now } : null, setAt: now, setBy: me, editedAt: now };
    const first = startDay(), rep = { every: k(), unit: d.unit, startDate: first, startMonth: monthOf(first), dueDay: Math.min(28, Number(first.slice(8))) };
    if (monthly()) Object.assign(data, { monthlyFee: fee, setupFee: Math.round((d.setup || 0) * 100) / 100, startMonth: rep.startMonth, endMonth: d.forever ? "" : addMonths(rep.startMonth, count() - 1), dueDay: rep.dueDay, adBudget: false, monthlyShares: sh });
    else if (!one) Object.assign(data, rep, { amount: fee, open: d.forever, installments: d.forever ? 1 : count(), price: d.forever ? fee : Math.round(fee * count() * 100) / 100 });
    else if (d.how === "months") Object.assign(data, rep, { price, installments: parts() });
    else { const list = payDates(presetSteps(price, pcts(d.how))).map(x => ({ ...x, tasks: [] }));
      Object.assign(data, part ? { price, phases: [{ id: uid(), name: (d.phName || "").trim() || "Phase 1", phases: [], price, agreed: true, steps: list }] } : { price, plan: list }) }
    if (document.activeElement) document.activeElement.blur();
    delete setupDraft[p.id];
    moneyUpd(p, { money: data }, "Deal set up: " + (one ? (part ? `${(d.phName || "").trim() || "Phase 1"} (first part) ` : "") + fmtCur(toP(price), cur) + " · " + (d.how === "months" ? `${parts()} payments, ${everyText(k(), d.unit)}` : PAY_WAYS.find(w => w[0] === d.how)[1] + (payBy() ? `, all paid by ${fmtDate(payBy())}` : "")) : `${fmtCur(toP(fee), cur)} ${everyText(k(), d.unit)}, ${d.forever ? "until we stop" : count() + " payments"}`) + " · " + SPLIT_WAYS.find(w => w[0] === d.split)[1], "deal", "Saved. Tap + Money in when the client pays");
  };

  const canTasks = one || (!d.forever && !monthly());   // task prices need a total to be part of
  if (!canTasks && d.split === "tasks") { d.split = "shares"; d.was = true } else if (canTasks && d.was) { if (d.split === "shares") d.split = "tasks"; d.was = false }
  const Q = { price: one ? "How much does the client pay?" : "How much do they pay each time?", long: "For how long?", when: part ? "When do they pay for this part?" : "When do they pay?", share: "How does the team share it?" };
  const box = el("section", { class: "idea setup ms", id: "ms-top" },
    el("div", { class: "ms-top" }, el("span", {}, `Step ${n + 1} of ${steps.length}`), el("div", { class: "ms-bar", "aria-hidden": "true" }, steps.map((_, i) => el("i", { class: i <= n ? "on" : "" })))),
    el("h2", {}, Q[step]));
  if (step === "price") {
    box.append(el("div", { class: "seg ms-seg", role: "group", "aria-label": "Kind of price" }, [["one", "One price"], ["repeat", "Repeats"]].map(([v, l]) => el("button", { type: "button", "aria-pressed": String(d.kind === v), onclick: () => set({ kind: v }) }, l))),
      el("div", { class: "ms-amt" }, num("su-price", val, "0", one ? "price" : "fee", "ms-big"), el("select", { "aria-label": "Currency", onchange: e => set({ cur: e.target.value }) }, CURRENCIES.map(c => el("option", { value: c, selected: c === cur }, c)))));
    box.querySelector("#su-price").setAttribute("aria-label", one ? "Price" : "Each payment");
    if (cur !== "EGP") box.append(lab(`1 ${cur} in EGP today`, num("su-rate", d.rate, "Like 50", "rate")));
    if (one) { box.append(flip(part, "It's only part of the project", "You add the next parts later", { scope: part ? "all" : "part" }));
      if (part) box.append(lab("What is this part?", el("input", { id: "su-phname", class: "ms-in", maxlength: "50", placeholder: "Like: Company profile", value: d.phName || "", oninput: e => { d.phName = e.target.value } }))) }
    else box.append(...often().filter(Boolean));
    if (monthly()) box.append(lab("Setup fee, if there is one", num("su-setup", d.setup, "0", "setup")));
    if (!p.client) box.append(lab("Client name, if you know it", el("input", { id: "su-client", class: "ms-in", maxlength: "80", placeholder: "Who it's for", value: d.client, oninput: e => { d.client = e.target.value } })));
  }
  if (step === "when") box.append(el("div", { class: "ms-os", role: "radiogroup", "aria-label": Q.when }, PAY_WAYS.filter(w => !part || w[0] !== "months").map(([v, l]) => opt(d.how === v, { 30: "30% now, the rest at the end" }[v] || l, wayText(v), { how: v }))),
    ...(d.how === "months" && !part ? often() : []),
    el("div", { class: "ms-l" }, el("span", {}, "How long do they have to pay all of it?"), el("div", { class: "ms-ps", role: "radiogroup", "aria-label": "How long do they have to pay all of it?" },
      [["2 week", "2 weeks"], ["1 month", "1 month"], ["3 month", "3 months"], ["other", "Other"], d.how === "months" ? null : ["none", "No date yet"]].filter(Boolean).map(([v, l]) => pill(d.span === v, l, { span: v })))),
    d.span === "other" ? el("div", { class: "ms-two" }, small("su-pay", "payN", "How long they have to pay", "600"), unitPick(d.payU, "Days, weeks or months", v => set({ payU: v }))) : null,
    spanOn() && d.span !== "none" ? firstDay(d.how === "100" ? "Starting from" : "First payment") : null, say);
  if (step === "long") box.append(el("div", { class: "ms-os", role: "radiogroup", "aria-label": Q.long }, opt(!d.forever, "For a set time", "Like 3 months", { forever: false }), opt(d.forever, "Until we stop", "It keeps going until you end the deal", { forever: true })),
    el("div", { class: "ms-pair" }, d.forever ? null : el("div", { class: "ms-l" }, el("span", {}, "How long?"), el("div", { class: "ms-two" }, small("su-last", "lastN", "For how long", "600"), unitPick(d.lastU, "Days, weeks or months", v => set({ lastU: v })))), firstDay()), say);
  if (step === "share") {
    const ways = SPLIT_WAYS.map(w => w[0]).filter(w => canTasks || w !== "tasks"), top = ways.filter(w => !["fund", "hold"].includes(w)), rest = ["hold", "fund"], more = d.moreWays || rest.includes(d.split);
    box.append(el("div", { class: "ms-os", role: "radiogroup", "aria-label": Q.share }, [...top, ...(more ? rest : [])].map(v => opt(d.split === v, SHARE_SHORT[v][0], SHARE_SHORT[v][1], { split: v }))),
      more ? "" : el("button", { type: "button", class: "linkbtn ms-link", onclick: () => set({ moreWays: true }) }, "Other ways"));
    if (d.split === "shares") { shares = sharesEditor("su-sh-" + p.id, p, d.shares || Object.fromEntries(team.map((u, i) => [u, Math.floor(100 / team.length) + (i === 0 ? 100 - Math.floor(100 / team.length) * team.length : 0)])), true); box.append(shares) }
    box.append(flip(d.proposal, "The client hasn't said yes yet", "Nothing is due until they do", { proposal: !d.proposal }),
      el("div", { class: "ms-sum" }, [["Price", one ? cash(d.price || 0) + (part ? " for this part" : "") : `${cash(d.fee || 0)} ${everyText(k(), d.unit)}`, 0], ["Paid", one ? d.how === "months" ? `${wayText(d.how)}, ${everyText(k(), d.unit)}` : wayText(d.how) : d.forever ? "Until you stop it" : `${count()} payments, ${cash((d.fee || 0) * count())} in all`, 1]].filter(Boolean).map(([k, v, s]) => el("div", {}, el("span", {}, k), el("b", {}, v), el("button", { type: "button", class: "linkbtn", "aria-label": "Change " + k.toLowerCase(), onclick: () => go(s) }, "Change")))));
  }
  tell();
  box.append(el("div", { class: "ms-foot" }, n ? el("button", { type: "button", class: "btn", onclick: () => go(n - 1) }, "Back") : el("button", { type: "button", class: "linkbtn lnk", onclick: () => { editDeal = p.id; draw() } }, "Use the full form"), el("button", { type: "button", class: "btn primary", onclick: next }, n < steps.length - 1 ? "Next" : "Save")));
  return box;
}

/* ----- a project's people: who plans, who is on the team, who was invited, who asked ----- */
function teamPeople(p, { planner, joined }) {
  const members = teamOf(p), pls = plannerIds(p), boss = isAdmin || p.author === me, inv = invitesOf(p), reqs = joinReqsOf(p), picking = invitePick === p.id;
  const sending = teamIds().filter(u => invSending.has(p.id + ":" + u) && !inv.some(x => x.u === u) && !members.includes(u));
  const others = teamIds().filter(u => u !== me && !members.includes(u) && !inv.some(x => x.u === u) && !sending.includes(u) && !(p.joinReqs || {})[u]);
  const open = u => tasksOf(p).filter(t => !t.done && isAssignee(t, u)).length;
  const sorted = [...members].sort((a, b) => pls.includes(b) - pls.includes(a) || (b === p.author) - (a === p.author));
  const row = (u, sub, ...acts) => el("div", { class: "tm-r" }, av(u), el("span", { class: "tm-t" }, el("b", { dir: "auto" }, u === me ? "You" : name(u)), el("small", {}, sub)), ...acts.filter(Boolean));
  const sec = (title, sub, rows, act) => rows.length || act ? el("section", { class: "tm-s" }, el("div", { class: "tm-h" }, el("div", {}, el("h3", {}, title), sub ? el("p", {}, sub) : null), act || null), rows.length ? el("div", { class: "tm-g" }, rows) : null) : null;
  const canOff = u => planner && u !== me && u !== p.author && (!pls.includes(u) || boss);
  const member = u => { const pl = pls.includes(u), n = open(u), menu = boss && u !== p.author || canOff(u), on = tmMenu === p.id + u;
    return el("div", { class: "tm-c" + (on ? " on" : "") }, row(u, n ? `${n} open task${n > 1 ? "s" : ""}` : "No open tasks", pl ? el("span", { class: "tm-tag" }, "Planner") : null,
      menu ? el("button", { type: "button", class: "tm-m", "aria-label": "Options for " + name(u), "aria-expanded": String(on), onclick: () => { tmMenu = on ? "" : p.id + u; render() } }, nIc("more")) : null),
      on ? el("div", { class: "tm-acts" },
        boss && u !== p.author ? el("button", { type: "button", class: "btn small", onclick: () => { tmMenu = ""; pl ? write(() => upd(p.id, { ["planners." + u]: DEL() }), "Planner removed") : write(() => upd(p.id, { ["planners." + u]: { by: me, at: Date.now() } }), `${name(u)} can now plan this project`) } }, pl ? "Stop being a planner" : "Make a planner") : null,
        canOff(u) ? el("button", { type: "button", class: "btn small danger-btn", onclick: () => { tmMenu = ""; offTeam(p, u, `${name(u)} is off this project's team`) } }, "Take off the team") : null) : null) };
  return el("div", { class: "tm" },
    planner && reqs.length ? sec("Asked to join", null, reqs.map(x => row(x.u, "Asked " + ago(x.at), el("button", { type: "button", class: "btn small", onclick: () => declineAsk(p, x.u) }, "No"), el("button", { type: "button", class: "btn small primary", onclick: () => acceptAsk(p, x.u) }, "Accept")))) : null,
    sec(members.length === 1 ? "1 person" : `${members.length} people`, "Planners run the plan and the money. The team does the tasks and shares what comes in.", sorted.map(member),
      planner && (others.length || picking) ? el("button", { type: "button", class: "btn" + (picking ? "" : " primary"), onclick: () => { invitePick = picking ? null : p.id; render() } }, picking ? "Done" : "Invite someone") : null),
    picking ? el("section", { class: "tm-s tm-pick" }, el("div", { class: "tm-h" }, el("div", {}, el("h3", {}, "Who do you want to invite?"), el("p", {}, "They join when they accept."))),
      others.length ? el("div", { class: "tm-g" }, others.map(u => row(u, "Not on this project", el("button", { type: "button", class: "btn small primary", "aria-label": "Invite " + name(u), onclick: () => inviteToTeam(p, u) }, "Invite")))) : el("p", { class: "tm-none" }, "Everyone is on the team or invited.")) : null,
    sec("Invited", null, [...sending.map(u => row(u, "Sending the invite")), ...inv.map(x => row(x.u, x.u === me ? "Waiting for you" : "Waiting for them to accept", planner ? el("button", { type: "button", class: "btn small", "aria-label": "Take back the invite for " + name(x.u), onclick: () => cancelInvite(p, x.u) }, "Take back") : null))]),
    joined ? (p.author === me ? null : el("button", { type: "button", class: "btn tm-leave", onclick: () => offTeam(p, me, "You left the team") }, "Leave the team"))
      : (p.invites || {})[me] ? el("button", { type: "button", class: "btn primary tm-leave", onclick: () => acceptInvite(p) }, "Accept the invite")
      : (p.joinReqs || {})[me] ? el("button", { type: "button", class: "btn tm-leave", onclick: () => cancelAsk(p) }, "Take back my request")
      : el("button", { type: "button", class: "btn primary tm-leave", onclick: () => askToJoin(p) }, "Ask to join the team"));
}
let tmMenu = "";
