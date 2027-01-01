/* ===== Making a project's plan: two ways in =====
   1. Create a new plan: write the stages and tasks yourself.
   2. Use a template: a ready-made plan, or the plan of a project the team already did.
   Both open the same editor, so everything can be changed for this client before anything is saved.
   From a past project only its stages, tasks, sizes, checks and steps are copied. Never its people, dates, notes,
   files, links or money. */
var planMake = null;   // { pid, step: "pick" | "edit", from, stages: [{ id, name, tasks: [{ id, text, size, chk, skill, steps }] }], fresh, busy }
let planPastAll = false;

const planTask = (text, x = {}) => ({ id: uid(), text, size: x.size || "", chk: !!x.chk, skill: x.skill || null, steps: x.steps || [] });
const planStage = (name, tasks = []) => ({ id: uid(), name, tasks });
function planOpen(p, step) { importState[p.id] = { open: false, text: "", preview: null }; planMake = { pid: p.id, step, fresh: true }; render(); scrollTo({ top: 0, behavior: "smooth" }) }
function planBlank(p) { planMake = { pid: p.id, step: "edit", from: null, fresh: true, stages: [planStage("", [planTask("")])] } }

// Swap the old client's and project's names for the new client's, so nothing from another client slips through
function planSwap(from, to) {
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), now = clientOf(to) || "the client";
  const olds = [...new Set([clientOf(from), from.title].map(x => String(x || "").trim()).filter(x => x.length > 2))].sort((a, b) => b.length - a.length);
  if (!olds.length) return s => s;
  // whole names only; the letter before is matched and put back (older iPhones can't look behind)
  const re = new RegExp("(^|[^\\p{L}\\p{N}])(?:" + olds.map(esc).join("|") + ")(?![\\p{L}\\p{N}])", "giu");
  return s => String(s || "").replace(re, (_, before) => before + now);
}
function planFromPast(from, to) {
  const swap = planSwap(from, to);
  return stageMap(from).list.map(s => planStage(swap(s.ph.name), s.tasks.map(t => planTask(swap(t.text), { size: sizeOf(t.size) ? t.size : "", chk: !!t.checker, skill: t.skill, steps: checkList(t).map(c => swap(c.text)) }))));
}
const planFromReady = x => x.stages.map(([nm, list]) => planStage(nm, list.map(t => Array.isArray(t) ? planTask(t[0], { chk: t[1] }) : planTask(t))));
const planPast = p => ideas.filter(x => isProj(x) && x.id !== p.id && !(x.phases == null) && getPhases(x).length && tasksOf(x).length)
  .sort((a, b) => (catsOf(b).some(c => catsOf(p).includes(c)) ? 1 : 0) - (catsOf(a).some(c => catsOf(p).includes(c)) ? 1 : 0) || (b.status === "completed" ? 1 : 0) - (a.status === "completed" ? 1 : 0) || (b.approvedAt || 0) - (a.approvedAt || 0));

function planStart(p) {
  const m = planMake && planMake.pid === p.id ? planMake : null, box = el("div", { class: "pm" + (!m || m.fresh ? " pm-in" : "") });
  if (m) m.fresh = false;
  if (!m) planHome(box, p); else if (m.step === "pick") planPick(box, p); else planEditDraft(box, p, m);
  return box;
}

/* ----- the two choices ----- */
function planHome(box, p) {
  const who = clientOf(p) || "this project";
  const card = (ic, title, text, points, label, fn, main) => el("button", { type: "button", class: "mx-card pm-way", onclick: fn }, el("span", { class: "pm-ic", "aria-hidden": "true" }, i3(ic, 44)),
    el("b", {}, title), el("span", { class: "pm-p" }, text), el("ul", {}, points.map(x => el("li", {}, nIc("check"), x))), el("span", { class: "btn" + (main ? " primary" : "") }, label));
  box.append(el("div", { class: "pm-head" }, el("h2", {}, "How do you want to plan it?"), el("p", {}, `A plan is a few stages with tasks inside them. Nothing is saved until you press Save plan.`)),
    el("div", { class: "pm-ways" },
      card("sheet", "Use a template", `Start from how you worked before, then change it for ${who}.`, ["Ready-made plans with tasks", "Or copy a past project's plan"], "Pick a template", () => planOpen(p, "pick"), true),
      card("bulb", "Create a new plan", "Start from a blank page and write it your way.", ["Name your own stages", "Add tasks and sizes as you go"], "Start from blank", () => { planBlank(p); render(); scrollTo(0, 0) })),
    el("p", { class: "pm-foot" }, "Already wrote it with Claude or the assistant? ", el("button", { type: "button", class: "linkbtn", onclick: () => openImport(p) }, "Import a plan")));
}

