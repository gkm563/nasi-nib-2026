const landingScreen = document.getElementById("landing-screen");
const views = {
  overview: document.getElementById("view-overview"),
  live: document.getElementById("view-live"),
  feedback: document.getElementById("view-feedback")
};

function showView(viewName) {
  const isDetail = Boolean(views[viewName]);
  landingScreen.classList.toggle("hidden", isDetail);
  Object.entries(views).forEach(([key, el]) => {
    el.classList.toggle("hidden", key !== viewName);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => showView(btn.dataset.view));
});

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => showView(null));
});

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Program Overview sub-tabs
document.querySelectorAll(".ov-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".ov-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".ov-pane").forEach((pane) => {
      pane.classList.toggle("hidden", pane.id !== `ov-${btn.dataset.ov}`);
    });
  });
});

// ---- Live programs: automatic Upcoming -> Live -> Completed ----
let livePrograms = [];
let liveManualTitle = null;
let liveTimerStarted = false;

const IST_TIME = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kolkata"
});

function fmtStamp(iso) {
  if (!iso) return "Time TBA";
  const d = new Date(iso);
  return isNaN(d) ? "Time TBA" : IST_TIME.format(d);
}

function fmtRange(p) {
  const s = fmtStamp(p.start);
  const e = fmtStamp(p.end);
  return e === "Time TBA" ? `${s} IST` : `${s} – ${e} IST`;
}

function statusOf(p, now) {
  const s = Date.parse(p.start);
  const e = Date.parse(p.end);
  if (!isFinite(s)) return "upcoming";
  if (now < s) return "upcoming";
  if (!isFinite(e) || now < e) return "ongoing";
  return "completed";
}

