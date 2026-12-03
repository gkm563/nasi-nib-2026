# NASI 96th Annual Session & Symposium — Nurturing Institution Builders (NIB) 2026

Dark-navy portal with a 3-option public landing page (**Program Overview**, **Live Conference**, **Feedback**) and a rate-limited, non-guessable organizer control console.

## Features
- **Public Landing (`/`)**: Opens directly to 3 clean options matching the NASI 2026 dark-navy UI.
  1. **Program Overview**: Event banners, leadership (Patron, Convenor, Co-Convenor), 5 panelists, 117-min schedule, Rounds 1–4, and uploaded documents.
  2. **Live Conference**: Livestream embed, live session progress tracker, and Audience Q&A submission.
  3. **Feedback**: Role-based testimonials (**Speaker**, **Participant**, **Young Scientist**) with tailored NASI questions.
- **Secret Control Console (`/nib-console-9x4k` by default)**:
  - Non-guessable route (`CONSOLE_PATH` env var; `/admin`, `/desk`, `/login` return `404`).
  - **Rate-limited PIN auth** (`express-rate-limit`: max 5 failed attempts per 15 min per IP -> HTTP `429`).
  - Update Live Stream URL, active session round, Program Overview text, upload banners/PDFs, and export Q&A + Testimonials as JSON.

## Run Locally
```bash
npm install
npm start
```
Set `CONSOLE_PATH` and `CONSOLE_PIN` via environment variables (see `.env.example`) before deploying to Render, Railway, Fly.io, or a VPS.
