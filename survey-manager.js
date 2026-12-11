/* A1 Kitchen: Surveys (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const form = document.getElementById("survey-form");
const titleInput = document.getElementById("s-title");
const introInput = document.getElementById("s-intro");
const closesInput = document.getElementById("s-closes");
const builder = document.getElementById("s-questions");
const addButton = document.getElementById("s-add");
const saveButton = document.getElementById("s-save");
const listBox = document.getElementById("survey-list");

const PUBLIC_LINK = "https://a1-kitchen.netlify.app/survey.html";
const KINDS = [
  ["rating", "Rating from 1 to 5"],
  ["yes_no", "Yes or No"],
  ["choice", "Choose one from a list"],
  ["text", "Short written answer"],
];

let surveys = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }
  return node;
}

function say(text) {
  dashMessage.textContent = text || "";
}

function goTo(page) {
  window.location.href = page;
}

function friendlyError(error) {
  const text = (error && error.message) || "";
  if (/failed to fetch|networkerror/i.test(text)) {
    return "No connection. Please check your internet and try again.";
  }
  if (text.length > 0 && text.length < 200) {
    return text;
  }
  return "Something went wrong. Please try again.";
}

async function rpc(name, params) {
  const { data, error } = await supabaseClient.rpc(name, params || {});
  if (error) {
    if (/jwt/i.test(error.message || "")) {
      goTo("staff-login.html");
    }
    throw new Error(error.message || "Request failed");
  }
  return data;
}

function niceDate(text) {
  const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* ---------- Question builder ---------- */

function questionRow() {
  const row = el("div", "survey-builder-row");
  const prompt = el("input");
  prompt.type = "text";
  prompt.maxLength = 200;
  prompt.placeholder = "The question";
  prompt.setAttribute("aria-label", "The question");

  const kind = el("select");
  KINDS.forEach(([value, label]) => kind.appendChild(new Option(label, value)));

  const choices = el("input");
  choices.type = "text";
  choices.maxLength = 400;
  choices.placeholder =
    "Choices, separated by a semicolon: Jollof; Fish; Chicken";
  choices.setAttribute("aria-label", "The choices");

  const required = el("label", "checkbox-label");
  const requiredBox = el("input");
  requiredBox.type = "checkbox";
  requiredBox.checked = true;
  required.append(requiredBox, " Must answer");

  const remove = el("button", "button button-secondary", "Remove");
  remove.type = "button";
  remove.addEventListener("click", () => {
    row.remove();
    updateRows();
  });

  function updateChoices() {
    choices.hidden = kind.value !== "choice";
  }
  kind.addEventListener("change", updateChoices);
  updateChoices();

  row.append(prompt, kind, choices, required, remove);
  row.questionFields = { prompt, kind, choices, requiredBox };
  return row;
}

function updateRows() {
  addButton.disabled = builder.children.length >= 15;
}

function readQuestions() {
  return Array.from(builder.children).map((row) => {
    const f = row.questionFields;
    const item = {
      prompt: f.prompt.value.trim(),
      kind: f.kind.value,
      required: f.requiredBox.checked,
    };
    if (f.kind.value === "choice") {
      item.choices = f.choices.value
        .split(";")
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
    }
    return item;
  });
}

addButton.addEventListener("click", () => {
  builder.appendChild(questionRow());
  updateRows();
});

/* ---------- Results ---------- */

function bars(list, total) {
  const ul = el("ul", "poll-results");
  list.forEach((item) => {
    const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
    const li = el("li", "poll-result");
    const head = el("div", "poll-result-head");
    head.append(
      el("span", null, item.label),
      el("span", null, item.count + " (" + share + "%)"),
    );
    const bar = el("div", "poll-bar");
    const fill = el("div", "poll-fill");
    fill.style.width = share + "%";
    bar.appendChild(fill);
    li.append(head, bar);
    ul.appendChild(li);
  });
  return ul;
}

function questionResult(question) {
  const wrap = el("div", "survey-result");
  wrap.appendChild(el("h4", null, question.prompt));
  const s = question.summary || {};
  if (question.kind === "rating") {
    wrap.appendChild(
      el(
        "p",
        "field-help",
        s.count
          ? "Average " +
              s.average +
              " out of 5, from " +
              s.count +
              (s.count === 1 ? " answer." : " answers.")
          : "No answers yet.",
      ),
    );
  } else if (question.kind === "text") {
    if (!s.length) {
      wrap.appendChild(el("p", "field-help", "No written answers yet."));
    }
    (s || []).forEach((item) => {
      wrap.appendChild(
        el(
          "p",
          "survey-text-answer",
          "“" + item.text + "” — " + (item.name || "someone"),
        ),
      );
    });
  } else {
    const total = (s || []).reduce((sum, item) => sum + item.count, 0);
    wrap.appendChild(bars(s || [], total));
  }
  return wrap;
}

