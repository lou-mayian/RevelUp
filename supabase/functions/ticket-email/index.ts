// RevelUp ticket emails
//  POST {type:"pending"}           (database trigger / scheduler) -> emails new or changed tickets once
//  POST {type:"ticket", event_id}  (signed-in user)  -> emails that user's ticket for the event
//  POST {type:"reminders"}         (daily scheduler) -> emails tomorrow's ticket holders once
// Secrets: RESEND_API_KEY (added by Lou in Supabase). SUPABASE_URL, SUPABASE_ANON_KEY and
// SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from "jsr:@supabase/supabase-js@2";
import QRCode from "npm:qrcode@1.5.4";

const APP = "https://getrevelup.com";
const FROM = "RevelUp Tickets <tickets@getrevelup.com>";
const REPLY_TO = "events@getrevelup.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const FOODS: Record<string, string> = {
  halal: "Halal", vegetarian: "Vegetarian", vegan: "Vegan", "no pork": "No pork", "no beef": "No beef",
  "gluten free": "Gluten free", "nut allergy": "Nut allergy", "dairy free": "Dairy free",
};
function niceDate(d: string) {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd)).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}
function niceTime(t?: string | null) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
const sydToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Australia/Sydney" });
function addDays(d: string, n: number) {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
}

type Ev = { id: string; title: string; date: string; start_time: string; end_time: string | null; venue: string; address: string | null; suburb: string | null };
type Tk = { id: string; code: string; guests: number; food: string[]; food_note: string; user_id: string };

function emailHtml(e: Ev, t: Tk, name: string, reminder: boolean) {
  const when = `${niceDate(e.date)} · ${niceTime(e.start_time)}${e.end_time ? " to " + niceTime(e.end_time) : ""}`;
  const addr = [e.address, e.suburb].filter(Boolean).join(", ");
  const maps = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(addr ? `${addr} NSW, Australia` : `${e.venue}, Sydney NSW`);
  const people = t.guests ? `You + ${t.guests} guest${t.guests > 1 ? "s" : ""}` : "Just you";
  const food = [...(t.food || []).map((f) => FOODS[f] || f), t.food_note].filter(Boolean).join(", ");
  const intro = reminder
    ? `See you tomorrow, ${esc(name || "friend")}! Here's your ticket again so it's easy to find.`
    : `Hi ${esc(name || "there")}, you're going! Show this QR code at the door.`;
  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 0;color:#777;font-size:13px;width:110px;vertical-align:top">${k}</td><td style="padding:6px 0;font-size:15px;color:#111;font-weight:600">${v}</td></tr>`;
  return `<!doctype html><html><body style="margin:0;background:#F4F4F2;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6e6e6">
<tr><td style="background:#0A0A0A;padding:18px 22px;border-bottom:4px solid #D62828">
<div style="color:#fff;font-size:20px;font-weight:700">Revel<span style="color:#FF4D4D">Up</span></div>
<div style="color:#FF6B6B;font-size:11px;letter-spacing:2px;font-weight:700;margin-top:10px">${reminder ? "TOMORROW" : "YOUR TICKET"}</div>
<div style="color:#fff;font-size:24px;font-weight:700;margin-top:4px">${esc(e.title)}</div>
<div style="color:#d6d6d6;font-size:14px;margin-top:6px">${esc(when)}</div></td></tr>
<tr><td style="padding:20px 22px 4px;font-size:15px;color:#222">${intro}</td></tr>
<tr><td align="center" style="padding:14px 22px 6px"><img src="cid:ticket-qr" width="220" height="220" alt="QR code for ticket ${esc(t.code)}" style="display:block;border:0"></td></tr>
<tr><td align="center" style="font-family:Consolas,Menlo,monospace;font-size:22px;font-weight:700;letter-spacing:2px;color:#111;padding-bottom:14px">${esc(t.code)}</td></tr>
<tr><td style="padding:0 22px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px dashed #ddd;padding-top:8px">
${row("Where", esc(e.venue) + (addr ? `<br><span style="font-weight:400;color:#444">${esc(addr)}</span>` : ""))}
${row("People", people)}
${food ? row("Food needs", esc(food)) : ""}
${row("Price", "Free")}
</table></td></tr>
<tr><td style="padding:12px 22px 22px">
<a href="${APP}/#ticket-${e.id}" style="display:inline-block;background:#D62828;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:999px;font-size:14px">Open my ticket</a>
<a href="${maps}" style="display:inline-block;color:#111;text-decoration:underline;font-size:14px;margin-left:12px">Directions</a>
</td></tr>
<tr><td style="padding:14px 22px;background:#fafafa;color:#888;font-size:12px;line-height:1.5">Can't come any more? Open your ticket and tap Change, then Cancel my ticket, so someone else can have your place.<br>Questions? Reply to this email.</td></tr>
</table></td></tr></table></body></html>`;
}

