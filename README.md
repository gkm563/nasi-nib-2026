# NASI 96th Annual Session & Symposium — Nurturing Institution Builders (NIB) 2026

Static web portal for the **Inaugural National Dialogue: Nurturing Institution Builders (NIB)** during the **96th Annual Session and Symposium of The National Academy of Sciences, India (NASI)** at BHU & IIT (BHU), Varanasi (3–5 December 2026).

## Features
- **Program Overview**: Event banners, Patron/Convenor/Co-Convenor details, Date & Venue, Distinguished Panelists, 117-minute Session Flow table, and Panel Rounds 1–4 guiding questions.
- **Live Conference**: Livestream embed container (`CONFIG.streamEmbedUrl` in `app.js`), interactive Session Flow tracker, and Audience Q&A submission box.
- **Feedback & Testimonials**: Role-based testimonial form supporting:
  - *NASI Annual Session — Speaker Testimonial*
  - *NASI Annual Session — Participant Testimonial*
  - *NASI Young Scientist — Testimonial Interview*

## Deploying to GitHub Pages
1. Create a new repository on GitHub (e.g. `nasi-nib-2026`) and push this repo.
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch** (`main` / `/ (root)`).
3. To enable a livestream or remote feedback webhook, update `CONFIG` at the top of `app.js`.
