/* A1 Kitchen: Food Polls (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const form = document.getElementById("poll-form");
const questionInput = document.getElementById("p-question");
const foodsInput = document.getElementById("p-foods");
const closesInput = document.getElementById("p-closes");
const showInput = document.getElementById("p-show");
const saveButton = document.getElementById("p-save");
const pollList = document.getElementById("poll-list");
foodsInput.placeholder = "Jollof rice\nGrilled fish\nChicken stew";

const PUBLIC_LINK = "https://a1-kitchen.netlify.app/food-poll.html";

let polls = [];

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

function niceTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

function statusOf(poll) {
  if (poll.open_now) {
    return { text: "Open for votes", kind: "on" };
  }
  if (poll.status === "open") {
    return { text: "Ended by date", kind: "off" };
  }
  return { text: "Closed", kind: "off" };
}

/* Bars for each food, with the number of votes */
function resultBars(poll) {
  const list = el("ul", "poll-results");
  const total = Number(poll.total) || 0;
  poll.options.forEach((option) => {
    const votes = Number(option.votes) || 0;
    const share = total > 0 ? Math.round((votes / total) * 100) : 0;
    const item = el("li", "poll-result");
    const head = el("div", "poll-result-head");
    head.appendChild(el("span", null, option.name));
    head.appendChild(el("span", null, votes + " (" + share + "%)"));
    const bar = el("div", "poll-bar");
    const fill = el("div", "poll-fill");
    fill.style.width = share + "%";
    bar.appendChild(fill);
    item.append(head, bar);
    list.appendChild(item);
  });
  return list;
}

function shareText(poll) {
  return (
    "A1 Kitchen wants to know: " +
    poll.question +
    "\n\nVote here, it takes less than a minute: " +
    PUBLIC_LINK
  );
}

function pollCard(poll) {
  const card = el("article", "promo-card");
  const status = statusOf(poll);
  card.classList.add("is-" + status.kind);

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "🗳️ Food poll"));
  head.appendChild(el("span", "promo-status is-" + status.kind, status.text));
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", poll.question));
  card.appendChild(
    el(
      "p",
      "promo-card-fact",
      "Total votes: " +
        poll.total +
        (poll.show_results ? "" : " (results are hidden from customers)") +
        ".",
    ),
  );
  card.appendChild(
    el(
      "p",
      "promo-card-fact",
      (poll.closes_on ? "Closes on " + niceDate(poll.closes_on) + ". " : "") +
        "Made by " +
        (poll.created_by || "staff") +
        " · " +
        niceTime(poll.created_at),
    ),
  );
  card.appendChild(resultBars(poll));

  const actions = el("div", "promo-card-actions");
  const toggle = el(
    "button",
    "button button-secondary",
    poll.status === "open" ? "Close poll" : "Open this poll",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      poll.status === "open" &&
      !window.confirm(
        "Close this poll? Customers will no longer be able to vote.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_food_poll_set_status", {
        p_id: poll.id,
        p_status: poll.status === "open" ? "closed" : "open",
      });
      await load();
      say(
        poll.status === "open"
          ? "The poll is closed."
          : "The poll is open. Any other open poll was closed.",
      );
    } catch (error) {
      say(friendlyError(error));
      toggle.disabled = false;
    }
  });
  actions.appendChild(toggle);

  const share = el("a", "button button-secondary", "Share on WhatsApp");
  share.href = "https://wa.me/?text=" + encodeURIComponent(shareText(poll));
  share.target = "_blank";
  share.rel = "noopener";
  actions.appendChild(share);
  card.appendChild(actions);
  return card;
}

function drawList() {
  pollList.textContent = "";
  if (polls.length === 0) {
    pollList.appendChild(
      el("p", "field-help", "No polls yet. Make your first one above."),
    );
    return;
  }
  const grid = el("div", "promo-grid");
  polls.forEach((poll) => grid.appendChild(pollCard(poll)));
  pollList.appendChild(grid);
}

async function load() {
  const data = await rpc("staff_food_polls_list");
  polls = data.polls || [];
  drawList();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  const foods = foodsInput.value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (question.length < 3) {
    say("Please write the question for the poll.");
    questionInput.focus();
    return;
  }
  if (foods.length < 2) {
    say("Please write at least two foods, one on each line.");
    foodsInput.focus();
    return;
  }
  saveButton.disabled = true;
  say("Making the poll...");
  try {
    await rpc("staff_food_poll_create", {
      p_question: question,
      p_options: foods,
      p_closes_on: closesInput.value || null,
      p_show_results: showInput.checked,
    });
    form.reset();
    showInput.checked = true;
    await load();
    say("Done! The new poll is open. Any earlier open poll was closed.");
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
  if (!info.permissions.includes("polls.manage")) {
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
