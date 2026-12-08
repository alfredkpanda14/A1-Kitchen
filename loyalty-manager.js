/* A1 Kitchen: Loyalty Points (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const stats = document.getElementById("stats");
const settingsForm = document.getElementById("settings-form");
const setEnabled = document.getElementById("set-enabled");
const setEarn = document.getElementById("set-earn");
const setBlock = document.getElementById("set-block");
const setValue = document.getElementById("set-value");
const setMax = document.getElementById("set-max");
const settingsPreview = document.getElementById("settings-preview");
const settingsSave = document.getElementById("settings-save");
const lookupForm = document.getElementById("lookup-form");
const lookupPhone = document.getElementById("lookup-phone");
const customerCard = document.getElementById("customer-card");
const topList = document.getElementById("top-list");

const KIND_WORDS = {
  earn: "Earned",
  redeem: "Used",
  adjust: "Changed by staff",
  reverse: "Order cancelled",
};

let staff = null;
let currentPhone = "";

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

function money(value) {
  return "NLe " + Number(value || 0).toLocaleString("en-GB");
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
    if (error.code === "PGRST301" || /jwt/i.test(error.message || "")) {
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

/* ---------- Settings ---------- */

function showSettingsPreview() {
  const earn = Number(setEarn.value) || 0;
  const block = Number(setBlock.value) || 0;
  const value = Number(setValue.value) || 0;
  const max = Number(setMax.value) || 0;
  if (!(block > 0 && value > 0)) {
    settingsPreview.textContent = "";
    return;
  }
  const ordersNeeded =
    earn > 0 ? Math.ceil((block / earn) * 10).toLocaleString("en-GB") : "";
  settingsPreview.textContent =
    (setEnabled.checked ? "On. " : "Off. ") +
    "Customers get " +
    earn +
    (earn === 1 ? " point" : " points") +
    " for every NLe 10 of food, and " +
    block +
    " points = " +
    money(value) +
    " off" +
    (ordersNeeded
      ? " (about NLe " + ordersNeeded + " of food to earn it)"
      : "") +
    ". Points can pay up to " +
    max +
    "% of the food.";
}

function fillSettings(settings) {
  setEnabled.checked = Boolean(settings.enabled);
  setEarn.value = Number(settings.points_per_10);
  setBlock.value = Number(settings.block_points);
  setValue.value = Number(settings.block_value);
  setMax.value = Number(settings.max_percent);
  showSettingsPreview();
}

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  settingsSave.disabled = true;
  say("Saving...");
  try {
    await rpc("staff_loyalty_settings_save", {
      p_enabled: setEnabled.checked,
      p_points_per_10: Number(setEarn.value),
      p_block_points: Math.round(Number(setBlock.value)),
      p_block_value: Number(setValue.value),
      p_max_percent: Math.round(Number(setMax.value)),
    });
    await load();
    say(
      setEnabled.checked
        ? "Saved. Loyalty points are switched on."
        : "Saved. Loyalty points are switched off.",
    );
  } catch (error) {
    say(friendlyError(error));
  }
  settingsSave.disabled = false;
});

[setEnabled, setEarn, setBlock, setValue, setMax].forEach((input) =>
  input.addEventListener("input", showSettingsPreview),
);
setEnabled.addEventListener("change", showSettingsPreview);

/* ---------- One customer ---------- */

