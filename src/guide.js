/* ----- How Pitch Room works -----
   First the four steps every project goes through. Then one topic at a time, each a few short lines: what it is, then
   what to do. On a computer the topics sit on the left and the open one on the right; on a phone each one opens in place. */
let guideTab = null, guideTopic = {};
function guideTopics(tab) {
  const fund = rulesNow().fundPct;
  if (tab === "planners") return [
    ["eye", "Your job", "You run the project", [
      ["Plan the work", "Make the stages and put tasks in them."],
      ["Check finished tasks", "Tap Looks good or Needs changes. Never on your own work."],
      ["Say who joins", "Requests show in your alerts and on the Team page."],
      ["Look after the money", "Set it up once, then record what comes in."]]],
    ["board", "Planning fast", "Less typing, same plan", [
      ["Use a template", "Start from a plan that worked before and change it."],
      ["Import a plan", "Paste the text and every stage and task is added."],
      ["Suggest who does what", "Gives open tasks to people by skill and free time."],
      ["Link tasks", "Waiting for shows what has to finish first."],
      ["Pause a stage", "Its tasks wait until you tap Resume."]]],
    ["money", "Setting up the money", "Three short questions", [
      ["How much?", "One price, or a fee every month."],
      ["When do they pay?", "Half now and half at the end is the usual."],
      ["How does the team share it?", "By points, by task prices or by % each."],
      ["Change it later", "Open the Money tab and tap Edit deal."]]],
    ["check", "When money comes in", "So everyone is paid right", [
      ["Tap Money in", "Write the amount, what it's for and who has it."],
      ["Add a cost", "Tap We spent money. It's paid back first."],
      ["Mark paid", "When you hand someone their money."],
      ["Not sure how to split it?", "Keep it in the fund and decide later."]]],
    ["globe", "Clients and partners", "What they see", [
      ["The client's page", "Turn it on in the Client tab, check it, then send the link. You can turn it off there too."],
      ["Choose what shows", "Every part has its own switch."],
      ["Partner tasks", "Give a partner small tasks. They tick them on their page."]]]];
  if (tab === "creators") return [
    ["edit", "Making a change", "From the ask to live", [
      ["Pick a request", "In Settings, Bugs and ideas, tap I'll build it."],
      ["Get the code", `Accept the GitHub invite and open ${REPO.split("/")[1]} in Claude Code.`],
      ["Ship it", "Run build.py and push to main. It's live in a few minutes."],
      ["Say it's out", "Tap It's live on the request."]]],
    ["folder", "Where things live", "The files that matter", [
      ["src/app.js", "Most of the site."], ["src/page.html", "The layout and the styles."],
      ["src/money-engine.js", "All the money maths. Test every change with sample deals."],
      ["partners.js, clients.js, push.js", "The partner page, the client page and phone alerts."],
      ["index.html", "Never edit it. build.py makes it."]]],
    ["lock", "Staying safe", "Before you ship", [
      ["Database rules", `Edit firestore.rules only, then tell ${ADMIN_NAME}. Only they can publish it.`],
      ["Who can change what", "Check inTeam(p) for the team and canPlan(p) for planners."],
      ["Simple words", "Short sentences, and say what happens next."]]]];
  return [
    ["task", "Tasks", "Start, finish, get it checked", [
      ["Start", "Open the task and tick its first step."],
      ["Finish", "Add a note or a link, then tap Done."],
      ["Checked", "It counts when a planner taps Looks good."],
      ["Waiting for", "Another task comes first. You get an alert when you can start."],
      ["All my tasks", "On Today. Late, today and this week in one list."]]],
    ["star", "Sizes and points", "Bigger tasks earn more", [
      ["S · 1 point", "Up to 2 hours"], ["M · 3 points", "Up to 1 day"], ["L · 8 points", "1 to 3 days"], ["XL · 15 points", "3 days to a week"],
      ["Who decides?", "A planner picks the size. Tap Agree, or suggest another."]]],
    ["money", "Your money", "How a payment is shared", [
      ["1. Costs", "Whoever paid for something gets it back."], ["2. Finder's fee", "For whoever brought the client."], ["3. Team fund", `${fund}% of what's left.`], ["4. The team", "The rest, by points."],
      ["When do I get paid?", "The client paid, your task is done and a planner checked it."],
      ["Another way?", "The project's Money tab says if it shares differently."]]],
    ["users", "Project teams", "Joining and leaving", [
      ["Join", "Open the project and tap Ask to join the team."],
      ["On the team", "You take tasks and earn from the project."],
      ["Not on it", "You can read everything and leave notes."],
      ["Leave", "On the project's Team page. What you earned stays yours."]]],
    ["bulb", "Ideas", "Pitch, vote, build", [
      ["Pitch", "Open Chat, then Ideas."], ["Vote", "Two votes decide it: Keep or Drop."], ["Confirm", "If it wins, you turn it into a project. Everyone who voted Keep is on the team."]]],
    ...(addWide() ? [["list", "Keyboard", "Keys that save time", [["N", "Add something new"], ["Ctrl K or S", "Search everything"], ["1 to 5", "Today, Projects, Sales, Chat, Money"], ["Esc", "Close what is open"]], "keys"]] : []),
    ["help", "When you're stuck", "Get help quickly", [
      ["Ask Help", "Write your question or send a picture of the page."], ["Found a bug?", "Settings, then Bugs and ideas."], ["Looks old?", "Settings, Help and fixes, then Reload."], ["No alerts?", "Settings, then Alerts. Turn the switch on."]]]];
}
function guidePage() {
  const planner = ideas.some(i => isProj(i) && canPlan(i)), creator = amCreator(), wide = addWide(), fund = rulesNow().fundPct;
  // the creators' part is only for creators (and the admin)
  const tab = guideTab && (guideTab !== "creators" || creator) ? guideTab : "everyone", topics = guideTopics(tab);
  const at = guideTopic[tab] === undefined ? (wide ? 0 : -1) : guideTopic[tab], pick = i => { guideTopic[tab] = !wide && at === i ? -1 : i; render() };
  const lines = t => t[4] === "keys" ? el("div", { class: "g2-rows keys" }, t[3].map(([k, s]) => el("div", {}, el("span", {}, s), el("kbd", {}, k)))) : el("div", { class: "g2-rows" }, t[3].map(([b, s]) => el("div", {}, el("b", {}, b), el("span", {}, s))));
  const wrap = el("div", { class: "g2" },
    el("ol", { class: "g2-steps" }, [["bulb", "Pitch", "Share an idea. Two votes decide it."], ["board", "Plan", "A planner makes the stages and tasks."], ["check", "Build", "You do tasks. A planner checks them."], ["money", "Get paid", `The team shares the money. ${fund}% goes to the fund.`]].map(([ic, b, s], i) =>
      el("li", {}, el("span", { class: "g2-ic" }, nIc(ic)), el("div", {}, el("b", {}, `${i + 1}. ${b}`), el("span", {}, s))))),
    planner || creator ? el("div", { class: "seg g2-seg", role: "group", "aria-label": "Guide for" }, [["everyone", "Everyone"], ["planners", "Planners"], ...(creator ? [["creators", "Creators"]] : [])].map(([k, l]) =>
      el("button", { type: "button", "aria-pressed": String(tab === k), onclick: () => { guideTab = k; render() } }, l))) : null);
  const item = (t, i) => el("button", { type: "button", class: "g2-item", "aria-expanded": wide ? null : String(at === i), "aria-current": wide ? String(at === i) : null, onclick: () => pick(i) },
    el("span", { class: "g2-ic" }, nIc(t[0])), el("span", { class: "g2-t" }, el("b", {}, t[1]), el("small", {}, t[2])), nIc(wide ? "arrow" : "down", "g2-ch"));
  if (wide) { const t = topics[Math.min(Math.max(at, 0), topics.length - 1)];
    wrap.append(el("div", { class: "g2-two" }, el("nav", { class: "g2-nav", "aria-label": "Topics" }, topics.map(item)), el("section", { class: "g2-open" }, el("h2", {}, t[1]), el("p", {}, t[2]), lines(t)))) }
  else wrap.append(el("div", { class: "g2-acc" }, topics.map((t, i) => el("div", { class: at === i ? "on" : "" }, item(t, i), at === i ? lines(t) : null))));
  return wrap;
}
