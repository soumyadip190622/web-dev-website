/* =====================================================================
   Bro AI — Real-Time Streaming Website Assistant for FolioForge
   - Connects to /api/chat (Gemini 3.5 Flash-Lite SSE streaming proxy)
   - Remembers conversation via previous_interaction_id
   - Strictly grounded in SITE (js/data.js) — answers ONLY about FolioForge
   - Renders clickable UI action buttons directly from model responses
   - Seamlessly falls back to a fast local FolioForge knowledge engine
     if opened directly from file:// or a static host without /api/chat
   ===================================================================== */
(() => {
  "use strict";
  const S = typeof SITE !== "undefined" ? SITE : null;
  if (!S) return;

  const HIST_KEY = "ff-bro-ai-history-v1";
  const GREET_KEY = "ff-bro-ai-greeted";
  const MAX_LEN = 1000;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

  const QUICK_PROMPTS = [
    "Which design fits me?",
    "Compare all pricing plans",
    "How do I pay & send UTR?",
    "Who is available right now?",
    "How fast is delivery?",
    "What add-ons can I get?"
  ];

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const nowTime = () =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  /* ---------- Safe Markdown + Action & Follow-up Tag Parser ---------- */
  const ACTION_RE = /\[\[ACTION:([^\]]+)\]\]/g;
  const FOLLOWUP_RE = /\[\[FOLLOWUP:([^\]]+)\]\]/g;

  function parseMetaTags(rawText) {
    const actions = [];
    const followups = [];
    const seenA = new Set();
    const seenF = new Set();
    const cleaned = String(rawText || "")
      .replace(ACTION_RE, (_, spec) => {
        const parts = spec.split(":");
        const type = (parts[0] || "").trim().toLowerCase();
        const value = parts.slice(1).join(":").trim();
        const key = `${type}:${value}`;
        if (!seenA.has(key) && type) {
          seenA.add(key);
          actions.push({ type, value });
        }
        return "";
      })
      .replace(FOLLOWUP_RE, (_, label) => {
        const q = label.trim().slice(0, 64);
        if (q && !seenF.has(q.toLowerCase())) {
          seenF.add(q.toLowerCase());
          followups.push(q);
        }
        return "";
      })
      .trimEnd();
    return { text: cleaned, actions: actions.slice(0, 4), followups: followups.slice(0, 3) };
  }

  function renderMd(input) {
    // Strip complete and partial [[ACTION:... / [[FOLLOWUP:... tags while streaming
    let s = String(input || "")
      .replace(/\[\[(?:ACTION|FOLLOWUP):[^\]]*\]\]/g, "")
      .replace(/\[\[(?:ACTION|FOLLOWUP):[^\]]*$/g, "")
      .replace(/\[\[(?:A|AC|ACT|ACTI|ACTIO|F|FO|FOL|FOLL|FOLLO|FOLLOW|FOLLOWU)?$/g, "");
    s = esc(s);
    // Inline code
    s = s.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    // Safe markdown links [label](https://...)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

    const lines = s.split(/\r?\n/);
    const out = [];
    let listType = null;
    const closeList = () => {
      if (listType) { out.push(`</${listType}>`); listType = null; }
    };

    for (const line of lines) {
      const ul = line.match(/^\s*[-*•]\s+(.*)$/);
      const ol = line.match(/^\s*\d+\.\s+(.*)$/);
      if (ul) {
        if (listType !== "ul") { closeList(); out.push("<ul>"); listType = "ul"; }
        out.push(`<li>${ul[1]}</li>`);
      } else if (ol) {
        if (listType !== "ol") { closeList(); out.push("<ol>"); listType = "ol"; }
        out.push(`<li>${ol[1]}</li>`);
      } else if (!line.trim()) {
        closeList();
      } else {
        closeList();
        out.push(`<p>${line}</p>`);
      }
    }
    closeList();
    return out.join("") || "<p></p>";
  }

  function actionLabel(a) {
    switch (a.type) {
      case "design": return { icon: "fa-check", text: `Choose ${a.value}` };
      case "preview": return { icon: "fa-eye", text: `Preview ${a.value}` };
      case "plan": return { icon: "fa-tags", text: `Pick ${a.value}` };
      case "dev": return { icon: "fa-user-gear", text: `Hire ${a.value.split(" ")[0]}` };
      case "order": return { icon: "fa-paper-plane", text: "Go to Order Form" };
      case "whatsapp": return { icon: "fa-whatsapp", brand: true, text: "Chat on WhatsApp" };
      case "section": {
        const map = {
          designs: "Browse Designs",
          pricing: "View Pricing",
          estimator: "Price Estimator",
          team: "Meet Developers",
          faq: "Read FAQ",
          process: "How It Works",
          services: "Portfolio Types",
          order: "Order Form"
        };
        return { icon: "fa-arrow-right", text: map[a.value] || `Jump to ${a.value}` };
      }
      default: return null;
    }
  }

  function runAction(a) {
    const FF = window.FolioForge;
    if (!FF) return;
    if (a.type === "design") FF.choose("design", a.value, `Design selected: ${a.value}`);
    else if (a.type === "preview") FF.openPreviewByTitle(a.value);
    else if (a.type === "plan") FF.choose("plan", a.value, `${a.value} package selected`);
    else if (a.type === "dev") FF.choose("dev", a.value, `Developer selected: ${a.value}`);
    else if (a.type === "order") FF.jumpTo("order");
    else if (a.type === "whatsapp") FF.openWhatsApp();
    else if (a.type === "section") FF.jumpTo(a.value);
  }

  /* ---------- Build DOM Widget ---------- */
  const root = document.createElement("div");
  root.id = "broAiRoot";
  const LOGO_URL = "assets/img/bro-ai-logo.jpg";
  root.innerHTML = `
    <div class="bro-fab-wrap">
      <div class="bro-greet" id="broGreet" role="button" tabindex="0" hidden>
        Hey! Need help picking a design? Ask <strong>Bro AI</strong> 👋
        <button class="bro-greet-x" id="broGreetX" type="button" aria-label="Dismiss tip"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <button class="bro-fab" id="broFab" type="button" aria-label="Open Bro AI assistant" aria-expanded="false" aria-controls="broPanel">
        <img class="bro-fab-img" src="${LOGO_URL}" alt="Bro AI logo">
        <span class="bro-fab-close" aria-hidden="true"><i class="fa-solid fa-xmark"></i></span>
        <span class="bro-fab-dot" id="broFabDot"></span>
      </button>
    </div>

    <aside class="bro-panel" id="broPanel" role="dialog" aria-label="Bro AI chat assistant" hidden>
      <header class="bro-head">
        <div class="bro-avatar"><img class="bro-avatar-img" src="${LOGO_URL}" alt="Bro AI"><span class="bro-live-dot" id="broLiveDot"></span></div>
        <div class="bro-title-box">
          <div class="bro-title-row">
            <strong>Bro AI</strong>
            <span class="bro-mode" id="broMode">Checking</span>
          </div>
          <span class="bro-sub">Your real-time ${esc(S.brand)} expert</span>
        </div>
        <div class="bro-head-actions">
          <button class="bro-hbtn bro-expand" id="broExpand" type="button" title="Toggle wide mode" aria-label="Toggle wide mode"><i class="fa-solid fa-up-right-and-down-left-from-center"></i></button>
          <button class="bro-hbtn" id="broClear" type="button" title="Clear chat" aria-label="Clear chat"><i class="fa-regular fa-trash-can"></i></button>
          <button class="bro-hbtn" id="broClose" type="button" title="Close (Esc)" aria-label="Close Bro AI"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </header>
      <div class="bro-scope"><i class="fa-solid fa-shield-halved"></i><span>Strictly trained on ${esc(S.brand)} • designs, pricing, UPI payments, devs &amp; orders</span></div>
      <div class="bro-msgs" id="broMsgs" aria-live="polite"></div>
      <div class="bro-chips" id="broChips" aria-label="Suggested questions">
        ${QUICK_PROMPTS.map((q) => `<button type="button" class="bro-chip" data-q="${esc(q)}">${esc(q)}</button>`).join("")}
      </div>
      <form class="bro-form" id="broForm" autocomplete="off">
        <div class="bro-input-wrap">
          <textarea id="broInput" class="bro-input" rows="1" maxlength="${MAX_LEN}" placeholder="Ask Bro AI about designs, pricing, devs..." aria-label="Message Bro AI"></textarea>
          <button class="bro-icon-btn" id="broMic" type="button" title="Voice input" aria-label="Speak your question" hidden><i class="fa-solid fa-microphone"></i></button>
          <button class="bro-send" id="broSend" type="submit" aria-label="Send message"><i class="fa-solid fa-paper-plane"></i></button>
        </div>
        <div class="bro-foot-row">
          <span>Alt+B to toggle • Enter to send</span>
          <span id="broCount">0/${MAX_LEN}</span>
        </div>
      </form>
    </aside>
  `;
  document.body.appendChild(root);

  const fab = root.querySelector("#broFab");
  const fabDot = root.querySelector("#broFabDot");
  const liveDot = root.querySelector("#broLiveDot");
  const modePill = root.querySelector("#broMode");
  const greet = root.querySelector("#broGreet");
  const panel = root.querySelector("#broPanel");
  const msgsEl = root.querySelector("#broMsgs");
  const input = root.querySelector("#broInput");
  const sendBtn = root.querySelector("#broSend");
  const countEl = root.querySelector("#broCount");
  const micBtn = root.querySelector("#broMic");
  const chipsEl = root.querySelector("#broChips");

  function setChips(list) {
    const items = Array.isArray(list) && list.length ? list.slice(0, 4) : QUICK_PROMPTS;
    chipsEl.innerHTML = items.map((q) => `<button type="button" class="bro-chip" data-q="${esc(q)}">${esc(q)}</button>`).join("");
  }

  function getPageContext() {
    const val = (id) => (document.getElementById(id)?.value || "").trim();
    const addons = [...document.querySelectorAll('input[name="addon"]:checked')].map((el) => el.value);
    const express = /^[ \t]*I would like Express Delivery priority\.?[ \t]*$/im.test(val("f_message"));
    const payModalEl = document.getElementById("payModal");
    const payModalOpen = Boolean(payModalEl && !payModalEl.hidden);
    const orderRef = payModalOpen
      ? (document.getElementById("payRefLabel")?.textContent || "").replace(/^Order Ref:\s*/i, "").trim()
      : "";
    const estimatedTotal = payModalOpen
      ? (document.getElementById("payAmount")?.textContent || "").trim()
      : (document.querySelector(".picked-total strong")?.textContent || "").trim();
    let section = "";
    const sections = [...document.querySelectorAll("main section[id]")];
    const mid = window.innerHeight * 0.4;
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) { section = s.id; break; }
    }
    return {
      section,
      type: val("f_type"),
      plan: val("f_plan"),
      design: val("f_design"),
      developer: val("f_dev"),
      addons,
      express,
      payModalOpen,
      orderRef,
      estimatedTotal
    };
  }

  /* ---------- State ---------- */
  let state = {
    open: false,
    wide: false,
    mode: "checking", // "live" | "local"
    streaming: false,
    abortCtrl: null,
    previousInteractionId: null,
    messages: []
  };

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(HIST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.messages)) state.messages = parsed.messages.slice(-30);
        if (parsed.previousInteractionId) state.previousInteractionId = parsed.previousInteractionId;
      }
    } catch {}
    if (!state.messages.length) {
      state.messages.push({
        role: "bot",
        text: `Yo! I'm **Bro AI**, your instant guide to **${S.brand}**.\n\nAsk me anything about our **${S.demos.length} live designs**, **Starter / Pro / Premium plans**, **add-ons & Express Delivery**, **dynamic UPI QR payment & UTR verification**, **developers**, or site tools & shortcuts — I know the entire website inside out.\n[[ACTION:section:designs]] [[ACTION:section:estimator]] [[ACTION:order]]`,
        time: nowTime()
      });
    }
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(
        HIST_KEY,
        JSON.stringify({
          previousInteractionId: state.previousInteractionId,
          messages: state.messages.slice(-30)
        })
      );
    } catch {}
  }

  function setModeUI(mode) {
    state.mode = mode;
    const isLive = mode === "live";
    modePill.textContent = isLive ? "Live AI" : "Local AI";
    modePill.classList.toggle("local", !isLive);
    fabDot.classList.toggle("local", !isLive);
    liveDot.classList.toggle("local", !isLive);
    modePill.title = isLive
      ? "Powered by real-time Gemini streaming via /api/chat"
      : "Running built-in FolioForge instant engine. Run `npm start` for live Gemini AI mode.";
  }

  async function probeBackend() {
    if (location.protocol === "file:") {
      setModeUI("local");
      return;
    }
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) throw new Error("not ok");
      const data = await res.json();
      setModeUI(data.ok && data.configured ? "live" : "local");
    } catch {
      setModeUI("local");
    }
  }

  /* ---------- Render messages ---------- */
  function createMsgNode(m, streaming = false) {
    const wrap = document.createElement("div");
    wrap.className = `bro-msg ${m.role}`;
    const bubble = document.createElement("div");
    bubble.className = "bro-bubble";

    const parsed = m.role === "bot" ? parseMetaTags(m.text) : { text: m.text, actions: [], followups: [] };
    if (m.role === "user") {
      bubble.textContent = m.text;
    } else if (!parsed.text && streaming) {
      bubble.innerHTML = `<div class="bro-typing"><span></span><span></span><span></span><em class="bro-think-lbl">Thinking…</em></div>`;
    } else {
      bubble.innerHTML = renderMd(parsed.text) + (streaming ? '<span class="bro-cursor"></span>' : "");
    }
    wrap.appendChild(bubble);

    let actWrap = null;
    if (m.role === "bot" && !streaming && parsed.actions.length) {
      actWrap = renderActionButtons(parsed.actions);
      if (actWrap) wrap.appendChild(actWrap);
    }

    const meta = document.createElement("div");
    meta.className = "bro-meta";
    meta.innerHTML = `<span>${esc(m.time || nowTime())}</span>`;
    if (m.role === "bot" && !streaming) {
      const cp = document.createElement("button");
      cp.type = "button";
      cp.className = "bro-copy";
      cp.innerHTML = `<i class="fa-regular fa-copy"></i> Copy`;
      cp.onclick = async () => {
        try {
          await navigator.clipboard.writeText(parsed.text.replace(/\*\*/g, ""));
          cp.innerHTML = `<i class="fa-solid fa-check"></i> Copied`;
          setTimeout(() => (cp.innerHTML = `<i class="fa-regular fa-copy"></i> Copy`), 1600);
        } catch {}
      };
      meta.appendChild(cp);
    }
    wrap.appendChild(meta);
    return { wrap, bubble, meta };
  }

  function renderActionButtons(actions) {
    const valid = actions.map((a) => ({ a, info: actionLabel(a) })).filter((x) => x.info);
    if (!valid.length) return null;
    const box = document.createElement("div");
    box.className = "bro-actions";
    valid.forEach(({ a, info }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bro-act-btn";
      b.innerHTML = `<i class="${info.brand ? "fa-brands" : "fa-solid"} ${esc(info.icon)}"></i> ${esc(info.text)}`;
      b.onclick = () => runAction(a);
      box.appendChild(b);
    });
    return box;
  }

  function renderAll() {
    msgsEl.innerHTML = "";
    state.messages.forEach((m) => msgsEl.appendChild(createMsgNode(m).wrap));
    scrollBottom(true);
  }

  function scrollBottom(force = false) {
    const nearBottom = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 120;
    if (force || nearBottom) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function setStreamingUI(active) {
    state.streaming = active;
    sendBtn.classList.toggle("stop", active);
    sendBtn.innerHTML = active
      ? `<i class="fa-solid fa-stop"></i>`
      : `<i class="fa-solid fa-paper-plane"></i>`;
    sendBtn.setAttribute("aria-label", active ? "Stop generating" : "Send message");
    sendBtn.type = active ? "button" : "submit";
  }

  /* ---------- Smarter Human-Friendly Local Fallback Engine ---------- */
  function buildLocalAnswer(rawQ, ctx = {}) {
    const q = rawQ.toLowerCase().trim();
    const has = (...words) => words.some((w) => q.includes(w));
    const expressFee = Number(S.pricingMeta?.expressFee || 499);
    const ctxNote = ctx.plan || ctx.design
      ? `I can see you already picked **${[ctx.design, ctx.plan ? ctx.plan + " plan" : ""].filter(Boolean).join(" + ")}** — nice choice!\n\n`
      : "";

    // Friendly greetings
    if (/^(hi|hello|hey|yo|sup|namaste|hola|hii+|heyy+|good\s+(morning|afternoon|evening))\b/.test(q) && q.split(/\s+/).length <= 5) {
      return `Hey there! Great to see you on **${S.brand}**.\nI'm **Bro AI** — tell me a bit about yourself (like fresher, CS dev, designer, or urgent placement deadline) and I'll match you with the best design & package in seconds.\n[[ACTION:section:designs]] [[ACTION:section:pricing]] [[FOLLOWUP:Best design for a fresher?]] [[FOLLOWUP:Compare all pricing plans]]`;
    }

    const pay = S.payment || {};
    const upiId = pay.upiId || "";
    const payeeName = pay.payeeName || S.brand;

    // Live payment modal helper (runs before off-topic guard when user is actively checking out!)
    if (ctx.payModalOpen && has("help", "utr", "pay", "qr", "next", "what", "stuck", "error", "screenshot", "2000", "how")) {
      const refText = ctx.orderRef ? ` (**${ctx.orderRef}**)` : "";
      const amtText = ctx.estimatedTotal ? ` of **${ctx.estimatedTotal}**` : "";
      return `I see your payment window is open${refText}! Here's the quick 3-step finish:\n1. **Pay${amtText}** via the dynamic QR (amount is already pre-filled!), **Pay via UPI App**, or UPI ID \`${upiId}\`.\n2. Copy the **12-digit UTR / Ref No.** from your app receipt, select your UPI app, confirm the amount & tick the checkbox.\n3. Click **Send Payment & Order on WhatsApp**, tap **Send**, and **attach your screenshot** in that chat.\n\n*(Tip: For amounts over ₹2,000, use **Pay via UPI App**, another screen, or Copy UPI ID if your app blocks gallery QR uploads.)*\n[[FOLLOWUP:Where is my UTR number?]] [[FOLLOWUP:Paid from another account?]]`;
    }

    // Off-topic guard (supports English + common Hinglish FolioForge words)
    const siteKeywords = [
      "folio", "portfolio", "design", "demo", "neon", "aurora", "sky", "light", "price", "cost",
      "plan", "package", "starter", "pro", "premium", "addon", "add-on", "extra", "express", "domain",
      "resume", "cv", "blog", "hosting", "deploy", "logo", "dev", "developer", "team", "soumyadip",
      "sahnik", "snehasish", "available", "busy", "hire", "order", "book", "buy", "contact", "email",
      "phone", "whatsapp", "call", "location", "kolkata", "reply", "delivery", "time", "fast", "days",
      "revision", "change", "edit", "update", "mobile", "responsive", "faq", "help", "how", "compare",
      "feature", "website", "site", "student", "fresher", "creator", "custom", "github", "project",
      "calculator", "sangam", "arrow", "puzzle", "iem", "rank", "stack", "tech", "theme", "dark",
      "bro", "placement", "interview", "internship", "job", "urgent", "tomorrow", "week", "deadline",
      "kitna", "paisa", "sasta", "budget", "cheap", "worth", "recommend", "suggest", "pick", "best",
      "idk", "confused", "choose", "which", "minimal", "animated", "bright", "clean",
      // Payment, dynamic UPI QR & UTR verification
      "pay", "payment", "upi", "qr", "utr", "ref", "reference", "gpay", "google pay", "phonepe",
      "paytm", "bhim", "amazon pay", "cred", "scan", "screenshot", "proof", "verify", "verification",
      "paid", "refund", "cancel", "discount", "coupon", "promo", "emi", "card", "credit", "debit",
      "cod", "cash", "bank", "transfer", "transaction", "txn", "receipt", "amount", "total", "checkout",
      "gallery", "save qr", "download qr", "dark qr", "light qr", "auto", "prefill", "pre-fill",
      "locked", "payee", "8597519237", "ptyes", "parent", "friend", "mismatch", "wrong amount",
      "kaise", "karna", "kaha", "milega", "bheju", "paise", "bill", "invoice",
      // Site tools, sections, socials & policies
      "shortcut", "ctrl", "cmd", "alt", "command", "palette", "search", "comparator", "estimator",
      "draft", "autosave", "auto-save", "copy", "summary", "voice", "mic", "microphone", "wide",
      "preview", "tablet", "desktop", "process", "step", "workflow", "policy", "support", "guarantee",
      "highlight", "join", "apply", "social", "instagram", "linkedin", "data.js", "self", "link",
      "photographer", "designer", "service", "type", "inquire", "inquiry", "formsubmit", "2000", "₹"
    ];
    if (!siteKeywords.some((k) => q.includes(k))) {
      return `Haha, wish I could chat about everything, bro — but I'm built strictly to help with **${S.brand}** (designs, pricing, UPI payments, developers, and orders).\nIf you're thinking about building a portfolio, just tell me your goal or budget and I'll sort you out!\n[[ACTION:section:designs]] [[ACTION:section:pricing]] [[FOLLOWUP:Help me pick a portfolio]] [[FOLLOWUP:How do I pay?]]`;
    }

    // Specific: Payment methods / Refund / Card / EMI / Discount / Cash on Delivery
    if (has("refund", "cancel", "discount", "coupon", "promo", "emi", "card", "credit", "debit", "cod", "cash", "installment", "partial")) {
      return `${ctxNote}Here's the honest breakdown on payment options & policies:\n- **Accepted method:** Direct **one-time UPI payment** in ₹ (GPay, PhonePe, Paytm, BHIM, Amazon Pay, CRED, or any UPI app).\n- **Not available on the site:** Credit/debit cards, EMI, Razorpay/Stripe gateway, or Cash on Delivery.\n- **Refunds, discounts, or custom terms:** Not listed automatically on the website — please confirm directly with us on **WhatsApp** *before* paying so everything is crystal clear!\n[[ACTION:whatsapp]] [[ACTION:order]] [[FOLLOWUP:How does UPI QR payment work?]] [[FOLLOWUP:Compare all pricing plans]]`;
    }

    // Specific: Wrong amount / paid from parent's or friend's account / forgot to send WhatsApp
    if (has("parent", "friend", "another account", "someone else", "mismatch", "wrong amount", "forgot")) {
      return `No worries at all — that happens often and we handle it smoothly:\n- **Paid from another account?** Just put their name or UPI ID in the optional **Payer Name / Sender UPI** field inside the checkout modal.\n- **Amount differs from total?** Enter the *exact* amount you paid in **Amount Paid (₹)** — the form warns you politely and flags it for review in the WhatsApp message.\n- **Closed WhatsApp before hitting Send?** Click **Open WhatsApp Again** or **Copy Full Message** on the receipt screen (a backup email is also attempted automatically via FormSubmit).\n[[ACTION:whatsapp]] [[ACTION:order]] [[FOLLOWUP:Where do I find my UTR?]]`;
    }

    // Specific: UTR / Reference number / Verification / Screenshot
    if (has("utr", "reference", "txn", "txnid", "screenshot", "proof", "verify", "verification", "receipt", "auto-verif", "confirm", "kaha", "milega")) {
      return `${ctxNote}Your **UTR / UPI Reference Number** is the **12-digit ID** shown on your payment receipt after paying:\n- **GPay:** Open the transaction → *UPI transaction ID*\n- **PhonePe:** History → tap payment → *UTR*\n- **Paytm:** Passbook → tap payment → *UPI Ref No.*\n\n**How verification works:**\n- Enter the UTR in the checkout modal (spaces are stripped automatically; fake sequences like \`000000000000\` or \`123456789012\` are rejected).\n- **Not auto-verified:** Click **Send Payment & Order on WhatsApp**, tap **Send**, and **attach your payment screenshot** in the same chat.\n- We manually verify your UTR and confirm kickoff within **24 hours** (and a backup email copy is sent automatically).\n[[ACTION:order]] [[ACTION:whatsapp]] [[FOLLOWUP:How does the dynamic QR work?]] [[FOLLOWUP:Paid from another account?]]`;
    }

    // Specific: UPI ID / Payee name / Dynamic QR / Payment process
    if (has("pay", "payment", "upi", "qr", "gpay", "google pay", "phonepe", "paytm", "bhim", "amazon pay", "cred", "scan", "checkout", "gallery", "2000", "save qr", "download qr", "dark qr", "light qr", "prefill", "pre-fill", "payee", "8597519237", "ptyes", "transfer", "transaction", "money", "paise", "bheju", "paid")) {
      const upiLine = upiId ? `- **UPI ID:** \`${upiId}\` (**Payee:** ${payeeName})\n` : "";
      return `${ctxNote}Here's how payment works on **${S.brand}** — fast, direct, and **zero third-party gateways**:\n${upiLine}- **Auto-set Dynamic QR:** Once you fill your details & click **Proceed to Payment**, the site generates an **offline UPI QR** right in your browser with your **exact payable amount**, **Order Ref** (\`FF-XXXXXX\`), and note pre-filled!\n- **Ways to pay:** Scan the QR (default crisp black-on-white; **Dark QR** toggle included), tap **Pay via UPI App** on mobile, click **Save QR**, or use **Copy UPI ID**.\n- **Amounts over ₹2,000:** Some UPI apps block gallery QR photo uploads above ₹2,000 — just tap **Pay via UPI App**, scan from another screen, or pay via the copied UPI ID.\n- **Confirm via WhatsApp:** Enter your **12-digit UTR**, UPI app, and date → hit **Send Payment & Order on WhatsApp**, press **Send**, and attach your screenshot for manual verification (within 24 hrs).\n[[ACTION:order]] [[ACTION:section:estimator]] [[ACTION:whatsapp]] [[FOLLOWUP:Where is my UTR number?]] [[FOLLOWUP:Is card or EMI accepted?]]`;
    }

    // Specific: Website tools, shortcuts, theme, draft, comparator, self-updates
    if (has("shortcut", "ctrl", "cmd", "alt", "command", "palette", "comparator", "draft", "autosave", "auto-save", "copy", "summary", "voice", "mic", "microphone", "wide", "dark mode", "light mode", "theme", "data.js", "self", "offline", "preview", "tablet", "desktop", "highlight", "guarantee")) {
      return `**${S.brand}** packs a bunch of handy tools right into the page:\n- **Command Palette (\`Ctrl+K\` / \`Cmd+K\`):** Jump to sections, preview designs, pick plans/devs, toggle theme, or ask me directly.\n- **Live Device Preview:** Test any design on Desktop, Tablet, or Phone (use \`←\` / \`→\` arrows to browse).\n- **Side-by-Side Comparator:** Click **Compare** on up to 3 designs to inspect them together.\n- **Price & Timeline Estimator:** Live ₹ total + Express Delivery (+₹${expressFee}) toggle → **Apply to order form**.\n- **Smart Order Form:** Auto-saves your draft locally, live sidebar total, **Copy summary**, and **Inquire on WhatsApp**.\n- **Bro AI (\`Alt+B\`):** Voice input, wide mode, copy replies, streaming Gemini **Live AI** + offline **Local AI** fallback!\n- **Easy edits:** Everything (plus delivered client portfolios!) updates from one simple \`data.js\` file.\n[[ACTION:section:estimator]] [[ACTION:section:designs]] [[FOLLOWUP:How do I pay & send UTR?]]`;
    }

    // Specific: Portfolio types / Services
    if (has("portfolio type", "service", "photographer", "designer", "resume website", "cv website", "student / fresher", "kind of portfolio")) {
      const lines = (S.types || []).map((t) => `- **${t.title}** — ${t.text}`).join("\n");
      return `${ctxNote}We build **${(S.types || []).length} types of portfolios** — pick one in **Services** or the order form (you can change anytime before we start):\n${lines}\n\nWhich type sounds closest to what you need?\n[[ACTION:section:services]] [[ACTION:section:designs]] [[FOLLOWUP:Which design fits me?]]`;
    }

    // Specific: Join the team
    if (has("join", "apply", "career") && S.joinCard) {
      return `**${S.joinCard.title}**\n${S.joinCard.text}\nClick **Get in touch** inside the Developers section (or use the order form) and share links to your best work — or message us on WhatsApp!\n[[ACTION:section:team]] [[ACTION:order]] [[ACTION:whatsapp]]`;
    }

    // Specific: Social links / Instagram / LinkedIn / GitHub
    if (has("instagram", "linkedin", "social") || (has("github") && !has("project", "repo", "pro"))) {
      const soc = S.social || {};
      const lines = [
        soc.github && `- **GitHub:** [soumyadip190622](${soc.github})`,
        soc.linkedin && `- **LinkedIn:** [Soumyadip Samanta](${soc.linkedin})`,
        soc.instagram && `- **Instagram:** [@soumyadip5024](${soc.instagram})`
      ].filter(Boolean).join("\n");
      return `Here are our official social links:\n${lines}\n\nYou can also reach us anytime via email (\`${S.contact.email}\`) or WhatsApp!\n[[ACTION:whatsapp]] [[ACTION:section:team]]`;
    }

    // Specific: Tech stack & quality highlights
    if (has("stack", "tech", "html", "css", "react", "tailwind", "python", "node", "mongodb", "gemini")) {
      const tech = (S.techStack || []).map((t) => `**${t.name}**`).join(", ");
      const hi = (S.highlights || []).map((h) => `- **${h.title}:** ${h.text}`).join("\n");
      return `Here's what powers **${S.brand}** & our portfolio builds:\n- **Tech stack:** ${tech}\n${hi}\n[[ACTION:section:designs]] [[ACTION:order]]`;
    }

    // Specific: FAQs (revisions, mobile, domain, hosting, self-edit)
    if (has("revision", "mobile", "responsive", "edit", "update", "faq", "support")) {
      const lines = (S.faqs || []).map((f) => `- **${f.q}** ${f.a}`).join("\n");
      return `Quick answers to our most asked questions:\n${lines}\n[[ACTION:section:faq]] [[ACTION:order]] [[FOLLOWUP:How do I pay & send UTR?]]`;
    }

    // Smart scenario: Placement / Internship / Urgent deadline
    if (has("placement", "interview", "internship", "urgent", "next week", "tomorrow", "asap", "deadline", "recruiter")) {
      return `${ctxNote}Totally get the urgency — for placements & interviews, recruiters love clean clarity first.\n\n- **Top pick:** **Sky Light** (bright, super readable for recruiters) or **Glass Aurora** if you prefer sleek dark mode.\n- **Best combo:** **Starter (₹1,899)** or **Pro (₹2,999)** + **Resume / CV PDF (+₹299)** + **Express Delivery (+₹${expressFee})** to jump ahead by up to 2 days.\n- That brings Starter + Resume + Express to **₹${(1899 + 299 + expressFee).toLocaleString("en-IN")}** (or **₹${(2999 + 299 + expressFee).toLocaleString("en-IN")}** with Pro & live GitHub repos).\n\nWant me to help you pick between bright (**Sky Light**) or dark (**Glass Aurora**)?\n[[ACTION:preview:Sky Light]] [[ACTION:plan:Pro]] [[ACTION:section:estimator]] [[FOLLOWUP:Sky Light vs Glass Aurora]] [[FOLLOWUP:How do I send my details?]]`;
    }

    // Smart scenario: Confused / vague / "best for me" / fresher
    if (has("idk", "confused", "not sure", "fresher", "beginner", "suggest", "recommend") && !has("neon", "aurora", "sky")) {
      return `${ctxNote}No stress at all — here's the super simple cheat sheet so you don't overthink it:\n\n- **Just starting out / fresher?** Go with **Sky Light** + **Starter (₹1,899)** — friendly, clean, and ready in **2–3 days**.\n- **Want to wow recruiters with GitHub projects?** Pick **Neon Glass Pro** + **Pro (₹2,999)** — our most popular combo!\n- **Clean modern dark vibe?** **Glass Aurora** looks effortlessly sharp on every screen.\n\nWhich vibe feels more like *you* — bright & friendly, or dark & cinematic?\n[[ACTION:preview:Sky Light]] [[ACTION:preview:Neon Glass Pro]] [[ACTION:section:estimator]] [[FOLLOWUP:Compare Neon vs Aurora]] [[FOLLOWUP:Who is available right now?]]`;
    }

    // Side-by-side comparisons
    if (has("neon") && has("aurora")) {
      return `${ctxNote}Great comparison — both are dark & glass-styled, just different energy:\n- **Neon Glass Pro:** Bold, cinematic, particle background, typing roles, 3D tilt cards & live GitHub repos. Best when you want an instant *wow* impression.\n- **Glass Aurora:** Calm frosted glass over a soft moving gradient. Easier on the eyes, sleek and minimalist.\n\nIf you love flashy dev aesthetics, pick **Neon Glass Pro**; if you want timeless elegance, go **Glass Aurora**.\n[[ACTION:preview:Neon Glass Pro]] [[ACTION:preview:Glass Aurora]] [[FOLLOWUP:Best package for this?]] [[FOLLOWUP:Estimate my total cost]]`;
    }

    if (has("price", "cost", "plan", "package", "starter", "pro", "premium", "compare all", "cheap", "budget", "sasta", "kitna", "paisa", "worth", "₹", "rupee")) {
      const lines = S.plans.map((p) => `- **${p.title}** — **${p.price}** ${p.per || "one-time"}${p.popular ? " *(Most Popular)*" : ""}: ${p.text} (${p.deliveryDays ? p.deliveryDays.join("–") + " days" : "3–7 days"})`).join("\n");
      const tip = has("cheap", "budget", "sasta")
        ? "\n\nOn a tight budget? **Starter (₹1,899)** gives you a complete responsive portfolio with zero fluff, and you can always upgrade later!"
        : "\n\nFor most students, **Pro (₹2,999)** is the sweet spot because it adds live GitHub projects, color/font tweaks, 2 revision rounds & live deployment.";
      return `${ctxNote}Here's our simple one-time pricing:\n${lines}${tip}\nNeed it faster? **Express Delivery** is **+₹${expressFee}**.\n\nWant me to calculate a custom total with any add-ons?\n[[ACTION:plan:Pro]] [[ACTION:section:estimator]] [[ACTION:order]] [[FOLLOWUP:What add-ons can I get?]] [[FOLLOWUP:Add Express Delivery cost]]`;
    }

    if (has("addon", "add-on", "extra", "domain", "resume", "cv", "blog", "hosting", "logo")) {
      const lines = (S.addons || []).map((a) =>
        typeof a === "string" ? `- **${a}**` : `- **${a.name}** (**+₹${a.price}**) — ${a.note}`
      ).join("\n");
      return `${ctxNote}Here are the optional extras you can bolt onto any package:\n${lines}\n\nMost students grab **Resume / CV PDF (+₹299)** and **Hosting & Deployment (+₹249)** if they're on Starter. Which ones sound useful to you?\n[[ACTION:section:estimator]] [[ACTION:order]] [[FOLLOWUP:Best combo for placements]] [[FOLLOWUP:How fast is delivery?]]`;
    }

    if (has("neon", "glass pro")) {
      const d = S.demos.find((x) => /neon/i.test(x.title)) || S.demos[0];
      return `${ctxNote}**${d.title}** is a crowd favorite for a reason!\n${d.description}\n- **Best for:** ${d.bestFor || "Developers & CS students"}\n- **Smart pairing:** **Pro (₹2,999)** unlocks live GitHub projects + custom colors & deployment.\n\nWant to test it on phone & desktop inside our live preview?\n[[ACTION:preview:${d.title}]] [[ACTION:design:${d.title}]] [[ACTION:plan:Pro]] [[FOLLOWUP:Neon vs Glass Aurora]] [[FOLLOWUP:How long does Pro take?]]`;
    }

    if (has("aurora")) {
      const d = S.demos.find((x) => /aurora/i.test(x.title)) || S.demos[1];
      return `${ctxNote}**${d.title}** is super clean and modern — frosted glass over a softly moving gradient without visual clutter.\n- **Best for:** ${d.bestFor || "Modern developers"}\n- Works beautifully with both **Starter (₹1,899)** and **Pro (₹2,999)**.\n\nWant to preview it live right now?\n[[ACTION:preview:${d.title}]] [[ACTION:design:${d.title}]] [[FOLLOWUP:Compare with Neon Glass Pro]] [[FOLLOWUP:Estimate cost with Pro]]`;
    }

    if (has("sky")) {
      const d = S.demos.find((x) => /sky/i.test(x.title)) || S.demos[2];
      return `${ctxNote}**${d.title}** is warm, bright, and genuinely built to make recruiters smile.\n${d.description}\n- **Best for:** ${d.bestFor || "Freshers & students"}\n- Pairs great with **Starter (₹1,899)** + **Resume / CV PDF (+₹299)** = **₹2,198**!\n[[ACTION:preview:${d.title}]] [[ACTION:design:${d.title}]] [[FOLLOWUP:Add Express Delivery?]] [[FOLLOWUP:Who can build it?]]`;
    }

    if (has("design", "demo", "template", "fit", "pick", "choose", "which", "compare", "dark", "minimal", "animated", "bright")) {
      const lines = S.demos.map((d) => `- **${d.title}** (*${d.category}*): ${d.description} Best for: ${d.bestFor || d.tags.join(", ")}.`).join("\n");
      return `${ctxNote}We have **${S.demos.length} working live designs** you can test on desktop, tablet & phone:\n${lines}\n\nYou can also hit **Compare** on the cards to see them side by side. What kind of field or role are you targeting?\n[[ACTION:preview:Neon Glass Pro]] [[ACTION:preview:Glass Aurora]] [[ACTION:preview:Sky Light]] [[FOLLOWUP:Best for CS placements?]] [[FOLLOWUP:Compare pricing plans]]`;
    }

    if (has("dev", "team", "soumyadip", "sahnik", "snehasish", "available", "busy", "hire", "who")) {
      const lines = S.developers.map((d) => `- **${d.name}** (${d.role}) — **${d.available === false ? "Busy" : "Available"}** | ${d.skills.join(", ")}${d.projects ? ` | ${d.projects}+ projects` : ""}`).join("\n");
      return `${ctxNote}Here's our student builder squad:\n${lines}\n\n*(Heads up: Sahnik & Snehasish still have placeholder bios in \`js/data.js\` ready to be updated with their real profiles.)*\nWant to start your build with **Soumyadip** or let us assign whoever is free fastest?\n[[ACTION:dev:Soumyadip Samanta]] [[ACTION:section:team]] [[FOLLOWUP:How do I place an order?]]`;
    }

    if (has("delivery", "fast", "how long", "days", "timeline", "express")) {
      return `${ctxNote}Once you send your details, here's how fast we ship:\n- **Starter:** 2–3 days\n- **Pro:** 4–5 days\n- **Premium:** 5–7 days\n- **Express Delivery (+₹${expressFee}):** Priority queue — saves up to 2 days!\n\nDo you have a specific deadline coming up?\n[[ACTION:section:estimator]] [[ACTION:order]] [[FOLLOWUP:What details do I send?]]`;
    }

    if (has("contact", "email", "phone", "whatsapp", "reach", "call", "location", "where")) {
      return `Always happy to chat directly too!\n- **Email:** ${S.contact.email}\n- **Phone:** ${S.contact.phone}\n- **Location:** ${S.contact.location}\n- **Reply speed:** ${S.contact.hours}\n\nWhatsApp is usually the fastest way to get a quick reply.\n[[ACTION:whatsapp]] [[ACTION:order]] [[FOLLOWUP:How do I place an order?]]`;
    }

    if (has("order", "book", "how it works", "process", "step", "buy", "start")) {
      const steps = S.process.map((p, i) => `${i + 1}. **${p.title}** — ${p.text}`).join("\n");
      return `${ctxNote}Getting your portfolio live is super smooth:\n${steps}\n\n**Checkout & Payment (3 quick steps):**\n1. Fill **Name**, **Email**, **Package**, and **Brief** (your draft auto-saves locally!), then click **Proceed to Payment**.\n2. Pay the exact amount using our **auto-set dynamic UPI QR** (or **Pay via UPI App** on mobile).\n3. Enter your **12-digit UTR number**, click **Send Payment & Order on WhatsApp**, press **Send**, and **attach your screenshot**.\n\nHave questions before paying? Use **Inquire on WhatsApp** anytime!\n[[ACTION:order]] [[ACTION:whatsapp]] [[FOLLOWUP:Where is my UTR number?]] [[FOLLOWUP:What add-ons are available?]]`;
    }

    if (has("project", "github", "calculator", "sangam", "arrow", "puzzle")) {
      const lines = (S.demoHighlights || []).map((p) => `- **${p.name}** (${p.language}): ${p.description}`).join("\n");
      return `Here are the real projects showcased inside Soumyadip's live demos:\n${lines}\n\nWhen you pick **Pro** or **Premium**, your *own* live GitHub repos plug right into that section!\n[[ACTION:preview:Neon Glass Pro]] [[ACTION:plan:Pro]]`;
    }

    return `${ctxNote}At **${S.brand}**, we build fast, responsive student portfolios in **3–7 days** starting at **₹1,899**.\nTell me what you're aiming for (like placements, fresher resume, or showing off dev projects) and your rough budget — I'll recommend the smartest combo for you!\n[[ACTION:section:designs]] [[ACTION:section:estimator]] [[ACTION:order]] [[FOLLOWUP:Best design for a fresher?]] [[FOLLOWUP:Compare all pricing plans]]`;
  }

  async function streamLocalAnswer(question, ctx, onDelta) {
    const full = buildLocalAnswer(question, ctx);
    const tokens = full.match(/\S+\s*/g) || [full];
    let acc = "";
    for (let i = 0; i < tokens.length; i++) {
      if (state.abortCtrl?.signal.aborted) break;
      acc += tokens[i];
      onDelta(tokens[i], acc);
      await new Promise((r) => setTimeout(r, calm ? 0 : 12));
    }
    return acc;
  }

  /* ---------- Live Gemini Streaming via /api/chat ---------- */
  async function streamFromServer(question, ctx, onDelta) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: question,
        previousInteractionId: state.previousInteractionId,
        pageContext: ctx
      }),
      signal: state.abortCtrl.signal
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw Object.assign(new Error(errData.error || `HTTP ${res.status}`), { status: res.status });
    }

    const ct = res.headers.get("content-type") || "";
    // Support non-streaming JSON fallback (e.g. Netlify Function)
    if (ct.includes("application/json")) {
      const data = await res.json();
      if (data.interactionId) state.previousInteractionId = data.interactionId;
      const text = data.text || "";
      onDelta(text, text);
      return text;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    const handleBlock = (block) => {
      let evName = "";
      const dataLines = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("event:")) evName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      }
      if (!dataLines.length) return;
      try {
        const json = JSON.parse(dataLines.join("\n"));
        if (evName === "meta" && json.interactionId) {
          state.previousInteractionId = json.interactionId;
        } else if (evName === "delta" && json.text) {
          fullText += json.text;
          onDelta(json.text, fullText);
        } else if (evName === "done" && json.interactionId) {
          state.previousInteractionId = json.interactionId;
        } else if (evName === "error") {
          throw new Error(json.message || "Stream interrupted");
        }
      } catch (e) {
        if (e.message === "Stream interrupted") throw e;
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() || "";
      parts.forEach((p) => { if (p.trim()) handleBlock(p); });
    }
    if (buffer.trim()) handleBlock(buffer);
    return fullText;
  }

  /* ---------- Send Message ---------- */
  async function sendMessage(rawText) {
    const text = String(rawText || "").trim();
    if (!text || state.streaming) return;
    if (text.length > MAX_LEN) return;

    openPanel();
    input.value = "";
    autoResize();
    countEl.textContent = `0/${MAX_LEN}`;

    const userMsg = { role: "user", text, time: nowTime() };
    state.messages.push(userMsg);
    msgsEl.appendChild(createMsgNode(userMsg).wrap);

    const botMsg = { role: "bot", text: "", time: nowTime() };
    const { wrap: botWrap, bubble: botBubble, meta: botMeta } = createMsgNode(botMsg, true);
    msgsEl.appendChild(botWrap);
    scrollBottom(true);

    state.abortCtrl = new AbortController();
    setStreamingUI(true);

    let finalText = "";
    let rafId = null;
    let pending = "";

    const paint = () => {
      rafId = null;
      botBubble.innerHTML = renderMd(pending) + '<span class="bro-cursor"></span>';
      scrollBottom(false);
    };

    const onDelta = (_, acc) => {
      pending = acc;
      if (!rafId) rafId = requestAnimationFrame(paint);
    };

    const ctx = getPageContext();
    try {
      if (state.mode === "live") {
        finalText = await streamFromServer(text, ctx, onDelta);
      } else {
        finalText = await streamLocalAnswer(text, ctx, onDelta);
      }
    } catch (err) {
      if (err.name === "AbortError") {
        finalText = pending || "_Stopped._";
      } else if (state.mode === "live" && (err.status === 404 || err.status === 503 || err.name === "TypeError")) {
        // Backend disappeared — degrade smoothly to local engine
        setModeUI("local");
        finalText = await streamLocalAnswer(text, ctx, onDelta);
      } else {
        finalText = pending || `Oops, something hiccuped (${err.message}). Try again or hit us up on WhatsApp!\n[[ACTION:whatsapp]]`;
      }
    } finally {
      if (rafId) cancelAnimationFrame(rafId);
      setStreamingUI(false);
      state.abortCtrl = null;

      botMsg.text = finalText.trim() || "I'm ready whenever you are — ask me anything about FolioForge!";
      state.messages.push(botMsg);
      saveHistory();

      // Finalize bubble + action buttons + dynamic follow-up chips + copy button
      const parsed = parseMetaTags(botMsg.text);
      botBubble.innerHTML = renderMd(parsed.text);
      const actBox = renderActionButtons(parsed.actions);
      if (actBox) botWrap.insertBefore(actBox, botMeta);
      if (parsed.followups.length) setChips(parsed.followups);

      const cp = document.createElement("button");
      cp.type = "button";
      cp.className = "bro-copy";
      cp.innerHTML = `<i class="fa-regular fa-copy"></i> Copy`;
      cp.onclick = async () => {
        try {
          await navigator.clipboard.writeText(parsed.text.replace(/\*\*/g, ""));
          cp.innerHTML = `<i class="fa-solid fa-check"></i> Copied`;
          setTimeout(() => (cp.innerHTML = `<i class="fa-regular fa-copy"></i> Copy`), 1600);
        } catch {}
      };
      botMeta.appendChild(cp);
      scrollBottom(false);
    }
  }

  /* ---------- UI Controls ---------- */
  function openPanel() {
    state.open = true;
    panel.hidden = false;
    greet.hidden = true;
    fab.classList.add("is-open");
    fab.setAttribute("aria-expanded", "true");
    try { sessionStorage.setItem(GREET_KEY, "1"); } catch {}
    setTimeout(() => input.focus(), 60);
    scrollBottom(true);
  }

  function closePanel() {
    state.open = false;
    panel.hidden = true;
    fab.classList.remove("is-open");
    fab.setAttribute("aria-expanded", "false");
  }

  function togglePanel() {
    if (state.open) closePanel(); else openPanel();
  }

  function autoResize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 110) + "px";
  }

  fab.addEventListener("click", togglePanel);
  root.querySelector("#broClose").addEventListener("click", closePanel);
  root.querySelector("#broExpand").addEventListener("click", () => panel.classList.toggle("wide"));
  root.querySelector("#broClear").addEventListener("click", () => {
    if (state.streaming && state.abortCtrl) state.abortCtrl.abort();
    state.messages = [];
    state.previousInteractionId = null;
    try { sessionStorage.removeItem(HIST_KEY); } catch {}
    loadHistory();
    renderAll();
    setChips(QUICK_PROMPTS);
    window.FolioForge?.toast?.("Bro AI chat cleared");
  });

  greet.addEventListener("click", (e) => {
    if (e.target.closest("#broGreetX")) {
      greet.hidden = true;
      try { sessionStorage.setItem(GREET_KEY, "1"); } catch {}
      return;
    }
    openPanel();
  });

  root.querySelector("#broChips").addEventListener("click", (e) => {
    const chip = e.target.closest(".bro-chip");
    if (chip) sendMessage(chip.dataset.q);
  });

  root.querySelector("#broForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!state.streaming) sendMessage(input.value);
  });
  sendBtn.addEventListener("click", () => {
    if (state.streaming && state.abortCtrl) state.abortCtrl.abort();
  });

  input.addEventListener("input", () => {
    autoResize();
    countEl.textContent = `${input.value.length}/${MAX_LEN}`;
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!state.streaming) sendMessage(input.value);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key.toLowerCase() === "b") {
      e.preventDefault();
      togglePanel();
    } else if (e.key === "Escape" && state.open) {
      closePanel();
    }
  });

  /* ---------- Voice Input (Web Speech API) ---------- */
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    micBtn.hidden = false;
    let rec = null, listening = false;
    micBtn.addEventListener("click", () => {
      if (listening && rec) { rec.stop(); return; }
      rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      listening = true;
      micBtn.classList.add("listening");
      const base = input.value ? input.value + " " : "";
      rec.onresult = (ev) => {
        const transcript = [...ev.results].map((r) => r[0].transcript).join("");
        input.value = (base + transcript).slice(0, MAX_LEN);
        autoResize();
        countEl.textContent = `${input.value.length}/${MAX_LEN}`;
      };
      rec.onend = () => {
        listening = false;
        micBtn.classList.remove("listening");
      };
      rec.onerror = () => {
        listening = false;
        micBtn.classList.remove("listening");
      };
      try { rec.start(); } catch { listening = false; micBtn.classList.remove("listening"); }
    });
  }

  /* ---------- Public API ---------- */
  window.BroAI = {
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    ask: (prompt) => { openPanel(); sendMessage(prompt); }
  };

  /* ---------- Init ---------- */
  loadHistory();
  renderAll();
  probeBackend();

  // Subtle greeting bubble once per session
  try {
    if (!sessionStorage.getItem(GREET_KEY)) {
      setTimeout(() => {
        if (!state.open) greet.hidden = false;
      }, 2400);
      setTimeout(() => {
        greet.hidden = true;
      }, 14000);
    }
  } catch {}
})();
