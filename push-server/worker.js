// Pitch Room push server (a free Cloudflare Worker).
// It sends alerts to phones and laptops even when the site is closed.
//
// The copy in the repo has no keys. The copy pasted into Cloudflare has the
// VAPID key filled in below. Never commit that copy: the private key ("d")
// lets whoever holds it send alerts to the team.
const VAPID = null; // { kty, crv, x, y, d } — filled in only in the Cloudflare copy
const CONTACT = "mailto:mohammedd.alajmiii@gmail.com";
const VERSION = "2.1";   // 2.1: rings every device at once, so one slow phone no longer holds up the others
const ADMIN_EMAIL = "mohammedd.alajmiii@gmail.com";
const TZ = "Africa/Cairo";
const FIRESTORE = "https://firestore.googleapis.com/v1/projects/the-office-ab723/databases/(default)/documents";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...CORS } });

export default {
  // Timed alerts (meeting reminders, late payments, what's due today) run on a Cloudflare Cron Trigger,
  // so they reach phones even when nobody has Pitch Room open. They need the FIREBASE_SA secret (see README).
  async scheduled(event, env, ctx) {
    if (!VAPID || !env || !env.FIREBASE_SA) return;
    ctx.waitUntil(runTimed(env).catch(e => console.log("timed alerts failed:", String(e && e.message || e))));
  },
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (!VAPID) return json({ error: "This server has no key yet" }, 500);
    const url = new URL(req.url);
    // Whether timed alerts are set up (no data, only yes or no and the last run's time)
    if (req.method === "GET" && url.pathname === "/timed") return json({ ok: true, ready: !!(env && env.FIREBASE_SA), version: VERSION });
    // The site asks for the public key before a device subscribes.
    if (req.method === "GET") return json({ ok: true, key: publicKey(), timed: !!(env && env.FIREBASE_SA), version: VERSION });
    if (req.method !== "POST" || url.pathname !== "/send") return json({ error: "Not found" }, 404);

    // Who is asking: their Firebase sign-in token. Firestore checks it against the
    // site's security rules, so only the team can read the devices to alert.
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Not signed in" }, 401);
    let body; try { body = await req.json() } catch { return json({ error: "Bad request" }, 400) }
    const msgs = Array.isArray(body.msgs) ? body.msgs.slice(0, 40) : [];
    if (!msgs.length) return json({ sent: 0 });

    const devices = {};
    const results = [], jobs = [];
    for (const m of msgs) {
      const to = String(m.to || "");
      if (!/^[A-Za-z0-9]{10,64}$/.test(to)) continue;
      if (!(to in devices)) {
        const r = await fetch(`${FIRESTORE}/users/${to}?mask.fieldPaths=pushSubs`, { headers: { Authorization: "Bearer " + token } });
        if (r.status === 401 || r.status === 403) return json({ error: "Not allowed" }, 403);
        devices[to] = r.ok ? subsFrom(await r.json()) : [];
      }
      const payload = JSON.stringify({
        title: String(m.title || "Pitch Room").slice(0, 80),
        body: String(m.body || "").slice(0, 300),
        tag: String(m.tag || "").slice(0, 120),
        go: String(m.go || "me").slice(0, 80),
        icon: /^https:\/\/[^\s"]{1,400}$/.test(m.icon || "") ? m.icon : "",
        force: !!m.force,
      });
      for (const s of devices[to]) jobs.push(ringOne(s, payload).then(x => results.push({ to, ...x })));
    }
    await Promise.all(jobs);
    return json({ sent: results.filter(r => r.status >= 200 && r.status < 300).length, results });
  },
};

// users/{uid}.pushSubs is a map of device id -> JSON text of the browser's push subscription
function subsFrom(docJson) {
  const f = (((docJson.fields || {}).pushSubs || {}).mapValue || {}).fields || {};
  const out = [];
  for (const v of Object.values(f)) {
    try {
      const s = JSON.parse(v.stringValue || "");
      if (s && typeof s.endpoint === "string" && s.endpoint.startsWith("https://") && s.keys && s.keys.p256dh && s.keys.auth) out.push(s);
    } catch { }
  }
  return out;
}

/* ---------- Web Push (RFC 8291 encryption + RFC 8292 VAPID) ---------- */

const enc = new TextEncoder();
const b64u = buf => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") };
const unb64u = str => { const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)) };
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length } return out };
const publicKey = () => b64u(concat(new Uint8Array([4]), unb64u(VAPID.x), unb64u(VAPID.y)));

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

