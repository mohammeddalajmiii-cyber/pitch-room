/* ----- Profile and skills: you first, then the team -----
   Three simple screens: an invitation (before the quiz), the quiz on its own with nothing around it, and your result
   with the team underneath. The questions and the scoring are in quiz.js. */
const SKILL_IC = { build: "gear", design: "pencil", organize: "cal3", write: "doc", people: "users", research: "search", media: "camera" };
const ROLE_IC = { web: "gear", brand: "pencil", content: "camera", copy: "doc", ads: "chart3", closer: "users", lead: "flag", strategist: "search" };
const mainRoleOf = u => { const q = (people[u] || {}).quiz2; return q && q.main ? ROLE[q.main] : null };
const rolesOf = u => { const q = (people[u] || {}).quiz2; return q && q.roles ? q.roles.map(r => ROLE[r]).filter(Boolean) : [] };
let skView = "people";                // the team, by person or by role
function startQuiz() {
  const p = people[me] || {};
  quiz = { i: 0, ans: { like: [], scene: [], test: [], done: [], talent: (p.quiz2 || {}).talent || "", grow: (p.grow || []).slice() } };
  render(); scrollTo(0, 0);
}
function renderSkills() {
  const box = $("#skills"); box.replaceChildren();
  if (quiz) { box.append(quizCard()); return }
  quizAt = -1;
  const mine = people[me] || {}, ids = teamIds(), took = ids.filter(u => (people[u] || {}).quiz2);
  box.append(el("div", { class: "sp-top" }, el("a", { class: "pp-back", href: "#me" }, nIc("back"), "Today")),
    el("header", { class: "cg-head mt-head" }, el("div", {}, el("h1", {}, "Skills"), el("p", {}, "What you're best at, and who does what on the team.")),
      mine.quiz2 ? el("button", { class: "btn sh-add", onclick: startQuiz }, nIc("refresh"), "Retake the quiz") : null));
  box.append(mine.quiz2 ? myResults(mine) : skInvite(mine), skTeam(ids, took));
}
const skCard = (cls, title, ...kids) => el("section", { class: "sk-card " + cls }, title ? el("h2", {}, title) : null, ...kids);

/* before the quiz: what it is, in one look, and one button */
function skInvite(prof) {
  const steps = [["sun", "You", "What you enjoy"], ["chat3", "Situations", "What you'd really do"], ["target3", "Quick tests", "Small questions"], ["check3", "What you've done", "Tick what's true"], ["spark", "Hidden talent", "In your own words"]];
  return el("section", { class: "sk-card sk-invite" },
    el("div", { class: "sk-hero" }, i3("quiz", 76), el("div", {}, el("h2", {}, prof.skills ? "There's a better quiz now" : "Find the work that fits you"),
      el("p", {}, prof.skills ? `So far you're ${topSkills(me).map(s => SKILLS[s].name).join(" and ")}. The new quiz finds your roles and a skill you may not know you have.` : "Five short parts, about 6 minutes. It finds your roles and a skill you may not know you have."),
      el("button", { class: "btn primary sk-go", onclick: startQuiz }, "Start the quiz"))),
    el("ol", { class: "sk-steps" }, steps.map(([ic, t, s]) => el("li", {}, i3(ic, 34), el("span", {}, el("b", {}, t), el("small", {}, s))))));
}

