"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const { loadSiteData, buildSystemInstruction, formatUserMessageWithContext } = require("../lib/prompt");

// Load .env without external dependencies
function loadEnv() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 3000);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8"
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req, limit = 32_768) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > limit) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

// Simple per-IP sliding window rate limiter (30 msgs / min)
const buckets = new Map();
function allowRate(ip) {
  const now = Date.now();
  const win = 60_000;
  const max = 30;
  const arr = (buckets.get(ip) || []).filter((t) => now - t < win);
  if (arr.length >= max) {
    buckets.set(ip, arr);
    return false;
  }
  arr.push(now);
  buckets.set(ip, arr);
  if (buckets.size > 500) {
    for (const [k, v] of buckets) {
      if (!v.some((t) => now - t < win)) buckets.delete(k);
    }
  }
  return true;
}

function parseSseBuffer(buffer, onEvent) {
  const parts = buffer.split(/\r?\n\r?\n/);
  const remainder = parts.pop() || "";
  for (const part of parts) {
    if (!part.trim()) continue;
    let eventName = "";
    const dataLines = [];
    for (const line of part.split(/\r?\n/)) {
      if (line.startsWith("event:")) eventName = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) continue;
    const rawData = dataLines.join("\n");
    try {
      const json = JSON.parse(rawData);
      onEvent(eventName || json.event_type || "message", json);
    } catch {
      // ignore non-JSON keep-alive lines
    }
  }
  return remainder;
}

async function handleChat(req, res) {
  const ip = req.socket.remoteAddress || "local";
  if (!allowRate(ip)) {
    return sendJson(res, 429, { error: "Slow down a bit, bro! Try again in a few seconds." });
  }
  if (!GEMINI_API_KEY) {
    return sendJson(res, 503, { error: "GEMINI_API_KEY is not configured in .env." });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message });
  }

  const message = String(body.message || "").trim();
  if (!message) return sendJson(res, 400, { error: "Message cannot be empty." });
  if (message.length > 1000) return sendJson(res, 400, { error: "Keep your message under 1,000 characters." });

  const previousInteractionId =
    typeof body.previousInteractionId === "string" && body.previousInteractionId.length < 256
      ? body.previousInteractionId
      : undefined;

  const site = loadSiteData();
  const systemInstruction = buildSystemInstruction(site);
  const enrichedInput = formatUserMessageWithContext(message, body.pageContext);

  const payload = {
    model: GEMINI_MODEL,
    input: enrichedInput,
    system_instruction: systemInstruction,
    stream: true,
    generation_config: {
      thinking_level: "minimal",
      max_output_tokens: 1024,
      temperature: 0.72
    }
  };
  if (previousInteractionId) {
    payload.previous_interaction_id = previousInteractionId;
  }

  const abortCtrl = new AbortController();
  req.on("close", () => {
    if (!res.writableEnded) abortCtrl.abort();
  });

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify(payload),
      signal: abortCtrl.signal
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => "");
      console.error("[Bro AI] Upstream error:", upstream.status, errText.slice(0, 300));
      return sendJson(res, upstream.status === 429 ? 429 : 502, {
        error:
          upstream.status === 429
            ? "Rate limit hit on Gemini API. Please retry in a moment."
            : "Bro AI couldn't reach Gemini right now. Please try again."
      });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    res.socket?.setNoDelay?.(true);
    res.flushHeaders?.();

    const sendSse = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = parseSseBuffer(buffer, (ev, json) => {
        if (ev === "interaction.created" && json.interaction?.id) {
          sendSse("meta", { interactionId: json.interaction.id, model: json.interaction.model || GEMINI_MODEL });
        } else if (ev === "step.delta" && json.delta?.type === "text" && json.delta.text) {
          sendSse("delta", { text: json.delta.text });
        } else if (ev === "interaction.completed") {
          sendSse("done", {
            interactionId: json.interaction?.id || null,
            usage: json.interaction?.usage || null
          });
        } else if (ev === "error") {
          sendSse("error", { message: json.error?.message || "Stream interrupted." });
        }
      });
    }
    if (buffer.trim()) {
      parseSseBuffer(buffer + "\n\n", (ev, json) => {
        if (ev === "step.delta" && json.delta?.type === "text" && json.delta.text) {
          sendSse("delta", { text: json.delta.text });
        } else if (ev === "interaction.completed") {
          sendSse("done", { interactionId: json.interaction?.id || null });
        }
      });
    }
    res.end();
  } catch (err) {
    if (err.name === "AbortError") {
      if (!res.writableEnded) res.end();
      return;
    }
    console.error("[Bro AI] Stream error:", err.message);
    if (!res.headersSent) {
      sendJson(res, 500, { error: "Internal chat error. Please try again." });
    } else if (!res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ message: "Connection interrupted." })}\n\n`);
      res.end();
    }
  }
}

function serveStatic(req, res, pathname) {
  // Never expose server code, secrets, or hidden files
  const blocked = ["/server.js", "/package.json", "/.env", "/.env.example", "/.gitignore", "/vercel.json", "/netlify.toml"];
  const decoded = decodeURIComponent(pathname);
  if (
    blocked.includes(decoded.toLowerCase()) ||
    decoded.startsWith("/.") ||
    decoded.startsWith("/lib/") ||
    decoded.startsWith("/scripts/") ||
    decoded.startsWith("/api/") ||
    decoded.startsWith("/netlify/") ||
    decoded.includes("..")
  ) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  let filePath = path.join(ROOT, decoded === "/" ? "index.html" : decoded);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        return res.end("Not found");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600"
      });
      res.end(data);
    });
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      configured: Boolean(GEMINI_API_KEY),
      model: GEMINI_MODEL,
      assistant: "Bro AI"
    });
  }

  if (pathname === "/api/chat" && req.method === "POST") {
    return handleChat(req, res);
  }

  if (req.method === "GET" || req.method === "HEAD") {
    return serveStatic(req, res, pathname);
  }

  res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Method not allowed");
});

server.listen(PORT, () => {
  console.log(`\n  FolioForge + Bro AI server running!`);
  console.log(`  Open:   http://localhost:${PORT}`);
  console.log(`  Model:  ${GEMINI_MODEL}`);
  console.log(`  Gemini: ${GEMINI_API_KEY ? "Configured (.env)" : "NOT CONFIGURED (set GEMINI_API_KEY in .env)"}\n`);
});
