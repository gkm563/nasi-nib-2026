const TESTIMONIAL_QUESTIONS = {
  speaker: {
    title: "NASI Annual Session — Speaker Testimonial",
    questions: [
      "How would you describe your experience participating in the 96th Annual Session of NASI?",
      "What made the scientific discussions or interactions at this event particularly meaningful to you?",
      "How important are platforms like NASI's Annual Session in bringing together scientists from different disciplines and institutions?",
      "What role do you think NASI can play in connecting scientific research with India's wider societal and developmental priorities?",
      "What message would you like to share with young researchers and students who are aspiring to contribute to Indian science?"
    ]
  },
  participant: {
    title: "NASI Annual Session — Participant Testimonial",
    questions: [
      "Could you briefly introduce yourself and tell us what brought you to the NASI Annual Session?",
      "Which session, discussion or interaction did you find most valuable?",
      "What is one idea or learning from the event that you will carry forward in your research or professional journey?",
      "Did the event help you connect with scientists, discover new research areas or explore collaboration opportunities?",
      "How would you describe the value of attending a scientific gathering like NASI's Annual Session?",
      "Would you recommend NASI's scientific programmes to other students or researchers? Why?"
    ]
  },
  young_scientist: {
    title: "NASI Young Scientist — Testimonial Interview",
    questions: [
      "Could you briefly introduce yourself, your institution and your research area?",
      "What scientific question or problem are you trying to address through your research?",
      "What inspired you to work on this particular research problem?",
      "What is the most interesting or promising aspect of your research that you would like people to understand?",
      "What has been the biggest challenge in your research journey so far, and what has it taught you?",
      "What does being selected to present at the NASI Young Scientist Talks mean to you?",
      "How do you see your research contributing to science, society or India's future scientific priorities?",
      "What opportunities do platforms like NASI create for young researchers to interact with senior scientists and the wider scientific community?",
      "What advice would you give to students and early-career researchers who are beginning their own research journey?"
    ]
  }
};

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

    const setStreamView = (embedUrl, extUrl) => {
      const box = document.getElementById("stream-box");
      if (embedUrl) {
        box.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" title="NASI Live Conference" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      } else {
        box.innerHTML = `
          <div class="stream-empty">
            <div class="play-badge">▶</div>
            <h3>Watch Live on NASI YouTube</h3>
            <p class="muted">Click below to open this session's official livestream.</p>
            ${extUrl ? `<a href="${escapeHtml(extUrl)}" target="_blank" rel="noopener noreferrer" class="primary-btn">Open Stream Link</a>` : ""}
          </div>
        `;
      }
    };

    const streams = Array.isArray(data.live?.streams) ? data.live.streams : [];
    const switcher = document.getElementById("stream-switcher");
    if (streams.length > 0 && switcher) {
      switcher.innerHTML = streams
        .map((st, idx) => `<button type="button" class="seg-btn st-btn ${idx === 0 ? "active" : ""}" data-idx="${idx}">${escapeHtml(st.label)}</button>`)
        .join("");
      switcher.querySelectorAll(".st-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          switcher.querySelectorAll(".st-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          const s = streams[Number(btn.dataset.idx)];
          setStreamView(s.embed, s.url);
        });
      });
    }

    setStreamView(data.live?.streamEmbedUrl, data.live?.streamExternalUrl);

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

// Feedback Role Selector & Submit
let currentRole = "speaker";
const dynamicQuestionsEl = document.getElementById("dynamic-questions");
const fbForm = document.getElementById("feedback-form");
const fbStatus = document.getElementById("fb-status");

function renderQuestions(roleKey) {
  currentRole = roleKey;
  const set = TESTIMONIAL_QUESTIONS[roleKey];
  dynamicQuestionsEl.innerHTML = `<h3 style="margin:0;">${set.title}</h3>`;
  set.questions.forEach((qText, idx) => {
    const id = `q-${roleKey}-${idx + 1}`;
    const div = document.createElement("div");
    div.innerHTML = `<label for="${id}">${idx + 1}. ${escapeHtml(qText)}</label><textarea id="${id}" rows="3" placeholder="Write your response..."></textarea>`;
    dynamicQuestionsEl.appendChild(div);
  });
}

document.querySelectorAll("#view-feedback .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#view-feedback .seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    fbStatus.classList.add("hidden");
    renderQuestions(btn.dataset.role);
  });
});

renderQuestions("speaker");

fbForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  fbStatus.classList.add("hidden");
  fbStatus.classList.remove("error");

  const set = TESTIMONIAL_QUESTIONS[currentRole];
  const responses = set.questions.map((qText, idx) => ({
    question: qText,
    answer: document.getElementById(`q-${currentRole}-${idx + 1}`).value.trim()
  }));

  const payload = {
    track: set.title,
    name: document.getElementById("fb-name").value.trim(),
    affiliation: document.getElementById("fb-affiliation").value.trim(),
    email: document.getElementById("fb-email").value.trim(),
    rating: document.getElementById("fb-rating").value,
    responses
  };

  try {
    const res = await fetch("/api/public/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Could not submit feedback.");
    fbForm.reset();
    fbStatus.textContent = "Thank you! Your testimonial has been recorded.";
    fbStatus.classList.remove("hidden");
  } catch (err) {
    fbStatus.textContent = err.message;
    fbStatus.classList.add("error");
    fbStatus.classList.remove("hidden");
  }
});

// Theme toggle (light / dark) with persisted preference
const themeToggle = document.getElementById("theme-toggle");
if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const root = document.documentElement;
    const isLight = root.getAttribute("data-theme") === "light";
    if (isLight) {
      root.removeAttribute("data-theme");
      try { localStorage.setItem("nasi-theme", "dark"); } catch (e) {}
    } else {
      root.setAttribute("data-theme", "light");
      try { localStorage.setItem("nasi-theme", "light"); } catch (e) {}
    }
  });
}
