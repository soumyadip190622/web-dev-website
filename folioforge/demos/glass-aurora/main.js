(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const D = DATA;
  const tel = D.phone.replace(/\s/g, "");

  /* Static content */
  document.title = `${D.name} | Portfolio`;
  $("heroName").textContent = D.name;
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
    `<div class="card info"><i class="fa-solid ${ic}"></i><div><small>${l}</small>${h ? `<a href="${esc(h)}">${esc(v)}</a>` : `<p>${esc(v)}</p>`}</div></div>`).join("");

  $("skillGrid").innerHTML = D.skills.map((s) =>
    `<article class="card skill${s.main ? " main" : ""}"><i class="fa-solid ${s.icon}"></i><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>
     <div class="bar"><span data-w="${s.level}"></span></div></article>`).join("");

  $("eduStats").innerHTML = D.stats.map((s) => `<div class="card stat"><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join("");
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
  const draw = () => {
    const list = repos.filter((p) => filter === "All" || p.language === filter);
    $("projGrid").innerHTML = list.length ? list.map((p) => `
      <article class="card proj"><div class="row"><h3>${esc(p.name.replace(/[_-]/g, " "))}</h3><small><i class="fa-regular fa-star"></i> ${p.stars}</small></div>
      <p>${esc(p.description || "No description yet.")}</p>
      <div class="row"><span class="tag">${esc(p.language || "Other")}</span>
      <span class="links">${p.homepage ? `<a href="${esc(p.homepage)}" target="_blank" rel="noopener">Website</a>` : ""}
      <a href="https://github.com/${D.github}/${encodeURIComponent(p.name)}" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i> GitHub</a></span></div></article>`).join("")
      : `<p class="muted">No projects in this category yet.</p>`;
    const langs = ["All", ...new Set(repos.map((p) => p.language).filter(Boolean))];
    $("chips").innerHTML = langs.map((l) => `<button class="chip${l === filter ? " on" : ""}" data-l="${esc(l)}">${esc(l)}</button>`).join("");
  };
  $("chips").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b) { filter = b.dataset.l; draw(); } });

  fetch(`https://api.github.com/users/${D.github}/repos?per_page=100&sort=updated`)
    .then((res) => { if (!res.ok) throw new Error(res.status); return res.json(); })
    .then((data) => {
      repos = data.filter((p) => !p.fork).map((p) => ({ name: p.name, description: p.description, language: p.language, stars: p.stargazers_count, homepage: p.homepage }));
      if (!repos.length) throw new Error("empty");
    })
    .catch(() => { repos = D.fallbackProjects; })
    .finally(() => { draw(); revealNew(); });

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

  /* Glass effects: spotlight, tilt, reveal, counters, progress, active link */
  const fine = matchMedia("(hover:hover)").matches;
  if (fine) document.addEventListener("pointermove", (e) => {
    const c = e.target.closest && e.target.closest(".card");
    if (c) { const b = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - b.left + "px"); c.style.setProperty("--my", e.clientY - b.top + "px"); }
  }, { passive: true });

  const tilt = $("tilt");
  if (fine && tilt) {
    tilt.parentElement.addEventListener("pointermove", (e) => {
      const b = tilt.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
      tilt.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
    });
    tilt.parentElement.addEventListener("pointerleave", () => { tilt.style.transform = ""; });
  }

  const io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: .12 });
  window.revealNew = () => document.querySelectorAll("section:not(.hero) h2, .sub, .card, .chips, .map, .btn.ghost").forEach((el, i) => {
    if (el.closest(".hero") || el.classList.contains("rv")) return;
    el.classList.add("rv"); el.style.setProperty("--d", (i % 4) * 0.07 + "s"); io.observe(el);
  });
  revealNew();

  document.querySelectorAll(".stat strong").forEach((el) => {
    const t = el.textContent, m = t.match(/[\d.]+/); if (!m) return;
    const end = parseFloat(m[0]), dec = (m[0].split(".")[1] || "").length;
    new IntersectionObserver(([en], o) => {
      if (!en.isIntersecting) return; o.disconnect();
      const t0 = performance.now();
      (function tick(n) {
        const k = Math.min((n - t0) / 1400, 1), v = end * (1 - Math.pow(1 - k, 3));
        el.textContent = t.replace(m[0], v.toFixed(dec)); if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }, { threshold: .6 }).observe(el);
  });

  const links = [...document.querySelectorAll("nav a[href^='#']")];
  const spy = new IntersectionObserver((list) => list.forEach((en) => {
    if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("main section[id]").forEach((sec) => spy.observe(sec));

  const prog = $("progress");
  addEventListener("scroll", () => { prog.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight || 1)})`; }, { passive: true });

  /* Menu, sticky nav, skill bars */
  $("burger").onclick = () => $("menu").classList.toggle("open");
  $("menu").onclick = () => $("menu").classList.remove("open");
  addEventListener("scroll", () => $("nav").classList.toggle("scrolled", scrollY > 20), { passive: true });
  document.querySelectorAll(".bar span").forEach((el) => {
    new IntersectionObserver(([en], o) => { if (en.isIntersecting) { el.style.width = el.dataset.w + "%"; o.disconnect(); } }, { threshold: .4 }).observe(el);
  });
})();
