(() => {
  "use strict";
  const S = SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rich = (v) => esc(v).replace(/\*(.+?)\*/g, '<span class="hl">$1</span>');
  const fill = (v) => String(v).replace("{demos}", S.demos.length).replace("{devs}", S.developers.length);
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const demoUrl = (d) => `${d.folder.replace(/\/$/, "")}/${d.entry || "index.html"}`;
  const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const tel = (S.contact.phone || "").replace(/[^\d+]/g, "");
  const FRAME_W = 1280;

  /* ---------- Static / brand ---------- */
  document.title = `${S.brand} | ${S.tagline}`;
  $$(".js-brand").forEach((e) => (e.textContent = S.brand));
  $$(".js-mark").forEach((e) => (e.textContent = (S.brand[0] || "F").toUpperCase()));
  $("#footTag").textContent = S.tagline + ". Pick a design, we build it.";
  $("#copy").textContent = `© ${new Date().getFullYear()} ${S.brand}. All rights reserved.`;
  $("#heroBadge").textContent = S.hero.badge;
  $("#heroTitle").innerHTML = rich(S.hero.title);
  $("#heroText").textContent = S.hero.text;
  $("#heroStats").innerHTML = S.hero.stats.map((s) => `<div><strong>${esc(fill(s.value))}</strong><span>${esc(s.label)}</span></div>`).join("");

  const socialIcons = { instagram: "fa-instagram", linkedin: "fa-linkedin-in", github: "fa-github", facebook: "fa-facebook-f", youtube: "fa-youtube", twitter: "fa-x-twitter" };
  const socialHtml = Object.entries(S.social || {}).filter(([, v]) => v).map(([k, v]) =>
    `<a href="${esc(v)}" target="_blank" rel="noopener" aria-label="${esc(k)}"><i class="fa-brands ${socialIcons[k] || "fa-link"}"></i></a>`).join("");
  $("#orderSocials").innerHTML = socialHtml;
  $("#footSocials").innerHTML = socialHtml;

  /* ---------- Toast ---------- */
  let toastTimer;
  const toast = (msg) => {
    const t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2600);
  };

  /* ---------- Scaled live-preview frames ---------- */
  const ro = "ResizeObserver" in window ? new ResizeObserver((es) => es.forEach((e) => fit(e.target))) : null;
  const fit = (wrap) => {
    const f = $("iframe", wrap), w = wrap.clientWidth;
    if (f && w) f.style.transform = `scale(${w / FRAME_W})`;
  };
  const lazy = "IntersectionObserver" in window ? new IntersectionObserver((list) => list.forEach((en) => {
    if (!en.isIntersecting) return;
    const f = $("iframe", en.target);
    if (f && !f.src) f.src = f.dataset.src;
    lazy.unobserve(en.target);
  }), { rootMargin: "240px" }) : null;
  const screenHtml = (d) => d.thumb
    ? `<div class="screen"><img src="${esc(d.thumb)}" alt="${esc(d.title)} preview" loading="lazy"></div>`
    : `<div class="screen"><iframe data-src="${esc(demoUrl(d))}" title="${esc(d.title)} preview" tabindex="-1" aria-hidden="true" width="1280" height="800" scrolling="no"></iframe></div>`;
  const mountScreens = (root) => $$(".screen", root).forEach((el) => {
    if (!$("iframe", el)) return;
    fit(el); ro && ro.observe(el);
    if (lazy) lazy.observe(el); else { const f = $("iframe", el); f.src = f.dataset.src; }
  });

  /* ---------- Choose helper (sets the order form) ---------- */
  const fields = { type: "#f_type", plan: "#f_plan", design: "#f_design", dev: "#f_dev" };
  const choose = (key, value, message) => {
    const el = $(fields[key]);
    if (el) { el.value = value; if (el.value !== value) el.value = ""; }
    updatePicked();
    closeModal(true);
    toast(message || "Added to your order");
    setTimeout(() => $("#order").scrollIntoView({ behavior: calm ? "auto" : "smooth" }), 60);
  };

  /* ---------- Hero showcase ---------- */
  const feat = (S.demos.some((d) => d.featured) ? S.demos.filter((d) => d.featured) : S.demos).slice(0, 5);
  if (!feat.length) $("#heroVisual").style.display = "none";
  else {
    const hs = $("#heroScreen"), hf = $("iframe", hs);
    let hi = 0, timer;
    const setHero = (i, first) => {
      hi = i; const d = feat[i];
      $("#heroCap").textContent = d.title;
      $$("button", $("#heroDots")).forEach((b, k) => b.classList.toggle("on", k === i));
      const load = () => { hf.src = demoUrl(d); hf.title = d.title + " preview"; };
      if (first) { load(); hs.classList.remove("swap"); return; }
      hs.classList.add("swap");
      hf.onload = () => hs.classList.remove("swap");
      setTimeout(load, 220); setTimeout(() => hs.classList.remove("swap"), 2500);
    };
    $("#heroDots").innerHTML = feat.map((d, k) => `<button aria-label="Show ${esc(d.title)}"></button>`).join("");
    $("#heroDots").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; setHero($$("button", $("#heroDots")).indexOf(b)); restart(); });
    $("#heroOpen").onclick = () => openModal(S.demos, S.demos.indexOf(feat[hi]));
    const restart = () => { clearInterval(timer); if (!calm && feat.length > 1) timer = setInterval(() => { if (!document.hidden) setHero((hi + 1) % feat.length); }, 7000); };
    ro && ro.observe(hs); hf.addEventListener("load", () => fit(hs)); fit(hs);
    setHero(0, true); restart();
  }

  /* ---------- Types ---------- */
  $("#typeGrid").innerHTML = S.types.map((t, i) => `
    <button class="card type rv" style="--d:${(i % 3) * .08}s" data-t="${esc(t.title)}">
      <span class="ico"><i class="fa-solid ${esc(t.icon)}"></i></span>
      <h3>${esc(t.title)}</h3><p>${esc(t.text)}</p>
      <span class="go">Choose this <i class="fa-solid fa-arrow-right"></i></span>
    </button>`).join("");
  $("#typeGrid").addEventListener("click", (e) => { const b = e.target.closest(".type"); if (b) choose("type", b.dataset.t, "Type selected: " + b.dataset.t); });

  /* ---------- Process ---------- */
  $("#steps").innerHTML = S.process.map((p, i) => `
    <article class="card step rv" style="--d:${i * .08}s"><span class="ico"><i class="fa-solid ${esc(p.icon)}"></i></span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></article>`).join("");

  /* ---------- Helpers for addons (supports string or object) ---------- */
  const addonItems = (S.addons || []).map((a) =>
    typeof a === "string" ? { name: a, price: 0, days: 0, note: "" } : { name: a.name, price: Number(a.price || 0), days: Number(a.days || 0), note: a.note || "" }
  );
  const parsePrice = (p) => {
    if (typeof p?.numericPrice === "number") return p.numericPrice;
    const m = String(p?.price || "").replace(/[^\d]/g, "");
    return m ? Number(m) : 0;
  };
  const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

  /* ---------- Trust Highlights & Tech Stack ---------- */
  const trustGrid = $("#trustGrid");
  if (trustGrid && S.highlights?.length) {
    trustGrid.innerHTML = S.highlights.map((h) => `
      <div class="trust-item">
        <span class="trust-ico"><i class="fa-solid ${esc(h.icon)}"></i></span>
        <div><strong>${esc(h.title)}</strong><p>${esc(h.text)}</p></div>
      </div>`).join("");
  }
  const techTrack = $("#techTrack");
  if (techTrack && S.techStack?.length) {
    techTrack.innerHTML = S.techStack.map((t) =>
      `<span class="tech-pill" title="${esc(t.group)}">${esc(t.name)}</span>`).join("");
  }

  /* ---------- Plans ---------- */
  $("#planGrid").innerHTML = S.plans.map((p, i) => `
    <article class="card plan rv${p.popular ? " pop" : ""}" style="--d:${i * .08}s">
      ${p.popular ? '<span class="flag">Most popular</span>' : ""}
      <h3><i class="fa-solid ${esc(p.icon || "fa-star")}"></i>${esc(p.title)}</h3>
      <p class="desc">${esc(p.text)}</p>
      <div class="price">${esc(p.price)}<small>${esc(p.per || "")}</small></div>
      <ul>${p.features.map((f) => `<li><i class="fa-solid fa-check"></i><span>${esc(f)}</span></li>`).join("")}</ul>
      <div class="plan-btns">
        <button class="btn${p.popular ? "" : " ghost"}" data-p="${esc(p.title)}">Choose ${esc(p.title)}</button>
        <button class="ask-mini" type="button" data-ask-plan="${esc(p.title)}" title="Ask Bro AI about ${esc(p.title)}"><i class="fa-solid fa-wand-magic-sparkles"></i> Ask Bro AI</button>
      </div>
    </article>`).join("");
  $("#planGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]"); if (b) choose("plan", b.dataset.p, b.dataset.p + " package selected");
    const a = e.target.closest("[data-ask-plan]"); if (a) window.BroAI?.ask(`Tell me about the ${a.dataset.askPlan} package — what's included, delivery time, and who is it best for?`);
  });

  /* ---------- Interactive Price & Timeline Estimator ---------- */
  const estState = {
    plan: (S.plans.find((p) => p.popular) || S.plans[0])?.title || "",
    addons: new Set(),
    express: false
  };
  const expressFee = Number(S.pricingMeta?.expressFee || 499);
  const estPlansEl = $("#estPlans"), estAddonsEl = $("#estAddons");
  if (estPlansEl && estAddonsEl) {
    estPlansEl.innerHTML = S.plans.map((p) => `
      <button type="button" class="est-plan-btn" data-ep="${esc(p.title)}" role="radio" aria-checked="${p.title === estState.plan}">
        <strong>${esc(p.title)}</strong><span>${esc(p.price)}</span>
      </button>`).join("");
    estAddonsEl.innerHTML = addonItems.map((a) => `
      <label class="est-addon">
        <input type="checkbox" value="${esc(a.name)}">
        <span class="ea-name">${esc(a.name)}${a.note ? `<small>${esc(a.note)}</small>` : ""}</span>
        <span class="ea-price">${a.price ? "+" + fmtINR(a.price) : "Ask"}</span>
      </label>`).join("");
    $("#estExpressFee").textContent = "+" + fmtINR(expressFee);
    $("#estExpressNote").textContent = S.pricingMeta?.expressNote || "Priority queue for faster turnaround";

    const calcEstimate = () => {
      const planObj = S.plans.find((p) => p.title === estState.plan) || S.plans[0];
      let total = parsePrice(planObj);
      let [minD, maxD] = Array.isArray(planObj?.deliveryDays) ? planObj.deliveryDays : [3, 5];
      const rows = [{ label: `${planObj.title} package`, val: fmtINR(parsePrice(planObj)) }];
      estState.addons.forEach((name) => {
        const item = addonItems.find((a) => a.name === name);
        if (!item) return;
        total += item.price;
        maxD += item.days;
        if (item.days > 1) minD += 1;
        rows.push({ label: item.name, val: item.price ? "+" + fmtINR(item.price) : "Included" });
      });
      if (estState.express) {
        total += expressFee;
        minD = Math.max(1, minD - 2);
        maxD = Math.max(minD, maxD - 2);
        rows.push({ label: "Express delivery", val: "+" + fmtINR(expressFee) });
      }
      return { planObj, total, minD, maxD, rows };
    };

    const renderEst = () => {
      $$(".est-plan-btn", estPlansEl).forEach((b) => {
        const on = b.dataset.ep === estState.plan;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", on);
      });
      const { total, minD, maxD, rows } = calcEstimate();
      $("#estTotal").textContent = fmtINR(total);
      $("#estDays").textContent = minD === maxD ? `${minD} day${minD > 1 ? "s" : ""}` : `${minD}–${maxD} days`;
      $("#estBreakdown").innerHTML = rows.map((r) => `<li><span>${esc(r.label)}</span><strong>${esc(r.val)}</strong></li>`).join("");
    };

    estPlansEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ep]"); if (!b) return;
      estState.plan = b.dataset.ep; renderEst();
    });
    estAddonsEl.addEventListener("change", (e) => {
      const cb = e.target; if (cb.type !== "checkbox") return;
      if (cb.checked) estState.addons.add(cb.value); else estState.addons.delete(cb.value);
      renderEst();
    });
    $("#estExpress").addEventListener("change", (e) => { estState.express = e.target.checked; renderEst(); });
    $("#estReset").addEventListener("click", () => {
      estState.plan = (S.plans.find((p) => p.popular) || S.plans[0])?.title || "";
      estState.addons.clear();
      estState.express = false;
      $$("input[type=checkbox]", estAddonsEl).forEach((c) => (c.checked = false));
      $("#estExpress").checked = false;
      renderEst();
      toast("Estimator reset");
    });
    $("#estApply").addEventListener("click", () => {
      const { total, minD, maxD } = calcEstimate();
      $("#f_plan").value = estState.plan;
      $$("input[name=addon]").forEach((cb) => { cb.checked = estState.addons.has(cb.value); });
      const msgEl = $("#f_message");
      if (estState.express && !/express delivery/i.test(msgEl.value)) {
        msgEl.value = (msgEl.value.trim() ? msgEl.value.trim() + "\n" : "") + "I would like Express Delivery priority.";
      }
      updatePicked();
      saveDraft();
      toast(`Estimate applied (${fmtINR(total)}, ${minD}-${maxD} days)`);
      $("#order").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    });
    $("#estAskBro").addEventListener("click", () => {
      const { total } = calcEstimate();
      const addonsList = [...estState.addons].join(", ") || "no add-ons";
      window.BroAI?.ask(`I estimated ${fmtINR(total)} with the ${estState.plan} plan, ${addonsList}${estState.express ? " and Express Delivery" : ""}. Is this the best value for a student portfolio or should I change anything?`);
    });
    renderEst();
  }

  /* ---------- Developers ---------- */
  const linkIcon = { github: "fa-brands fa-github", linkedin: "fa-brands fa-linkedin-in", instagram: "fa-brands fa-instagram", portfolio: "fa-solid fa-globe", email: "fa-solid fa-envelope" };
  const devLinks = (l = {}) => Object.entries(l).filter(([k, v]) => v && linkIcon[k]).map(([k, v]) => {
    const href = k === "email" ? `mailto:${v}` : v;
    return `<a href="${esc(href)}" ${k === "email" ? "" : 'target="_blank" rel="noopener"'} aria-label="${esc(k)}"><i class="${linkIcon[k]}"></i></a>`;
  }).join("");
  $("#devGrid").innerHTML = S.developers.map((d, i) => `
    <article class="card dev rv" style="--d:${(i % 3) * .08}s">
      <div class="dev-photo">
        ${d.photo ? `<img src="${esc(d.photo)}" alt="Photo of ${esc(d.name)}" loading="lazy" data-name="${esc(d.name)}">` : `<div class="initials">${esc(initials(d.name))}</div>`}
        <span class="avail${d.available === false ? " off" : ""}">${d.available === false ? "Busy" : "Available"}</span>
      </div>
      <div class="dev-body">
        <h3>${esc(d.name)}</h3><span class="role">${esc(d.role)}</span>
        <p class="bio">${esc(d.bio)}</p>
        <div class="tags">${(d.skills || []).map((s) => `<span class="tag">${esc(s)}</span>`).join("")}</div>
        ${d.projects ? `<span class="meta">${esc(d.projects)}+ projects built</span>` : ""}
      </div>
      <div class="dev-foot"><div class="socials">${devLinks(d.links)}</div><div class="dev-cta-row"><button class="ask-mini icon-only" type="button" data-ask-dev="${esc(d.name)}" title="Ask Bro AI about ${esc(d.name)}" aria-label="Ask Bro AI about ${esc(d.name)}"><i class="fa-solid fa-wand-magic-sparkles"></i></button><button class="btn sm" data-d="${esc(d.name)}">Hire ${esc(d.name.split(" ")[0])}</button></div></div>
    </article>`).join("") + (S.joinCard ? `
    <article class="card dev join rv"><span class="ico"><i class="fa-solid fa-user-plus"></i></span><h3>${esc(S.joinCard.title)}</h3><p>${esc(S.joinCard.text)}</p><a href="#order" class="btn ghost sm" data-join>Get in touch</a></article>` : "");
  $("#devGrid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-d]"); if (b) choose("dev", b.dataset.d, "Developer selected: " + b.dataset.d);
    const a = e.target.closest("[data-ask-dev]"); if (a) window.BroAI?.ask(`Tell me about developer ${a.dataset.askDev} — skills, availability, and what kind of portfolio they're great for.`);
    if (e.target.closest("[data-join]")) { $("#f_message").value ||= "I'd like to join your developer team. My work: "; }
  });
  $("#devGrid").addEventListener("error", (e) => {
    const img = e.target; if (img.tagName !== "IMG") return;
    const box = document.createElement("div"); box.className = "initials"; box.textContent = initials(img.dataset.name || "?"); img.replaceWith(box);
  }, true);

  /* ---------- FAQ ---------- */
  $("#faqList").innerHTML = S.faqs.map((f, i) => `
    <details class="rv" style="--d:${i * .05}s"><summary>${esc(f.q)}<i class="fa-solid fa-plus"></i></summary><p>${esc(f.a)}</p></details>`).join("");

  /* ---------- Designs gallery ---------- */
  const PAGE = S.demosPerPage || 6;
  const cats = ["All", ...new Set(S.demos.map((d) => d.category).filter(Boolean))];
  const st = { q: "", cat: "All", n: PAGE, list: [] };
  const compareSet = new Set();
  const grid = $("#demoGrid"), more = $("#moreBtn");
  const card = (d, k) => {
    const idx = S.demos.indexOf(d);
    const inCmp = compareSet.has(idx);
    return `
    <article class="card demo" style="--k:${k}">
      <a class="thumb" href="${esc(demoUrl(d))}" data-open="${idx}" aria-label="Preview ${esc(d.title)}">
        ${d.badge ? `<span class="badge">${esc(d.badge)}</span>` : ""}
        ${screenHtml(d)}
        <span class="view"><i class="fa-regular fa-eye"></i> Live preview</span>
      </a>
      <div class="demo-body">
        <div class="demo-meta-row">
          <span class="cat">${esc(d.category || "Design")}</span>
          <button type="button" class="cmp-toggle${inCmp ? " on" : ""}" data-cmp="${idx}" aria-pressed="${inCmp}">
            <i class="fa-solid ${inCmp ? "fa-check" : "fa-code-compare"}"></i> ${inCmp ? "Comparing" : "Compare"}
          </button>
        </div>
        <h3>${esc(d.title)}</h3><p>${esc(d.description || "")}</p>
        <div class="tags">${(d.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      </div>
      <div class="demo-actions">
        <button class="btn ghost" data-open="${idx}"><i class="fa-regular fa-eye"></i> Preview</button>
        <button class="btn" data-pick="${idx}"><i class="fa-solid fa-check"></i> Choose</button>
      </div>
      <button type="button" class="ask-mini card-ask" data-ask-design="${idx}"><i class="fa-solid fa-wand-magic-sparkles"></i> Ask Bro AI about ${esc(d.title)}</button>
    </article>`;
  };
  const filtered = () => {
    const q = st.q.trim().toLowerCase();
    return S.demos.filter((d) => (st.cat === "All" || d.category === st.cat) &&
      (!q || [d.title, d.description, d.category, ...(d.tags || [])].join(" ").toLowerCase().includes(q)));
  };
  let drawn = 0;
  const draw = (reset) => {
    if (reset) { grid.innerHTML = ""; drawn = 0; st.n = PAGE; st.list = filtered(); }
    const slice = st.list.slice(drawn, st.n);
    if (!st.list.length) grid.innerHTML = `<div class="empty"><i class="fa-regular fa-face-frown"></i> No designs match your search. Try another word or choose "All".</div>`;
    else {
      const tmp = document.createElement("div");
      tmp.innerHTML = slice.map((d, i) => card(d, i)).join("");
      const nodes = [...tmp.children]; nodes.forEach((n) => grid.appendChild(n)); nodes.forEach(mountScreens);
      drawn += slice.length;
    }
    more.hidden = drawn >= st.list.length;
    $("#demoCount").textContent = st.list.length ? `Showing ${Math.min(drawn, st.list.length)} of ${st.list.length} design${st.list.length > 1 ? "s" : ""}` : "";
  };
  $("#chips").innerHTML = cats.map((c) => `<button class="chip${c === st.cat ? " on" : ""}" data-c="${esc(c)}" aria-pressed="${c === st.cat}">${esc(c)}</button>`).join("");
  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    st.cat = b.dataset.c; $$(".chip").forEach((c) => { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); }); draw(true);
  });
  let searchT; $("#search").addEventListener("input", (e) => { clearTimeout(searchT); searchT = setTimeout(() => { st.q = e.target.value; draw(true); }, 150); });
  more.addEventListener("click", () => { st.n += PAGE; draw(false); });
  grid.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]"), p = e.target.closest("[data-pick]"), c = e.target.closest("[data-cmp]"), a = e.target.closest("[data-ask-design]");
    if (o) { e.preventDefault(); openModal(st.list.length ? st.list : S.demos, (st.list.length ? st.list : S.demos).indexOf(S.demos[+o.dataset.open])); }
    else if (p) { const d = S.demos[+p.dataset.pick]; choose("design", d.title, "Design selected: " + d.title); }
    else if (c) { toggleCompare(+c.dataset.cmp); }
    else if (a) { const d = S.demos[+a.dataset.askDesign]; window.BroAI?.ask(`Give me a quick breakdown of the "${d.title}" design — style, best for, and which package pairs best with it.`); }
  });
  draw(true);

  /* ---------- Side-by-Side Design Comparator ---------- */
  const cmpDock = $("#cmpDock"), cmpDockItems = $("#cmpDockItems"), cmpCount = $("#cmpCount");
  const cmpModal = $("#cmpModal"), cmpBody = $("#cmpBody");
  function syncCmpUI() {
    const items = [...compareSet].map((i) => S.demos[i]).filter(Boolean);
    cmpCount.textContent = items.length;
    cmpDock.hidden = items.length === 0;
    document.body.classList.toggle("has-cmp", items.length > 0);
    cmpDockItems.innerHTML = items.map((d) => `<span class="cmp-chip">${esc(d.title)} <button type="button" data-un-cmp="${S.demos.indexOf(d)}" aria-label="Remove ${esc(d.title)}"><i class="fa-solid fa-xmark"></i></button></span>`).join("");
    $$("[data-cmp]", grid).forEach((btn) => {
      const on = compareSet.has(+btn.dataset.cmp);
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on);
      btn.innerHTML = `<i class="fa-solid ${on ? "fa-check" : "fa-code-compare"}"></i> ${on ? "Comparing" : "Compare"}`;
    });
  }
  function toggleCompare(idx) {
    if (compareSet.has(idx)) compareSet.delete(idx);
    else {
      if (compareSet.size >= 3) { toast("You can compare up to 3 designs at a time"); return; }
      compareSet.add(idx);
    }
    syncCmpUI();
  }
  function openComparator() {
    const items = [...compareSet].map((i) => S.demos[i]).filter(Boolean);
    if (!items.length) return;
    cmpBody.innerHTML = `<div class="cmp-grid cols-${items.length}">` + items.map((d) => {
      const idx = S.demos.indexOf(d);
      return `<div class="cmp-col">
        <div class="cmp-preview">${screenHtml(d)}</div>
        <span class="cat">${esc(d.category || "Design")}</span>
        <h3>${esc(d.title)}</h3>
        <p class="muted">${esc(d.description || "")}</p>
        <div class="cmp-row"><small>Best for</small><span>${esc(d.bestFor || "Students & developers")}</span></div>
        <div class="cmp-row"><small>Style tags</small><div class="tags">${(d.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div></div>
        <div class="demo-actions">
          <button class="btn ghost sm" type="button" data-cmp-prev="${idx}"><i class="fa-regular fa-eye"></i> Live</button>
          <button class="btn sm" type="button" data-cmp-pick="${idx}"><i class="fa-solid fa-check"></i> Choose</button>
        </div>
      </div>`;
    }).join("") + `</div>`;
    cmpModal.hidden = false;
    document.documentElement.classList.add("lock");
    mountScreens(cmpBody);
  }
  function closeComparator() {
    cmpModal.hidden = true;
    document.documentElement.classList.remove("lock");
  }
  cmpDockItems?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-un-cmp]"); if (b) { compareSet.delete(+b.dataset.unCmp); syncCmpUI(); }
  });
  $("#cmpClear")?.addEventListener("click", () => { compareSet.clear(); syncCmpUI(); });
  $("#cmpOpen")?.addEventListener("click", openComparator);
  $("#cmpClose")?.addEventListener("click", closeComparator);
  $("[data-cmp-close]")?.addEventListener("click", closeComparator);
  $("#cmpAskBro")?.addEventListener("click", () => {
    const names = [...compareSet].map((i) => S.demos[i]?.title).filter(Boolean).join(" vs ");
    closeComparator();
    window.BroAI?.ask(`Compare these FolioForge designs side by side and help me pick the right one: ${names}`);
  });
  cmpBody?.addEventListener("click", (e) => {
    const pr = e.target.closest("[data-cmp-prev]"), pk = e.target.closest("[data-cmp-pick]");
    if (pr) { closeComparator(); openModal(S.demos, +pr.dataset.cmpPrev); }
    if (pk) { closeComparator(); const d = S.demos[+pk.dataset.cmpPick]; choose("design", d.title, "Design selected: " + d.title); }
  });

  /* ---------- Modal preview ---------- */
  const modal = $("#modal"), mFrame = $("#mFrame"), mStage = $("#mStage"), mLoad = $("#mLoad");
  let mList = [], mi = 0, lastFocus = null;
  const showModal = () => {
    const d = mList[mi]; if (!d) return;
    $("#mTitle").textContent = d.title; $("#mCat").textContent = d.category || "Design";
    $("#mOpen").href = demoUrl(d);
    mLoad.classList.add("on"); mFrame.onload = () => mLoad.classList.remove("on");
    mFrame.src = demoUrl(d); mFrame.title = d.title + " live preview";
    $("#mPrev").hidden = $("#mNext").hidden = mList.length < 2;
  };
  function openModal(list, index) {
    mList = list; mi = Math.max(0, index); lastFocus = document.activeElement;
    modal.hidden = false; document.documentElement.classList.add("lock");
    setDevice("desktop"); showModal(); $("#mClose").focus();
  }
  function closeModal(silent) {
    if (modal.hidden) return;
    modal.hidden = true; document.documentElement.classList.remove("lock"); mFrame.src = "about:blank";
    if (!silent && lastFocus) lastFocus.focus();
  }
  const setDevice = (dev) => { mStage.dataset.dev = dev; $$(".m-devices button").forEach((b) => b.classList.toggle("on", b.dataset.dev === dev)); };
  const step = (n) => { mi = (mi + n + mList.length) % mList.length; showModal(); };
  $(".m-devices").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setDevice(b.dataset.dev); });
  $("#mPrev").onclick = () => step(-1); $("#mNext").onclick = () => step(1); $("#mClose").onclick = () => closeModal();
  $(".m-back").onclick = () => closeModal();
  $("#mChoose").onclick = () => { const d = mList[mi]; choose("design", d.title, "Design selected: " + d.title); };
  document.addEventListener("keydown", (e) => {
    if (modal.hidden) return;
    if (e.key === "Escape") closeModal();
    else if (e.key === "ArrowRight" && mList.length > 1 && !e.target.closest("iframe")) step(1);
    else if (e.key === "ArrowLeft" && mList.length > 1 && !e.target.closest("iframe")) step(-1);
    else if (e.key === "Tab") {
      const f = $$("button:not([hidden]),a[href]:not([hidden])", $(".m-box")).filter((x) => x.offsetParent !== null);
      if (!f.length) return; const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* ---------- Order form ---------- */
  const opts = (sel, placeholder, items) => { $(sel).innerHTML = `<option value="">${esc(placeholder)}</option>` + items.map((i) => `<option value="${esc(i.v)}">${esc(i.l)}</option>`).join(""); };
  opts("#f_type", "Not sure yet", S.types.map((t) => ({ v: t.title, l: t.title })));
  opts("#f_plan", "Choose a package", S.plans.map((p) => ({ v: p.title, l: `${p.title} - ${p.price}` })));
  opts("#f_design", "Not sure, suggest one for me", [...S.demos.map((d) => ({ v: d.title, l: d.title })), { v: "Fully custom design", l: "Fully custom design" }]);
  opts("#f_dev", "Any available developer", S.developers.map((d) => ({ v: d.name, l: d.name + (d.available === false ? " (busy)" : "") })));
  $("#addons").innerHTML = addonItems.map((a) => `<label><input type="checkbox" name="addon" value="${esc(a.name)}"> ${esc(a.name)}${a.price ? ` <span class="addon-p">+${fmtINR(a.price)}</span>` : ""}</label>`).join("");

  const pickedMeta = [["type", "fa-layer-group", "Portfolio type", "#f_type"], ["plan", "fa-tags", "Package", "#f_plan"], ["design", "fa-palette", "Design", "#f_design"], ["dev", "fa-user-gear", "Developer", "#f_dev"]];
  const EXPRESS_LINE_RE = /^[ \t]*I would like Express Delivery priority\.?[ \t]*$/gim;
  const fmtDate = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return iso;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${Number(m[3])} ${months[Number(m[2]) - 1] || m[2]} ${m[1]}`;
  };
  const getOrderCalc = () => {
    const v = (id) => ($(id)?.value || "").trim();
    const chosenPlan = S.plans.find((p) => p.title === v("#f_plan")) || null;
    const checkedAddons = $$("input[name=addon]:checked").map((i) => addonItems.find((a) => a.name === i.value)).filter(Boolean);
    const hasExpress = EXPRESS_LINE_RE.test(v("#f_message"));
    EXPRESS_LINE_RE.lastIndex = 0;
    const total = (chosenPlan ? parsePrice(chosenPlan) : 0)
      + checkedAddons.reduce((acc, a) => acc + a.price, 0)
      + (hasExpress ? expressFee : 0);
    let deliveryText = "";
    if (chosenPlan) {
      let [minD, maxD] = Array.isArray(chosenPlan.deliveryDays) ? chosenPlan.deliveryDays : [3, 5];
      checkedAddons.forEach((a) => {
        maxD += a.days;
        if (a.days > 1) minD += 1;
      });
      if (hasExpress) {
        minD = Math.max(1, minD - 2);
        maxD = Math.max(minD, maxD - 2);
      }
      deliveryText = minD === maxD ? `${minD} day${minD > 1 ? "s" : ""}` : `${minD}–${maxD} days`;
    }
    return { chosenPlan, checkedAddons, hasExpress, total, deliveryText };
  };
  function updatePicked() {
    const rows = pickedMeta.map(([, ic, label, sel]) => ({ ic, label, v: $(sel).value })).filter((r) => r.v);
    const { checkedAddons, hasExpress, total, deliveryText } = getOrderCalc();
    const extrasRow = checkedAddons.length ? `<li><i class="fa-solid fa-plus"></i><div><small>Extras (${checkedAddons.length})</small>${esc(checkedAddons.map((a) => a.name).join(", "))}</div></li>` : "";
    const expressRow = hasExpress ? `<li><i class="fa-solid fa-bolt"></i><div><small>Priority</small>Express Delivery (+${fmtINR(expressFee)})</div></li>` : "";
    const totalRow = total > 0 ? `<li class="picked-total"><i class="fa-solid fa-indian-rupee-sign"></i><div><small>Estimated total${deliveryText ? ` (${esc(deliveryText)})` : ""}</small><strong>${fmtINR(total)}</strong></div></li>` : "";
    $("#picked").innerHTML = (rows.length || checkedAddons.length || hasExpress)
      ? rows.map((r) => `<li><i class="fa-solid ${r.ic}"></i><div><small>${esc(r.label)}</small>${esc(r.v)}</div></li>`).join("") + extrasRow + expressRow + totalRow
      : `<li class="none"><i class="fa-regular fa-hand-pointer"></i><span>Nothing selected yet. Pick a type, package, design or developer above, or use the form.</span></li>`;
    updateWa();
  }
  pickedMeta.forEach(([, , , sel]) => $(sel).addEventListener("change", updatePicked));

  const reach = [];
  if (S.contact.email) reach.push(`<li><a href="mailto:${esc(S.contact.email)}"><i class="fa-solid fa-envelope"></i><span>${esc(S.contact.email)}</span></a></li>`);
  if (S.contact.phone) reach.push(`<li><a href="tel:${esc(tel)}"><i class="fa-solid fa-phone"></i><span>${esc(S.contact.phone)}</span></a></li>`);
  if (S.contact.whatsapp) reach.push(`<li><a id="reachWa" href="https://wa.me/${esc(S.contact.whatsapp)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i><span>Chat on WhatsApp</span></a></li>`);
  if (S.contact.location) reach.push(`<li><span><i class="fa-solid fa-location-dot"></i>${esc(S.contact.location)}</span></li>`);
  if (S.contact.hours) reach.push(`<li><span><i class="fa-regular fa-clock"></i>${esc(S.contact.hours)}</span></li>`);
  $("#reach").innerHTML = reach.join("");

  const form = $("#form"), status = $("#status"), wa = $("#waBtn"), reachWa = $("#reachWa");
  const summary = () => {
    const v = (id) => $(id).value.trim();
    const extras = $$("input[name=addon]:checked", form).map((i) => i.value).join(", ");
    return [["Name", v("#f_name")], ["Email", v("#f_email")], ["Phone", v("#f_phone")], ["College", v("#f_college")], ["Type", v("#f_type")], ["Package", v("#f_plan")],
      ["Design", v("#f_design")], ["Developer", v("#f_dev")], ["Extras", extras], ["Deadline", v("#f_deadline")], ["About", v("#f_message")]].filter(([, x]) => x);
  };
  const buildWhatsAppMessage = (paymentInfo = null) => {
    const v = (id) => ($(id)?.value || "").trim();
    const name = v("#f_name");
    const email = v("#f_email");
    const phone = v("#f_phone");
    const college = v("#f_college");
    const type = v("#f_type");
    const design = v("#f_design");
    const dev = v("#f_dev");
    const deadline = v("#f_deadline");
    const brief = v("#f_message").replace(EXPRESS_LINE_RE, "").replace(/\n{3,}/g, "\n\n").trim();
    const { chosenPlan, checkedAddons, hasExpress, total, deliveryText } = getOrderCalc();

    const clientLines = [
      name && `• Name: ${name}`,
      email && `• Email: ${email}`,
      phone && `• Phone: ${phone}`,
      college && `• College / Course: ${college}`
    ].filter(Boolean);

    const reqLines = [
      type && `• Portfolio Type: ${type}`,
      chosenPlan && `• Package: *${chosenPlan.title}* (${fmtINR(parsePrice(chosenPlan))})`,
      design && `• Design: *${design}*`,
      dev && `• Preferred Developer: ${dev}`
    ].filter(Boolean);

    if (checkedAddons.length) {
      reqLines.push(`• Add-ons:`);
      checkedAddons.forEach((a) => {
        reqLines.push(`  - ${a.name}${a.price ? ` (+${fmtINR(a.price)})` : " (Quote needed)"}`);
      });
    }
    if (hasExpress) reqLines.push(`• Express Delivery: Yes (+${fmtINR(expressFee)})`);
    if (deadline) reqLines.push(`• Target Deadline: ${fmtDate(deadline)}`);

    const hasDetails = clientLines.length || reqLines.length || brief;
    if (!hasDetails && !paymentInfo) {
      return [
        `Hello *${S.brand}* Team,`,
        ``,
        `I am interested in getting a portfolio website built and would like to discuss my requirements and available options.`,
        ``,
        `Could you please share how we can get started?`,
        ``,
        `Thank you!`
      ].join("\n");
    }

    const blocks = [`Hello *${S.brand}* Team,`, ``];

    if (paymentInfo) {
      blocks.push(
        `I have completed the UPI payment for my portfolio website order. Please verify the payment details below:`,
        ``,
        `*Order Reference:* \`${paymentInfo.ref}\``,
        `*UTR / Ref No.:* *${paymentInfo.utr}*`,
        ``,
        `*Payment Details*`,
        `• Amount Paid: *${fmtINR(paymentInfo.amountPaid)}*`
      );
      if (total > 0) {
        blocks.push(`• Expected Total: ${fmtINR(total)}${Number(paymentInfo.amountPaid) !== total ? " _(mismatch — please review)_" : ""}`);
      }
      if (paymentInfo.app) blocks.push(`• UPI App: ${paymentInfo.app}`);
      if (paymentInfo.date) blocks.push(`• Payment Date: ${fmtDate(paymentInfo.date)}`);
      if (paymentInfo.payer) blocks.push(`• Payer / Sender UPI: ${paymentInfo.payer}`);
      blocks.push(`• Screenshot: _Will be attached in this chat._`);
    } else {
      blocks.push(
        name
          ? `I would like to place an order for a portfolio website. Please find my selected requirements below:`
          : `I would like to inquire about a portfolio website. Please find my selected requirements below:`
      );
    }

    if (clientLines.length) {
      blocks.push(``, `*Client Details*`, ...clientLines);
    }
    if (reqLines.length) {
      blocks.push(``, `*Project Requirements*`, ...reqLines);
    }
    if (total > 0 || deliveryText) {
      const estLines = [`*Estimate Summary*`];
      if (total > 0) {
        const label = chosenPlan ? "Estimated Total" : "Add-ons Subtotal";
        estLines.push(`• ${label}: *${fmtINR(total)}*${chosenPlan ? " _(one-time)_" : " _(base package not yet selected)_"}`);
      }
      if (deliveryText) estLines.push(`• Est. Delivery: *${deliveryText}* _(subject to details & revisions)_`);
      blocks.push(``, ...estLines);
    }
    if (brief) {
      blocks.push(``, `*Project Brief*`, brief);
    }

    if (paymentInfo) {
      blocks.push(
        ``,
        `Please verify my UTR number and confirm once my project is queued to begin.`,
        ``,
        name ? `Best regards,\n*${name}*` : `Thank you!`
      );
    } else {
      blocks.push(
        ``,
        `Please confirm availability, final quote, and the next steps to get started.`,
        ``,
        name ? `Best regards,\n*${name}*` : `Thank you, and I look forward to hearing from you.`
      );
    }
    return blocks.join("\n");
  };
  const getWaUrl = (paymentInfo = null) => `https://wa.me/${S.contact.whatsapp}?text=${encodeURIComponent(buildWhatsAppMessage(paymentInfo))}`;
  function updateWa() {
    if (!S.contact.whatsapp) return;
    const href = getWaUrl();
    wa.href = href;
    wa.hidden = false;
    if (reachWa) reachWa.href = href;
  }
  /* ---------- Draft auto-save & Copy summary ---------- */
  const DRAFT_KEY = "ff-order-draft-v1";
  const draftNote = $("#draftNote");
  const draftFields = ["#f_name", "#f_email", "#f_phone", "#f_college", "#f_type", "#f_plan", "#f_design", "#f_dev", "#f_deadline", "#f_message"];
  const saveDraft = () => {
    const data = {};
    let hasAny = false;
    draftFields.forEach((sel) => { const v = $(sel)?.value || ""; data[sel] = v; if (v.trim()) hasAny = true; });
    data.addons = $$("input[name=addon]:checked", form).map((i) => i.value);
    if (data.addons.length) hasAny = true;
    store.set(DRAFT_KEY, hasAny ? JSON.stringify(data) : "");
    if (draftNote) draftNote.hidden = !hasAny;
  };
  const loadDraft = () => {
    const raw = store.get(DRAFT_KEY); if (!raw) return;
    try {
      const data = JSON.parse(raw);
      draftFields.forEach((sel) => { if (data[sel] && $(sel)) $(sel).value = data[sel]; });
      if (Array.isArray(data.addons)) {
        const set = new Set(data.addons);
        $$("input[name=addon]", form).forEach((cb) => { cb.checked = set.has(cb.value); });
      }
      if (draftNote) draftNote.hidden = false;
    } catch {}
  };
  $("#clearDraft")?.addEventListener("click", () => {
    form.reset(); store.set(DRAFT_KEY, ""); if (draftNote) draftNote.hidden = true; updatePicked(); toast("Draft cleared");
  });
  $("#copyOrder")?.addEventListener("click", async () => {
    const text = buildWhatsAppMessage();
    try {
      await navigator.clipboard.writeText(text);
      toast("Order summary copied!");
    } catch {
      toast("Select & copy manually — clipboard unavailable");
    }
  });
  form.addEventListener("input", () => { updatePicked(); saveDraft(); });
  form.addEventListener("change", () => { updatePicked(); saveDraft(); });
  loadDraft();

  /* ---------- UPI QR Payment Checkout Modal ---------- */
  const payModal = $("#payModal"), payForm = $("#payForm"), payStatus = $("#payStatus");
  const payCheckoutView = $("#payCheckoutView"), payDoneView = $("#payDoneView");
  const payQrImg = $("#payQrImg"), payQrDownload = $("#payQrDownload"), payQrFrame = $("#payQrFrame");
  const payQrInvert = $("#payQrInvert"), payUpiRow = $("#payUpiRow"), payUpiId = $("#payUpiId");
  const payQrLock = $("#payQrLock"), payUpiDeepLink = $("#payUpiDeepLink"), payGalleryTip = $("#payGalleryTip");
  const payStepPay = $("#payStepPay"), payStepDone = $("#payStepDone");
  const pUtr = $("#p_utr"), pAmount = $("#p_amount"), pApp = $("#p_app"), pPayer = $("#p_payer"), pDate = $("#p_date"), pConfirm = $("#p_confirm");
  const utrStatus = $("#utrStatus"), payAmtWarn = $("#payAmtWarn"), payConfirmAmt = $("#payConfirmAmt");

  const payCfg = S.payment || {};
  if (payCfg.qrImage && payQrImg) {
    payQrImg.src = payCfg.qrImage;
    if (payQrDownload) payQrDownload.href = payCfg.qrImage;
  }
  if ($("#payPayee")) $("#payPayee").textContent = payCfg.payeeName || S.brand;
  if ($("#payNote")) $("#payNote").textContent = payCfg.note || "Scan & pay with any UPI app, then enter your 12-digit UTR number to send your payment proof on WhatsApp.";
  if (payCfg.upiId && payUpiRow && payUpiId) {
    payUpiId.textContent = payCfg.upiId;
    payUpiRow.hidden = false;
  }

  // Build NPCI-compliant UPI deep link with %20 spaces (never "+" from URLSearchParams)
  const buildUpiUri = (amount, ref) => {
    const upi = String(payCfg.upiId || "").trim();
    if (!upi) return "";
    const payee = String(payCfg.payeeName || S.brand).replace(/\s+/g, " ").trim();
    const note = `${S.brand} ${ref}`.replace(/[^A-Za-z0-9 -]/g, "").trim().slice(0, 50);
    const params = [
      `pa=${upi}`,
      `pn=${encodeURIComponent(payee)}`
    ];
    if (Number.isFinite(amount) && amount > 0) {
      params.push(`am=${Number(amount).toFixed(2)}`);
    }
    params.push(`cu=INR`);
    if (note) params.push(`tn=${encodeURIComponent(note)}`);
    return `upi://pay?${params.join("&")}`;
  };

  const renderDynamicQr = (amount, ref) => {
    const upiUri = buildUpiUri(amount, ref);
    let generated = false;
    if (payUpiDeepLink) {
      payUpiDeepLink.href = upiUri || "#";
      payUpiDeepLink.hidden = !upiUri;
    }
    if (upiUri && window.QRCodeGen && typeof window.QRCodeGen.toDataURL === "function" && payQrImg) {
      try {
        const dataUrl = window.QRCodeGen.toDataURL(upiUri, {
          ecLevel: "M",
          moduleSize: 10,
          margin: 4,
          darkColor: "#000000",
          lightColor: "#ffffff"
        });
        payQrImg.src = dataUrl;
        payQrImg.alt = `Dynamic UPI QR code for ${fmtINR(amount)} (${ref})`;
        if (payQrDownload) {
          payQrDownload.href = dataUrl;
          payQrDownload.download = `${S.brand}-Pay-${Math.round(amount)}-${ref}.png`;
        }
        payQrFrame?.classList.remove("dark");
        if (payQrInvert) {
          payQrInvert.hidden = false;
          payQrInvert.setAttribute("aria-pressed", "false");
          payQrInvert.innerHTML = `<i class="fa-solid fa-circle-half-stroke"></i> Dark QR`;
        }
        generated = true;
      } catch {
        generated = false;
      }
    }
    if (!generated && payCfg.qrImage && payQrImg) {
      payQrImg.src = payCfg.qrImage;
      payQrImg.alt = `${S.brand} UPI payment QR code`;
      if (payQrDownload) {
        payQrDownload.href = payCfg.qrImage;
        payQrDownload.download = `${S.brand}-Payment-QR.png`;
      }
      // Uploaded static fallback image has dark background with white modules
      payQrFrame?.classList.remove("dark");
      if (payQrInvert) payQrInvert.hidden = true;
    }
    if (payQrLock) {
      payQrLock.innerHTML = generated && amount > 0
        ? `<i class="fa-solid fa-lock"></i> Auto-set: ${esc(fmtINR(amount))}`
        : `<i class="fa-solid fa-qrcode"></i> UPI QR`;
    }
    if (payGalleryTip) payGalleryTip.hidden = !(amount > 2000);
  };

  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const makeOrderRef = () => "FF-" + Math.floor(100000 + Math.random() * 900000);
  const normalizeUtr = (raw) => String(raw || "").replace(/[\s-]+/g, "").toUpperCase();
  const TRIVIAL_UTRS = new Set(["1234567890", "0123456789", "123456789012", "012345678901", "987654321098", "9876543210"]);
  const isValidUtr = (u) => /^[A-Z0-9]{10,22}$/.test(u) && !/^([A-Z0-9])\1+$/.test(u) && !TRIVIAL_UTRS.has(u);

  let currentOrderRef = makeOrderRef();
  let lastPaymentSubmitted = null;
  let lastPaymentMessage = "";
  let payLastFocus = null;

  const paintUtrBadge = () => {
    if (!utrStatus || !pUtr) return;
    const u = normalizeUtr(pUtr.value);
    utrStatus.className = "pf-count";
    if (!u) { utrStatus.textContent = ""; return; }
    if (/^\d{12}$/.test(u) && isValidUtr(u)) {
      utrStatus.textContent = "12/12 digits ✓";
      utrStatus.classList.add("ok");
    } else if (isValidUtr(u)) {
      utrStatus.textContent = `${u.length} chars (accepted)`;
      utrStatus.classList.add("warn");
    } else {
      utrStatus.textContent = `${u.length} chars (enter 12-digit UTR)`;
      utrStatus.classList.add("warn");
    }
  };

  const paintAmtWarn = () => {
    if (!payAmtWarn || !pAmount) return;
    const { total } = getOrderCalc();
    const entered = Number(pAmount.value);
    payAmtWarn.hidden = !entered || entered === total;
    if (payConfirmAmt) payConfirmAmt.textContent = fmtINR(entered > 0 ? entered : total);
  };

  const setPayStep = (step) => {
    if (!payStepPay || !payStepDone) return;
    if (step === "done") {
      payStepPay.className = "done";
      payStepPay.innerHTML = `<i class="fa-solid fa-check"></i> Pay &amp; UTR`;
      payStepDone.className = "on";
    } else {
      payStepPay.className = "on";
      payStepPay.textContent = "2. Pay & UTR";
      payStepDone.className = "";
    }
  };

  function openPaymentModal() {
    if (!payModal) return;
    const { chosenPlan, checkedAddons, hasExpress, total, deliveryText } = getOrderCalc();
    $("#payRefLabel").textContent = `Order Ref: ${currentOrderRef}`;
    $("#payAmount").textContent = fmtINR(total);
    if ($("#payDelivery")) {
      $("#payDelivery").hidden = !deliveryText;
      $("#payDeliveryVal").textContent = deliveryText;
    }
    const rows = [];
    if (chosenPlan) rows.push({ l: `${chosenPlan.title} package`, v: fmtINR(parsePrice(chosenPlan)) });
    checkedAddons.forEach((a) => rows.push({ l: a.name, v: a.price ? "+" + fmtINR(a.price) : "Quote" }));
    if (hasExpress) rows.push({ l: "Express delivery", v: "+" + fmtINR(expressFee) });
    $("#payBreakdown").innerHTML = rows.map((r) => `<li><span>${esc(r.l)}</span><strong>${esc(r.v)}</strong></li>`).join("");

    pAmount.value = String(total);
    renderDynamicQr(total, currentOrderRef);
    if (!pDate.value) pDate.value = todayIso();
    payStatus.className = "status pay-status";
    payStatus.textContent = "";
    [pUtr, pAmount, pApp].forEach((el) => el?.classList.remove("bad"));
    pConfirm?.closest(".pay-check")?.classList.remove("bad");
    paintUtrBadge();
    paintAmtWarn();

    payCheckoutView.hidden = false;
    payDoneView.hidden = true;
    setPayStep("pay");
    payLastFocus = document.activeElement;
    payModal.hidden = false;
    document.documentElement.classList.add("lock");
    payModal.querySelector(".pay-body")?.scrollTo?.(0, 0);
    $("#payClose")?.focus();
  }

  function closePaymentModal() {
    if (!payModal || payModal.hidden) return;
    payModal.hidden = true;
    document.documentElement.classList.remove("lock");
    if (payLastFocus && typeof payLastFocus.focus === "function") payLastFocus.focus();
  }

  payQrInvert?.addEventListener("click", () => {
    const isDark = payQrFrame.classList.toggle("dark");
    payQrInvert.setAttribute("aria-pressed", String(isDark));
    payQrInvert.innerHTML = `<i class="fa-solid fa-circle-half-stroke"></i> ${isDark ? "Light QR" : "Dark QR"}`;
  });
  $("#payUpiCopy")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(payCfg.upiId);
      toast("UPI ID copied!");
    } catch {
      toast("Copy failed — select UPI ID manually");
    }
  });
  pUtr?.addEventListener("input", () => {
    const cleaned = normalizeUtr(pUtr.value);
    if (pUtr.value !== cleaned) pUtr.value = cleaned;
    pUtr.classList.remove("bad");
    paintUtrBadge();
  });
  pAmount?.addEventListener("input", () => { pAmount.classList.remove("bad"); paintAmtWarn(); });
  pApp?.addEventListener("change", () => pApp.classList.remove("bad"));
  pConfirm?.addEventListener("change", () => pConfirm.closest(".pay-check")?.classList.remove("bad"));
  $("#payClose")?.addEventListener("click", closePaymentModal);
  $("#payBack")?.addEventListener("click", closePaymentModal);
  $("[data-pay-close]")?.addEventListener("click", closePaymentModal);

  payForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    payStatus.className = "status pay-status";
    [pUtr, pAmount, pApp].forEach((el) => el?.classList.remove("bad"));
    pConfirm?.closest(".pay-check")?.classList.remove("bad");

    const utr = normalizeUtr(pUtr.value);
    const amountPaid = Math.round(Number(pAmount.value));
    const app = pApp.value.trim();
    const payer = pPayer.value.trim();
    const date = pDate.value || todayIso();

    if (!isValidUtr(utr)) {
      pUtr.classList.add("bad");
      pUtr.focus();
      payStatus.textContent = "Please enter a valid UTR / UPI Reference Number (12 digits shown on your payment receipt).";
      payStatus.classList.add("err");
      return;
    }
    if (!Number.isFinite(amountPaid) || amountPaid < 1) {
      pAmount.classList.add("bad");
      pAmount.focus();
      payStatus.textContent = "Please enter the valid amount you paid (in ₹).";
      payStatus.classList.add("err");
      return;
    }
    if (!app) {
      pApp.classList.add("bad");
      pApp.focus();
      payStatus.textContent = "Please select the UPI app used for the payment.";
      payStatus.classList.add("err");
      return;
    }
    if (!pConfirm.checked) {
      pConfirm.closest(".pay-check")?.classList.add("bad");
      pConfirm.focus();
      payStatus.textContent = "Please confirm that you completed the payment and verified your UTR number.";
      payStatus.classList.add("err");
      return;
    }

    const paymentInfo = { ref: currentOrderRef, utr, amountPaid, app, payer, date };
    lastPaymentSubmitted = paymentInfo;
    lastPaymentMessage = buildWhatsAppMessage(paymentInfo);
    const waUrl = S.contact.whatsapp ? `https://wa.me/${S.contact.whatsapp}?text=${encodeURIComponent(lastPaymentMessage)}` : "";

    // Open WhatsApp synchronously in the user gesture so popup blockers allow it
    if (waUrl) {
      window.open(waUrl, "_blank", "noopener");
    }

    // Show confirmation & receipt view
    $("#rcRef").textContent = paymentInfo.ref;
    $("#rcAmt").textContent = fmtINR(paymentInfo.amountPaid);
    $("#rcUtr").textContent = paymentInfo.utr;
    const rcOpenWa = $("#rcOpenWa");
    if (rcOpenWa) {
      rcOpenWa.href = waUrl || "#";
      rcOpenWa.hidden = !waUrl;
    }
    const backupNote = $("#payBackupNote");
    if (backupNote) backupNote.textContent = "Saving a backup copy of your order via email...";
    payCheckoutView.hidden = true;
    payDoneView.hidden = false;
    setPayStep("done");

    // Non-blocking FormSubmit backup email so owner also has a record of the UTR & order
    if (S.contact.email && typeof fetch === "function") {
      const { total } = getOrderCalc();
      const body = Object.fromEntries(summary());
      body["Order Reference"] = paymentInfo.ref;
      body["UTR / Ref No"] = paymentInfo.utr;
      body["Amount Paid (INR)"] = String(paymentInfo.amountPaid);
      body["Expected Total (INR)"] = String(total);
      body["UPI App"] = paymentInfo.app;
      body["Payment Date"] = fmtDate(paymentInfo.date);
      if (paymentInfo.payer) body["Payer / Sender UPI"] = paymentInfo.payer;
      body._subject = `Payment Submitted [UTR: ${paymentInfo.utr}] - Order ${paymentInfo.ref}`;
      body._template = "table";
      body._honey = $("#f_honey").value;
      fetch(`https://formsubmit.co/ajax/${S.contact.email}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
      }).then((res) => {
        if (backupNote) backupNote.textContent = res.ok
          ? "Backup email sent. Remember to press Send in WhatsApp too!"
          : "WhatsApp is your primary confirmation — please make sure to press Send and attach your screenshot.";
      }).catch(() => {
        if (backupNote) backupNote.textContent = "Please make sure to press Send in WhatsApp and attach your payment screenshot.";
      });
    } else if (backupNote) {
      backupNote.textContent = "";
    }
  });

  $("#rcCopyUtr")?.addEventListener("click", async () => {
    if (!lastPaymentSubmitted) return;
    try { await navigator.clipboard.writeText(lastPaymentSubmitted.utr); toast("UTR number copied!"); }
    catch { toast("Select & copy manually — clipboard unavailable"); }
  });
  $("#rcCopyMsg")?.addEventListener("click", async () => {
    if (!lastPaymentMessage) return;
    try { await navigator.clipboard.writeText(lastPaymentMessage); toast("Full payment message copied!"); }
    catch { toast("Select & copy manually — clipboard unavailable"); }
  });
  $("#rcFinish")?.addEventListener("click", () => {
    if (lastPaymentSubmitted) {
      status.textContent = `Order ${lastPaymentSubmitted.ref} prepared (UTR: ${lastPaymentSubmitted.utr}). Make sure you pressed Send and attached your screenshot on WhatsApp for verification.`;
      status.className = "status ok";
    }
    form.reset();
    payForm.reset();
    pDate.value = todayIso();
    store.set(DRAFT_KEY, "");
    if (draftNote) draftNote.hidden = true;
    currentOrderRef = makeOrderRef();
    lastPaymentSubmitted = null;
    updatePicked();
    closePaymentModal();
    toast("Thank you! Awaiting WhatsApp confirmation.");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#f_name"), email = $("#f_email"), plan = $("#f_plan"), msg = $("#f_message");
    [name, email, plan, msg].forEach((x) => x.classList.remove("bad"));
    const bad = [
      name.value.trim() ? null : name,
      /^\S+@\S+\.\S+$/.test(email.value) ? null : email,
      plan.value.trim() ? null : plan,
      msg.value.trim() ? null : msg
    ].filter(Boolean);
    status.className = "status";
    if (bad.length) {
      bad.forEach((x) => x.classList.add("bad"));
      bad[0].focus();
      status.textContent = "Please fill in your name, a valid email, a package, and a short message before proceeding to payment.";
      status.classList.add("err");
      return;
    }
    openPaymentModal();
  });
  updatePicked();

  /* ---------- Theme, nav, scroll ---------- */
  const themeBtn = $("#themeBtn");
  const paintTheme = () => { const light = document.documentElement.dataset.theme === "light"; themeBtn.innerHTML = `<i class="fa-solid ${light ? "fa-moon" : "fa-sun"}"></i>`; $('meta[name="theme-color"]').content = light ? "#f7f5f0" : "#0a0c10"; };
  themeBtn.onclick = () => { const n = document.documentElement.dataset.theme === "light" ? "dark" : "light"; document.documentElement.dataset.theme = n; store.set("ff-theme", n); paintTheme(); };
  paintTheme();

  const menu = $("#menu"), burger = $("#burger");
  const setMenu = (open) => { menu.classList.toggle("open", open); burger.setAttribute("aria-expanded", open); burger.innerHTML = `<i class="fa-solid ${open ? "fa-xmark" : "fa-bars"}"></i>`; };
  burger.onclick = () => setMenu(!menu.classList.contains("open"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".nav")) setMenu(false); });

  const prog = $("#progress"), nav = $("#nav");
  const onScroll = () => {
    prog.style.transform = `scaleX(${scrollY / ((document.documentElement.scrollHeight - innerHeight) || 1)})`;
    nav.classList.toggle("scrolled", scrollY > 20);
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  const links = $$("nav#menu a[href^='#']");
  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver((list) => list.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id && !a.classList.contains("menu-cta")));
    }), { rootMargin: "-40% 0px -55% 0px" });
    $$("main section[id]").forEach((s) => spy.observe(s));
    const io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
    $$(".rv").forEach((el) => io.observe(el));
  } else $$(".rv").forEach((el) => el.classList.add("in"));

  /* ---------- Hero & Navbar quick launchers for Bro AI ---------- */
  $("#heroAskBro")?.addEventListener("click", () => window.BroAI?.open());
  $("#broNavBtn")?.addEventListener("click", () => window.BroAI?.toggle());

  /* ---------- Command Palette (Ctrl+K / Cmd+K) ---------- */
  const cmdModal = $("#cmdModal"), cmdInput = $("#cmdInput"), cmdList = $("#cmdList");
  let cmdActive = 0, cmdItems = [];
  const baseCommands = () => [
    { icon: "fa-wand-magic-sparkles", label: "Open Bro AI Assistant", sub: "Chat live about FolioForge", group: "AI", run: () => window.BroAI?.open() },
    { icon: "fa-calculator", label: "Price & Delivery Estimator", sub: "Calculate your exact cost", group: "Jump", run: () => $("#estimator")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-palette", label: "Browse Designs", sub: `${S.demos.length} live demos`, group: "Jump", run: () => $("#designs")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-tags", label: "Pricing Packages", sub: "Starter, Pro & Premium", group: "Jump", run: () => $("#pricing")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-users", label: "Meet the Developers", sub: `${S.developers.length} student builders`, group: "Jump", run: () => $("#team")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-circle-question", label: "FAQ", sub: "Common questions answered", group: "Jump", run: () => $("#faq")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-paper-plane", label: "Go to Order Form", sub: "Submit your portfolio brief", group: "Jump", run: () => $("#order")?.scrollIntoView({ behavior: calm ? "auto" : "smooth" }) },
    { icon: "fa-circle-half-stroke", label: "Toggle Dark / Light Theme", sub: "Switch visual appearance", group: "Action", run: () => themeBtn.click() },
    ...S.demos.map((d, i) => ({ icon: "fa-desktop", label: `Preview: ${d.title}`, sub: d.category + " • " + (d.tags || []).slice(0, 2).join(", "), group: "Design", run: () => openModal(S.demos, i) })),
    ...S.plans.map((p) => ({ icon: p.icon || "fa-star", label: `Choose Plan: ${p.title}`, sub: `${p.price} ${p.per || ""}`, group: "Package", run: () => choose("plan", p.title, `${p.title} package selected`) })),
    ...S.developers.map((d) => ({ icon: "fa-user-gear", label: `Developer: ${d.name}`, sub: `${d.role} • ${d.available === false ? "Busy" : "Available"}`, group: "Team", run: () => choose("dev", d.name, `Developer selected: ${d.name}`) }))
  ];
  function renderCmd() {
    const q = (cmdInput?.value || "").trim().toLowerCase();
    cmdItems = baseCommands().filter((c) => !q || `${c.label} ${c.sub} ${c.group}`.toLowerCase().includes(q));
    if (q) {
      cmdItems.unshift({
        icon: "fa-wand-magic-sparkles",
        label: `Ask Bro AI: "${cmdInput.value.trim()}"`,
        sub: "Get an instant real-time answer",
        group: "Bro AI",
        run: () => window.BroAI?.ask(cmdInput.value.trim())
      });
    }
    cmdActive = Math.min(cmdActive, Math.max(0, cmdItems.length - 1));
    cmdList.innerHTML = cmdItems.length
      ? cmdItems.map((c, idx) => `
        <li class="cmd-item${idx === cmdActive ? " on" : ""}" role="option" aria-selected="${idx === cmdActive}" data-cmd-idx="${idx}">
          <span class="cmd-ico"><i class="fa-solid ${esc(c.icon)}"></i></span>
          <div><strong>${esc(c.label)}</strong><small>${esc(c.sub)}</small></div>
          <span class="cmd-grp">${esc(c.group)}</span>
        </li>`).join("")
      : `<li class="cmd-empty">No matching commands.</li>`;
  }
  function openCmd() {
    if (!cmdModal) return;
    cmdModal.hidden = false; cmdInput.value = ""; cmdActive = 0; renderCmd();
    setTimeout(() => cmdInput.focus(), 20);
  }
  function closeCmd() { if (cmdModal) cmdModal.hidden = true; }
  $("#cmdBtn")?.addEventListener("click", openCmd);
  $("[data-cmd-close]")?.addEventListener("click", closeCmd);
  cmdInput?.addEventListener("input", () => { cmdActive = 0; renderCmd(); });
  cmdList?.addEventListener("click", (e) => {
    const li = e.target.closest("[data-cmd-idx]"); if (!li) return;
    const item = cmdItems[+li.dataset.cmdIdx]; closeCmd(); item?.run();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdModal.hidden) openCmd(); else closeCmd();
      return;
    }
    if (payModal && !payModal.hidden && e.key === "Escape") { closePaymentModal(); return; }
    if (!cmpModal.hidden && e.key === "Escape") { closeComparator(); return; }
    if (cmdModal.hidden) return;
    if (e.key === "Escape") closeCmd();
    else if (e.key === "ArrowDown") { e.preventDefault(); cmdActive = (cmdActive + 1) % Math.max(1, cmdItems.length); renderCmd(); cmdList.children[cmdActive]?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "ArrowUp") { e.preventDefault(); cmdActive = (cmdActive - 1 + Math.max(1, cmdItems.length)) % Math.max(1, cmdItems.length); renderCmd(); cmdList.children[cmdActive]?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter" && cmdItems[cmdActive]) { e.preventDefault(); const item = cmdItems[cmdActive]; closeCmd(); item.run(); }
  });

  /* ---------- Public bridge for Bro AI interactive actions ---------- */
  window.FolioForge = {
    choose,
    toast,
    openPreviewByTitle: (title) => {
      const idx = S.demos.findIndex((d) => d.title.toLowerCase() === String(title).toLowerCase());
      if (idx >= 0) openModal(S.demos, idx);
    },
    jumpTo: (id) => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    },
    openWhatsApp: () => {
      if (S.contact.whatsapp) window.open(getWaUrl(), "_blank", "noopener");
    },
    openCmd,
    openComparator
  };
})();
