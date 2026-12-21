"use strict";

const { loadSiteData, buildSystemInstruction, formatUserMessageWithContext } = require("../lib/prompt");

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      assistant: "Bro AI"
    });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) {
    return res.status(503).json({ error: "GEMINI_API_KEY environment variable is not set." });
  }

  let body = req.body;
  if (typeof body === "string" || Buffer.isBuffer(body)) {
    try { body = JSON.parse(body.toString("utf8")); } catch { body = {}; }
  }
  const { message, previousInteractionId, pageContext } = body || {};
  const text = String(message || "").trim();
  if (!text || text.length > 1000) {
    return res.status(400).json({ error: "Invalid message." });
  }

  const payload = {
    model,
    input: formatUserMessageWithContext(text, pageContext),
    system_instruction: buildSystemInstruction(loadSiteData()),
    stream: true,
    generation_config: {
      thinking_level: "minimal",
      max_output_tokens: 1024,
      temperature: 0.72
    }
  };
  if (typeof previousInteractionId === "string" && previousInteractionId.length < 256) {
    payload.previous_interaction_id = previousInteractionId;
  }

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(payload)
    });
    if (!upstream.ok || !upstream.body) {
      return res.status(upstream.status === 429 ? 429 : 502).json({ error: "Upstream Gemini error." });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    res.flushHeaders?.();

    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    const emit = (ev, data) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`);

    const flush = (str) => {
      const parts = str.split(/\r?\n\r?\n/);
      const rem = parts.pop() || "";
      for (const part of parts) {
        let evName = "";
        const dataLines = [];
        for (const line of part.split(/\r?\n/)) {
          if (line.startsWith("event:")) evName = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
        }
        if (!dataLines.length) continue;
        try {
          const json = JSON.parse(dataLines.join("\n"));
          const e = evName || json.event_type;
          if (e === "interaction.created" && json.interaction?.id) {
            emit("meta", { interactionId: json.interaction.id, model: json.interaction.model || model });
          } else if (e === "step.delta" && json.delta?.type === "text" && json.delta.text) {
            emit("delta", { text: json.delta.text });
          } else if (e === "interaction.completed") {
            emit("done", { interactionId: json.interaction?.id || null });
          } else if (e === "error") {
            emit("error", { message: json.error?.message || "Stream interrupted." });
          }
        } catch {}
      }
      return rem;
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = flush(buffer);
    }
    if (buffer.trim()) flush(buffer + "\n\n");
    res.end();
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: "Chat error." });
    else res.end();
  }
};
