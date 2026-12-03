const fs = require("fs");
const path = require("path");

// Free, persistent key-value storage for the site.
// - On Vercel: Upstash Redis (REST API). Vercel's Upstash integration injects
//   KV_REST_API_URL / KV_REST_API_TOKEN (older names: UPSTASH_REDIS_REST_*).
// - Locally (no env vars): falls back to JSON files on disk.
// Both backends expose the same tiny async API.

const KV_URL =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const KV_TOKEN =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

const HAS_KV = Boolean(KV_URL && KV_TOKEN);
const PREFIX = process.env.KV_KEY_PREFIX || "nasi:nib";

function createStore({ dataDir, uploadsDir, seedFile }) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });

  async function kvExec(args) {
    const res = await fetch(KV_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${KV_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(args)
    });
    if (!res.ok) {
      throw new Error(`Database request failed (${res.status}).`);
    }
    const payload = await res.json();
    if (payload && payload.error) {
      throw new Error(payload.error);
    }
    return payload ? payload.result : null;
  }

  function readSeed() {
    try {
      return JSON.parse(fs.readFileSync(seedFile, "utf8"));
    } catch {
      return {};
    }
  }

  // ---- JSON documents -------------------------------------------------
  async function getJSON(name, fallback) {
    if (HAS_KV) {
      const raw = await kvExec(["GET", `${PREFIX}:${name}`]);
      if (raw === null || raw === undefined) return fallback;
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    }
    const file = path.join(dataDir, `${name}.json`);
    if (!fs.existsSync(file)) return fallback;
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return fallback;
    }
  }

  async function setJSON(name, value) {
    if (HAS_KV) {
      await kvExec(["SET", `${PREFIX}:${name}`, JSON.stringify(value)]);
      return;
    }
    fs.writeFileSync(
      path.join(dataDir, `${name}.json`),
      JSON.stringify(value, null, 2)
    );
  }

  // Load a document, seeding it on first run (from the bundled seed file for
  // "site", or the provided fallback otherwise).
  async function getOrSeed(name, fallback) {
    const existing = await getJSON(name, null);
    if (existing !== null) return existing;
    const seed = name === "site" ? readSeed() : fallback;
    await setJSON(name, seed);
    return seed;
  }

  // ---- Binary files (uploaded banners / documents) ---------------------
  async function putFile(name, buffer, contentType) {
    if (HAS_KV) {
      const value = JSON.stringify({
        contentType: contentType || "application/octet-stream",
        data: buffer.toString("base64")
      });
      await kvExec(["SET", `${PREFIX}:file:${name}`, value]);
      return;
    }
    fs.writeFileSync(path.join(uploadsDir, name), buffer);
  }

  async function getFile(name) {
    if (HAS_KV) {
      const raw = await kvExec(["GET", `${PREFIX}:file:${name}`]);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        return {
          contentType: parsed.contentType,
          buffer: Buffer.from(parsed.data, "base64")
        };
      } catch {
        return null;
      }
    }
    const file = path.join(uploadsDir, name);
    if (!fs.existsSync(file)) return null;
    return {
      contentType: guessContentType(name),
      buffer: fs.readFileSync(file)
    };
  }

  return {
    backend: HAS_KV ? "upstash-redis" : "local-file",
    isDbConnected: () => HAS_KV,
    getJSON,
    setJSON,
    getOrSeed,
    putFile,
    getFile
  };
}

function guessContentType(name) {
  const ext = path.extname(String(name)).toLowerCase();
  return (
    {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".gif": "image/gif",
      ".pdf": "application/pdf"
    }[ext] || "application/octet-stream"
  );
}

module.exports = { createStore };
