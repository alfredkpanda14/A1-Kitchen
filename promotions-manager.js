/* A1 Kitchen: Promotions and Discounts (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const form = document.getElementById("promo-form");
const formTitle = document.getElementById("form-title");
const kindSelect = document.getElementById("promo-kind");
const titleInput = document.getElementById("promo-title");
const codeField = document.getElementById("code-field");
const codeInput = document.getElementById("promo-code");
const offType = document.getElementById("off-type");
const offField = document.getElementById("off-field");
const offLabel = document.getElementById("off-label");
const offValue = document.getElementById("off-value");
const minField = document.getElementById("min-field");
const minInput = document.getElementById("promo-min");
const usesField = document.getElementById("uses-field");
const usesInput = document.getElementById("promo-uses");
const startInput = document.getElementById("promo-start");
const endInput = document.getElementById("promo-end");
const foodsField = document.getElementById("foods-field");
const foodSearch = document.getElementById("food-search");
const foodList = document.getElementById("food-list");
const preview = document.getElementById("promo-preview");
const saveButton = document.getElementById("save-button");
const cancelButton = document.getElementById("cancel-button");
const promoList = document.getElementById("promo-list");
const refreshButton = document.getElementById("refresh-button");
const signOutButton = document.getElementById("signout-button");

const KINDS = {
  food: { label: "Food discount", icon: "🏷️" },
  order: { label: "Whole-order discount", icon: "🎉" },
  code: { label: "Promo code", icon: "🎟️" },
  delivery: { label: "Delivery offer", icon: "🛵" },
};

let staff = null;
let foods = [];
let promotions = [];
let today = "";
let editing = null; // the offer being edited, or null for a new one
let chosenFoods = new Set();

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

function can(permission) {
  return Boolean(staff && staff.permissions.includes(permission));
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

function niceDate(text) {
  if (!text) {
    return "";
  }
  const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function numberOrNull(value) {
  if (String(value).trim() === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

/* ---------- The form ---------- */

function setOffOptions(kind) {
  const current = offType.value;
  offType.textContent = "";
  const options = [
    ["percent", "% off"],
    ["amount", "NLe off"],
  ];
  if (kind === "delivery") {
    options.unshift(["free", "Free delivery"]);
  }
  options.forEach(([value, label]) => {
    const option = el("option", null, label);
    option.value = value;
    offType.appendChild(option);
  });
  if (options.some(([value]) => value === current)) {
    offType.value = current;
  }
}

function updateForm() {
  const kind = kindSelect.value;
  setOffOptions(kind);
  codeField.hidden = kind !== "code";
  usesField.hidden = kind !== "code";
  minField.hidden = kind === "food";
  foodsField.hidden = kind !== "food";
  offField.hidden = offType.value === "free";
  offLabel.textContent =
    offType.value === "percent" ? "How much % off" : "How many NLe off";
  if (kind === "food") {
    offLabel.textContent += " each food";
  }
  titleInput.placeholder = {
    food: "e.g. Jollof Week",
    order: "e.g. Big Order Treat",
    code: "e.g. Easter Special",
    delivery: "e.g. Free Delivery Weekend",
  }[kind];
  showPreview();
}

function showPreview() {
  const kind = kindSelect.value;
  const value = Number(offValue.value);
  const min = Number(minInput.value) || 0;
  let text = "";
  if (offType.value === "free") {
    text = "Free delivery";
  } else if (value > 0) {
    text =
      offType.value === "percent" ? value + "% off" : money(value) + " off";
  } else {
    preview.textContent = "";
    return;
  }
  if (kind === "food") {
    const names = foods
      .filter((food) => chosenFoods.has(food.id))
      .map((food) => {
        if (food.price === null || food.price === undefined) {
          return food.name + " (no price, no discount)";
        }
        const price = Number(food.price);
        const off =
          offType.value === "percent"
            ? Math.round(price * value) / 100
            : Math.min(price, value);
        return food.name + ": " + money(price) + " → " + money(price - off);
      });
    text +=
      names.length > 0 ? " · " + names.join(" · ") : " · tick the foods below";
  } else if (kind === "code") {
    text +=
      " your food when the customer types " +
      (codeInput.value.replace(/\s/g, "").toUpperCase() || "the code");
  } else if (kind === "order") {
    text += " the food total";
  } else if (kind === "delivery" && offType.value !== "free") {
    text += " delivery";
  }
  if (kind !== "food" && min > 0) {
    text += ", for orders of " + money(min) + " or more";
  }
  preview.textContent = "Customers will see: " + text + ".";
}

