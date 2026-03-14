# ebbflo

**Your body runs on patterns. ebbflo helps you find them.**

ebbflo is a biological rhythm calendar for women. It combines cycle tracking, movement logging, and daily body signal data to surface patterns in energy, recovery, and performance over time.

Not a period tracker. Not a fitness app. A long-term self-study tool built around the idea that the most powerful health insights come from your own data — not generic advice.

---

## What it does

ebbflo is built around four layers of data:

**1. Calendar layer** — every day is a record
Log cycle phase, workout type, rest days, and protein intake. The skeleton of your biological data.

**2. Body signal layer** — quick daily inputs
Energy, mood, sleep quality, and recovery — each rated 1–5 with a single tap. Takes two seconds. Produces the most valuable patterns over time.

**3. Pattern layer** — statistics from your data
The app queries your logged data to surface observations like average energy by cycle phase, workout frequency by phase, and sleep trends across your cycle.

**4. Insight layer** — observations, not commands
Pattern sentences generated from your real data. Things like:
- *"Your energy averages 4.2/5 during Follicular phase — your highest point in the cycle."*
- *"Your strongest training frequency is during Ovulation phase."*
- *"Sleep is best during Follicular and lowest during Luteal."*

The goal is always observation, never instruction. You are learning your body. The app is just holding the mirror.

---

## Features

- Year → month → day drill-down calendar
- Cycle phase tracking (Menstrual / Follicular / Ovulation / Luteal)
- Movement logging (Strength, Cardio, HIIT, Walk, Stretch)
- Rest day toggle
- Body signals — Energy, Mood, Sleep, Recovery (1–5 emoji tap)
- Protein intake slider
- Meal log
- Daily notes
- Color-coded on-track indicators on the calendar
- Insights tab with pattern observations, phase breakdowns, weekly consistency bars
- Dark / light mode toggle
- localStorage persistence — data saves between sessions
- PWA — installable on iPhone via Safari → Add to Home Screen
- Offline support via service worker

---

## The design philosophy

> *"When the app eventually gives insights, they should feel like observations, not commands."*

ebbflo is a self-study tool, not a coaching platform. It does not tell you what to do. It reflects patterns back to you and trusts you to decide what they mean.

The logging experience is designed to be fast — 30 seconds a day maximum. The insight layer only becomes meaningful after 30–90 days of consistent data. This is a long game.

---

## Roadmap

### Stage 1 — Logging ✓ (current)
Clean, fast data collection. Building trust with the user.

### Stage 2 — Pattern recognition (30–90 days of data)
Statistical summaries surfaced automatically. Phase-based energy trends, workout correlations, sleep patterns.

### Stage 3 — Adaptive intelligence (future)
Predictive rhythm suggestions. The app begins to anticipate your cycle and make soft suggestions based on historical patterns. Biological co-pilot, not drill sergeant.

### Planned features
- `cycle_day` field for day-of-cycle precision (vs. phase only)
- Perimenopausal / menopausal user mode
- Stretching and meditation as movement categories
- Cardio with optional zone detail (Zone 1–5)
- Social energy tracking
- Creative output vs. admin day tagging
- Lunar phase overlay
- Custom habit streaks
- Daily reminder notifications
- Data export (CSV)
- User accounts + cross-device sync via Supabase
- Apple Health integration (native app)
- Adaptive workout planner (planned vs. actual reconciliation)

---

## Tech stack

- [Next.js 14](https://nextjs.org) — React framework
- CSS Modules — scoped, zero dependencies
- localStorage — client-side data persistence
- Service Worker — offline support
- [Vercel](https://vercel.com) — hosting and CI/CD

---

## Install on iPhone (PWA)

1. Open Safari and go to your deployed URL
2. Tap the **Share** button
3. Tap **Add to Home Screen**
4. Tap **Add**

Opens full screen, works offline, feels native — no App Store required.

---

## Deploy

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ebbflo.git
git push -u origin main
```

### 2. Deploy on Vercel
1. Go to [vercel.com](https://vercel.com)
2. Add New Project → Import your repo
3. Deploy

Live in ~2 minutes. Every push to GitHub auto-deploys.

---

## Project structure

```
ebbflo/
├── components/
│   ├── Calendar.js           — entire app (all views + pattern engine)
│   └── Calendar.module.css   — all styles + CSS variables
├── pages/
│   ├── _app.js               — app wrapper + service worker registration
│   ├── _document.js          — HTML head, PWA meta tags
│   └── index.js              — home page
├── public/
│   ├── manifest.json         — PWA manifest
│   ├── sw.js                 — service worker
│   ├── icon-192.png          — app icon
│   ├── icon-512.png          — app icon large
│   └── splash-*.png          — iOS splash screens
├── styles/
│   └── globals.css           — base styles + Google Fonts
├── .gitignore
├── next.config.js
└── package.json
```

---

*Built by Meghan Hunt. Designed for women who want to understand their biology on their own terms.*
