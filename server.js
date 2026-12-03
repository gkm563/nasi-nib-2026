const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const rateLimit = require("express-rate-limit");
const multer = require("multer");

const app = express();
app.set("trust proxy", 1);

const IS_VERCEL = Boolean(process.env.VERCEL);
const PORT = Number(process.env.PORT) || 3000;
const CONSOLE_PATH = process.env.CONSOLE_PATH || "/nib-console-9x4k";
const CONSOLE_PIN = String(process.env.CONSOLE_PIN || "896828");

const SEED_EVENT_FILE = path.join(__dirname, "data", "event-data.json");
const DATA_DIR = IS_VERCEL ? path.join("/tmp", "nasi-nib-data") : path.join(__dirname, "data");
const EVENT_FILE = path.join(DATA_DIR, "event-data.json");
const SUBMISSIONS_FILE = path.join(DATA_DIR, "submissions.json");
const UPLOADS_DIR = IS_VERCEL ? path.join("/tmp", "nasi-nib-uploads") : path.join(__dirname, "public", "uploads");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

if (!fs.existsSync(EVENT_FILE) && fs.existsSync(SEED_EVENT_FILE)) {
  fs.copyFileSync(SEED_EVENT_FILE, EVENT_FILE);
}
if (!fs.existsSync(SUBMISSIONS_FILE)) {
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify({ qa: [], feedback: [] }, null, 2));
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

// Active in-memory admin sessions (token -> expiry timestamp)
const activeSessions = new Map();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function timingSafePinMatch(inputPin, expectedPin) {
  const a = Buffer.from(String(inputPin || ""), "utf8");
  const b = Buffer.from(String(expectedPin || ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireConsoleAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const expiresAt = activeSessions.get(token);
  if (!token || !expiresAt || Date.now() > expiresAt) {
    if (token) activeSessions.delete(token);
    return res.status(401).json({ error: "Unauthorized. Please unlock with PIN." });
  }
  next();
}

// Rate limiters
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
  max: 30,
  standardHeaders: true,
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false
});

app.use(express.json({ limit: "2mb" }));
app.use("/api", apiLimiter);

// Explicitly block common guessable admin paths
app.use(["/admin", "/admin.html", "/desk", "/login", "/dashboard"], (_req, res) => {
  res.status(404).send("Not Found");
});

// Serve static public assets and /tmp uploads on Vercel
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, "public")));

// Serve secret non-guessable control portal
app.get(CONSOLE_PATH, consolePageLimiter, (_req, res) => {
  res.sendFile(path.join(__dirname, "private", "console.html"));
});

// Multer storage for banner/document uploads
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 48);
    cb(null, `${Date.now()}-${base}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error("Only JPG, PNG, WEBP, or PDF files are allowed."));
    }
    cb(null, true);
  }
});

// Public API
app.get("/api/public/event", (_req, res) => {
  const data = readJson(EVENT_FILE, {});
  res.json(data);
});

app.post("/api/public/qa", (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 120);
  const target = String(req.body.target || "General / Any Panelist").trim().slice(0, 120);
  const question = String(req.body.question || "").trim().slice(0, 1000);
  if (!name || !question) {
    return res.status(400).json({ error: "Name and question are required." });
  }
  const subs = readJson(SUBMISSIONS_FILE, { qa: [], feedback: [] });
  const entry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    name,
    target,
    question
  };
  subs.qa.unshift(entry);
  writeJson(SUBMISSIONS_FILE, subs);
  res.status(201).json({ ok: true, entry });
});

app.post("/api/public/feedback", (req, res) => {
  const { track, name, affiliation, email, rating, responses } = req.body || {};
  if (!String(name || "").trim() || !String(affiliation || "").trim()) {
    return res.status(400).json({ error: "Name and institution are required." });
  }
  const subs = readJson(SUBMISSIONS_FILE, { qa: [], feedback: [] });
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
  subs.feedback.unshift(entry);
  writeJson(SUBMISSIONS_FILE, subs);
  res.status(201).json({ ok: true, entry });
});

// Console Auth & Management API
app.post("/api/console/login", authLimiter, (req, res) => {
  const { pin } = req.body || {};
  if (!timingSafePinMatch(pin, CONSOLE_PIN)) {
    return res.status(401).json({ error: "Invalid PIN." });
  }
  const token = crypto.randomBytes(32).toString("hex");
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  res.json({ token, expiresInHours: 12 });
});

app.put("/api/console/event", requireConsoleAuth, (req, res) => {
  const current = readJson(EVENT_FILE, {});
  const updates = req.body || {};
  const merged = {
    ...current,
    statusPill: updates.statusPill ?? current.statusPill,
    title: updates.title ?? current.title,
    subtitle: updates.subtitle ?? current.subtitle,
    dateVenue: updates.dateVenue ?? current.dateVenue,
    premise: updates.premise ?? current.premise,
    live: {
      ...(current.live || {}),
      ...(updates.live || {})
    }
  };
  writeJson(EVENT_FILE, merged);
  res.json({ ok: true, data: merged });
});

app.post("/api/console/upload", requireConsoleAuth, upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded." });
  }
  const kind = req.body.kind === "banner" ? "banner" : "document";
  const fileUrl = `/uploads/${req.file.filename}`;
  const current = readJson(EVENT_FILE, {});

  if (kind === "banner") {
    current.dialogueBanner = fileUrl;
  } else {
    current.documents = Array.isArray(current.documents) ? current.documents : [];
    current.documents.unshift({
      title: String(req.body.title || req.file.originalname).slice(0, 120),
      url: fileUrl,
      uploadedAt: new Date().toISOString()
    });
  }
  writeJson(EVENT_FILE, current);
  res.status(201).json({ ok: true, url: fileUrl, data: current });
});

app.get("/api/console/submissions", requireConsoleAuth, (_req, res) => {
  const subs = readJson(SUBMISSIONS_FILE, { qa: [], feedback: [] });
  res.json(subs);
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Bad request" });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`NASI NIB 2026 server running on http://localhost:${PORT}`);
    console.log(`Control portal path: ${CONSOLE_PATH}`);
  });
}

module.exports = app;
