/* ----- alerts -----
   Every alert is two short things: what happened (t) and what it's about (s). need = it's waiting for you.
   The first word of the key says what kind it is. push.js uses the same words for phones. */
const seenAlertsKey = () => "alertsSeen:" + me;
const getAlertsSeen = () => { try { return +localStorage.getItem(seenAlertsKey()) || 0 } catch { return 0 } };
let alertsOpen = false, alertBaseline = null;
const pageOpenedAt = Date.now();
const dayStart = (offset = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() + offset * 864e5 };
// what happened, in a few words. n = who did it
const AL = {
  ready: () => "You can start now", idea: n => `New idea from ${n}`, ideawon: () => "Your idea won the vote", done: () => "Project finished", planner: () => "You're a planner now",
  ask: n => `${n} wants to join`, acc: n => `${n} joined the team`, inv: n => `${n} invited you`, in: () => "You're on the team", chk: n => `Check ${n}'s work`, chg: n => `${n} asked for changes`, ok: n => `${n} approved your work`,
  fin: n => `${n} finished a task`, task: n => `New task from ${n}`, help: n => `${n} added you to a task`, note: n => `New note from ${n}`, goal: () => "This week's goal", blk: n => `${n} is stuck`,
  file: n => `New file from ${n}`, link: n => `New link from ${n}`, meet: n => `New meeting from ${n}`, notes: () => "Meeting notes are ready", start: () => "Work has started", news: n => `News from ${n}`
};
function buildAlerts() {
  const out = [], today = todayStr();
  const tomorrow = ymd(new Date(dayStart(1)));
  const add = (key, at, who, t, s, go, need) => { if (at) out.push({ key, at, who, t, s: String(s || "").trim(), go, need: !!need }) };
  const nm = u => cap((realName(u) || "A friend").split(" ")[0]);
  partnerAlerts(add);
  clientAlerts(add);
  for (const p of ideas) if (p.status === "approved") for (const t of tasksOf(p)) {
    if (t.done || !isAssignee(t, me)) continue;
    const w = waitInfo(p, t); if (!w.deps.length || w.open.length) continue;
    const last = w.deps.reduce((a, d) => (d.doneAt || 0) > (a.doneAt || 0) ? d : a, w.deps[0]);
    if (last.doneBy === me) continue;
    add("ready:" + p.id + ":" + t.id + ":" + (last.doneAt || 0), last.doneAt, last.doneBy || null, AL.ready(), t.text, taskLink(p, t));
  }
  for (const p of ideas) {
    if (p.status === "voting" && p.author !== me) { const open = !(p.votes || {})[me];
      if (open && p.createdAt && Date.now() - p.createdAt > 2 * 864e5) add("ideanudge:" + p.id, p.createdAt + 2 * 864e5, p.author, "Your vote is needed", p.title, "chat-ideas", true);
      add("idea:" + p.id, p.createdAt, p.author, AL.idea(nm(p.author)), p.title, "chat-ideas", open) }
    if (p.status === "voting" && p.author === me && p.wonAt && ideaState(p).won) add("ideawon:" + p.id + ":" + p.wonAt, p.wonAt, p.wonBy || null, AL.ideawon(), "Confirm it: " + p.title, "chat-ideas", true);
    if (p.status === "completed" && p.completedBy !== me) add("done:" + p.id, p.completedAt, p.completedBy, AL.done(), p.title, "projects-done");
    const pl = (p.planners || {})[me];
    if (pl && typeof pl === "object" && pl.by !== me) add("planner:" + p.id, pl.at, pl.by, AL.planner(), p.title, "plan-" + p.id);
    if (isProj(p)) {
      if (plannerIds(p).includes(me) || isAdmin) for (const r of joinReqsOf(p)) add("ask:" + p.id + ":" + r.u + ":" + r.at, r.at, r.u, AL.ask(nm(r.u)), p.title, "part-team-" + p.id, true);
      for (const [u, j] of Object.entries(p.joined || {})) if (j && j.inv === me && u !== me) add("acc:" + p.id + ":" + u + ":" + j.at, j.at, u, AL.acc(nm(u)), p.title, "project-" + p.id);
      const iv = (p.invites || {})[me]; if (iv && iv.by !== me) add("inv:" + p.id + ":" + iv.at, iv.at, iv.by, AL.inv(nm(iv.by)), "Join " + p.title, "project-" + p.id, true);
      const jn = (p.joined || {})[me]; if (jn && jn.by !== me) add("in:" + p.id + ":" + jn.at, jn.at, jn.by, AL.in(), p.title, "project-" + p.id);
    }
    if (p.status !== "approved") continue;
    for (const t of tasksOf(p)) {
      const go = taskLink(p, t);
      // checks: something to check, changes asked on yours, or yours was checked
      if (inCheck(t) && isMyCheck(p, t) && t.review.by !== me) add("chk:" + t.id + ":" + t.review.at, t.review.at, t.review.by, AL.chk(nm(t.review.by)), t.text, go, true);
      if (isAssignee(t, me) && !t.done && !inCheck(t) && t.changes && t.changes.by !== me) add("chg:" + t.id + ":" + t.changes.at, t.changes.at, t.changes.by, AL.chg(nm(t.changes.by)), t.text, go, true);
      if (isAssignee(t, me) && t.done && t.checked && t.checked.by !== me) add("ok:" + t.id + ":" + t.checked.at, t.checked.at, t.checked.by, AL.ok(nm(t.checked.by)), t.text, go);
      // a size the team is asked to agree on, and suggestions for the planner who sized it
      if (needsMySize(p, t) && t.sizeBy) add("size:" + t.id + ":" + t.sizeAt, t.sizeAt, t.sizeBy, `Agree on size ${t.size}?`, t.text, go, true);
      if (t.sizeBy === me) for (const [u, v] of Object.entries(t.sizeVotes || {})) if (v !== "ok" && sizeOf(v) && v !== t.size) add("sizeask:" + t.id + ":" + u + ":" + v + ":" + t.sizeAt, t.sizeAt, u, `${nm(u)} suggests size ${v}, not ${t.size}`, t.text, go, !t.done);
      if (!isAssignee(t, me)) {
        // tasks you gave someone else: hear when they finish it or leave a note
        if (t.assignedBy !== me) continue;
        if (t.done && t.doneBy && t.doneBy !== me) add("fin:" + t.id + ":" + (t.doneAt || 0), t.doneAt, t.doneBy, AL.fin(nm(t.doneBy)), t.text, go);
        for (const [nid, n] of Object.entries(t.notes || {})) if (n && n.by !== me) add("note:" + nid, n.at, n.by, AL.note(nm(n.by)), t.text, go);
        continue;
      }
      if (t.assignedBy && t.assignedBy !== me) add("task:" + t.id + ":" + t.assignedAt, t.assignedAt, t.assignedBy, AL.task(nm(t.assignedBy)), t.text, go);
      const h = (t.helpers || {})[me];
      if (h && h.by !== me) add("help:" + t.id, h.at, h.by, AL.help(nm(h.by)), t.text, go);
      for (const [nid, n] of Object.entries(t.notes || {})) if (n && n.by !== me) add("note:" + nid, n.at, n.by, AL.note(nm(n.by)), t.text, go);
      if (!t.done && t.due && t.due <= tomorrow && !taskHeld(p, t)) add("due:" + t.id + ":" + today, dayStart(), null, t.due < today ? "Late task" : t.due === today ? "Due today" : "Due tomorrow", t.text, go, true);
    }
  }
  for (const t of personal) if (!t.done && t.due && t.due <= tomorrow) add("due:" + t.id + ":" + today, dayStart(), null, t.due < today ? "Late to-do" : t.due === today ? "Due today" : "Due tomorrow", t.text, "me", true);
  const wk = weekKey();
  for (const p of ideas.filter(i => i.status === "approved")) {
    const mineHere = canPlan(p) || !!(p.members || {})[me] || tasksOf(p).some(t => isAssignee(t, me));
    if (!mineHere) continue;
    const g = (p.goals || {})[wk];
    if (g && g.text && g.by !== me) add("goal:" + p.id + ":" + wk + ":" + g.at, g.at, g.by, AL.goal(), g.text, "build-" + p.id);
    for (const [u, c] of Object.entries((p.checkins || {})[wk] || {})) if (u !== me && c && c.blockers) add("blk:" + p.id + ":" + u + ":" + c.at, c.at, u, AL.blk(nm(u)), c.blockers, "build-" + p.id);
    for (const f of filesOf(p)) if (f.by !== me) add("file:" + f.id, f.at, f.by, AL.file(nm(f.by)), f.name, "project-" + p.id);
    for (const [lid, l] of Object.entries(p.links || {})) if (l && l.by !== me) add("link:" + lid, l.at, l.by, AL.link(nm(l.by)), l.label || hostOf(l.url), "project-" + p.id);
    for (const [lid, e] of Object.entries(p.moneyLog || {})) if (e && e.kind === "deal" && e.by !== me) add("mlog:" + lid, e.at, e.by, "The deal changed", p.title, "part-money-" + p.id);
    for (const m of meetsOf(p)) {
      const go = "part-notes-" + p.id;
      if (m.by !== me) add("meet:" + m.id, m.at, m.by, m.text && !m.notedAt ? AL.notes() : AL.meet(nm(m.by)), (m.title || p.title) + (m.date && !(m.text && !m.notedAt) ? ", " + meetWhenShort(m) : ""), go);
      if (m.notedAt && m.notedBy && m.notedBy !== me) add("meetn:" + m.id + ":" + m.notedAt, m.notedAt, m.notedBy, AL.notes(), m.title || p.title, go);
    }
  }
  // meeting reminders: the evening before and 1 hour before, for the people in the meeting
  for (const p of ideas) if (p.status === "approved") for (const m of meetsOf(p)) for (const x of meetReminders(p, m)) add("meetrem:" + m.id + ":" + x.key + ":" + m.date + (m.time || ""), x.at, null, x.t, m.title || p.title, "part-notes-" + p.id, true);
  for (const p of dealProjects()) {
    if (!canPlan(p) || p.status !== "approved") continue;
    // a client who pays every week and is a few weeks behind is one alert, not one for each week
    const r = moneyOf(p);
    for (const s of r.repeat ? r.late.slice(0, 1) : r.late) add("late:" + p.id + ":" + s.label + ":" + today, dayStart(), null, r.repeat && r.late.length > 1 ? `${r.late.length} payments are late` : "Payment is late", `${p.title}, ${r.repeat ? "since " + fmtDate(s.date) : /^\d{4}-\d{2}$/.test(s.label) ? monthLabel(s.label) : s.label}`, "part-money-" + p.id, true);
  }
  if (isAdmin && moneyRules && moneyRules.reviewAt && moneyRules.reviewAt <= today) add("review:" + moneyRules.reviewAt, dayStart(), null, "Review the team fund", `It's ${rulesNow().fundPct}% now. Keep it or change it`, "money-rules", true);
  if (isAdmin && fundDoc) for (const [sid, sb] of Object.entries(fundDoc.subs || {})) if (sb && !sb.paused && sb.nextDue && sb.nextDue <= tomorrow) add("sub:" + sid + ":" + sb.nextDue, dayStart(), null, sb.nextDue < today ? "Subscription is late" : sb.nextDue === today ? "Subscription due today" : "Subscription due tomorrow", sb.name, "money-fund", true);
  for (const x of upgradeList()) {
    if (amCreator() && x.by !== me && x.at) add("up:" + x.id, x.at, x.by, `${x.kind === "fix" ? "Bug" : "Idea"} from ${nm(x.by)}`, x.text, "settings-feedback");
    if (x.by === me && x.status === "doing" && x.doer && x.doer !== me) add("updo:" + x.id, x.startedAt || x.at, x.doer, `${nm(x.doer)} is on your request`, x.text, "settings-feedback");
    if (x.by === me && x.status === "done" && x.doneBy !== me) add("updone:" + x.id, x.doneAt || x.at, x.doneBy || null, "Your request is live", x.text, "settings-feedback");
  }
  for (const n of unseenNews()) add("news:" + n.id, n.at || new Date(n.date + "T09:00").getTime(), n.by || null, n.by ? AL.news(nm(n.by)) : "New in Pitch Room", n.title, "me");
  { const v = rulesNow().version || 1; if (dealProjects().length && ((people[me] || {}).moneyAgreed || {}).version !== v) add("rules:" + v, (moneyRules || {}).updatedAt || dayStart(), null, rulesChanges(rulesNow()).length ? "The money rules changed" : "Read the money rules", "Read them and tap Agree", "money-rules", true) }
  for (const [pid, a] of Object.entries(activeMap)) { const p = ideas.find(i => i.id === pid); if (p && a && a.by !== me && p.status === "approved") add("start:" + pid + ":" + a.at, a.at, a.by, AL.start(), p.title, "build-" + pid) }
  if (isAdmin && !TEST_COPY && (people[me] || {}).rulesPublished !== RULES_VERSION) add("rulesdb:" + RULES_VERSION, dayStart(), null, "Publish the new database rules", "One command, in Settings", "settings-rules", true);
  if (isAdmin && live && Date.now() - ((people[me] || {}).lastBackup || 0) > 30 * 864e5) add("backup:" + thisMonth(), dayStart(), null, "Time for a backup", "Once a month, in Settings", "settings-backup", true);
  for (const t of dmThreads) if (dmUnread(t)) add("dm:" + t.id + ":" + t.lastAt, t.lastAt, people[t.lastBy] ? t.lastBy : null, `Message from ${chatName(t.lastBy).split(" ")[0]}${isPartnerUid(t.lastBy) ? ", a partner" : ""}`, t.lastText, "dm-" + t.lastBy);
  for (const m of chat) { if (m.by === me || !m.replyTo) continue; const o = chat.find(x => x.id === m.replyTo); if (o && o.by === me) add("reply:" + m.id, m.at, m.by, `${nm(m.by)} replied to you`, msgSummary(m), m.ch === "ideas" ? "chat-ideas" : "chat-team") }
  for (const m of chat) if (mentionsMe(m)) add("chat:" + m.id, m.at, m.by, `${nm(m.by)} mentioned you`, msgSummary(m), m.ch === "ideas" ? "chat-ideas" : "chat-team");
  for (const p of ideas) { const l = p.status === "approved" && pchat(p).last; if (l && l.by !== me && Array.isArray(l.mentions) && (l.mentions.includes(me) || l.mentions.includes("all"))) add("pc:" + p.id + ":" + l.at, l.at, l.by, `${nm(l.by)} mentioned you`, l.text || p.title, "pc-" + p.id) }
  return out.sort((a, b) => b.at - a.at).slice(0, 50);
}

