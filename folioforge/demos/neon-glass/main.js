(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const D = DATA;
  const tel = D.phone.replace(/\s/g, "");
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

  /* Loader */
  document.body.classList.add("loading");
  const start = performance.now();
  let opened = false;
  const open = () => {
    if (opened) return; opened = true;
    setTimeout(() => {
      $("loader").classList.add("done");
      document.body.classList.remove("loading");
      document.body.classList.add("ready");
    }, Math.max(0, 750 - (performance.now() - start)));
  };
  addEventListener("load", open);
  setTimeout(open, 3500);

  /* Static content */
  document.title = `${D.name} | Portfolio`;
  $("cName").textContent = D.name;
  $("addrLine").textContent = D.address;
  $("foot").textContent = `© ${new Date().getFullYear()} ${D.name}. Learn by building.`;
  $("ghLink").href = D.social.github;
  $("mapLink").href = D.mapLink;
  $("mapFrame").src = `https://www.google.com/maps?q=${encodeURIComponent(D.mapQuery)}&output=embed`;
  $("cMail").href = `mailto:${D.email}`;
  $("cMail").innerHTML = `<i class="fa-solid fa-envelope"></i> ${esc(D.email)}`;
  $("cPhone").href = `tel:${tel}`;
  $("cPhone").innerHTML = `<i class="fa-solid fa-phone"></i> ${esc(D.phone)}`;

  /* Hero name: per-letter reveal */
  let n = 0;
  $("heroName").innerHTML = D.name.split(" ").map((w) =>
    `<span class="w">${[...w].map((ch) => `<span class="ch" style="--i:${n++}" aria-hidden="true">${esc(ch)}</span>`).join("")}</span>`).join(" ");

  /* Marquee */
  const words = ["HTML", "CSS", "JavaScript", "TypeScript", "Python", "C", "Git & GitHub", "Responsive UI", "Problem Solving", "Team Leadership"];
  const row = `<span>${words.join("</span><span>")}</span>`;
  $("track").innerHTML = row + row;

  const socials = [["instagram", "fa-instagram"], ["facebook", "fa-facebook-f"], ["linkedin", "fa-linkedin-in"], ["github", "fa-github"]]
    .map(([k, i]) => `<a href="${esc(D.social[k])}" target="_blank" rel="noopener" aria-label="${k}"><i class="fa-brands ${i}"></i></a>`).join("");
  $("heroSocials").innerHTML = socials;
  $("contactSocials").innerHTML = socials;

  const info = [
    ["fa-user", "Name", D.name], ["fa-cake-candles", "Date of birth", D.dob],
    ["fa-envelope", "Email", D.email, `mailto:${D.email}`], ["fa-phone", "Mobile", D.phone, `tel:${tel}`],
    ["fa-droplet", "Blood group", D.blood], ["fa-house", "Address", D.address]
  ];
  $("infoGrid").innerHTML = info.map(([ic, l, v, h]) =>
    `<div class="card info tiltable"><i class="fa-solid ${ic}"></i><div><small>${l}</small>${h ? `<a href="${esc(h)}">${esc(v)}</a>` : `<p>${esc(v)}</p>`}</div></div>`).join("");

  $("skillGrid").innerHTML = D.skills.map((s) =>
    `<article class="card skill tiltable${s.main ? " main" : ""}"><i class="fa-solid ${s.icon}"></i><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
     <div class="bar"><span data-w="${s.level}"></span></div><span class="pct">${s.level}%</span></article>`).join("");

  $("eduStats").innerHTML = D.stats.map((s) => `<div class="card stat tiltable"><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join("");
  $("timeline").innerHTML = D.education.map((e) =>
    `<div class="t-item"><span class="dot"></span><div class="card"><div class="row"><h3>${esc(e.title)}</h3><small>${esc(e.date)}</small></div>
     <div class="row"><p>${esc(e.sub)}</p><small>${esc(e.place)}</small></div></div></div>`).join("");

  /* Typing effect */
  let r = 0, c = 0, del = false;
  (function type() {
    const word = D.roles[r];
    $("typed").textContent = word.slice(0, c);
    if (!del && c === word.length) { del = true; return setTimeout(type, 1400); }
    if (del && c === 0) { del = false; r = (r + 1) % D.roles.length; }
    c += del ? -1 : 1;
    setTimeout(type, del ? 40 : 90);
  })();

  /* Projects from GitHub */
  let repos = [], filter = "All";
  const draw = (animate) => {
    const list = repos.filter((p) => filter === "All" || p.language === filter);
    $("projGrid").innerHTML = list.length ? list.map((p, k) => `
      <article class="card proj tiltable${animate ? " rv in done pop" : ""}" style="--k:${k}"><div class="row"><h3>${esc(p.name.replace(/[_-]/g, " "))}</h3><small><i class="fa-regular fa-star"></i> ${p.stars}</small></div>
      <p>${esc(p.description || "No description yet.")}</p>
      <div class="row"><span class="tag">${esc(p.language || "Other")}</span>
      <span class="links">${p.homepage ? `<a href="${esc(p.homepage)}" target="_blank" rel="noopener">Website</a>` : ""}
      <a href="https://github.com/${D.github}/${encodeURIComponent(p.name)}" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i> GitHub</a></span></div></article>`).join("")
      : `<p class="muted">No projects in this category yet.</p>`;
    const langs = ["All", ...new Set(repos.map((p) => p.language).filter(Boolean))];
    $("chips").innerHTML = langs.map((l) => `<button class="chip${l === filter ? " on" : ""}" data-l="${esc(l)}">${esc(l)}</button>`).join("");
  };
  $("chips").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) { filter = b.dataset.l; draw(true); } });

  fetch(`https://api.github.com/users/${D.github}/repos?per_page=100&sort=updated`)
    .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
    .then((data) => {
      repos = data.filter((p) => !p.fork).map((p) => ({ name: p.name, description: p.description, language: p.language, stars: p.stargazers_count, homepage: p.homepage }));
      if (!repos.length) throw new Error("empty");
    })
    .catch(() => { repos = D.fallbackProjects; })
    .finally(() => { draw(false); revealNew(); });

  /* Contact form (FormSubmit: the first message sends you a one-time activation email) */
  $("form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, s = $("status");
    const ok = f.name.value.trim() && /^\S+@\S+\.\S+$/.test(f.email.value) && f.message.value.trim();
    s.className = "status";
    if (!ok) { s.textContent = "Please fill in your name, a valid email and a message."; s.classList.add("err"); return; }
    $("send").disabled = true; s.textContent = "Sending...";
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${D.email}`, {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name: f.name.value, email: f.email.value, message: f.message.value, _subject: `Portfolio message from ${f.name.value}`, _honey: f._honey.value })
      });
      if (!res.ok) throw new Error();
      s.textContent = "Message sent. I will reply soon."; s.classList.add("ok"); f.reset();
    } catch {
      s.textContent = "Could not send. Please email me directly."; s.classList.add("err");
    } finally { $("send").disabled = false; }
  });

  /* Pointer effects: card spotlight + 3D tilt, hero tilt, magnetic buttons, cursor glow */
  if (fine) {
    document.addEventListener("pointermove", (e) => {
      const c = e.target.closest && e.target.closest(".card");
      if (!c) return;
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      c.style.setProperty("--mx", x + "px"); c.style.setProperty("--my", y + "px");
      if (c.classList.contains("tiltable") && !calm) {
        c.style.setProperty("--ry", ((x / b.width - .5) * 8).toFixed(2) + "deg");
        c.style.setProperty("--rx", (-(y / b.height - .5) * 8).toFixed(2) + "deg");
      }
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const c = e.target.closest && e.target.closest(".card.tiltable");
      if (c && !c.contains(e.relatedTarget)) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); }
    });

    document.addEventListener("pointermove", (e) => {
      const m = e.target.closest && e.target.closest(".mag");
      document.querySelectorAll(".mag.pulled").forEach((el) => { if (el !== m) { el.style.translate = ""; el.classList.remove("pulled"); } });
      if (!m || calm) return;
      const b = m.getBoundingClientRect();
      m.style.translate = `${(e.clientX - b.left - b.width / 2) * .25}px ${(e.clientY - b.top - b.height / 2) * .35}px`;
      m.classList.add("pulled");
    }, { passive: true });
    document.addEventListener("pointerleave", () => document.querySelectorAll(".mag.pulled").forEach((el) => { el.style.translate = ""; el.classList.remove("pulled"); }));

    const glow = $("glow");
    let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
    document.addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; glow.classList.add("on"); }, { passive: true });
    (function follow() { gx += (tx - gx) * .12; gy += (ty - gy) * .12; glow.style.transform = `translate(${gx}px,${gy}px)`; requestAnimationFrame(follow); })();
  }

  const tilt = $("tilt");
  if (fine && tilt && !calm) {
    tilt.parentElement.addEventListener("pointermove", (e) => {
      const b = tilt.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
      tilt.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 16}deg)`;
    });
    tilt.parentElement.addEventListener("pointerleave", () => { tilt.style.transform = ""; });
  }

  /* Scroll reveal */
  const io = new IntersectionObserver((list) => list.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target;
    el.classList.add("in"); io.unobserve(el);
    if (el.classList.contains("card")) setTimeout(() => el.classList.add("done"), 1100);
  }), { threshold: .12 });
  window.revealNew = () => document.querySelectorAll("section:not(.hero) .eyebrow, section:not(.hero) h2, .sub, .card, .chips, .map, .btn.ghost").forEach((el, i) => {
    if (el.closest(".hero") || el.classList.contains("rv")) return;
    el.classList.add("rv"); el.style.setProperty("--d", (i % 4) * 0.08 + "s"); io.observe(el);
  });
  revealNew();

  /* Counters */
  document.querySelectorAll(".stat strong").forEach((el) => {
    const t = el.textContent, m = t.match(/[\d.]+/); if (!m) return;
    const end = parseFloat(m[0]), dec = (m[0].split(".")[1] || "").length;
    new IntersectionObserver(([en], o) => {
      if (!en.isIntersecting) return; o.disconnect();
      const t0 = performance.now();
      (function tick(now) {
        const k = Math.min((now - t0) / 1600, 1), v = end * (1 - Math.pow(1 - k, 4));
        el.textContent = t.replace(m[0], v.toFixed(dec)); if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }, { threshold: .6 }).observe(el);
  });

  /* Active nav link */
  const links = [...document.querySelectorAll("nav a[href^='#']")];
  const spy = new IntersectionObserver((list) => list.forEach((en) => {
    if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach((sec) => spy.observe(sec));

  /* Scroll progress, sticky nav, menu, skill bars */
  const prog = $("progress");
  addEventListener("scroll", () => {
    prog.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight || 1)})`;
    $("nav").classList.toggle("scrolled", scrollY > 20);
  }, { passive: true });
  $("burger").onclick = () => $("menu").classList.toggle("open");
  $("menu").onclick = () => $("menu").classList.remove("open");
  document.querySelectorAll(".bar span").forEach((el) => {
    new IntersectionObserver(([en], o) => { if (en.isIntersecting) { el.style.width = el.dataset.w + "%"; o.disconnect(); } }, { threshold: .4 }).observe(el);
  });

  /* Particle network background */
  const cv = $("fx");
  if (cv && !calm) {
    const ctx = cv.getContext("2d");
    let W, H, dpr, pts = [], mx = -999, my = -999, run = true;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.round((W * H) / 18000));
      pts = Array.from({ length: count }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: Math.random() * 1.4 + .6 }));
    };
    size(); addEventListener("resize", size);
    addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) frame(); });
    function frame() {
      if (!run) return;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < 22000) { const f = (1 - d2 / 22000) * .6; p.x += dx * f * .02; p.y += dy * f * .02; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fillStyle = "rgba(160,220,255,.7)"; ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j], ax = p.x - q.x, ay = p.y - q.y, dd = ax * ax + ay * ay;
          if (dd < 15000) { ctx.strokeStyle = `rgba(125,200,255,${(1 - dd / 15000) * .22})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
        }
      }
      requestAnimationFrame(frame);
    }
    frame();
  }
})();
