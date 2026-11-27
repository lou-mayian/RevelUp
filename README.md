# RevelUp

**Celebrate. Grow. Connect.**

RevelUp is a ticketing and social events platform for Sydney and beyond. Anyone can host an event, sell tickets and share videos. Communities, like a student residence, can run private events for their members. It is a social enterprise: after investors are repaid, half of the remaining net profit goes to charity.

The first test community is Scape (student accommodation in Sydney), starting December 2026.

## What's in this repository

| Folder | What it is |
|---|---|
| `app/` | The RevelUp web app (pilot). Plain HTML, CSS and JavaScript with a Supabase database. Setup steps are in `app/README.md`. |
| `website/` | The RevelUp landing page, built with React, Tailwind CSS and Vite. Run it with `npm install` then `npm run dev`. |
| `brand/` | Logos (light and dark versions, app icon) and the one-page brand note. Use version A on light backgrounds and version C on dark ones. |

## Publishing the app with Cloudflare Pages

1. Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → choose this repository.
2. Framework preset **None**, build command **empty**, build output directory **/**.
3. Under **Root directory (advanced)**, type `app`.
4. **Save and Deploy**.

## Status

- App: pilot build, being renamed from "Revel" to "RevelUp" and restyled in black, white and red.
- Website: live version (with a working waitlist) runs on Macaly; this folder is the React source.
- Built by Lou Bath, Computing Science student at UTS, Sydney.
