# NASI 96th Annual Session — NIB 2026

Dark-navy event portal with a 3-option public landing page (**Program Overview**, **Live Conference**, **Feedback**) and a PIN-protected organizer **Control Console** that edits the live website content.

- Public site: `/`
- Control console: `/nib-console-9x4k` (PIN `563563` by default)

---

## How it works (simple version)

1. **One content document** (`data/event-data.json`) holds everything the site shows: titles, premise, schedules, speakers, streams, **links**, announcement bar, contact details, documents, etc.
2. The public page loads that document from `/api/public/event` and renders it.
3. The **Control Console** reads the same document, lets you edit fields / add & remove links / add streams & documents, and saves it back with a single `PUT /api/console/event`.
4. The saved document is stored in a **free Upstash Redis database** when it is connected. The next visitor loads the page and instantly sees the new content — **no redeploy needed**.

```
Visitor ──GET /api/public/event──► Upstash Redis (content doc)
Admin   ──PUT /api/console/event─► Upstash Redis (saves edit)
```

**Important:** On Vercel the local filesystem is temporary. If no database is connected, edits only live in `/tmp` and disappear. Connecting the free database (below) makes every change permanent. The console shows a green "Database connected" badge when it is active.

---

## Connect the free database (2 minutes, no credit card)

1. Open your project on [vercel.com](https://vercel.com) → **Storage** tab → **Create Database** → **Upstash for Redis** → choose the **Free** plan.
2. Click **Connect Project** and link it to `nasi-nib-2026` (Production + Preview + Development).
3. Vercel automatically adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` to the project. Redeploy once (Vercel → Deployments → ⋯ → Redeploy) so the running function picks them up.
4. Open the console — the badge should now read **“Database connected — changes are permanent.”**

That's it. Everything you edit in the console is now stored permanently and shows on the live site.

---

## Control Console — what you can edit

| Tab | What you can change |
| --- | --- |
| **Content** | Header title/subtitle, status pill, dialogue title/subtitle, date & venue, premise, footer note, and the 3 landing option cards |
| **Links & Contact** | Announcement bar (on/off + text + link), contact email/phone/address, **Quick Links**, **Footer Links**, **Social Links** — add / edit / remove any link |
| **Live & Streams** | Live status, primary embed URL, external link, active step, and the full list of session streams |
| **Banner & Documents** | Crest / banner image URLs, upload a file, and the documents/resources list |
| **Submissions** | View, export, or delete audience Q&A and feedback |
| **Advanced JSON** | Edit the entire content document directly (anything can be changed or added) |

Changes are saved to the database and appear on the public site on the next load/refresh.

---

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000` (public) and `http://localhost:3000/nib-console-9x4k` (console).
Locally, with no database env vars, data is stored in `data/*.json` so edits persist between restarts.

---

## Environment variables (all optional)

| Variable | Purpose |
| --- | --- |
| `CONSOLE_PATH` | Secret URL of the console (default `/nib-console-9x4k`) |
| `CONSOLE_PIN` | Access PIN (default `563563`) |
| `CONSOLE_SECRET` | Extra secret for admin session tokens (recommended) |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` | Free Upstash Redis (auto-added by Vercel integration) |

---

## Deploy

Already wired to GitHub + Vercel. Push to `main` and Vercel redeploys automatically. `vercel.json` needs no changes.
