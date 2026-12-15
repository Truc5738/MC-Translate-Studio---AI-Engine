const express = require("express");
const multer = require("multer");
const next = require("next");
const { parse } = require("node:url");

// NVN/Pterodactyl exposes the allocated public port as SERVER_PORT.
// Prefer an explicit PORT when the host provides one, then fall back to it.
const port = Number.parseInt(process.env.PORT || process.env.SERVER_PORT || "3000", 10);
const hostname = process.env.BIND_HOST || "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";
const nextApp = next({ dev, hostname, port });
const handle = nextApp.getRequestHandler();
const server = express();
const maxFileBytes = Number(process.env.MAX_FILE_MB || 50) * 1024 * 1024;
const workerToken = process.env.WORKER_AUTH_TOKEN || "";
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileBytes, files: 1, fields: 3, parts: 4 },
  fileFilter: (_req, file, callback) => {
    callback(null, /\.(mcaddon|mcpack|zip|jar)$/i.test(file.originalname));
  }
}).single("file");
let idleTimer;

function configuredKeys() {
  if (process.env.AI_KEYS_JSON) {
    try {
      const keys = JSON.parse(process.env.AI_KEYS_JSON);
      if (Array.isArray(keys) && keys.length) return keys.filter((item) => item.key && ["gemini", "groq"].includes(item.provider));
    } catch {}
  }
  return [1, 2, 3].map((slot) => ({
    key: (process.env[`AI_API_KEY_${slot}`] || "").trim(),
    provider: process.env[`AI_API_PROVIDER_${slot}`] || "gemini"
  })).filter((item) => item.key && ["gemini", "groq"].includes(item.provider));
}

function resetIdleTimer() {
  if (idleTimer) clearTimeout(idleTimer);
  if (!process.env.PANEL_URL || !process.env.PANEL_API_KEY || !process.env.SERVER_ID) return;
  idleTimer = setTimeout(async () => {
    try {
      const response = await fetch(`${process.env.PANEL_URL.replace(/\/$/, "")}/api/client/servers/${encodeURIComponent(process.env.SERVER_ID)}/power`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.PANEL_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ signal: "stop" })
      });
      if (!response.ok) throw new Error(`Panel returned HTTP ${response.status}`);
      console.log("Idle timeout reached; stop signal sent to NVN server.");
    } catch (error) {
      console.error("Could not stop idle NVN server:", error?.message || error);
    }
  }, 180000);
}

server.disable("x-powered-by");
server.use((req, _res, nextMiddleware) => {
  resetIdleTimer();
  nextMiddleware();
});
server.get("/healthz", (_req, res) => {
  res.status(200).json({ ok: true, service: "mc-translate-studio-worker" });
});

server.post("/worker/translate", (req, res) => {
  if (workerToken && req.get("x-worker-token") !== workerToken) {
    return res.status(401).json({ error: "Worker authentication required" });
  }
  if (!req.is("multipart/form-data")) {
    return res.status(400).json({ error: "multipart/form-data upload required" });
  }
  upload(req, res, async (error) => {
    if (error) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ error: error.message || "Invalid upload" });
    }
    if (!req.file) return res.status(400).json({ error: "Missing supported addon file" });
    const target = String(req.body.target || "Vietnamese");
    const directKey = String(req.body.apiKey || "").trim();
    const directProvider = String(req.body.provider || "");
    const keys = directKey && ["gemini", "groq"].includes(directProvider)
      ? [{ key: directKey, provider: directProvider }]
      : configuredKeys();
    if (!keys.length) return res.status(503).json({ error: "No AI API key configured on worker" });

    let lastStatus = 502;
    let lastError = "All configured AI APIs failed";
    for (const key of keys) {
      try {
        const form = new FormData();
        form.append("file", new Blob([req.file.buffer], { type: req.file.mimetype || "application/octet-stream" }), req.file.originalname);
        form.append("target", target);
        form.append("provider", key.provider);
        form.append("apiKey", key.key);
        const upstream = await fetch(`http://127.0.0.1:${port}/api/translate`, { method: "POST", body: form });
        const body = Buffer.from(await upstream.arrayBuffer());
        if (upstream.ok) {
          res.status(upstream.status);
          const contentType = upstream.headers.get("content-type");
          const disposition = upstream.headers.get("content-disposition");
          if (contentType) res.set("content-type", contentType);
          if (disposition) res.set("content-disposition", disposition);
          const translatedFiles = upstream.headers.get("x-translated-files");
          if (translatedFiles) res.set("x-translated-files", translatedFiles);
          return res.send(body);
        }
        lastStatus = upstream.status;
        try { lastError = JSON.parse(body.toString("utf8")).error || lastError; } catch {}
      } catch (requestError) {
        lastStatus = 502;
        lastError = requestError?.message || lastError;
      }
    }
    return res.status(lastStatus).json({ error: lastError });
  });
});

nextApp.prepare().then(() => {
  // Let Next handle pages, static assets and every existing /api route.
  server.use((req, res) => handle(req, res, parse(req.url, true)));

  const listener = server.listen(port, hostname, () => {
    console.log(`MC Translate Studio listening on http://${hostname}:${port}`);
  });

  listener.on("error", (error) => {
    console.error("Could not start server:", error);
    process.exitCode = 1;
  });
}).catch((error) => {
  console.error("Could not prepare Next.js:", error);
  process.exitCode = 1;
});
