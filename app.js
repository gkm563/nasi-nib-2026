// Configuration: Add your YouTube/Stream embed URL or feedback webhook endpoint here
const CONFIG = {
  streamEmbedUrl: "", // e.g., "https://www.youtube.com/embed/YOUR_VIDEO_ID"
  streamExternalUrl: "", // e.g., "https://youtube.com/live/YOUR_VIDEO_ID"
  feedbackEndpoint: "" // Optional: Formspree or Google Apps Script URL
};

// Testimonial Question Sets by Role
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

// Tab Switching
const optionCards = document.querySelectorAll(".option-card");
const tabPanels = document.querySelectorAll(".tab-panel");

function switchTab(tabName) {
  optionCards.forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  tabPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  });
  if (history.replaceState) {
    history.replaceState(null, "", `#${tabName}`);
  }
}

optionCards.forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

const initialHash = window.location.hash.replace("#", "");
if (["overview", "live", "feedback"].includes(initialHash)) {
  switchTab(initialHash);
}

// Live Stream Setup & Tracker
const streamContainer = document.getElementById("stream-container");
const openStreamBtn = document.getElementById("open-stream-btn");
const toggleDemoBtn = document.getElementById("toggle-demo-stream");

if (CONFIG.streamEmbedUrl) {
  streamContainer.innerHTML = `<iframe src="${CONFIG.streamEmbedUrl}" title="NASI Live Conference" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}
if (CONFIG.streamExternalUrl) {
  openStreamBtn.href = CONFIG.streamExternalUrl;
  openStreamBtn.classList.remove("hidden");
}
if (toggleDemoBtn) {
  toggleDemoBtn.addEventListener("click", () => switchTab("overview"));
}

document.querySelectorAll(".tracker-item").forEach((item) => {
  item.addEventListener("click", () => {
    document.querySelectorAll(".tracker-item").forEach((el) => el.classList.remove("active"));
    item.classList.add("active");
  });
});

// Audience Q&A Local Handler
const qaForm = document.getElementById("qa-form");
const qaList = document.getElementById("qa-submitted-list");
if (qaForm) {
  qaForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("qa-name").value.trim();
    const round = document.getElementById("qa-round").value;
    const question = document.getElementById("qa-question").value.trim();
    if (!name || !question) return;

    const item = document.createElement("div");
    item.className = "qa-item";
    item.innerHTML = `<strong>${escapeHtml(name)}</strong> <em>(${escapeHtml(round)})</em><br/>${escapeHtml(question)}`;
    qaList.prepend(item);
    qaForm.reset();
  });
}

// Feedback Dynamic Role Questions
let currentRole = "speaker";
let lastSubmittedPayload = null;
const roleButtons = document.querySelectorAll(".role-btn");
const dynamicQuestionsEl = document.getElementById("dynamic-questions");
const feedbackForm = document.getElementById("feedback-form");
const feedbackSuccess = document.getElementById("feedback-success");
const downloadBtn = document.getElementById("download-json-btn");

function renderQuestions(roleKey) {
  currentRole = roleKey;
  const set = TESTIMONIAL_QUESTIONS[roleKey];
  dynamicQuestionsEl.innerHTML = `<h3 style="margin:0;">${set.title}</h3>`;

  set.questions.forEach((qText, idx) => {
    const field = document.createElement("div");
    field.className = "field";
    const id = `q-${roleKey}-${idx + 1}`;
    field.innerHTML = `
      <label for="${id}">${idx + 1}. ${qText}</label>
      <textarea id="${id}" name="${id}" rows="3" placeholder="Write your response..."></textarea>
    `;
    dynamicQuestionsEl.appendChild(field);
  });
}

roleButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    roleButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    feedbackSuccess.classList.add("hidden");
    renderQuestions(btn.dataset.role);
  });
});

renderQuestions("speaker");

feedbackForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const set = TESTIMONIAL_QUESTIONS[currentRole];
  const answers = set.questions.map((qText, idx) => ({
    question: qText,
    answer: document.getElementById(`q-${currentRole}-${idx + 1}`).value.trim()
  }));

  const payload = {
    submittedAt: new Date().toISOString(),
    track: set.title,
    name: document.getElementById("fb-name").value.trim(),
    affiliation: document.getElementById("fb-affiliation").value.trim(),
    email: document.getElementById("fb-email").value.trim(),
    rating: document.getElementById("fb-rating").value,
    responses: answers
  };

  if (CONFIG.feedbackEndpoint) {
    try {
      await fetch(CONFIG.feedbackEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.error("Webhook submit failed, saving locally:", err);
    }
  }

  const saved = JSON.parse(localStorage.getItem("nasi_nib_2026_feedback") || "[]");
  saved.push(payload);
  localStorage.setItem("nasi_nib_2026_feedback", JSON.stringify(saved));

  lastSubmittedPayload = payload;
  feedbackSuccess.classList.remove("hidden");
  downloadBtn.classList.remove("hidden");
  feedbackForm.reset();
});

downloadBtn.addEventListener("click", () => {
  if (!lastSubmittedPayload) return;
  const blob = new Blob([JSON.stringify(lastSubmittedPayload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nasi-testimonial-${currentRole}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