async function sendRaw(to: string, subject: string, html: string, text: string, attachments?: unknown[]) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY is not set");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject, html, text, ...(attachments ? { attachments } : {}) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

function cohostHtml(e: Ev, name: string, host: string, tickets: number, people: number, capacity: number) {
  const when = `${niceDate(e.date)} · ${niceTime(e.start_time)}${e.end_time ? " to " + niceTime(e.end_time) : ""}`;
  const addr = [e.address, e.suburb].filter(Boolean).join(", ");
  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 0;color:#777;font-size:13px;width:110px;vertical-align:top">${k}</td><td style="padding:6px 0;font-size:15px;color:#111;font-weight:600">${v}</td></tr>`;
  return `<!doctype html><html><body style="margin:0;background:#F4F4F2;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6e6e6">
<tr><td style="background:#0A0A0A;padding:18px 22px;border-bottom:4px solid #D62828">
<div style="color:#fff;font-size:20px;font-weight:700">Revel<span style="color:#FF4D4D">Up</span></div>
<div style="color:#FF6B6B;font-size:11px;letter-spacing:2px;font-weight:700;margin-top:10px">YOU'RE A CO-HOST</div>
<div style="color:#fff;font-size:24px;font-weight:700;margin-top:4px">${esc(e.title)}</div>
<div style="color:#d6d6d6;font-size:14px;margin-top:6px">${esc(when)}</div></td></tr>
<tr><td style="padding:20px 22px 6px;font-size:15px;color:#222;line-height:1.5">Hi ${esc(name || "there")}, ${esc(host || "the host")} has made you a <b>co-host</b> of this event. Thank you for helping! 🙌</td></tr>
<tr><td style="padding:0 22px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px dashed #ddd;padding-top:8px">
${row("When", esc(when))}
${row("Where", esc(e.venue) + (addr ? `<br><span style="font-weight:400;color:#444">${esc(addr)}</span>` : ""))}
${row("Host", esc(host || "RevelUp host"))}
${row("Tickets so far", `${tickets} ticket${tickets === 1 ? "" : "s"} · ${people} ${people === 1 ? "person" : "people"}${capacity ? ` of ${capacity} places` : ""}`)}
</table></td></tr>
<tr><td style="padding:10px 22px 4px;font-size:14px;color:#222;line-height:1.6"><b>As a co-host you can:</b><br>✅ check guests in at the door by scanning their ticket QR code with your phone<br>✅ see the ticket list and how many people have arrived<br><span style="color:#777">Only the host can change the event details.</span></td></tr>
<tr><td style="padding:14px 22px 22px">
<a href="${APP}/#checkin-${e.id}" style="display:inline-block;background:#D62828;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:999px;font-size:14px">Open check-in</a>
<a href="${APP}/#event-${e.id}" style="display:inline-block;color:#111;text-decoration:underline;font-size:14px;margin-left:12px">Event page</a>
</td></tr>
<tr><td style="padding:14px 22px;background:#fafafa;color:#888;font-size:12px;line-height:1.5">Sign in to RevelUp with this email address to use check-in. Tip: on the day, open check-in and allow the camera.<br>Questions? Reply to this email.</td></tr>
</table></td></tr></table></body></html>`;
}

