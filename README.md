# Modern English (EnglishAI-Ecosystem)
<img width="2560" height="640" alt="banner" src="https://github.com/user-attachments/assets/3e08cc16-c345-44f1-acdd-82930b73bd30" />

Free English practice from A1 to C2. No account, no payment, no ads.

**[Start learning](https://burhanabdullah.github.io/EnglishAI-Ecosystem/)** · [Video tour](https://burhanabdullah.github.io/EnglishAI-Ecosystem/tour.html) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [MIT licence](LICENSE)

## What you get

| Page | What it does |
|---|---|
| Play | 36 stages with stars, points and answer combos |
| Tutor | Grammar, vocabulary, reading, writing, speaking and listening |
| Words | A small graded word list and a lookup for other English words |
| Pronounce | Ear training, speaking practice, sound tips and a choice of accents |
| Beat the AI | You and the model both forecast each answer, and the closer forecast wins |
| Dashboard | Progress for each skill and each level |
| Profile | Daily goal, level, backup and restore |

The tutor has 252 questions, seven for each skill at each level.

## Install on Windows

Open the [install page](https://burhanabdullah.github.io/EnglishAI-Ecosystem/install.html) in Edge or Chrome and choose **Install app**. Icons come from `docs/assets/logo.svg`. Rebuild them with `node scripts/make-icons.mjs`.

## How it adapts

A small neural network (16 inputs, two hidden layers) estimates your chance of answering each question. A second layer adjusts that estimate from your own answers, on your device. Missed questions return for review.

The network was trained on simulated learners. Nobody has yet measured how much people learn with this site, and we do not claim it is the first or the best of its kind.

## Beat the AI

Before each answer you say how sure you are. The model forecasts the same answer, and a Brier score decides who was closer. A confidence mirror shows how often you are right when you feel sure, and you can download your rounds as a CSV file. The game builds on research into confidence-based marking and open learner models. Nobody has yet tested whether it improves learning.

## Your data

Progress stays in your browser and is encrypted before it is saved. You can lock a backup file with a password. Read [PRIVACY.md](PRIVACY.md) for the limits of this and for the outside services your browser contacts.

## What has been tested

Checked in Chromium at desktop and phone sizes: every page, every question, encryption, backup and offline use. Not yet checked: Safari, Firefox, real microphones and device voices.

## For developers

The public site is the `docs/` folder, served by GitHub Pages.

```bash
git clone https://github.com/BurhanAbdullah/EnglishAI-Ecosystem
cd EnglishAI-Ecosystem
npm install
npm run typecheck && npm test && npm run validate:site
npm run build:engine      # rebuild docs/assets/engine.js after editing learning/
python3 -m http.server -d docs 8000
```

The research design is in [ARCHITECTURE.md](ARCHITECTURE.md). To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Optional server with accounts

The repository also contains a server with sign-in and a database. The public site does not use it.

**Deploy free (Render + Neon):**

1. Create a free database at [neon.com](https://neon.com). Copy its connection string with **Connection pooling turned off**.
2. Open [Deploy to Render](https://render.com/deploy?repo=https://github.com/BurhanAbdullah/EnglishAI-Ecosystem), paste the string as `DATABASE_URL`, enter your email as `ADMIN_BOOTSTRAP_EMAIL`, and apply.
3. In the service's Environment page, copy `DATA_ENCRYPTION_KEY` somewhere safe.

Free limits: the site sleeps after 15 minutes without visitors and takes about a minute to wake. The database holds 1 GB. To self-host on your own server instead, see `deploy/README.md`.

Any other host: `docker build -t modern-english . && docker run -p 3000:3000 --env-file .env modern-english`. See `.env.example`.

**Run locally**

```bash
npm install
export DATABASE_URL=postgres://postgres@localhost:5432/modern_english
npm run dev               # http://localhost:3000, migrations run automatically
npm run make-admin -- you@example.org
```

### How it works

- `learning/` — the learning engine, shared by browser and server: 252-question bank across 6 skills × 6 CEFR levels, an adaptive placement test, focus-based recommendations (everyday, work, travel, exams, study) and daily goals, per-skill level estimate (Elo-style), mastery tracking (`tutor/`), spaced review, a rule-based grammar checker and the built-in coach.
- `learning/neural.ts` — a 16→24→12→1 neural network that predicts the chance a learner answers an item correctly from their level, recent performance and review history. The tutor aims for about 85% success when reteaching, 72% when practising and 55% when stretching. `npx tsx scripts/train-model.ts` retrains it; add `--from-db` to learn from real answers once you have them. The shipped weights were trained on simulated learners. 5-fold cross-validation (`npm run train-model -- --cv`): accuracy 75.6% ± 0.4%, log-loss 0.485 ± 0.007 against 0.660 for a no-skill baseline.
- `server/` — Node HTTP server (one worker per CPU core) with PostgreSQL: password accounts (scrypt), optional GitHub login and password-reset email, sessions, rate limits, CSRF protection and a strict Content Security Policy. Learners' goals, first language, progress and answers are encrypted with AES-256-GCM before they are stored; names and emails stay readable because login needs them.
- In server mode the question bank, answers and model never reach the browser: it receives one question at a time with a sealed ticket, and the server grades it. Served code is minified (`dist/public`).
- Load test: `node scripts/loadtest.mjs http://localhost:3000 10000 90` simulates 10,000 simultaneous learners. On a 2-core machine running the app, database and test together, all 105,792 requests succeeded; the median response took 7 ms, and the slowest 5% took up to 6.4 s while all 10,000 opened the tutor within the same 5 seconds.



## Project leads

[Burhan Abdullah](https://github.com/BurhanAbdullah) and [Dr. Mudasir Rahman](https://github.com/Drmudasirrahman)

## Licence and credits

Code and lesson content are under the [MIT licence](LICENSE). Outside material is listed in [NOTICE.md](NOTICE.md).