function surveyCard(survey) {
  const card = el("article", "promo-card");
  const open = survey.open_now;
  card.classList.add(open ? "is-on" : "is-off");

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "📝 Survey"));
  head.appendChild(
    el(
      "span",
      "promo-status is-" + (open ? "on" : "off"),
      open
        ? "Open for answers"
        : survey.status === "open"
          ? "Ended by date"
          : "Closed",
    ),
  );
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", survey.title));
  card.appendChild(
    el(
      "p",
      "promo-card-fact",
      survey.responses +
        (survey.responses === 1 ? " answer" : " answers") +
        (survey.closes_on ? " · closes " + niceDate(survey.closes_on) : "") +
        " · made by " +
        (survey.created_by || "staff"),
    ),
  );
  survey.questions.forEach((q) => card.appendChild(questionResult(q)));

  const actions = el("div", "promo-card-actions");
  const toggle = el(
    "button",
    "button button-secondary",
    survey.status === "open" ? "Close survey" : "Open this survey",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      survey.status === "open" &&
      !window.confirm(
        "Close this survey? Customers will no longer be able to answer.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_survey_set_status", {
        p_id: survey.id,
        p_status: survey.status === "open" ? "closed" : "open",
      });
      await load();
      say("Saved.");
    } catch (error) {
      say(friendlyError(error));
      toggle.disabled = false;
    }
  });
  actions.appendChild(toggle);

  const share = el("a", "button button-secondary", "Share on WhatsApp");
  share.href =
    "https://wa.me/?text=" +
    encodeURIComponent(
      "A1 Kitchen would love your opinion: " +
        survey.title +
        "\n\nIt takes about two minutes: " +
        PUBLIC_LINK,
    );
  share.target = "_blank";
  share.rel = "noopener";
  actions.appendChild(share);
  card.appendChild(actions);
  return card;
}

function drawList() {
  listBox.textContent = "";
  if (surveys.length === 0) {
    listBox.appendChild(
      el("p", "field-help", "No surveys yet. Make your first one above."),
    );
    return;
  }
  const grid = el("div", "promo-grid");
  surveys.forEach((survey) => grid.appendChild(surveyCard(survey)));
  listBox.appendChild(grid);
}

async function load() {
  const data = await rpc("staff_surveys_list");
  surveys = data.surveys || [];
  drawList();
}

/* ---------- Save ---------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const questions = readQuestions();
  if (title.length < 3) {
    say("Please write the title of the survey.");
    titleInput.focus();
    return;
  }
  if (questions.length === 0) {
    say("Please add at least one question.");
    addButton.focus();
    return;
  }
  const bad = questions.find((q) => q.prompt.length < 3);
  if (bad) {
    say("Please write every question (at least 3 letters).");
    return;
  }
  saveButton.disabled = true;
  say("Making the survey...");
  try {
    await rpc("staff_survey_create", {
      p_title: title,
      p_intro: introInput.value.trim() || null,
      p_closes_on: closesInput.value || null,
      p_questions: questions,
    });
    form.reset();
    builder.textContent = "";
    updateRows();
    await load();
    say("Done! The new survey is open. Any earlier open survey was closed.");
  } catch (error) {
    say(friendlyError(error));
  }
  saveButton.disabled = false;
});

document
  .getElementById("refresh-button")
  .addEventListener("click", async () => {
    try {
      await load();
      say("Up to date.");
    } catch (error) {
      say(friendlyError(error));
    }
  });

document
  .getElementById("signout-button")
  .addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    goTo("staff-login.html");
  });

async function start() {
  builder.appendChild(questionRow());
  updateRows();
  const { data: session } = await supabaseClient.auth.getSession();
  if (!session || !session.session) {
    goTo("staff-login.html");
    return;
  }
  const { data: info, error } = await supabaseClient.rpc("my_staff_info");
  if (error || !info) {
    await supabaseClient.auth.signOut();
    goTo("staff-login.html");
    return;
  }
  if (!info.permissions.includes("surveys.manage")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden =
    !info.permissions.includes("staff.manage");
  welcome.textContent =
    "Signed in as " +
    info.full_name +
    " (" +
    String(info.role || "").replace(/_/g, " ") +
    ")";
  try {
    await load();
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
