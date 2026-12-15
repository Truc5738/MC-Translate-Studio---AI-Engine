import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 300;

const POLL_INTERVAL_MS = 2000;
const WAKE_TIMEOUT_MS = 120000;

function configured(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}

function panelUrl() {
  return configured("PANEL_URL").replace(/\/$/, "");
}

function panelHeaders() {
  return {
    Authorization: `Bearer ${configured("PANEL_API_KEY")}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

function serverPath() {
  return `/api/client/servers/${encodeURIComponent(configured("SERVER_ID"))}`;
}

async function panelRequest(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`${panelUrl()}${path}`, {
      ...init,
      headers: { ...panelHeaders(), ...(init.headers || {}) },
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new Error(`Panel network error: ${error instanceof Error ? error.message : "fetch failed"}`);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Panel request failed (${response.status}): ${detail.slice(0, 180)}`);
  }
  return response;
}

async function serverState() {
  const response = await panelRequest(`${serverPath()}/resources`);
  const body = await response.json() as { attributes?: { current_state?: string }; data?: { attributes?: { current_state?: string } } };
  return body.attributes?.current_state || body.data?.attributes?.current_state || "unknown";
}

async function wakeWorker() {
  const worker = configured("WORKER_URL").replace(/\/$/, "");
  const startedAt = Date.now();
  // The worker may already be awake. Try it first so a temporary panel outage
  // does not block an otherwise healthy translation request.
  try {
    const health = await fetch(`${worker}/healthz`, {
      signal: AbortSignal.timeout(5000),
      headers: process.env.WORKER_AUTH_TOKEN ? { "x-worker-token": process.env.WORKER_AUTH_TOKEN } : undefined,
    });
    if (health.ok) return worker;
  } catch {}

  let state = await serverState();
  if (state !== "running" && state !== "starting" && state !== "stopping") {
    await panelRequest(`${serverPath()}/power`, {
      method: "POST",
      body: JSON.stringify({ signal: "start" }),
    });
  }

  while (Date.now() - startedAt < WAKE_TIMEOUT_MS) {
    try {
      const health = await fetch(`${worker}/healthz`, {
        signal: AbortSignal.timeout(5000),
        headers: process.env.WORKER_AUTH_TOKEN ? { "x-worker-token": process.env.WORKER_AUTH_TOKEN } : undefined,
      });
      if (health.ok) return worker;
    } catch (error) {
      // The worker is still booting or the panel has not routed it yet.
      if (Date.now() - startedAt > WAKE_TIMEOUT_MS - POLL_INTERVAL_MS * 2) {
        throw new Error(`Worker network error: ${error instanceof Error ? error.message : "fetch failed"}`);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    state = await serverState();
    if (state === "offline" || state === "unknown") {
      await panelRequest(`${serverPath()}/power`, {
        method: "POST",
        body: JSON.stringify({ signal: "start" }),
      }).catch(() => undefined);
    }
  }
  throw new Error("Worker did not become ready within 120 seconds");
}

export async function POST(request: NextRequest) {
  try {
    configured("PANEL_URL");
    configured("PANEL_API_KEY");
    configured("SERVER_ID");
    configured("WORKER_URL");
    const incoming = await request.formData();
    const file = incoming.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Missing file" }, { status: 400 });
    const maxBytes = Number(process.env.MAX_FILE_MB || 50) * 1024 * 1024;
    if (file.size > maxBytes) return NextResponse.json({ error: `File exceeds ${maxBytes / 1024 / 1024} MB limit` }, { status: 413 });
    if (!/\.(mcaddon|mcpack|zip|jar)$/i.test(file.name)) {
      return NextResponse.json({ error: "Only .mcaddon, .mcpack, .zip and .jar files are supported" }, { status: 400 });
    }

    const worker = await wakeWorker();
    const outbound = new FormData();
    outbound.append("file", new Blob([await file.arrayBuffer()], { type: file.type || "application/octet-stream" }), file.name);
    for (const name of ["target", "provider", "apiKey"]) {
      const value = incoming.get(name);
      if (typeof value === "string") outbound.append(name, value);
    }

    let response: Response;
    try {
      response = await fetch(`${worker}/worker/translate`, {
        method: "POST",
        body: outbound,
        headers: process.env.WORKER_AUTH_TOKEN ? { "x-worker-token": process.env.WORKER_AUTH_TOKEN } : undefined,
        signal: AbortSignal.timeout(240000),
      });
    } catch (error) {
      throw new Error(`Worker translation network error: ${error instanceof Error ? error.message : "fetch failed"}`);
    }
    const body = await response.arrayBuffer();
    const headers = new Headers();
    for (const name of ["content-type", "content-disposition", "x-translated-files"]) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(body, { status: response.status, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Wake-and-translate failed";
    const status = message.startsWith("Missing server configuration") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