/* your result: the role, then the bars beside the smaller things worth knowing */
function myResults(prof) {
  const q = prof.quiz2, main = ROLE[q.main], others = (q.roles || []).slice(1).map(r => ROLE[r]).filter(Boolean);
  const nextUp = (q.fit || []).filter(x => !(q.roles || []).includes(x.id) && x.score >= .4).slice(0, 2).map(x => ROLE[x.id]).filter(Boolean);
  const roleChip = (r, cls = "") => el("span", { class: "sk-role " + cls, title: r.about }, i3(ROLE_IC[r.id] || "star", 26), r.name);
  const why = main ? roleWhy({ parts: q.parts }, main.id) : "";
  const hero = el("section", { class: "sk-card sk-me" },
    el("div", { class: "sk-hero" }, i3(main ? ROLE_IC[main.id] : "star", 84),
      el("div", {}, el("span", { class: "sk-k" }, "Your main role"), el("h2", {}, main ? main.name : "Not clear yet"), main ? el("p", {}, main.about) : null, why ? el("p", { class: "sk-why" }, nIc("check"), why) : null)),
    others.length || nextUp.length ? el("div", { class: "sk-fits" },
      others.length ? el("div", {}, el("h3", {}, "You also fit"), el("div", { class: "sk-roles" }, others.map(r => roleChip(r)))) : null,
      nextUp.length ? el("div", {}, el("h3", {}, "Almost there"), el("div", { class: "sk-roles" }, nextUp.map(r => roleChip(r, "soft")))) : null) : null);
  let hidden = null;
  if (q.hidden) {
    const P = q.parts, s = q.hidden, bits = [];
    if (P.test[s] >= 1) bits.push("got both tests right"); else if (P.test[s] >= .5) bits.push("got a test right");
    if (P.done[s] >= .5) bits.push("you've already done it for real");
    hidden = el("div", { class: "sk-note" }, i3("spark", 40), el("div", {}, el("h3", {}, "Your hidden skill"), el("b", {}, cap1(SKILL_WORD[s])), el("p", {}, `You didn't pick it much, but you ${bits.join(" and ")}. Ask a planner for a task in it.`)));
  }
  const grow = prof.grow && prof.grow.length ? el("div", { class: "sk-note" }, i3("chart3", 40), el("div", {}, el("h3", {}, "You want to get better at"), el("b", {}, cap1(prof.grow.map(s => SKILL_WORD[s]).join(", and "))), el("p", {}, "The helper sometimes gives you tasks in this."))) : null;
  const words = q.talent ? el("div", { class: "sk-note" }, i3("chat3", 40), el("div", {}, el("h3", {}, "In your words"), el("p", { class: "sk-quote", dir: "auto" }, q.talent))) : null;
  const notes = [hidden, grow, words].filter(Boolean);
  return el("div", { class: "sk-mine" + (notes.length ? "" : " solo") }, hero,
    skCard("sk-bars", "Your skills", skBars(prof.skills),
      el("details", { class: "howscored" }, el("summary", {}, "How this was worked out"),
        el("p", {}, "Each skill mixes what you enjoy (20%), what you'd do in real situations (20%), the quick tests (35%) and what you've really done (25%). A role is a mix of skills. A hidden skill is one where your tests and experience are ahead of how you see yourself."))),
    notes.length ? el("section", { class: "sk-card sk-notes" }, ...notes) : null);
}
// all seven skills, strongest first, each with its symbol
function skBars(skills) {
  const order = SKILL_IDS.slice().sort((a, b) => (skills[b] || 0) - (skills[a] || 0));
  return el("ul", { class: "sk-list" }, order.map((s, n) => { const v = Math.round((skills[s] || 0) * 100);
    return el("li", { class: n < 2 ? "top" : "" }, i3(SKILL_IC[s], 32), el("span", { class: "nm" }, el("b", {}, SKILLS[s].name), el("small", {}, SKILLS[s].about)), el("span", { class: "pc" }, v + "%"),
      el("span", { class: "sk-track" }, el("i", { style: `width:${v}%` }))) }));
}

