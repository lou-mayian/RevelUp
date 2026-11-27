# RevelUp website

The landing page for RevelUp: celebrate, grow, connect. Built with **React**, **Tailwind CSS** and **Vite**.

## Run it on your computer

1. Install Node.js (version 18 or newer) from nodejs.org.
2. Open a terminal in this folder and run:

   ```bash
   npm install     # downloads React, Tailwind and Vite (only the first time)
   npm run dev     # starts the site at http://localhost:5173
   ```

3. Edit a file in `src/` and the browser updates by itself.

## Where things are

| File | What it is |
|---|---|
| `src/App.jsx` | The page: lists every section in order |
| `src/components/Header.jsx` | Top menu (with the phone menu) |
| `src/components/Hero.jsx` | First screen: headline, buttons, phone picture |
| `src/components/Sections.jsx` | All other sections: how it works, rewards, reflections, impact, organisers, partners, waitlist |
| `src/components/ui.jsx` | Small shared pieces: logo, icons, headings, the scroll fade-in |
| `tailwind.config.js` | The colours and fonts (black, white and red `#D62828`) |
| `src/index.css` | Button styles and the animation rules |

## Change colours

Open `tailwind.config.js` and change the hex codes under `colors`. For example, `red: { DEFAULT: '#D62828' }` is the main red.

## Put it online (Cloudflare Pages)

1. Push this folder to a GitHub repo (for example `lou-mayian/revelup-site`).
2. In Cloudflare, go to **Workers & Pages → Create → Pages → Connect to Git** and pick the repo.
3. Build command: `npm run build`. Output folder: `dist`.
4. Deploy. Later you can connect your own domain.

## Still to do

- The waitlist form doesn't save sign-ups yet. Connect it to a Supabase `waitlist` table (see the `TODO` in `Sections.jsx`).
- Check the founder quote in the Partners section and change it to your own words.
