const express = require("express");
const next = require("next");
const { parse } = require("node:url");

const port = Number.parseInt(process.env.PORT || "3000", 10);
const hostname = process.env.HOSTNAME || "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";
const nextApp = next({ dev, hostname, port });
const handle = nextApp.getRequestHandler();
const server = express();

server.disable("x-powered-by");
server.get("/healthz", (_req, res) => {
  res.status(200).json({ ok: true, service: "mc-translate-studio" });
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