/* ----- pick a template ----- */
function planPick(box, p) {
  const use = (from, stages) => () => { planMake = { pid: p.id, step: "edit", from, stages, fresh: true }; render(); scrollTo(0, 0) };
  const card = (name, tag, stages, fn) => { const n = stages.reduce((a, s) => a + s.tasks.length, 0);
    return el("button", { type: "button", class: "mx-card pm-tpl", onclick: fn(stages) }, el("span", { class: "pm-tt" }, el("b", { dir: "auto" }, name), tag ? el("span", { class: "chip" }, tag) : null),
      el("span", { class: "pm-flow" }, stages.slice(0, 5).map(s => el("span", {}, s.name)), stages.length > 5 ? el("span", {}, `+${stages.length - 5}`) : null),
      el("span", { class: "pm-c" }, `${stages.length} ${stages.length === 1 ? "stage" : "stages"} · ${n ? `${n} ${n === 1 ? "task" : "tasks"}` : "you add the tasks"}`)) };
  const past = planPast(p), show = planPastAll ? past : past.slice(0, 6);
  box.append(el("div", { class: "pm-head" }, el("button", { type: "button", class: "pp-back", onclick: () => { planMake = null; render() } }, nIc("back"), getPhases(p).length ? "Plan" : "Back"),
    el("h2", {}, "Pick a template"), el("p", {}, "You can change every stage and task on the next step.")));
  if (past.length) box.append(el("div", { class: "mx-k" }, el("span", {}, "From your past projects"), el("span", { class: "tl-n" }, String(past.length))),
    el("div", { class: "pm-grid" }, show.map(x => card(x.title, x.status === "completed" ? "Done" : "", planFromPast(x, p), s => use(x.title, s)))),
    past.length > 6 ? el("button", { type: "button", class: "linkbtn", onclick: () => { planPastAll = !planPastAll; render() } }, planPastAll ? "Show fewer" : `Show all ${past.length}`) : null);
  box.append(el("div", { class: "mx-k" }, el("span", {}, "Ready-made plans")),
    el("div", { class: "pm-grid" }, PROJECT_PLANS.filter(x => x.stages.length).map(x => card(x.name, "", planFromReady(x), s => use(x.name, s))),
      PLAN_TEMPLATES.map(x => card(x.name, "", x.phases.map(n => planStage(n)), s => use(x.name, s)))));
}