function renderStreamPlayer() {
  const box = document.getElementById("stream-box");
  if (!box) return;
  const now = Date.now();
  const ongoing = livePrograms.filter((p) => statusOf(p, now) === "ongoing");
  const pick =
    ongoing.find((p) => p.title === liveManualTitle && p.embed) ||
    ongoing.find((p) => p.embed);

  if (pick) {
    if (box.dataset.src !== pick.embed) {
      box.dataset.src = pick.embed;
      box.innerHTML = `<iframe src="${escapeHtml(pick.embed)}" title="${escapeHtml(pick.title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    }
    return;
  }

  box.dataset.src = "";
  const next = livePrograms
    .filter((p) => statusOf(p, now) === "upcoming")
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  box.innerHTML = `
    <div class="stream-empty">
      <div class="play-badge">▶</div>
      <h3>No Session Live Right Now</h3>
      <p class="muted">The stream appears here automatically when a program goes live.</p>
      ${next ? `<p class="muted" style="margin:8px 0 0;">Next up: <strong>${escapeHtml(next.title)}</strong> · ${escapeHtml(fmtStamp(next.start))} IST</p>` : ""}
    </div>`;
}

function liveCard(p, idx, status) {
  const badge =
    status === "ongoing"
      ? '<span class="pill live-pill">● Live now</span>'
      : status === "upcoming"
      ? '<span class="pill">Upcoming</span>'
      : '<span class="pill">Completed</span>';
  const actions = [];
  if (status === "ongoing") {
    if (p.embed) {
      actions.push(`<button type="button" class="secondary-btn" data-watch="${idx}">Watch here</button>`);
    }
    if (p.url) {
      actions.push(`<a class="secondary-btn" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Open stream ↗</a>`);
    }
  } else if (status === "completed" && p.url) {
    actions.push(`<a class="secondary-btn" href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">Open recording ↗</a>`);
  }
  return `
    <div class="round-item live-card">
      ${badge}
      <h4>${escapeHtml(p.title)}</h4>
      ${p.speaker ? `<p class="muted" style="margin:0 0 4px;">${escapeHtml(p.speaker)}</p>` : ""}
      <p class="muted" style="margin:0 0 8px;">${escapeHtml(fmtRange(p))}</p>
      ${actions.length ? `<div class="row-actions">${actions.join("")}</div>` : ""}
    </div>`;
}

function renderLiveSections() {
  const now = Date.now();
  const groups = { ongoing: [], upcoming: [], completed: [] };
  livePrograms.forEach((p, idx) => groups[statusOf(p, now)].push({ p, idx }));

  const emptyText = {
    ongoing: "No session is live right now.",
    upcoming: "No upcoming programs.",
    completed: "No completed programs yet."
  };
  ["ongoing", "upcoming", "completed"].forEach((key) => {
    const el = document.getElementById(`live-${key}-list`);
    if (!el) return;
    el.innerHTML = groups[key].length
      ? groups[key].map(({ p, idx }) => liveCard(p, idx, key)).join("")
      : `<p class="admin-note" style="margin:0;">${emptyText[key]}</p>`;
  });

  document.querySelectorAll("[data-watch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = livePrograms[Number(btn.dataset.watch)];
      if (!p || !p.embed) return;
      liveManualTitle = p.title;
      renderStreamPlayer();
      document.getElementById("stream-box").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  renderStreamPlayer();
}

// Load event data from backend
async function loadEventData() {
  try {
    const res = await fetch("/api/public/event");
    if (!res.ok) return;
    const data = await res.json();

    if (data.title) document.getElementById("site-title").textContent = data.title;
    if (data.statusPill) document.getElementById("status-pill-text").textContent = data.statusPill;
    if (data.crestLogo) document.getElementById("crest-logo").src = data.crestLogo;
    if (data.crestBanner) document.getElementById("crest-banner").src = data.crestBanner;
    if (data.dialogueBanner) document.getElementById("dialogue-banner").src = data.dialogueBanner;
    if (data.dialogueTitle) document.getElementById("dialogue-title").textContent = data.dialogueTitle;
    if (data.dialogueSubtitle) document.getElementById("dialogue-subtitle").textContent = data.dialogueSubtitle;
    if (data.dateVenue) document.getElementById("date-venue").textContent = data.dateVenue;
    if (data.premise) document.getElementById("premise-quote").textContent = `“${data.premise}”`;

    // Program PDF (admin-managed link)
    const pdf = data.programPdf || {};
    if (pdf.url) {
      const pdfLink = document.getElementById("program-pdf-link");
      pdfLink.href = pdf.url;
      pdfLink.textContent = pdf.label || "Open Program PDF";
      document.getElementById("program-pdf-box").classList.remove("hidden");
    }

    // Feedback Google Form (admin-managed link)
    const fb = data.feedbackForm || {};
    if (fb.note) document.getElementById("feedback-note").textContent = fb.note;
    const fbLink = document.getElementById("feedback-form-link");
    const fbSoon = document.getElementById("feedback-unavailable");
    if (fb.url) {
      fbLink.href = fb.url;
      fbLink.classList.remove("hidden");
      fbSoon.classList.add("hidden");
    } else {
      fbLink.classList.add("hidden");
      fbSoon.classList.remove("hidden");
    }

    if (Array.isArray(data.leadership)) {
      document.getElementById("leadership-list").innerHTML = data.leadership
        .map((l) => `<div><strong>${escapeHtml(l.role)}:</strong> ${escapeHtml(l.name)} <span class="muted">(${escapeHtml(l.detail)})</span></div>`)
        .join("");
    }

    if (Array.isArray(data.panelists)) {
      document.getElementById("panelists-list").innerHTML = data.panelists
        .map((p) => `<li><strong>${escapeHtml(p)}</strong></li>`)
        .join("");
    }

    if (Array.isArray(data.schedule)) {
      document.getElementById("schedule-body").innerHTML = data.schedule
        .map((s) => `<tr><td>${s.sno}</td><td>${escapeHtml(s.flow)}</td><td>${escapeHtml(s.time)}</td><td>${escapeHtml(s.lead)}</td></tr>`)
        .join("");

      const activeStep = Number(data.live?.activeStep || 1);
      document.getElementById("live-tracker").innerHTML = data.schedule
        .map((s) => `<li class="${s.sno === activeStep ? "active" : ""}"><strong>${s.sno}. ${escapeHtml(s.flow)}</strong><small>${escapeHtml(s.time)} · ${escapeHtml(s.lead)}</small></li>`)
        .join("");
    }

    if (Array.isArray(data.rounds)) {
      document.getElementById("rounds-grid").innerHTML = data.rounds
        .map((r) => `<article class="round-item"><span>${escapeHtml(r.tag)}</span><h4>${escapeHtml(r.title)}</h4><p>${escapeHtml(r.prompt)}</p></article>`)
        .join("");
    }

    if (Array.isArray(data.threeDayProgram)) {
      document.getElementById("three-day-list").innerHTML = data.threeDayProgram
        .map((day) => `
          <div class="sub-box">
            <h3>${escapeHtml(day.day)}</h3>
            <p class="muted" style="margin:0 0 12px;font-size:0.86rem;">Venue: ${escapeHtml(day.venue)}</p>
            <div class="stack-list">
              ${day.items.map((it) => `
                <div class="round-item">
                  <span>${escapeHtml(it.time)}</span>
                  <h4>${escapeHtml(it.title)}</h4>
                  ${it.detail ? `<p>${escapeHtml(it.detail)}</p>` : ""}
                </div>
              `).join("")}
            </div>
          </div>
        `).join("");
    }

    const renderBioCards = (arr, targetId) => {
      if (!Array.isArray(arr)) return;
      document.getElementById(targetId).innerHTML = arr
        .map((sp) => `
          <article class="round-item">
            <span>${escapeHtml(sp.affiliation)}</span>
            <h4>${escapeHtml(sp.name)}</h4>
            <p style="color:var(--muted);margin-bottom:6px;"><strong>Talk:</strong> ${escapeHtml(sp.talk)}</p>
            <p>${escapeHtml(sp.bio)}</p>
          </article>
        `).join("");
    };
    renderBioCards(data.invitedSpeakers, "speakers-grid");
    renderBioCards(data.innovationFellows, "fellows-grid");

    if (Array.isArray(data.youngScientists)) {
      document.getElementById("ys-list").innerHTML = data.youngScientists
        .map((y, i) => `
          <div class="round-item">
            <span>#${i + 1} · ${escapeHtml(y.inst)}</span>
            <h4>${escapeHtml(y.name)}</h4>
            <p>${escapeHtml(y.talk)}</p>
          </div>
        `).join("");
    }

    if (Array.isArray(data.documents) && data.documents.length > 0) {
      document.getElementById("docs-box").classList.remove("hidden");
      document.getElementById("docs-list").innerHTML = data.documents
        .map((d) => `<li><a href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(d.title)}</a></li>`)
        .join("");
    }

    if (data.live?.status) {
      document.getElementById("live-status-badge").textContent = data.live.status;
    }

    livePrograms = Array.isArray(data.livePrograms)
      ? data.livePrograms.filter((p) => p && p.title)
      : [];
    renderLiveSections();
    if (!liveTimerStarted) {
      liveTimerStarted = true;
      setInterval(renderLiveSections, 20000);
    }

    // ---- Editable landing content ----
    const homeOptions = Array.isArray(data.homeOptions) ? data.homeOptions : [];
    document.querySelectorAll(".option-btn").forEach((btn) => {
      const opt = homeOptions[Number(btn.dataset.idx)];
      if (!opt) return;
      const iconEl = btn.querySelector(".option-icon");
      const titleEl = btn.querySelector(".option-text strong");
      const descEl = btn.querySelector(".option-text small");
      if (iconEl && opt.icon) iconEl.textContent = opt.icon;
      if (titleEl && opt.title) titleEl.textContent = opt.title;
      if (descEl && opt.desc) descEl.textContent = opt.desc;
    });

    const announcement = data.announcement || {};
    if (announcement.enabled && announcement.text) {
      document.getElementById("announcement-text").textContent = announcement.text;
      if (announcement.linkUrl) {
        const link = document.getElementById("announcement-link");
        link.href = announcement.linkUrl;
        link.textContent = announcement.linkLabel || "Learn more →";
        link.classList.remove("hidden");
      }
      document.getElementById("announcement-bar").classList.remove("hidden");
    }

    const renderLinkRow = (targetId, links) => {
      const el = document.getElementById(targetId);
      if (!el) return;
      const valid = (Array.isArray(links) ? links : []).filter(
        (l) => l && l.url && l.label
      );
      if (valid.length === 0) {
        el.classList.add("hidden");
        el.innerHTML = "";
        return;
      }
      el.innerHTML = valid
        .map(
          (l) =>
            `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`
        )
        .join("");
      el.classList.remove("hidden");
    };

    renderLinkRow("quick-links", data.quickLinks);
    renderLinkRow("footer-links", data.navLinks);
    renderLinkRow("footer-social", data.socialLinks);

    if (data.footerNote) {
      document.getElementById("footer-note-text").textContent = data.footerNote;
    }

    const contact = data.contact || {};
    const contactBits = [];
    if (contact.address) contactBits.push(escapeHtml(contact.address));
    if (contact.email) {
      contactBits.push(
        `<a href="mailto:${escapeHtml(contact.email)}">${escapeHtml(contact.email)}</a>`
      );
    }
    if (contact.phone) contactBits.push(escapeHtml(contact.phone));
    const contactEl = document.getElementById("footer-contact");
    if (contactBits.length > 0) {
      contactEl.innerHTML = contactBits.join(" · ");
      contactEl.classList.remove("hidden");
    }
  } catch (err) {
    console.error("Failed to load event data:", err);
  }
}

loadEventData();

// Audience Q&A Submit
const qaForm = document.getElementById("qa-form");
const qaStatus = document.getElementById("qa-status");
qaForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  qaStatus.classList.add("hidden");
  qaStatus.classList.remove("error");

  const payload = {
    name: document.getElementById("qa-name").value.trim(),
    target: document.getElementById("qa-target").value,
    question: document.getElementById("qa-question").value.trim()
  };

  try {
    const res = await fetch("/api/public/qa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Could not submit question.");
    qaForm.reset();
    qaStatus.textContent = "Question submitted to the conference desk!";
    qaStatus.classList.remove("hidden");
  } catch (err) {
    qaStatus.textContent = err.message;
    qaStatus.classList.add("error");
    qaStatus.classList.remove("hidden");
  }
});

// Theme toggle (light / dark) — always starts dark; choice is per visit
const themeToggle = document.getElementById("theme-toggle");
if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const root = document.documentElement;
    if (root.getAttribute("data-theme") === "light") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", "light");
    }
  });
}