/* the team: everyone in the same row shape, or every role with its people */
function skTeam(ids, took) {
  const seg = el("div", { class: "seg seg-sm", role: "group", "aria-label": "Show the team by" }, [["people", "People"], ["roles", "Roles"]].map(([v, l]) => el("button", { "aria-pressed": String(skView === v), onclick: () => { skView = v; render() } }, l)));
  const head = el("div", { class: "sk-teamh" }, el("div", {}, el("h2", {}, "The team"), el("p", {}, took.length === ids.length ? "Everyone took the quiz." : `${took.length} of ${ids.length} took the quiz.`)), seg);
  const first = u => u === me ? "You" : name(u).split(" ")[0];
  if (skView === "roles") {
    const rows = ROLES.map(r => ({ r, main: took.filter(u => people[u].quiz2.main === r.id), also: took.filter(u => people[u].quiz2.main !== r.id && (people[u].quiz2.roles || []).includes(r.id)) }));
    const have = rows.filter(x => x.main.length || x.also.length), none = rows.filter(x => !x.main.length && !x.also.length);
    return el("section", { class: "sk-team" }, head,
      have.length ? el("div", { class: "sk-card sk-rows" }, have.map(({ r, main, also }) => el("div", { class: "sk-row" }, i3(ROLE_IC[r.id], 40), el("div", { class: "sk-rm" }, el("b", {}, r.name), el("small", {}, r.about)),
        el("div", { class: "sk-who" }, main.map(u => el("span", { class: "sk-p", title: "Main role" }, av(u), first(u))), also.map(u => el("span", { class: "sk-p soft", title: "Also fits" }, av(u), first(u))))))) : null,
      none.length ? el("div", { class: "sk-gap" }, i3("flag", 30), el("span", {}, el("b", {}, have.length ? "Nobody yet: " : "No roles yet: "), none.map(x => x.r.name).join(", "))) : null);
  }
  const order = ids.slice().sort((a, b) => (b === me) - (a === me) || !!(people[b] || {}).quiz2 - !!(people[a] || {}).quiz2);
  return el("section", { class: "sk-team" }, head, el("div", { class: "sk-people" }, order.map(u => {
    const prof = people[u] || {}, q = prof.quiz2, rs = rolesOf(u), tops = prof.skills ? SKILL_IDS.slice().sort((a, b) => (prof.skills[b] || 0) - (prof.skills[a] || 0)).slice(0, 3) : [];
    return el("article", { class: "sk-card sk-person" },
      el("div", { class: "sk-ph" }, av(u), el("div", {}, el("b", {}, u === me ? realName(u) + " (you)" : name(u)), el("small", {}, rs.length ? rs[0].name + (rs.length > 1 ? ", also " + rs.slice(1).map(r => r.name.toLowerCase()).join(" and ") : "") : prof.skills ? "Took the old quiz" : "Hasn't taken the quiz yet"))),
      tops.length ? el("ul", { class: "sk-mini" }, tops.map(s => { const v = Math.round((prof.skills[s] || 0) * 100); return el("li", {}, i3(SKILL_IC[s], 24), el("span", {}, SKILLS[s].name), el("span", { class: "sk-track" }, el("i", { style: `width:${v}%` })), el("em", {}, v + "%")) })) : null,
      q && (q.hidden || q.talent) || prof.grow && prof.grow.length ? el("dl", { class: "sk-facts" },
        q && q.hidden ? [el("dt", {}, "Hidden skill"), el("dd", {}, cap1(SKILL_WORD[q.hidden]))] : null,
        prof.grow && prof.grow.length ? [el("dt", {}, "Wants to improve"), el("dd", {}, cap1(prof.grow.map(s => SKILL_WORD[s]).join(", ")))] : null,
        q && q.talent ? [el("dt", {}, "In their words"), el("dd", { dir: "auto" }, q.talent)] : null) : null);
  })));
}