// the signature is the same for every device of one push service, so it's made once per service (and again after an hour)
const signed = {};
function vapidHeader(endpoint) {
  const aud = new URL(endpoint).origin, had = signed[aud];
  if (had && Date.now() - had.at < 36e5) return had.p;
  const p = signVapid(aud); signed[aud] = { at: Date.now(), p }; p.catch(() => { delete signed[aud] }); return p;
}
async function signVapid(aud) {
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT })));
  const key = await crypto.subtle.importKey("jwk", { ...VAPID, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + claims));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${publicKey()}`;
}

async function encryptPayload(sub, text) {
  const uaPublic = unb64u(sub.keys.p256dh), authSecret = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(enc.encode(text), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain));
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0); new DataView(header.buffer).setUint32(16, 4096); header[20] = asPublic.length; header.set(asPublic, 21);
  return concat(header, cipher);
}

// one device, with a time limit: a push service that doesn't answer must not hold up the answer to the site
const ringOne = (s, text) => sendPush(s, text).then(status => ({ status }), e => ({ status: 0, error: String(e && e.message || e) }));
async function sendPush(sub, text) {
  const r = await fetch(sub.endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: await vapidHeader(sub.endpoint),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "high",
    },
    body: await encryptPayload(sub, text),
  });
  return r.status;
}


/* ---------- timed alerts (Cron Trigger) ----------
   Every 15 minutes: meeting reminders (6 PM the evening before, and 1 hour before), late client payments
   (to the project's planners, at most once a week each, between 9 AM and 9 PM), and at 9 AM a short
   "due today" note to each person with tasks due today or late. What was sent is kept in meta/cron so
   nothing rings twice. It reads Firestore with the service account in the FIREBASE_SA secret. */

// The money maths, the same as the site's (the site's "Copy server code" button puts it here)
/*MONEY_ENGINE*/

async function runTimed(env) {
  const tok = await saToken(env.FIREBASE_SA);
  const sa = JSON.parse(env.FIREBASE_SA), base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
  const get = async p => { const r = await fetch(`${base}/${p}`, { headers: { Authorization: "Bearer " + tok } }); return r.ok ? fromDoc(await r.json()) : null };
  const list = async col => { const out = []; let pt = ""; for (let i = 0; i < 20; i++) { const r = await fetch(`${base}/${col}?pageSize=300${pt ? "&pageToken=" + encodeURIComponent(pt) : ""}`, { headers: { Authorization: "Bearer " + tok } }); if (!r.ok) break; const j = await r.json(); for (const d of j.documents || []) out.push({ id: d.name.split("/").pop(), ...fromDoc(d) }); pt = j.nextPageToken; if (!pt) break } return out };
  const [team, users, ideas, rules, cron] = await Promise.all([get("meta/team"), list("users"), list("ideas"), get("meta/money"), get("meta/cron")]);
  const teamEmails = new Set(((team || {}).emails || []).map(e => String(e).toLowerCase()).concat(ADMIN_EMAIL));
  const people = {}; for (const u of users) if (teamEmails.has(String(u.email || "").toLowerCase())) people[u.id] = u;
  const adminUid = Object.keys(people).find(u => String(people[u].email || "").toLowerCase() === ADMIN_EMAIL);
  const sent = { ...((cron || {}).sent || {}) }, now = Date.now(), add = [], msgs = [];
  const local = cairoParts(now), today = local.date;
  const ring = (key, to, title, body, go) => { if (sent[key] || !people[to]) return; sent[key] = now; add.push(key); msgs.push({ to, title, body, go, tag: key }) };
  const teamOf = p => [...new Set([p.author, ...Object.keys(p.planners || {}).filter(u => p.planners[u]), ...Object.keys(p.members || {}).filter(u => p.members[u])])].filter(u => people[u]);
  const plannersOf = p => [...new Set([p.author, adminUid, ...Object.keys(p.planners || {}).filter(u => p.planners[u])])].filter(u => people[u]);
  for (const p of ideas) {
    if (p.status !== "approved") continue;
    const title = p.title || "a project";
    // meetings
    for (const [mid, m] of Object.entries(p.meetings || {})) {
      if (!m || !m.date || m.text || m.talk || m.decided || (m.steps && m.steps.length) || m.notedAt) continue;   // already held
      const start = cairoToUtc(m.date, m.time || ({ morning: "10:00", afternoon: "14:00", evening: "19:00" })[m.slot] || "09:00");
      if (start < now - 36e5 || start > now + 2 * 864e5) continue;
      const r = m.remind || { eve: true, hour: true }, who = (m.with || []).length ? m.with : teamOf(p);
      const eve = cairoToUtc(addDays(m.date, -1), "18:00"), when = m.time ? time12(m.time) : "time not set";
      for (const u of who) {
        if (r.eve !== false && now >= eve && now < start) ring(`eve:${p.id}:${mid}:${m.date}${m.time || ""}:${u}`, u, "Tomorrow: " + (m.title || "Meeting"), `${title}, ${when}`, "part-notes-" + p.id);
        if (r.hour !== false && m.time && now >= start - 36e5 && now < start) ring(`hour:${p.id}:${mid}:${m.date}${m.time}:${u}`, u, "In 1 hour: " + (m.title || "Meeting"), `${title}, ${when}`, "part-notes-" + p.id);
      }
    }
    // late client payments, to the planners, at most once a week, in the daytime
    if (p.money && local.hour >= 9 && local.hour < 21 && typeof computeMoney === "function") {
      let res = null; try { res = computeMoney(p, today, { ...(rules || {}) }, { team: teamOf(p) }) } catch { }
      const late = (res && res.late) || [], names = late.map(s => /^\d{4}-\d{2}$/.test(s.label) ? monthName(s.label) : s.label);
      if (late.length) for (const u of plannersOf(p))
        ring(`late:${p.id}:${late.map(s => s.label).join(",")}:${isoWeek(today)}:${u}`, u, (late.length === 1 ? "Late payment: " : `${late.length} late payments: `) + title,
          (late.length === 1 ? names[0] + " hasn't" : names.slice(0, 3).join(", ") + (late.length > 3 ? " and more haven't" : " haven't")) + ` been paid yet${p.money.client ? " by " + p.money.client : ""}.`, "project-" + p.id);
    }
  }
  // 9 AM: what's due today, one note per person
  if (local.hour === 9) {
    const due = {};
    for (const p of ideas) {
      if (p.status !== "approved" || p.paused) continue;
      for (const field of ["tasks", "steps"]) for (const t of Object.values(p[field] || {})) {
        if (!t || !t.text || t.done || !t.due || t.due > today) continue;
        if (p.phases && t.phase && p.phases[t.phase] && p.phases[t.phase].paused) continue;
        for (const u of [t.owner, ...Object.keys(t.helpers || {}).filter(k => t.helpers[k])].filter(Boolean)) (due[u] = due[u] || []).push({ text: t.text, late: t.due < today });
      }
    }
    for (const [u, l] of Object.entries(due)) {
      const late = l.filter(x => x.late).length, n = l.length;
      ring(`due:${today}:${u}`, u, n === 1 ? "Due today: " + l[0].text : `${n} tasks due today`, late ? `${late} of them ${late === 1 ? "is" : "are"} past the due date.` : n === 1 ? "Open Pitch Room to see it." : l.slice(0, 3).map(x => x.text).join(", "), "me");
    }
  }
  // send, then remember what was sent (and forget anything older than 10 days)
  const byUser = {}; for (const m of msgs) (byUser[m.to] = byUser[m.to] || []).push(m);
  for (const [u, list] of Object.entries(byUser)) {
    const subs = Object.values(people[u].pushSubs || {}).map(v => { try { return JSON.parse(v) } catch { return null } }).filter(s => s && s.endpoint && s.keys);
    for (const m of list) for (const s of subs) { try { await sendPush(s, JSON.stringify({ title: m.title.slice(0, 80), body: m.body.slice(0, 300), tag: m.tag.slice(0, 120), go: m.go, icon: "", force: false })) } catch { } }
  }
  for (const k of Object.keys(sent)) if (sent[k] < now - 10 * 864e5) delete sent[k];
  await fetch(`${base}/meta/cron?updateMask.fieldPaths=sent&updateMask.fieldPaths=lastRun&updateMask.fieldPaths=lastSent`, { method: "PATCH", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { sent: toVal(sent), lastRun: toVal(now), lastSent: toVal(msgs.length) } }) });
}

// a Google sign-in token for the service account (JWT signed with its private key)
async function saToken(json) {
  const sa = JSON.parse(json), nowS = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: nowS, exp: nowS + 3600 })));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + claims));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + head + "." + claims + "." + b64u(sig) });
  const j = await r.json(); if (!j.access_token) throw new Error("Google sign-in failed: " + (j.error_description || j.error || r.status));
  return j.access_token;
}

// Firestore's value format, both ways
function fromVal(v) {
  if (!v) return null;
  if ("stringValue" in v) return v.stringValue; if ("integerValue" in v) return Number(v.integerValue); if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue; if ("nullValue" in v) return null; if ("timestampValue" in v) return v.timestampValue;
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromVal(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fromVal);
  return null;
}
const fromDoc = d => fromVal({ mapValue: { fields: (d && d.fields) || {} } });
function toVal(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === "boolean") return { booleanValue: x };
  if (typeof x === "number") return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === "string") return { stringValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(toVal) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, toVal(v)])) } };
}

// Cairo time (summer time included) without any library
function cairoParts(ms) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const o = Object.fromEntries(f.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  return { date: `${o.year}-${o.month}-${o.day}`, hour: Number(o.hour), minute: Number(o.minute) };
}
function cairoToUtc(date, time) {
  const [y, mo, d] = date.split("-").map(Number), [h, mi] = String(time || "00:00").split(":").map(Number);
  let guess = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 2; i++) { const p = cairoParts(guess), shown = Date.UTC(...p.date.split("-").map((n, k) => k === 1 ? Number(n) - 1 : Number(n)), p.hour, p.minute); guess += Date.UTC(y, mo - 1, d, h, mi) - shown }
  return guess;
}
const addDays = (date, n) => { const [y, m, d] = date.split("-").map(Number); const x = new Date(Date.UTC(y, m - 1, d + n)); return x.toISOString().slice(0, 10) };
const time12 = t => { const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` };
const monthName = ym => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" }) + " fee" };
function isoWeek(date) { const [y, m, d] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d)); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3); const w1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return t.getUTCFullYear() + "-W" + (1 + Math.round(((t - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7)) }
