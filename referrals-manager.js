/* A1 Kitchen: Refer-a-Friend (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const rewardInput = document.getElementById("reward-input");
const rewardButton = document.getElementById("reward-save");
const listBox = document.getElementById("referral-list");

const STATUS_WORDS = {
  waiting: "Waiting for the friend's first order",
  earned: "Friend has ordered and paid: reward due",
  rewarded: "Reward given",
};

let referrals = [];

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

function referralCard(item) {
  const card = el("article", "promo-card");
  card.classList.add(item.status === "rewarded" ? "is-off" : "is-on");

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "🤝 Referral"));
  head.appendChild(
    el("span", "promo-status is-on", STATUS_WORDS[item.status] || item.status),
  );
  card.appendChild(head);

  card.appendChild(
    el("h3", "promo-card-title", item.friend_name + " (friend)"),
  );
  card.appendChild(
    el("p", "promo-card-fact", "Friend's phone: " + item.friend_phone),
  );
  card.appendChild(
    el(
      "p",
      "promo-card-text",
      "Referred by " +
        item.referrer_name +
        " (code " +
        item.referrer_code +
        ")",
    ),
  );
  card.appendChild(
    el("p", "promo-card-fact", "Joined " + niceTime(item.created_at)),
  );
  if (item.earned_at) {
    card.appendChild(
      el(
        "p",
        "promo-card-fact",
        "Friend's order confirmed " + niceTime(item.earned_at),
      ),
    );
  }
  if (item.rewarded_at) {
    card.appendChild(
      el("p", "promo-card-fact", "Reward given " + niceTime(item.rewarded_at)),
    );
  }

  const actions = el("div", "promo-card-actions");
  if (item.status === "waiting") {
    actions.appendChild(
      moveButton(item, "earned", "Friend has ordered and paid"),
    );
  } else if (item.status === "earned") {
    actions.appendChild(moveButton(item, "rewarded", "Reward given"));
  }
  card.appendChild(actions);
  return card;
}

function moveButton(item, status, label) {
  const button = el("button", "button", label);
  button.type = "button";
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await rpc("staff_referral_set_status", {
        p_id: item.id,
        p_status: status,
      });
      await load();
      say("Saved.");
    } catch (error) {
      say(friendlyError(error));
      button.disabled = false;
    }
  });
  return button;
}

function drawList() {
  listBox.textContent = "";
  if (referrals.length === 0) {
    listBox.appendChild(el("p", "field-help", "No referrals yet."));
    return;
  }
  const waiting = referrals.filter((r) => r.status === "waiting");
  const due = referrals.filter((r) => r.status === "earned");
  const done = referrals.filter((r) => r.status === "rewarded");
  [
    ["Reward due", due],
    ["Waiting for the friend's first order", waiting],
    ["Reward given", done],
  ].forEach(([title, list]) => {
    const section = el("section", "dash-panel");
    section.appendChild(el("h2", null, title + " (" + list.length + ")"));
    if (list.length === 0) {
      section.appendChild(el("p", "field-help", "Nobody in this group."));
    } else {
      const grid = el("div", "promo-grid");
      list.forEach((item) => grid.appendChild(referralCard(item)));
      section.appendChild(grid);
    }
    listBox.appendChild(section);
  });
}

async function load() {
  const data = await rpc("staff_referrals_list");
  referrals = data.referrals || [];
  if (document.activeElement !== rewardInput) {
    rewardInput.value = data.reward_text || "";
  }
  drawList();
}

rewardButton.addEventListener("click", async () => {
  const text = rewardInput.value.trim();
  if (text.length < 5) {
    say('Please describe the reward, for example "a free drink".');
    rewardInput.focus();
    return;
  }
  rewardButton.disabled = true;
  try {
    await rpc("staff_referral_reward_save", { p_text: text });
    say("Saved. Customers now see the new reward.");
  } catch (error) {
    say(friendlyError(error));
  }
  rewardButton.disabled = false;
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
  if (!info.permissions.includes("referrals.manage")) {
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