function drawFoods() {
  foodList.textContent = "";
  const query = foodSearch.value.trim().toLowerCase();
  let group = null;
  let groupName = null;
  foods.forEach((food) => {
    if (query && !food.name.toLowerCase().includes(query)) {
      return;
    }
    const name = food.category || "Other";
    if (name !== groupName) {
      group = el("div", "promo-food-group");
      group.appendChild(el("p", "promo-food-category", name));
      foodList.appendChild(group);
      groupName = name;
    }
    const label = el("label", "promo-food");
    const box = el("input");
    box.type = "checkbox";
    box.checked = chosenFoods.has(food.id);
    box.addEventListener("change", () => {
      if (box.checked) {
        chosenFoods.add(food.id);
      } else {
        chosenFoods.delete(food.id);
      }
      showPreview();
    });
    const words =
      food.name +
      " · " +
      (food.price === null || food.price === undefined
        ? "no price"
        : money(food.price)) +
      (food.available ? "" : " · switched off");
    label.append(box, " ", words);
    group.appendChild(label);
  });
  if (!foodList.firstChild) {
    foodList.appendChild(el("p", "field-help", "No foods match your search."));
  }
}

function resetForm() {
  editing = null;
  form.reset();
  chosenFoods = new Set();
  formTitle.textContent = "Add an offer";
  saveButton.textContent = "Save offer";
  cancelButton.hidden = true;
  kindSelect.disabled = false;
  updateForm();
  drawFoods();
}

function startEdit(promo) {
  editing = promo;
  kindSelect.value = promo.kind;
  updateForm();
  titleInput.value = promo.title || "";
  codeInput.value = promo.code || "";
  if (promo.free_delivery) {
    offType.value = "free";
  } else if (promo.percent_off !== null && promo.percent_off !== undefined) {
    offType.value = "percent";
    offValue.value = Number(promo.percent_off);
  } else {
    offType.value = "amount";
    offValue.value = Number(promo.amount_off);
  }
  minInput.value = Number(promo.min_order) > 0 ? Number(promo.min_order) : "";
  usesInput.value = promo.max_uses || "";
  startInput.value = promo.starts_on || "";
  endInput.value = promo.ends_on || "";
  chosenFoods = new Set(promo.menu_item_ids || []);
  formTitle.textContent = "Edit: " + promo.title;
  saveButton.textContent = "Save changes";
  cancelButton.hidden = false;
  updateForm();
  drawFoods();
  document
    .getElementById("form-panel")
    .scrollIntoView({ behavior: "smooth", block: "start" });
  titleInput.focus({ preventScroll: true });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const kind = kindSelect.value;
  const type = offType.value;
  const value = numberOrNull(offValue.value);
  const min = numberOrNull(minInput.value);
  const uses = numberOrNull(usesInput.value);

  if (titleInput.value.trim().length < 3) {
    say("Please give the offer a name (at least 3 letters).");
    titleInput.focus();
    return;
  }
  if (
    kind === "code" &&
    !/^[A-Z0-9]{3,20}$/.test(codeInput.value.replace(/\s/g, "").toUpperCase())
  ) {
    say("The promo code must be 3 to 20 letters or numbers, with no spaces.");
    codeInput.focus();
    return;
  }
  if (type !== "free") {
    if (value === null || Number.isNaN(value) || value <= 0) {
      say("Please enter how much comes off.");
      offValue.focus();
      return;
    }
    if (type === "percent" && value > 100) {
      say("The % off must be between 1 and 100.");
      offValue.focus();
      return;
    }
  }
  if (kind === "food" && chosenFoods.size === 0) {
    say("Please tick at least one food.");
    foodSearch.focus();
    return;
  }
  if (Number.isNaN(min) || (min !== null && min < 0)) {
    say("Please enter a minimum food total of 0 or more, or leave it empty.");
    minInput.focus();
    return;
  }
  if (
    Number.isNaN(uses) ||
    (uses !== null && (uses < 1 || !Number.isInteger(uses)))
  ) {
    say("Please enter a whole number of uses, or leave it empty.");
    usesInput.focus();
    return;
  }
  if (startInput.value && endInput.value && endInput.value < startInput.value) {
    say("The end date must be on or after the start date.");
    endInput.focus();
    return;
  }

  saveButton.disabled = true;
  say("Saving...");
  try {
    await rpc("staff_promotion_save", {
      p_id: editing ? editing.id : null,
      p_kind: kind,
      p_title: titleInput.value,
      p_code: kind === "code" ? codeInput.value : null,
      p_percent_off: type === "percent" ? value : null,
      p_amount_off: type === "amount" ? value : null,
      p_free_delivery: type === "free",
      p_menu_item_ids: kind === "food" ? Array.from(chosenFoods) : [],
      p_min_order: kind === "food" ? 0 : min || 0,
      p_max_uses: kind === "code" ? uses : null,
      p_starts_on: startInput.value || null,
      p_ends_on: endInput.value || null,
      p_active: editing ? editing.active : true,
    });
    const name = titleInput.value.trim();
    const wasEditing = Boolean(editing);
    resetForm();
    await load();
    say(
      wasEditing
        ? "Saved. " + name + " has been updated."
        : "Saved. " + name + " is ready.",
    );
  } catch (error) {
    say(friendlyError(error));
  }
  saveButton.disabled = false;
});

