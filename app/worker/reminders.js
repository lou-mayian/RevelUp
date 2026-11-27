// Revel reminder emails: a Cloudflare Worker that runs once a day.
// It finds tomorrow's events, everyone who said "going" with reminders on,
// and emails each person the event details and their leave-home time.
//
// Settings (Worker → Settings → Variables and Secrets):
//   SUPABASE_URL          https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  the Secret key (sb_secret_...) from Supabase > Project Settings > API Keys (never in the web app)
//   RESEND_API_KEY        from resend.com (secret)
//   FROM_EMAIL            e.g. "Revel <hello@yourdomain.com>" (a domain verified in Resend)
//   APP_URL               e.g. https://revel.yourdomain.com/
//   RUN_KEY               any long random text; lets you trigger a test run by visiting /run?key=...
// Trigger (Worker → Settings → Triggers → Cron): 0 22 * * *   (22:00 UTC = 9 am Sydney in summer)

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(sendReminders(env)); },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/run" && env.RUN_KEY && url.searchParams.get("key") === env.RUN_KEY) {
      try { return Response.json(await sendReminders(env)); }
      catch (err) { return new Response("Error: " + (err.message || err), { status: 500 }); }
    }
    return new Response("Revel reminders worker is running.");
  }
};

function sydneyTomorrow() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = t => Number(parts.find(p => p.type === t).value);
  const d = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const pad = n => String(n).padStart(2, "0");
function fmtTime(t) { if (!t) return ""; const p = String(t).split(":").map(Number); const ap = p[0] >= 12 ? "pm" : "am"; const hh = p[0] % 12 || 12; return p[1] ? `${hh}:${pad(p[1])} ${ap}` : `${hh} ${ap}`; }
function leaveBy(start, minutes) { const p = String(start).split(":").map(Number); let n = p[0] * 60 + (p[1] || 0) - Number(minutes) - 15; n = ((n % 1440) + 1440) % 1440; return `${pad(Math.floor(n / 60))}:${pad(n % 60)}`; }
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// New Supabase secret keys (sb_secret_...) go only in the apikey header; old JWT keys also need Authorization.
function headers(env) {
  const k = env.SUPABASE_SERVICE_KEY;
  return k.startsWith("sb_") ? { apikey: k } : { apikey: k, Authorization: `Bearer ${k}` };
}
async function sbGet(env, path) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { headers: headers(env) });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  return r.json();
}
async function userEmail(env, id) {
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users/${id}`, { headers: headers(env) });
  if (!r.ok) return null;
  const u = await r.json();
  return u.email || null;
}

async function sendReminders(env) {
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_KEY", "RESEND_API_KEY", "FROM_EMAIL", "APP_URL"]) {
    if (!env[k]) throw new Error("Missing setting: " + k);
  }
  const date = sydneyTomorrow();
  const events = await sbGet(env, `events?select=id,title,date,start_time,venue,suburb,address&date=eq.${date}&status=eq.live`);
  let sent = 0, skipped = 0;
  for (const ev of events) {
    const rsvps = await sbGet(env, `rsvps?select=user_id,profiles(name,notify_reminders)&event_id=eq.${ev.id}&status=eq.going`);
    const plans = await sbGet(env, `plans?select=user_id,minutes,travel_from&event_id=eq.${ev.id}`);
    const planOf = Object.fromEntries(plans.map(p => [p.user_id, p]));
    for (const r of rsvps) {
      if (!r.profiles || r.profiles.notify_reminders === false) { skipped++; continue; }
      const email = await userEmail(env, r.user_id);
      if (!email) { skipped++; continue; }
      const plan = planOf[r.user_id];
      const lb = plan && plan.minutes ? leaveBy(ev.start_time, plan.minutes) : null;
      const where = `${ev.venue}${ev.suburb ? ", " + ev.suburb : ""}`;
      const subject = `Tomorrow: ${ev.title} at ${fmtTime(ev.start_time)}`;
      const html = `<p>Hi ${esc(r.profiles.name || "there")},</p>
<p><strong>${esc(ev.title)}</strong> is tomorrow at ${fmtTime(ev.start_time)}, ${esc(where)}.</p>
${lb ? `<p>Leave home by <strong>${fmtTime(lb)}</strong> (${Number(plan.minutes)} minutes from ${esc(plan.travel_from || "home")}, plus a 15 minute buffer).</p>` : `<p>Add your travel time in Revel to get a leave-by time.</p>`}
<p><a href="${esc(env.APP_URL)}#event-${ev.id}">Open the event in Revel</a></p>
<p style="color:#888;font-size:12px">You're getting this because you said you're going. Turn reminders off in Revel under Menu.</p>`;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env.FROM_EMAIL, to: [email], subject, html })
      });
      if (res.ok) sent++; else { skipped++; console.log("Resend error:", await res.text()); }
    }
  }
  return { date, events: events.length, sent, skipped };
}
