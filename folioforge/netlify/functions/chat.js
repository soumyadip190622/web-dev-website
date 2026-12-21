"use strict";

const { loadSiteData, buildSystemInstruction, formatUserMessageWithContext } = require("../../lib/prompt");

exports.handler = async (event) => {
  if (event.httpMethod === "GET") {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ok: true,
        configured: Boolean(process.env.GEMINI_API_KEY),
        model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
        assistant: "Bro AI"
      })
    };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!apiKey) {
    return { statusCode: 503, body: JSON.stringify({ error: "GEMINI_API_KEY not configured." }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON." }) };
  }

  const message = String(body.message || "").trim();
  if (!message || message.length > 1000) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid message." }) };
  }

  const payload = {
    model,
    input: formatUserMessageWithContext(message, body.pageContext),
    system_instruction: buildSystemInstruction(loadSiteData()),
    generation_config: {
      thinking_level: "minimal",
      max_output_tokens: 1024,
      temperature: 0.72
    }
  };
  if (typeof body.previousInteractionId === "string" && body.previousInteractionId.length < 256) {
    payload.previous_interaction_id = body.previousInteractionId;
  }

  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(payload)
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      return { statusCode: upstream.status, body: JSON.stringify({ error: "Upstream Gemini error." }) };
    }
    const text = (data.steps || [])
      .filter((s) => s.type === "model_output")
      .flatMap((s) => s.content || [])
      .filter((c) => c.type === "text")
      .map((c) => c.text)
      .join("");
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, interactionId: data.id || null, model })
    };
  } catch {
    return { statusCode: 500, body: JSON.stringify({ error: "Chat error." }) };
  }
};
