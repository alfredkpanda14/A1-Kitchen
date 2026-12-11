/* A1 Kitchen: Birthday Greetings (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const templateInput = document.getElementById("greeting-text");
const searchInput = document.getElementById("b-search");
const listBox = document.getElementById("birthday-list");

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DEFAULT_TEXT =
  "Happy birthday, {name}! 🎂 From all of us at A1 Kitchen, we wish you " +
  "a blessed day, good health and many happy years ahead. Thank you for " +
  "being part of our family.";
const SIERRA_LEONE_CODE = "232";

let people = [];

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

/* Turns a saved phone number into digits for a WhatsApp link */
function whatsappDigits(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = SIERRA_LEONE_CODE + digits.slice(1);
  } else if (digits.length === 8) {
    digits = SIERRA_LEONE_CODE + digits;
  }
  return digits;
}

function birthdayText(person) {
  return person.birth_day + " " + MONTHS[person.birth_month - 1];
}

function whenText(days) {
  if (days === 0) {
    return "Today 🎂";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  return "In " + days + " days";
}

function greetingFor(person) {
  const text = (templateInput.value.trim() || DEFAULT_TEXT).replace(
    /\{name\}/g,
    person.full_name.split(" ")[0],
  );
  return text;
}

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

function personCard(person) {
  const card = el("article", "promo-card");
  card.classList.add(person.active ? "is-on" : "is-off");

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "🎂 Birthday"));
  head.appendChild(
    el(
      "span",
      "promo-status is-" + (person.active ? "on" : "off"),
      !person.active
        ? "Switched off"
        : person.sent_this_year
          ? "Greeting sent this year"
          : "Not sent yet",
    ),
  );
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", person.full_name));
  card.appendChild(
    el(
      "p",
      "promo-card-text",
      birthdayText(person) + " · " + whenText(person.days_until),
    ),
  );
  card.appendChild(el("p", "promo-card-fact", "Phone: " + person.phone));

  const actions = el("div", "promo-card-actions");

  const send = el("a", "button", "Send on WhatsApp");
  send.href =
    "https://wa.me/" +
    whatsappDigits(person.phone) +
    "?text=" +
    encodeURIComponent(greetingFor(person));
  send.target = "_blank";
  send.rel = "noopener";
  actions.appendChild(send);

  const sent = el(
    "button",
    "button button-secondary",
    person.sent_this_year ? "Sent ✓" : "Mark as sent",
  );
  sent.type = "button";
  sent.disabled = person.sent_this_year || !person.active;
  sent.addEventListener("click", async () => {
    sent.disabled = true;
    try {
      await rpc("staff_birthday_mark_sent", { p_id: person.id });
      await load();
      say("Saved. " + person.full_name + " is marked as greeted this year.");
    } catch (error) {
      say(friendlyError(error));
      sent.disabled = false;
    }
  });
  actions.appendChild(sent);

  const toggle = el(
    "button",
    "button button-secondary",
    person.active ? "Switch off" : "Switch on",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      person.active &&
      !window.confirm(
        "Take " +
          person.full_name +
          " off the birthday list? They will not be greeted until you switch them on again.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_birthday_switch", {
        p_id: person.id,
        p_active: !person.active,
      });
      await load();
      say(
        person.full_name +
          (person.active ? " is switched off." : " is switched on."),
      );
    } catch (error) {
      say(friendlyError(error));
      toggle.disabled = false;
    }
  });
  actions.appendChild(toggle);
  card.appendChild(actions);
  return card;
}

function section(title, list) {
  const wrap = el("section", "dash-panel");
  wrap.appendChild(el("h2", null, title));
  if (list.length === 0) {
    wrap.appendChild(el("p", "field-help", "Nobody in this group."));
    return wrap;
  }
  const grid = el("div", "promo-grid");
  list.forEach((person) => grid.appendChild(personCard(person)));
  wrap.appendChild(grid);
  return wrap;
}

function drawList() {
  listBox.textContent = "";
  const query = searchInput.value.trim().toLowerCase();
  const matches = people.filter(
    (p) =>
      !query ||
      p.full_name.toLowerCase().includes(query) ||
      String(p.phone).includes(query.replace(/\D/g, "") || "#"),
  );
  if (people.length === 0) {
    listBox.appendChild(
      el("p", "field-help", "Nobody has joined the birthday list yet."),
    );
    return;
  }
  const active = matches.filter((p) => p.active);
  const today7 = active.filter((p) => p.days_until <= 7);
  const later = active.filter((p) => p.days_until > 7);
  const off = matches.filter((p) => !p.active);
  listBox.appendChild(
    el(
      "p",
      "field-help",
      people.length +
        (people.length === 1 ? " person" : " people") +
        " on the list (" +
        people.filter((p) => p.active).length +
        " active).",
    ),
  );
  listBox.appendChild(section("Today and the next 7 days", today7));
  listBox.appendChild(section("Later", later));
  if (off.length > 0) {
    listBox.appendChild(section("Switched off", off));
  }
}

async function load() {
  const data = await rpc("staff_birthdays_list");
  people = data.people || [];
  drawList();
}

searchInput.addEventListener("input", drawList);
templateInput.addEventListener("input", () => {
  if (people.length > 0) {
    drawList();
  }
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
  templateInput.value = DEFAULT_TEXT;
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
  if (!info.permissions.includes("birthdays.manage")) {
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