/* ---------- The list ---------- */

function statusOf(promo) {
  if (!promo.active) {
    return { text: "Switched off", kind: "off" };
  }
  if (promo.starts_on && promo.starts_on > today) {
    return { text: "Starts " + niceDate(promo.starts_on), kind: "soon" };
  }
  if (promo.ends_on && promo.ends_on < today) {
    return { text: "Ended", kind: "off" };
  }
  if (
    promo.kind === "code" &&
    promo.max_uses &&
    Number(promo.uses) >= Number(promo.max_uses)
  ) {
    return { text: "Used up", kind: "off" };
  }
  return { text: "Running now", kind: "on" };
}

function shareText(promo) {
  return (
    "🎉 A1 Kitchen offer! Use promo code " +
    promo.code +
    " for " +
    promo.text +
    (promo.ends_on ? ", until " + niceDate(promo.ends_on) : "") +
    ". Order here: https://a1-kitchen.netlify.app/menu.html"
  );
}

function promoCard(promo) {
  const card = el("article", "promo-card");
  const status = statusOf(promo);
  card.classList.add("is-" + status.kind);

  const head = el("div", "promo-card-head");
  head.appendChild(
    el(
      "span",
      "promo-kind",
      KINDS[promo.kind].icon + " " + KINDS[promo.kind].label,
    ),
  );
  head.appendChild(el("span", "promo-status is-" + status.kind, status.text));
  card.appendChild(head);

  const title = el("h3", "promo-card-title", promo.title);
  card.appendChild(title);
  if (promo.code) {
    card.appendChild(el("p", "promo-code-big", promo.code));
  }
  card.appendChild(el("p", "promo-card-text", promo.text));

  const facts = [];
  if (promo.kind === "food") {
    const names = foods
      .filter((food) => (promo.menu_item_ids || []).includes(food.id))
      .map((food) => food.name);
    facts.push("Foods: " + (names.length ? names.join(", ") : "none"));
  }
  facts.push(
    (promo.starts_on ? "From " + niceDate(promo.starts_on) : "From today") +
      (promo.ends_on ? " to " + niceDate(promo.ends_on) : ", no end date"),
  );
  if (promo.kind === "code") {
    facts.push(
      "Used " +
        promo.uses +
        (promo.max_uses ? " of " + promo.max_uses : "") +
        (Number(promo.uses) === 1 && !promo.max_uses ? " time" : " times") +
        " · one use per phone number",
    );
  }
  if (promo.updated_by) {
    facts.push("Last changed by " + promo.updated_by);
  }
  facts.forEach((text) => card.appendChild(el("p", "promo-card-fact", text)));

  const actions = el("div", "promo-card-actions");
  const edit = el("button", "button", "Edit");
  edit.type = "button";
  edit.addEventListener("click", () => startEdit(promo));
  actions.appendChild(edit);

  const toggle = el(
    "button",
    "button button-secondary",
    promo.active ? "Switch off" : "Switch on",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    try {
      await rpc("staff_promotion_switch", {
        p_id: promo.id,
        p_active: !promo.active,
      });
      await load();
      say(
        promo.title +
          (promo.active
            ? " is switched off. Customers no longer see it."
            : " is switched on."),
      );
    } catch (error) {
      say(friendlyError(error));
      toggle.disabled = false;
    }
  });
  actions.appendChild(toggle);

  if (promo.kind === "code") {
    const share = el("a", "button button-secondary", "Share on WhatsApp");
    share.href = "https://wa.me/?text=" + encodeURIComponent(shareText(promo));
    share.target = "_blank";
    share.rel = "noopener";
    actions.appendChild(share);
  }

  const remove = el("button", "button button-danger", "Delete");
  remove.type = "button";
  remove.addEventListener("click", async () => {
    if (
      !window.confirm(
        "Delete " +
          promo.title +
          "?\n\nPast orders keep their discount. This cannot be undone. " +
          "(To pause it instead, press Switch off.)",
      )
    ) {
      return;
    }
    remove.disabled = true;
    try {
      await rpc("staff_promotion_delete", { p_id: promo.id });
      if (editing && editing.id === promo.id) {
        resetForm();
      }
      await load();
      say(promo.title + " has been deleted.");
    } catch (error) {
      say(friendlyError(error));
      remove.disabled = false;
    }
  });
  actions.appendChild(remove);

  card.appendChild(actions);
  return card;
}