/* ----- make it yours ----- */
function planEditDraft(box, p, m) {
  const redraw = focus => { render(); if (focus) { const n = document.getElementById(focus); if (n) n.focus() } };
  const names = m.stages.filter(s => s.name.trim() || s.tasks.some(t => t.text.trim())), count = () => m.stages.reduce((n, s) => n + s.tasks.filter(t => t.text.trim()).length, 0);
  const sum = el("span", { class: "pm-sum" }); const tell = () => { const a = m.stages.filter(s => s.name.trim()).length, b = count(); sum.textContent = `${a} ${a === 1 ? "stage" : "stages"} · ${b} ${b === 1 ? "task" : "tasks"}` }; tell();
  const more = getPhases(p).length > 0;
  box.append(el("div", { class: "pm-head" }, el("button", { type: "button", class: "pp-back", onclick: () => { planMake = m.from ? { pid: p.id, step: "pick", fresh: true } : null; render(); scrollTo(0, 0) } }, nIc("back"), m.from ? "Templates" : "Back"),
    el("h2", {}, m.from ? `Make it yours${clientOf(p) ? ` for ${clientOf(p)}` : ""}` : "Write your plan"),
    el("p", {}, m.from ? `From “${m.from}”. Rename, remove or add anything.${more ? " Its stages go after the ones you have." : ""}` : "Start with the first stage. Press Enter to add the next task.")));
  const stage = (s, i) => {
    const nm = el("input", { id: "pm-s" + s.id, class: "pm-name", "data-nokeep": "", dir: "auto", maxlength: "40", placeholder: "Stage name, e.g. Design", "aria-label": `Name of stage ${i + 1}`, value: s.name, oninput: e => { s.name = e.target.value; tell() } });
    const addT = after => { const t = planTask(""); s.tasks.splice(after == null ? s.tasks.length : after + 1, 0, t); redraw("pm-t" + t.id) };
    nm.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); s.tasks.length ? document.getElementById("pm-t" + s.tasks[0].id).focus() : addT() } });
    const move = d => { m.stages.splice(i + d, 0, m.stages.splice(i, 1)[0]); redraw() };
    return el("section", { class: "mx-card pm-stage", "aria-label": `Stage ${i + 1}` },
      el("div", { class: "pm-sh" }, el("span", { class: "pm-num", "aria-hidden": "true" }, String(i + 1)), nm,
        i > 0 ? el("button", { type: "button", class: "pm-x", title: "Move earlier", "aria-label": `Move stage ${i + 1} earlier`, onclick: () => move(-1) }, "↑") : null,
        i < m.stages.length - 1 ? el("button", { type: "button", class: "pm-x", title: "Move later", "aria-label": `Move stage ${i + 1} later`, onclick: () => move(1) }, "↓") : null,
        el("button", { type: "button", class: "pm-x", title: "Remove this stage", "aria-label": `Remove stage ${i + 1}`, onclick: () => { m.stages.splice(i, 1); redraw(); toast(`${s.name.trim() || "Stage"} removed`) } }, nIc("x"))),
      el("div", { class: "pm-tasks" }, s.tasks.map((t, j) => {
        const inp = el("input", { id: "pm-t" + t.id, "data-nokeep": "", dir: "auto", maxlength: "140", placeholder: "What needs doing?", "aria-label": `Task ${j + 1} in stage ${i + 1}`, value: t.text, oninput: e => { t.text = e.target.value; tell() } });
        inp.addEventListener("keydown", e => {
          if (e.key === "Enter") { e.preventDefault(); if (t.text.trim()) addT(j) }
          if (e.key === "Backspace" && !t.text && s.tasks.length > 1) { e.preventDefault(); s.tasks.splice(j, 1); redraw("pm-t" + s.tasks[Math.max(0, j - 1)].id) }
        });
        const sz = el("select", { id: "pm-z" + t.id, "data-nokeep": "", class: "pm-size", title: "How long it takes", "aria-label": `Size of task ${j + 1}`, onchange: e => { t.size = e.target.value } }, el("option", { value: "" }, "Size"), TASK_SIZES.map(z => el("option", { value: z.id, title: z.time }, z.id)));
        sz.value = t.size;
        return el("div", { class: "pm-task" }, inp, t.chk ? el("span", { class: "pm-chk", title: "A planner checks this one before it counts as done" }, "Check") : null, sz,
          el("button", { type: "button", class: "pm-x", title: "Remove this task", "aria-label": `Remove task ${j + 1}`, onclick: () => { s.tasks.splice(j, 1); redraw() } }, nIc("x")));
      })),
      el("button", { type: "button", class: "linkbtn pm-add", onclick: () => addT() }, nIc("plus"), "Add a task"));
  };
  box.append(el("div", { class: "pm-stages" }, m.stages.map(stage),
    el("button", { type: "button", class: "pm-newstage", onclick: () => { const s = planStage("", [planTask("")]); m.stages.push(s); redraw("pm-s" + s.id) } }, nIc("plus"), "Add a stage")),
    el("p", { class: "pm-foot" }, "Sizes: S up to 2 hours · M up to 1 day · L 1 to 3 days · XL up to a week. You can give tasks to people after you save."),
    el("div", { class: "pm-bar" }, sum, el("button", { type: "button", class: "btn primary", disabled: !!m.busy, onclick: () => planSave(p, m) }, m.busy ? "Saving…" : "Save plan")));
}

function planSave(p, m) {
  const stages = m.stages.map(s => ({ ...s, name: s.name.trim().replace(/\s+/g, " "), tasks: s.tasks.filter(t => t.text.trim()) })).filter(s => s.name || s.tasks.length);
  const bad = stages.find(s => !s.name);
  if (bad) { toast("Give every stage a name first"); const n = document.getElementById("pm-s" + bad.id); if (n) n.focus(); return }
  if (!stages.length) { toast("Add at least one stage first"); const n = document.querySelector(".pm-name"); if (n) n.focus(); return }
  const data = {}, now = Date.now(); let order = Math.max(0, ...getPhases(p).map(x => x.order || 0)), i = 0;
  for (const s of stages) {
    const ph = uid() + (i++); data["phases." + ph] = { name: s.name, order: ++order, due: null };
    for (const t of s.tasks) {
      const steps = {}; t.steps.forEach((x, k) => steps[uid() + k] = { text: x, done: false, order: now + k });
      data["tasks." + uid() + (i++)] = { text: t.text.trim(), phase: ph, skill: t.skill || null, owner: null, assignedBy: me, assignedAt: now, done: false, order: now + i, due: null,
        ...(t.steps.length ? { check: steps } : {}), ...(t.chk ? { checker: PLANNERS, checkerBy: me } : {}), ...(t.size ? { size: t.size, sizeBy: me, sizeAt: now } : {}) };
    }
  }
  m.busy = true; render();
  write(() => phaseWrite(p, data), "Plan saved. Now give each task to someone").then(ok => {
    m.busy = false; if (ok && planMake === m) { planMake = null; scrollTo(0, 0) } render();
  });
}
