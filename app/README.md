# RevelUp app

Host an event, see who's going, plan your trip, share the photos. Sydney and beyond.

This is the **pilot build**. The first community is Scape: its monthly resident events are members-only, and residents join with an invite code. It is a plain web app (no app store needed): one HTML page, one script, and a Supabase database behind it. Residents add it to their phone's home screen and it behaves like an app.

## What's in the pilot

| For residents | For the organiser (Zara) | For the admin (Lou) |
|---|---|---|
| Sign in with an email link or code, no password | Create and edit events, any type | Everything the organiser can do |
| See upcoming events, tap "I'm going" or "Interested" | Run sheet that residents see as the programme | Approve photos and clips before they show |
| See who else is going | Live RSVP list, copy the names | Approve "Other"-type events |
| Discussion on each event | Post announcements | Handle reports |
| Trip planner: travel time, leave-home time, directions, checklist | Approve photos from their own events | Give people the organiser role |
| Email reminder the day before, with the leave-by time | | |
| Add photos and clips after the event | | |

Left out on purpose for the pilot: the professionals marketplace, business pages, networking and messaging. Those come back after the pilot proves residents use the core loop.

## Files

- `index.html`, `styles.css`, `app.js`: the app. No build step.
- `config.js`: the two public Supabase keys and the organisation name. **This is the only file you edit to connect the database.**
- `supabase/schema.sql`: creates the database tables, security rules and the photo storage bucket.
- `supabase/update-1-communities.sql`: adds communities (like Scape), invite codes and members-only events. Run it once after `schema.sql`.
- `worker/reminders.js`: the daily reminder email, run on a Cloudflare Worker.
- `manifest.webmanifest`, `icons/`: makes it installable on phones.

With `config.js` left empty the app runs in **demo mode**: sample data, stays on one phone, any email signs you in as the admin. That's what you see until step 3 below is done.

## Setup, step by step

You need: a Cloudflare account (you have one), a Supabase account, a Resend account, and a GitHub repository for this code. Budget: a domain (about AUD 20 a year) plus Supabase Pro (USD 25 a month). Everything else is on free plans.

### 1. Put the code on GitHub

1. On GitHub (account **lou-mayian**), create a new empty repository called `revel`. Public or private both work.
2. Upload these files to it (or ask Claude to push them once the repository exists).

### 2. Host the app on Cloudflare Pages

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → choose `lou-mayian/revel`.
2. Build settings: Framework preset **None**, build command **empty**, output directory **/** (the root).
3. Deploy. You get a `something.pages.dev` address. Open it: you should see RevelUp in demo mode.
4. **Custom domain**: Pages project → **Custom domains** → add your domain (buy one first under **Domain Registration** in Cloudflare, for example `revel.app`-style names; a `.com` is fine too). Cloudflare sets up the DNS for you.

From now on, every push to GitHub updates the live site in about a minute.

### 3. Create the database (Supabase)

1. Go to supabase.com → **New project**. Name `revel`, region **Sydney (ap-southeast-2)**, plan **Pro** (so it never pauses between monthly events). Save the database password in your password manager; you won't need it in the app.
2. Left menu → **SQL Editor** → **New query** → paste the whole of `supabase/schema.sql` → **Run**. It should say "Success".
3. Left menu → **Project Settings** → **API Keys**. Copy the **Publishable key** (starts with `sb_publishable_`) into `supabaseAnonKey` in `config.js`, and the **Project URL** (Project Settings → **Data API**, or the **Connect** button at the top) into `supabaseUrl`. Never copy the **Secret key** (`sb_secret_`) into the app.
4. Left menu → **Authentication** → **URL Configuration**: set **Site URL** to your app's address (for example `https://revel.yourdomain.com`) and add the same address under **Redirect URLs**. Without this the sign-in link sends people to the wrong place.
5. **Authentication** → **Email Templates** → **Magic Link**: make sure the body includes both the link and the code, for example:
   `<p>Tap to sign in: <a href="{{ .ConfirmationURL }}">Sign in to RevelUp</a></p><p>Or type this code in the app: <strong>{{ .Token }}</strong></p>`
   The code matters: on some phones the email app opens links in its own browser and the link alone fails.
6. Open the live app, sign in with your own email, then back in **SQL Editor** run (with your email):
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'lou.bath.12@gmail.com');`
   Reload the app. **Menu** now shows the Admin section.

### 4. Send sign-in emails from your own domain (Resend)

Supabase's built-in email sender is for testing only: it only emails people on your Supabase team (so only you), and only a few an hour. Residents can't sign in until this step is done. Resend's free plan is plenty for the pilot.

1. resend.com → sign up → **Domains** → add your domain → it shows DNS records → add them in Cloudflare (**DNS** → **Records**). Wait for "Verified".
2. **API Keys** → create one. Treat it like a password.
3. Supabase → **Project Settings** → **Authentication** → **SMTP Settings** → enable custom SMTP:
   Host `smtp.resend.com`, Port `465`, Username `resend`, Password = the API key, Sender email = something at your domain (for example `hello@yourdomain.com`), Sender name `RevelUp`.
4. Sign out of the app and sign in again to test. The email should arrive within seconds.

### 5. Make Zara a host of Scape

1. Ask Zara to open the app and sign in once with her email.
2. **Menu** → **Communities** → **Scape** → **Add a host** → her email → **Make host**.
3. She now sees **Create** and can manage Scape's events. She never sees your admin tools.

To invite residents, open **Scape** and tap **Copy invite link**. Anyone who opens the link and signs in joins Scape automatically. If the code leaks, tap **Make a new code**.

### 6. Daily reminder emails (Cloudflare Worker)

1. Cloudflare → **Workers & Pages** → **Create** → **Worker** → name it `revel-reminders` → **Deploy**, then **Edit code**, replace everything with `worker/reminders.js`, **Deploy**.
2. Worker → **Settings** → **Variables and Secrets** → add:
   `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (secret; from Supabase → Project Settings → API Keys → **Secret key**), `RESEND_API_KEY` (secret), `FROM_EMAIL` (`RevelUp <hello@yourdomain.com>`), `APP_URL` (your app's address with a trailing slash), `RUN_KEY` (any long random text).
3. **Settings** → **Triggers** → **Cron Triggers** → add `0 22 * * *` (9 am Sydney during daylight saving).
4. Test it any time by opening `https://revel-reminders.<your-subdomain>.workers.dev/run?key=YOUR_RUN_KEY`. It replies with how many emails it sent.

### 7. Before the first event

- Create the December event as Zara (or as you, then she can edit it).
- Add the run sheet.
- Share the event link in the residents' group chat.
- Watch the RSVP list fill up.
- After the night: ask people to add photos; approve them in the review queue.
- Send the feedback questions the day after.

## Privacy, in one paragraph

RevelUp keeps an email (for sign-in and reminders), the name and suburb people choose to add, their RSVPs, posts, uploads and their own trip plan. Emails are never shown to other residents. Photos appear only after approval. Data lives in Supabase's Sydney region. To delete someone's account, delete the user in Supabase → Authentication → Users; everything they added goes with it.

## Running it yourself for a quick look

Open `index.html` in a browser. Demo mode works without any setup.