function drawList() {
  promoList.textContent = "";
  if (promotions.length === 0) {
    promoList.appendChild(
      el("p", "field-help", "No offers yet. Add your first one above."),
    );
    return;
  }
  const running = promotions.filter(
    (promo) => statusOf(promo).kind === "on",
  ).length;
  promoList.appendChild(
    el(
      "p",
      "field-help",
      promotions.length +
        (promotions.length === 1 ? " offer, " : " offers, ") +
        running +
        " running now.",
    ),
  );
  const grid = el("div", "promo-grid");
  promotions.forEach((promo) => grid.appendChild(promoCard(promo)));
  promoList.appendChild(grid);
}

async function load() {
  const data = await rpc("staff_promotions_list");
  today = data.today;
  foods = data.foods || [];
  promotions = data.promotions || [];
  drawFoods();
  drawList();
  showPreview();
}

/* ---------- Start ---------- */

kindSelect.addEventListener("change", () => {
  updateForm();
  if (kindSelect.value === "delivery") {
    offType.value = "free";
    updateForm();
  }
});
offType.addEventListener("change", updateForm);
[offValue, minInput, codeInput].forEach((input) =>
  input.addEventListener("input", showPreview),
);
foodSearch.addEventListener("input", drawFoods);
cancelButton.addEventListener("click", () => {
  resetForm();
  say("");
});
refreshButton.addEventListener("click", async () => {
  try {
    await load();
    say("Up to date.");
  } catch (error) {
    say(friendlyError(error));
  }
});
signOutButton.addEventListener("click", async () => {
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
  if (!can("promotions.manage")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden = !can("staff.manage");
  welcome.textContent =
    "Signed in as " +
    staff.full_name +
    " (" +
    String(staff.role || "").replace(/_/g, " ") +
    ")";
  updateForm();
  try {
    await load();
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