function drawCustomer(data) {
  customerCard.textContent = "";
  currentPhone = data.phone;

  const head = el("div", "loyalty-customer-head");
  const who = el("div");
  who.appendChild(
    el("h3", "loyalty-name", data.name || "Customer " + data.phone),
  );
  who.appendChild(
    el(
      "p",
      "promo-card-fact",
      "Phone ending " +
        String(data.phone).slice(-3) +
        " · " +
        data.orders +
        (Number(data.orders) === 1 ? " order" : " orders"),
    ),
  );
  head.appendChild(who);
  head.appendChild(el("p", "loyalty-balance", data.balance + " points"));
  customerCard.appendChild(head);

  // Add or remove points
  const adjust = el("div", "loyalty-adjust");
  adjust.appendChild(el("h4", null, "Add or remove points"));
  const row = el("div", "promo-form-row");

  const pointsField = el("div", "menu-field");
  const pointsLabel = el("label", null, "Points (use − to remove, e.g. -50)");
  pointsLabel.htmlFor = "adjust-points";
  const pointsInput = el("input");
  pointsInput.type = "number";
  pointsInput.id = "adjust-points";
  pointsInput.step = "1";
  pointsInput.inputMode = "numeric";
  pointsField.append(pointsLabel, pointsInput);

  const reasonField = el("div", "menu-field");
  const reasonLabel = el("label", null, "Reason");
  reasonLabel.htmlFor = "adjust-reason";
  const reasonInput = el("input");
  reasonInput.type = "text";
  reasonInput.id = "adjust-reason";
  reasonInput.maxLength = 120;
  reasonInput.placeholder = "e.g. Birthday gift, or used on order A1-...";
  reasonField.append(reasonLabel, reasonInput);
  row.append(pointsField, reasonField);
  adjust.appendChild(row);

  const save = el("button", "button", "Save points");
  save.type = "button";
  save.addEventListener("click", async () => {
    const amount = Number(pointsInput.value);
    if (!Number.isInteger(amount) || amount === 0) {
      say("Please enter a whole number of points, such as 50 or -50.");
      pointsInput.focus();
      return;
    }
    if (reasonInput.value.trim().length < 3) {
      say("Please write a short reason.");
      reasonInput.focus();
      return;
    }
    save.disabled = true;
    try {
      const result = await rpc("staff_loyalty_adjust", {
        p_phone: currentPhone,
        p_points: amount,
        p_reason: reasonInput.value,
      });
      say(
        (amount > 0 ? "Added " + amount : "Removed " + Math.abs(amount)) +
          " points. New balance: " +
          result.balance +
          " points.",
      );
      await lookup(currentPhone);
      await load();
    } catch (error) {
      say(friendlyError(error));
      save.disabled = false;
    }
  });
  adjust.appendChild(save);
  customerCard.appendChild(adjust);

  // History
  customerCard.appendChild(el("h4", null, "History"));
  if (!data.history || data.history.length === 0) {
    customerCard.appendChild(
      el("p", "field-help", "No points yet for this phone number."),
    );
  } else {
    const list = el("ul", "loyalty-history");
    data.history.forEach((item) => {
      const line = el("li", item.points > 0 ? "is-plus" : "is-minus");
      line.appendChild(
        el(
          "strong",
          "loyalty-points",
          (item.points > 0 ? "+" : "") + item.points,
        ),
      );
      line.appendChild(
        el(
          "span",
          null,
          (KIND_WORDS[item.kind] || item.kind) +
            (item.note ? ": " + item.note : "") +
            (item.staff ? " (by " + item.staff + ")" : "") +
            " · " +
            niceTime(item.at),
        ),
      );
      list.appendChild(line);
    });
    customerCard.appendChild(list);
  }
  customerCard.hidden = false;
}

async function lookup(phone) {
  const data = await rpc("staff_loyalty_customer", { p_phone: phone });
  drawCustomer(data);
}

lookupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const phone = lookupPhone.value.trim();
  if (phone.replace(/\D/g, "").length < 6) {
    say("Please type the full phone number.");
    lookupPhone.focus();
    return;
  }
  say("Looking up...");
  try {
    await lookup(phone);
    say("");
  } catch (error) {
    say(friendlyError(error));
  }
});

/* ---------- Overview ---------- */

function drawStats(data) {
  stats.textContent = "";
  const items = [
    [data.settings.enabled ? "On" : "Off", "Loyalty points"],
    [String(data.members), "Customers with points"],
    [Number(data.points_out).toLocaleString("en-GB"), "Points not yet used"],
  ];
  items.forEach(([big, small]) => {
    const box = el("div", "loyalty-stat");
    box.appendChild(el("strong", null, big));
    box.appendChild(el("span", null, small));
    stats.appendChild(box);
  });
}

function drawTop(top) {
  topList.textContent = "";
  if (!top || top.length === 0) {
    topList.appendChild(el("p", "field-help", "No customer has points yet."));
    return;
  }
  const list = el("ul", "loyalty-history loyalty-top");
  top.forEach((item, index) => {
    const line = el("li");
    line.appendChild(el("strong", "loyalty-points", String(index + 1)));
    line.appendChild(
      el(
        "span",
        null,
        (item.name || "Customer") +
          " · phone ending " +
          String(item.phone).slice(-3) +
          " · " +
          item.balance +
          " points",
      ),
    );
    const open = el("button", "button button-secondary", "Open");
    open.type = "button";
    open.addEventListener("click", async () => {
      lookupPhone.value = item.phone;
      try {
        await lookup(item.phone);
        customerCard.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (error) {
        say(friendlyError(error));
      }
    });
    line.appendChild(open);
    list.appendChild(line);
  });
  topList.appendChild(list);
}

async function load() {
  const data = await rpc("staff_loyalty_overview");
  fillSettings(data.settings);
  drawStats(data);
  drawTop(data.top);
}

/* ---------- Start ---------- */

document
  .getElementById("refresh-button")
  .addEventListener("click", async () => {
    try {
      await load();
      if (currentPhone) {
        await lookup(currentPhone);
      }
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
  staff = info;
  if (!staff.permissions.includes("loyalty.manage")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden =
    !staff.permissions.includes("staff.manage");
  welcome.textContent =
    "Signed in as " +
    staff.full_name +
    " (" +
    String(staff.role || "").replace(/_/g, " ") +
    ")";
  try {
    await load();
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