/* ----- the panel: what needs you, then what's new ----- */
const AL_IC = { due: "clock", ready: "play", late: "money", sub: "money", review: "money", rules: "money", mlog: "money", idea: "bulb", ideanudge: "bulb", ideawon: "bulb", file: "file", link: "globe", meet: "cal", meetn: "note", meetrem: "cal", goal: "star", blk: "flame",
  note: "note", chk: "eye", chg: "edit", ok: "check", fin: "check", done: "check", task: "task", help: "task", size: "task", sizeask: "task", ask: "users", acc: "users", inv: "users", in: "users", planner: "users", dm: "chat", reply: "reply", chat: "chat", pc: "chat", ppost: "chat", cpost: "chat", plead: "phone", ptask: "check",
  news: "sparkle", up: "help", updo: "help", updone: "check", rulesdb: "lock", backup: "lock", start: "folder" };
const alKind = a => a.key.split(":")[0];
const alAgo = at => ago(at).replace(" ago", "").replace("just now", "now");
// Speed: moving between pages changes no data, so the alerts worked out on the last data change are reused then.
let alertsCache = null, navRender = false, alertsSeenAtOpen = 0, alertsAll = { need: false, rest: false };
function alertRows(list) {
  const due = new Set(list.filter(a => alKind(a) === "due").map(a => a.go)), by = new Map(), out = [];
  for (const a of list) {
    const k = alKind(a);
    if (k === "task" && due.has(a.go) && a.go !== "me") continue;                                    // the same task, already under its date
    if (k === "idea" && list.some(x => x.key === a.key.replace("idea:", "ideanudge:"))) continue;     // the same idea, already asked about
    // several of the same thing from the same place are one line with a number
    const g = ["ppost", "cpost", "file", "link", "note", "reply", "chat", "pc", "plead", "ptask"].includes(k) ? k + "|" + a.go + "|" + (a.who || a.t) : a.key, old = by.get(g);
    if (old) { old.n++; continue }
    const r = { ...a, n: 1 }; by.set(g, r); out.push(r);
  }
  return out;
}
function renderAlerts() {
  const list = navRender && alertsCache && alertsCache.day === todayStr() && alertsCache.me === me ? alertsCache.list : (alertsCache = { list: buildAlerts(), day: todayStr(), me }).list, seen = getAlertsSeen();
  const unread = list.filter(a => a.at > seen).length;
  const c = $("#c-alerts"); c.hidden = !unread; c.textContent = unread > 9 ? "9+" : unread;
  notifyDevice(list);
  const panel = $("#alerts"); panel.hidden = !alertsOpen;
  if (!alertsOpen) return;
  const was = panel.querySelector(".al-list"), top = was ? was.scrollTop : 0;
  const rows = alertRows(list), need = rows.filter(a => a.need), rest = rows.filter(a => !a.need), t0 = dayStart();
  const shut = () => { alertsOpen = false; render() };
  const row = a => el("button", { type: "button", class: "al-r" + (a.at > alertsSeenAtOpen ? " new" : ""), onclick: () => { alertsOpen = false; location.hash = a.go; render() } },
    el("span", { class: "al-i" + (["due", "late", "blk"].includes(alKind(a)) && !/tomorrow/i.test(a.t) ? " hot" : "") }, a.who ? [av(a.who), el("i", {}, nIc(AL_IC[alKind(a)] || "bell"))] : nIc(AL_IC[alKind(a)] || "bell")),
    el("span", { class: "al-t" }, el("b", {}, a.t), a.s ? el("small", { dir: "auto" }, a.s) : null),
    el("span", { class: "al-w" }, alKind(a) === "due" || a.key.startsWith("late:") ? "" : alAgo(a.at), a.n > 1 ? el("i", {}, String(a.n)) : null));
  const sec = (title, rs, key, max) => { if (!rs.length) return null; const all = alertsAll[key], more = rs.length - max;
    return el("section", { class: "al-sec" }, el("h4", {}, title), el("div", { class: "al-box" }, (all ? rs : rs.slice(0, max)).map(row)),
      more > 0 ? el("button", { type: "button", class: "al-more", onclick: e => { e.stopPropagation(); alertsAll[key] = !all; renderAlerts() } }, all ? "Show less" : `Show ${more} more`) : null) };
  const perm = "Notification" in window ? Notification.permission : "unsupported", phone = pushBase() && pushSupported();
  const today = rest.filter(a => a.at >= t0), older = rest.filter(a => a.at < t0);
  panel.classList.add("al-p");
  const body = el("div", { class: "al-list" },
    perm === "default" || (perm === "granted" && phone && !pushOn) ? el("div", { class: "al-tip" }, el("span", { class: "al-i" }, nIc("bell")), el("span", { class: "al-t" }, el("b", {}, pushErr ? PUSH_WHY[pushErr][0] : "Get alerts with a sound"), el("small", {}, pushBusy ? pushStep : pushErr ? "See what to do" : phone ? "Even when Pitch Room is closed" : "While Pitch Room is open")),
      el("button", { class: "btn small primary", disabled: pushBusy, onclick: () => pushErr ? (alertsOpen = false, location.hash = "settings-alerts", render()) : pushEnable() }, pushBusy ? "Wait" : pushErr ? "Show me" : "Turn on")) : null,
    sec("Needs you", need, "need", 4), sec("Today", today, "today", 6), sec("Earlier", older, "rest", 6),
    rows.length ? null : el("div", { class: "al-none" }, nIc("check"), el("b", {}, "You're all caught up"), el("small", {}, "New tasks, messages and deadlines show here.")));
  panel.replaceChildren(el("div", { class: "al-head" }, el("div", {}, el("h3", {}, "Alerts"), el("p", {}, need.length ? `${need.length} ${need.length === 1 ? "thing needs" : "things need"} you` : "Nothing needs you now")),
    el("button", { type: "button", class: "al-b", "aria-label": "Alert settings", title: "Alert settings", onclick: () => { alertsOpen = false; location.hash = "settings-alerts"; render() } }, nIc("gear")),
    el("button", { type: "button", class: "al-b x", "aria-label": "Close alerts", title: "Close", onclick: shut }, nIc("x"))), body);
  body.scrollTop = top;
}
function toggleAlerts() {
  alertsOpen = !alertsOpen;
  if (alertsOpen) { alertsAll = {}; alertsSeenAtOpen = getAlertsSeen(); try { localStorage.setItem(seenAlertsKey(), String(Date.now())) } catch { } }
  render();
}
document.addEventListener("click", e => { if (alertsOpen && e.target.isConnected && !e.target.closest("#alerts") && !e.target.closest("#bell")) { alertsOpen = false; render() } });
