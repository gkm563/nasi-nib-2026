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

let programPdfUrl = "";

document.querySelectorAll("[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.view === "overview" && programPdfUrl) {
      const win = window.open(programPdfUrl, "_blank");
      if (win) win.opener = null;
      else window.location.href = programPdfUrl;
      return;
    }
    showView(btn.dataset.view);
  });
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

// ---- Live programs: automatic Upcoming -> In Progress -> Completed ----
let livePrograms = [];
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
  if (!iso) return "Date to be announced";
  const d = new Date(iso);
  return isNaN(d) ? "Date to be announced" : IST_TIME.format(d);
}

function fmtRange(p) {
  const s = fmtStamp(p.start);
  if (s === "Date to be announced") return s;
  const e = fmtStamp(p.end);
  return e === "Date to be announced" ? `${s} IST` : `${s} – ${e} IST`;
}

function statusOf(p, now) {
  const s = Date.parse(p.start);
  const e = Date.parse(p.end);
  if (!isFinite(s)) return "upcoming";
  if (now < s) return "upcoming";
  if (!isFinite(e) || now < e) return "ongoing";
  return "completed";
}

function liveCard(p, status) {
  const chipClass = status === "ongoing" ? "pill live-pill" : "pill";
  const chipText =
    status === "ongoing" ? "In Progress" : status === "upcoming" ? "Upcoming" : "Completed";
  const title = p.url
    ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.title)}</a>`
    : escapeHtml(p.title);
  return `
    <div class="round-item live-card">
      <span class="${chipClass}">${chipText}</span>
      <h4>${title}</h4>
      <p class="muted live-when">${escapeHtml(fmtRange(p))}</p>
    </div>`;
}

function renderLiveSections() {
  const now = Date.now();
  const groups = { ongoing: [], upcoming: [], completed: [] };
  livePrograms.forEach((p) => groups[statusOf(p, now)].push(p));

  groups.upcoming.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  groups.completed.sort((a, b) => Date.parse(b.end || b.start) - Date.parse(a.end || a.start));

  const emptyText = {
    ongoing: "No session is in progress right now.",
    upcoming: "No upcoming programs.",
    completed: "No completed programs yet."
  };
  ["ongoing", "upcoming", "completed"].forEach((key) => {
    const el = document.getElementById(`live-${key}-list`);
    if (!el) return;
    el.innerHTML = groups[key].length
      ? groups[key].map((p) => liveCard(p, key)).join("")
      : `<p class="admin-note" style="margin:0;">${emptyText[key]}</p>`;
  });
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

    // Program Overview: open the admin-set link directly
    const pdf = data.programPdf || {};
    programPdfUrl = pdf.url || "";
    const pdfBox = document.getElementById("program-pdf-box");
    const pdfEmpty = document.getElementById("program-pdf-empty");
    if (pdf.url) {
      const pdfLink = document.getElementById("program-pdf-link");
      pdfLink.href = pdf.url;
      pdfLink.textContent = pdf.label || "Open Program PDF";
      pdfBox.classList.remove("hidden");
      pdfEmpty.classList.add("hidden");
    } else {
      pdfBox.classList.add("hidden");
      pdfEmpty.classList.remove("hidden");
    }

    // Feedback form (admin-managed label + URL)
    const fb = data.feedbackForm || {};
    const fbLink = document.getElementById("feedback-form-link");
    const fbSoon = document.getElementById("feedback-unavailable");
    if (fb.url) {
      fbLink.href = fb.url;
      fbLink.textContent = fb.label || "Open Feedback Form";
      fbLink.classList.remove("hidden");
      fbSoon.classList.add("hidden");
    } else {
      fbLink.classList.add("hidden");
      fbSoon.classList.remove("hidden");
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