async function send(e: Ev, t: Tk, email: string, name: string, reminder: boolean) {
  const png: Uint8Array = await QRCode.toBuffer(t.code, { type: "png", width: 440, margin: 2, errorCorrectionLevel: "M" });
  let bin = "";
  for (const b of png) bin += String.fromCharCode(b);
  const subject = reminder ? `Tomorrow: ${e.title} 🎟️` : `Your ticket: ${e.title} 🎟️`;
  const text = `${reminder ? "See you tomorrow!" : "You're going!"}\n${e.title}\n${niceDate(e.date)}, ${niceTime(e.start_time)}\n${e.venue}${e.address ? ", " + e.address : ""}${e.suburb ? ", " + e.suburb : ""}\nTicket: ${t.code}\nOpen your ticket: ${APP}/#ticket-${e.id}`;
  await sendRaw(email, subject, emailHtml(e, t, name, reminder), text,
    [{ filename: "ticket-qr.png", content: btoa(bin), content_id: "ticket-qr", content_type: "image/png" }]);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let body: { type?: string; event_id?: string } = {};
  try { body = await req.json(); } catch { /* empty */ }

  const evCols = "id,title,date,start_time,end_time,venue,address,suburb,status";
  const tkCols = "id,code,guests,food,food_note,user_id";

  if (body.type === "ticket") {
    // who is asking? (their own sign-in token)
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "Please sign in" }, 401);
    if (!body.event_id) return json({ error: "event_id needed" }, 400);
    const { data: t } = await admin.from("tickets").select(tkCols).eq("event_id", body.event_id).eq("user_id", u.user.id).eq("status", "active").maybeSingle();
    if (!t) return json({ error: "No ticket" }, 404);
    const { data: e } = await admin.from("events").select(evCols).eq("id", body.event_id).single();
    const { data: p } = await admin.from("profiles").select("name").eq("id", u.user.id).maybeSingle();
    if (!u.user.email) return json({ error: "No email on account" }, 400);
    try {
      await send(e as Ev, t as Tk, u.user.email, p?.name || "", false);
      await admin.from("tickets").update({ emailed_at: new Date().toISOString() }).eq("id", t.id);
      return json({ ok: true });
    } catch (err) {
      console.error(err);
      return json({ error: String((err as Error).message || err) }, 500);
    }
  }

  if (body.type === "pending") {
    // tickets the database marked as "needs an email" (new or changed). Each one is claimed
    // first, so it is only ever sent once even if this runs twice at the same time.
    const { data: list } = await admin.from("tickets").select("id").eq("email_pending", true).eq("status", "active").limit(50);
    let sent = 0, failed = 0;
    for (const row of list || []) {
      const { data: t } = await admin.from("tickets").update({ email_pending: false })
        .eq("id", row.id).eq("email_pending", true).select(tkCols + ",event_id").maybeSingle();
      if (!t) continue;
      const { data: e } = await admin.from("events").select(evCols).eq("id", t.event_id).single();
      const { data: p } = await admin.from("profiles").select("name").eq("id", t.user_id).maybeSingle();
      const { data: au } = await admin.auth.admin.getUserById(t.user_id);
      const email = au?.user?.email;
      if (!e || !email) continue;
      try {
        await send(e as Ev, t as Tk, email, p?.name || "", false);
        await admin.from("tickets").update({ emailed_at: new Date().toISOString() }).eq("id", t.id);
        sent++;
      } catch (err) {
        console.error(err); failed++;
      }
    }
    // co-hosts who haven't been told yet
    let cosent = 0;
    const { data: cos } = await admin.from("event_cohosts").select("event_id,user_id").is("notified_at", null).limit(50);
    for (const c of cos || []) {
      const { data: claimed } = await admin.from("event_cohosts").update({ notified_at: new Date().toISOString() })
        .eq("event_id", c.event_id).eq("user_id", c.user_id).is("notified_at", null).select("event_id").maybeSingle();
      if (!claimed) continue;
      const { data: e } = await admin.from("events").select(evCols + ",host_id,capacity").eq("id", c.event_id).single();
      if (!e) continue;
      const { data: p } = await admin.from("profiles").select("name").eq("id", c.user_id).maybeSingle();
      const { data: hp } = await admin.from("profiles").select("name").eq("id", e.host_id).maybeSingle();
      const { data: au } = await admin.auth.admin.getUserById(c.user_id);
      const email = au?.user?.email;
      if (!email) continue;
      const { data: tks } = await admin.from("tickets").select("guests").eq("event_id", e.id).eq("status", "active");
      const n = (tks || []).length, ppl = (tks || []).reduce((a, t) => a + 1 + (t.guests || 0), 0);
      try {
        const text = `You're a co-host of ${e.title}\n${niceDate(e.date)}, ${niceTime(e.start_time)}\n${e.venue}\nCheck-in: ${APP}/#checkin-${e.id}`;
        await sendRaw(email, `You're a co-host: ${e.title} 🙌`, cohostHtml(e as Ev, p?.name || "", hp?.name || "", n, ppl, e.capacity || 0), text);
        cosent++;
      } catch (err) { console.error(err); failed++; }
    }
    return json({ ok: true, sent, cohosts: cosent, failed });
  }

  if (body.type === "reminders") {
    // only events happening tomorrow (Sydney time), and only tickets not reminded yet,
    // so calling this more than once never sends twice
    const tomorrow = addDays(sydToday(), 1);
    const { data: evs } = await admin.from("events").select(evCols).eq("date", tomorrow).eq("status", "live").eq("tickets_on", true);
    let sent = 0, skipped = 0, failed = 0;
    for (const e of evs || []) {
      const { data: tks } = await admin.from("tickets").select(tkCols).eq("event_id", e.id).eq("status", "active").is("reminded_at", null);
      for (const t of tks || []) {
        const { data: p } = await admin.from("profiles").select("name,notify_reminders").eq("id", t.user_id).maybeSingle();
        if (p && p.notify_reminders === false) { skipped++; continue; }
        const { data: au } = await admin.auth.admin.getUserById(t.user_id);
        const email = au?.user?.email;
        if (!email) { skipped++; continue; }
        try {
          await send(e as Ev, t as Tk, email, p?.name || "", true);
          await admin.from("tickets").update({ reminded_at: new Date().toISOString() }).eq("id", t.id);
          sent++;
        } catch (err) { console.error(err); failed++; }
      }
    }
    return json({ ok: true, date: tomorrow, sent, skipped, failed });
  }

  return json({ error: "Unknown type" }, 400);
});
