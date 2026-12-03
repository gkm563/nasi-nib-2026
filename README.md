# NASI 96th Annual Session & Symposium — Nurturing Institution Builders (NIB) 2026

Dark-navy portal with a 3-option public landing page (**Program Overview**, **Live Conference**, **Feedback**) and a rate-limited, non-guessable organizer control console.

## Deploy on Vercel (3 Simple Steps)
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new), import the GitHub repo, and click **Deploy** (uses `vercel.json` automatically — zero extra config needed).
3. *(Optional)* In **Project Settings → Environment Variables**, set:
   - `CONSOLE_PATH` (default: `/nib-console-9x4k`)
   - `CONSOLE_PIN` (default: `896828`)

## Run Locally
```bash
npm install
npm start
```
Then open `http://localhost:3000` (public) or `http://localhost:3000/nib-console-9x4k` (control console).