/* the quiz: one question at a time, nothing else on the page */
let quizBusy = false, quizAt = -1;
function quizCard() {
  const steps = quizSteps(), st = steps[Math.min(quiz.i, steps.length - 1)], A = quiz.ans, [partName, partSub] = QUIZ_PARTS[st.part];
  const go = d => { quiz.i = Math.max(0, Math.min(steps.length - 1, quiz.i + d)); render(); scrollTo(0, 0) };
  const inPart = steps.filter(x => x.part === st.part), at = inPart.indexOf(st);
  const wrap = el("section", { class: "sk-quiz" }), body = el("div", { class: "sk-card sk-q" + (quizAt === quiz.i ? "" : " new") });
  quizAt = quiz.i;
  wrap.append(
    el("div", { class: "sk-qtop" }, quiz.i > 0 ? el("button", { class: "btn quiet", onclick: () => go(-1) }, nIc("back"), "Back") : el("span", {}), el("b", {}, `${quiz.i + 1} of ${steps.length}`), el("button", { class: "btn quiet", onclick: () => { quiz = null; render() } }, "Close")),
    el("div", { class: "sk-prog", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(steps.length), "aria-valuenow": String(quiz.i + 1) }, [1, 2, 3, 4, 5].map(n => el("span", {}, el("i", { style: `width:${n < st.part ? 100 : n === st.part ? Math.round((at + 1) / inPart.length * 100) : 0}%` })))), body);
  const title = (t, s) => [el("span", { class: "sk-k" }, partName), el("h2", {}, t), s ? el("p", {}, s) : null];
  if (st.kind === "like" || st.kind === "scene" || st.kind === "test") {
    const list = A[st.kind];
    // the answer you tap lights up for a moment, then the next question comes by itself
    const pick = (n, b) => { if (quizBusy) return; quizBusy = true; list[st.i] = n; for (const x of b.parentNode.children) x.setAttribute("aria-pressed", String(x === b)); setTimeout(() => { quizBusy = false; if (quiz) go(1) }, 190) };
    body.append(...title(st.q, partSub), el("div", { class: "sk-opts" }, st.a.map((o, n) => el("button", { class: "sk-opt", "aria-pressed": String(list[st.i] === n), onclick: e => pick(n, e.currentTarget) }, el("span", { class: "dot" }, nIc("check")), el("span", { dir: "auto" }, Array.isArray(o) ? o[0] : o)))));
  } else if (st.kind === "done") {
    const n0 = () => A.done.length ? `${A.done.length} ticked` : "None of these? That's fine too.", count = el("span", { class: "sk-count" }, n0());
    body.append(...title("Which of these have you really done?", partSub),
      el("div", { class: "sk-opts two" }, QZ_DONE.map(([, text], n) => el("button", { class: "sk-opt multi", "aria-pressed": String(A.done.includes(n)), onclick: e => { const on = !A.done.includes(n); A.done = on ? [...A.done, n] : A.done.filter(x => x !== n); e.currentTarget.setAttribute("aria-pressed", String(on)); count.textContent = n0() } }, el("span", { class: "dot" }, nIc("check")), el("span", {}, text)))),
      el("div", { class: "sk-foot" }, count, el("button", { class: "btn primary", onclick: () => go(1) }, "Next")));
  } else {
    const ta = el("textarea", { id: "quiz-talent", class: "noteinput", rows: "3", maxlength: "300", dir: "auto", placeholder: "I can make anyone laugh on a call, I can fix any phone, I remember every detail people tell me", oninput: e => { A.talent = e.target.value } });
    if (!ta.value) ta.value = A.talent || "";
    body.append(...title("What are you good at that nobody ever asks you about?", "It can be small or random. The team will see it on your profile."), ta,
      el("h3", {}, "What do you want to get better at?"), el("p", {}, "Pick up to 2. You'll sometimes get tasks in these."),
      el("div", { class: "sk-opts two" }, SKILL_IDS.map(s => el("button", { class: "sk-opt multi ic", "aria-pressed": String(A.grow.includes(s)), onclick: () => {
        if (A.grow.includes(s)) A.grow = A.grow.filter(x => x !== s); else if (A.grow.length < 2) A.grow.push(s); else { toast("Two is the most. Take one off first"); return } render();
      } }, i3(SKILL_IC[s], 32), el("span", {}, el("b", {}, cap1(SKILL_WORD[s])), el("small", {}, SKILLS[s].about)), el("span", { class: "dot" }, nIc("check"))))),
      el("div", { class: "sk-foot" }, el("span", {}), el("button", { class: "btn primary", onclick: saveQuiz }, "See my roles")));
  }
  return wrap;
}
