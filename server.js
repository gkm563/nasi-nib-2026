const crypto = require("crypto");
const path = require("path");
const express = require("express");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const { createStore } = require("./lib/store");
const { put: blobPut } = require("@vercel/blob");

const app = express();
app.set("trust proxy", 1);

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT) || 3000;
const CONSOLE_PATH = process.env.CONSOLE_PATH || "/gdgwiki";
const CONSOLE_PIN = String(process.env.CONSOLE_PIN || "563563");
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const BLOB_TOKEN = process.env.BLOB_READ_WRITE_TOKEN || "";
const BLOB_ENABLED = Boolean(BLOB_TOKEN);

// Data lives in a free Upstash Redis database when configured (see README),
// otherwise in local JSON files for development.
const store = createStore({
  dataDir: IS_VERCEL ? path.join("/tmp", "nasi-nib-data") : path.join(__dirname, "data"),
  uploadsDir: IS_VERCEL
    ? path.join("/tmp", "nasi-nib-uploads")
    : path.join(__dirname, "public", "uploads"),
  seedFile: path.join(__dirname, "data", "event-data.json")
});

// ---- Stateless session tokens (survive serverless cold starts) ---------
const AUTH_SECRET = crypto
  .createHash("sha256")
  .update(`nasi-nib-session::${process.env.CONSOLE_SECRET || CONSOLE_PIN}`)
  .digest();

function signToken(exp) {
  const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

function timingSafePinMatch(inputPin, expectedPin) {
  const a = Buffer.from(String(inputPin || ""), "utf8");
  const b = Buffer.from(String(expectedPin || ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireConsoleAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!verifyToken(token)) {
    return res.status(401).json({ error: "Unauthorized. Please unlock with PIN." });
  }
  next();
}

// ---- Rate limiters -----------------------------------------------------
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: "Too many incorrect PIN attempts. Locked for 15 minutes."
    });
  }
});

const consolePageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false
});

const publicPostLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: "Too many submissions. Please try again later." });
  }
});

app.use(express.json({ limit: "4mb" }));
app.use("/api", apiLimiter);

// Block common guessable admin paths
app.use(["/admin", "/admin.html", "/desk", "/login", "/dashboard"], (_req, res) => {
  res.status(404).send("Not Found");
});

// ---- Uploaded files (served from database on Vercel, disk locally) -----
app.get("/uploads/:name", async (req, res, next) => {
  const name = req.params.name;
  if (!/^[A-Za-z0-9._-]+$/.test(name)) {
    return res.status(400).end();
  }
  try {
    const file = await store.getFile(name);
    if (!file) return res.status(404).end();
    res.set("Content-Type", file.contentType);
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.send(file.buffer);
  } catch (err) {
    next(err);
  }
});

app.use(express.static(path.join(__dirname, "public")));

// Secret non-guessable control portal
app.get(CONSOLE_PATH, consolePageLimiter, (_req, res) => {
  res.sendFile(path.join(__dirname, "private", "console.html"));
});

// ---- Upload storage (memory; persisted through the store) -------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      ".jpg", ".jpeg", ".png", ".webp", ".gif",
      ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".csv", ".txt"
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(
        new Error(
          "Allowed types: images (JPG/PNG/WEBP/GIF), PDF, Word, Excel, PowerPoint, CSV, TXT."
        )
      );
    }
    cb(null, true);
  }
});

// ---- Helpers -----------------------------------------------------------
const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function deepMerge(base, patch) {
  if (Array.isArray(patch)) return patch;
  if (patch && typeof patch === "object") {
    const out =
      base && typeof base === "object" && !Array.isArray(base) ? { ...base } : {};
    for (const key of Object.keys(patch)) {
      if (BLOCKED_KEYS.has(key)) continue;
      out[key] = deepMerge(out[key], patch[key]);
    }
    return out;
  }
  return patch;
}

const SUBMISSIONS_DEFAULT = { qa: [], feedback: [] };

// ---- Public API --------------------------------------------------------
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    db: store.backend,
    connected: store.isDbConnected(),
    blob: BLOB_ENABLED
  });
});

app.get("/api/public/event", async (_req, res, next) => {
  try {
    const data = await store.getOrSeed("site", {});
    res.json(data);
  } catch (err) {
    next(err);
  }
});

app.post("/api/public/qa", publicPostLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim().slice(0, 120);
    const target = String(req.body.target || "General / Any Panelist")
      .trim()
      .slice(0, 120);
    const question = String(req.body.question || "").trim().slice(0, 1000);
    if (!name || !question) {
      return res.status(400).json({ error: "Name and question are required." });
    }
    const subs = await store.getOrSeed("submissions", SUBMISSIONS_DEFAULT);
    const entry = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      name,
      target,
      question
    };
    subs.qa = Array.isArray(subs.qa) ? subs.qa : [];
    subs.qa.unshift(entry);
    await store.setJSON("submissions", subs);
    res.status(201).json({ ok: true, entry });
  } catch (err) {
    next(err);
  }
});

