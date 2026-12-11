/* A1 Kitchen: Announcements (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const form = document.getElementById("announce-form");
const titleInput = document.getElementById("a-title");
const messageInput = document.getElementById("a-message");
const linkInput = document.getElementById("a-link");
const startsInput = document.getElementById("a-starts");
const endsInput = document.getElementById("a-ends");
const saveButton = document.getElementById("a-save");
const listBox = document.getElementById("announce-list");

let items = [];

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
  if (!text) {
    return "";
  }
  const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function announcementCard(item) {
  const card = el("article", "promo-card");
  const state = !item.active
    ? "Switched off"
    : item.live
      ? "Showing now"
      : "Not showing today";
  card.classList.add(item.live ? "is-on" : "is-off");

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "📢 Announcement"));
  head.appendChild(
    el("span", "promo-status is-" + (item.live ? "on" : "off"), state),
  );
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", item.title));
  card.appendChild(el("p", "promo-card-text", item.message));
  const dates =
    "From " +
    niceDate(item.starts_on) +
    (item.ends_on ? " until " + niceDate(item.ends_on) : " with no end date");
  card.appendChild(el("p", "promo-card-fact", dates));
  if (item.link_url) {
    card.appendChild(el("p", "promo-card-fact", "Link: " + item.link_url));
  }

  const actions = el("div", "promo-card-actions");
  const toggle = el(
    "button",
    "button button-secondary",
    item.active ? "Switch off" : "Switch on",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      item.active &&
      !window.confirm(
        "Switch off “" +
          item.title +
          "”? It will disappear from the home page.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_announcement_switch", {
        p_id: item.id,
        p_active: !item.active,
      });
      await load();
      say("Saved.");
    } catch (error) {
      say(friendlyError(error));
      toggle.disabled = false;
    }
  });
  actions.appendChild(toggle);
  card.appendChild(actions);
  return card;
}

function drawList() {
  listBox.textContent = "";
  if (items.length === 0) {
    listBox.appendChild(
      el(
        "p",
        "field-help",
        "No announcements yet. Write your first one above.",
      ),
    );
    return;
  }
  const grid = el("div", "promo-grid");
  items.forEach((item) => grid.appendChild(announcementCard(item)));
  listBox.appendChild(grid);
}

async function load() {
  const data = await rpc("staff_announcements_list");
  items = data.announcements || [];
  drawList();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const message = messageInput.value.trim();
  if (title.length < 3) {
    say("Please write a title for the announcement.");
    titleInput.focus();
    return;
  }
  if (message.length < 5) {
    say("Please write the message.");
    messageInput.focus();
    return;
  }
  saveButton.disabled = true;
  say("Saving...");
  try {
    await rpc("staff_announcement_create", {
      p_title: title,
      p_message: message,
      p_link: linkInput.value.trim() || null,
      p_starts_on: startsInput.value || null,
      p_ends_on: endsInput.value || null,
    });
    form.reset();
    await load();
    say("Done! The announcement will show on the home page on its dates.");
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
  if (!info.permissions.includes("announcements.manage")) {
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