app.post("/api/public/feedback", publicPostLimiter, async (req, res, next) => {
  try {
    const { track, name, affiliation, email, rating, responses } = req.body || {};
    if (!String(name || "").trim() || !String(affiliation || "").trim()) {
      return res
        .status(400)
        .json({ error: "Name and institution are required." });
    }
    const subs = await store.getOrSeed("submissions", SUBMISSIONS_DEFAULT);
    const entry = {
      id: crypto.randomUUID(),
      submittedAt: new Date().toISOString(),
      track: String(track || "").slice(0, 120),
      name: String(name || "").trim().slice(0, 120),
      affiliation: String(affiliation || "").trim().slice(0, 160),
      email: String(email || "").trim().slice(0, 160),
      rating: String(rating || "").slice(0, 40),
      responses: Array.isArray(responses) ? responses : []
    };
    subs.feedback = Array.isArray(subs.feedback) ? subs.feedback : [];
    subs.feedback.unshift(entry);
    await store.setJSON("submissions", subs);
    res.status(201).json({ ok: true, entry });
  } catch (err) {
    next(err);
  }
});

// ---- Console Auth & Management API ------------------------------------
app.post("/api/console/login", authLimiter, (req, res) => {
  const { pin } = req.body || {};
  const ok =
    typeof pin === "string" &&
    pin.length > 0 &&
    pin.length <= 32 &&
    timingSafePinMatch(pin, CONSOLE_PIN);
  if (!ok) {
    // small delay slows scripted brute-force attempts
    setTimeout(() => res.status(401).json({ error: "Invalid PIN." }), 350);
    return;
  }
  const token = signToken(Date.now() + SESSION_TTL_MS);
  res.json({ token, expiresInHours: 12 });
});

app.get("/api/console/event", requireConsoleAuth, async (_req, res, next) => {
  try {
    const data = await store.getOrSeed("site", {});
    res.json({
      ok: true,
      dbConnected: store.isDbConnected(),
      blobEnabled: BLOB_ENABLED,
      data
    });
  } catch (err) {
    next(err);
  }
});

app.put("/api/console/event", requireConsoleAuth, async (req, res, next) => {
  try {
    const patch = req.body;
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
      return res.status(400).json({ error: "Invalid content payload." });
    }
    const current = await store.getOrSeed("site", {});
    const merged = deepMerge(current, patch);
    await store.setJSON("site", merged);
    res.json({ ok: true, data: merged });
  } catch (err) {
    next(err);
  }
});

app.post(
  "/api/console/upload",
  requireConsoleAuth,
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded." });
      }
      const ext = path.extname(req.file.originalname).toLowerCase();
      const base =
        path
          .basename(req.file.originalname, ext)
          .replace(/[^a-zA-Z0-9_-]/g, "-")
          .slice(0, 40) || "file";
      const name = `${Date.now()}-${base}${ext}`;

      // Preferred: Vercel Blob (large PDFs/images, permanent public URL).
      if (BLOB_ENABLED) {
        const blob = await blobPut(`media/${name}`, req.file.buffer, {
          access: "public",
          contentType: req.file.mimetype || "application/octet-stream",
          token: BLOB_TOKEN
        });
        return res.status(201).json({ ok: true, url: blob.url, storage: "blob" });
      }

      // Fallback: database (small files) or local disk for development.
      if (store.isDbConnected() && req.file.size > 700 * 1024) {
        return res.status(413).json({
          error:
            "File is too large for database storage (max ~700 KB). Enable Vercel Blob or paste a URL."
        });
      }
      await store.putFile(name, req.file.buffer, req.file.mimetype);
      res.status(201).json({ ok: true, url: `/uploads/${name}`, storage: store.backend });
    } catch (err) {
      next(err);
    }
  }
);

app.get("/api/console/submissions", requireConsoleAuth, async (_req, res, next) => {
  try {
    const subs = await store.getOrSeed("submissions", SUBMISSIONS_DEFAULT);
    res.json(subs);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/console/submissions", requireConsoleAuth, async (_req, res, next) => {
  try {
    await store.setJSON("submissions", SUBMISSIONS_DEFAULT);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.delete(
  "/api/console/submissions/:type/:id",
  requireConsoleAuth,
  async (req, res, next) => {
    try {
      const type = req.params.type;
      if (type !== "qa" && type !== "feedback") {
        return res.status(400).json({ error: "Invalid submission type." });
      }
      const subs = await store.getOrSeed("submissions", SUBMISSIONS_DEFAULT);
      const list = Array.isArray(subs[type]) ? subs[type] : [];
      const nextList = list.filter((item) => item.id !== req.params.id);
      if (nextList.length === list.length) {
        return res.status(404).json({ error: "Submission not found." });
      }
      subs[type] = nextList;
      await store.setJSON("submissions", subs);
      res.json({ ok: true, removed: list.length - nextList.length });
    } catch (err) {
      next(err);
    }
  }
);

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Bad request" });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`NASI NIB 2026 server running on http://localhost:${PORT}`);
    console.log(`Database backend: ${store.backend}`);
    console.log(`Control portal path: ${CONSOLE_PATH}`);
  });
}

module.exports = app;
