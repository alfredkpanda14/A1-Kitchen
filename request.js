/* A1 Kitchen: booking form (catering, services, food in advance) */
const B = A1Booking;
const form = document.getElementById("bk-form");
const loadingView = document.getElementById("bk-loading");
const doneView = document.getElementById("bk-done");
const title = document.getElementById("bk-title");
const hello = document.getElementById("bk-hello");
const kindBox = document.getElementById("bk-kinds");
const fields = document.getElementById("bk-fields");
const nameInput = document.getElementById("bk-name");
const phoneInput = document.getElementById("bk-phone");
const emailInput = document.getElementById("bk-email");
const aboutTitle = document.getElementById("bk-about-title");
const typeBox = document.getElementById("bk-type-box");
const typeLabel = document.getElementById("bk-type-label");
const typeSelect = document.getElementById("bk-type");
const dateInput = document.getElementById("bk-date");
const dateLabel = document.getElementById("bk-date-label");
const timeInput = document.getElementById("bk-time");
const timeLabel = document.getElementById("bk-time-label");
const deliveryBox = document.getElementById("bk-delivery-box");
const guestsBox = document.getElementById("bk-guests-box");
const guestsInput = document.getElementById("bk-guests");
const styleBox = document.getElementById("bk-style-box");
const styleSelect = document.getElementById("bk-style");
const locationBox = document.getElementById("bk-location-box");
const locationLabel = document.getElementById("bk-location-label");
const locationInput = document.getElementById("bk-location");
const budgetBox = document.getElementById("bk-budget-box");
const budgetInput = document.getElementById("bk-budget");
const itemsTitle = document.getElementById("bk-items-title");
const itemsHelp = document.getElementById("bk-items-help");
const menuSelect = document.getElementById("bk-menu");
const menuQty = document.getElementById("bk-menu-qty");
const menuAdd = document.getElementById("bk-menu-add");
const ownName = document.getElementById("bk-own-name");
const ownQty = document.getElementById("bk-own-qty");
const ownUnit = document.getElementById("bk-own-unit");
const ownAdd = document.getElementById("bk-own-add");
const itemsMsg = document.getElementById("bk-items-msg");
const itemsList = document.getElementById("bk-items-list");
const detailsInput = document.getElementById("bk-details");
const trap = document.getElementById("bk-website");
const submitButton = document.getElementById("bk-submit");
const message = document.getElementById("bk-msg");

const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
const code = params.get("r");
const CODE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let kind = "";
let items = [];
let menu = [];
const openedAt = Date.now();

function el(tag, className, text) {
  return B.el(tag, className, text);
}

function fillSelect(select, values, placeholder) {
  const keep = select.value;
  select.textContent = "";
  if (placeholder) {
    const first = el("option", null, placeholder);
    first.value = "";
    select.appendChild(first);
  }
  values.forEach((value) => {
    const option = el("option", null, value);
    option.value = value;
    select.appendChild(option);
  });
  if (values.indexOf(keep) >= 0) {
    select.value = keep;
  }
}

/* ---------- The three kinds ---------- */

function buildKinds() {
  Object.keys(B.KINDS).forEach((key) => {
    const info = B.KINDS[key];
    const label = el("label", "booking-kind");
    const input = el("input");
    input.type = "radio";
    input.name = "bk-kind";
    input.value = key;
    const icon = el("span", "booking-kind-icon", info.icon);
    icon.setAttribute("aria-hidden", "true");
    const words = el("span", "booking-kind-words");
    words.append(el("strong", null, info.label), el("small", null, info.help));
    label.append(input, icon, words);
    input.addEventListener("change", () => setKind(key));
    kindBox.appendChild(label);
  });
}

function deliveryValue() {
  const chosen = form.querySelector('input[name="bk-delivery"]:checked');
  return chosen ? chosen.value : "";
}

function showLocation() {
  if (kind === "food") {
    const delivery = deliveryValue() === "delivery";
    locationBox.hidden = !delivery;
    locationLabel.textContent = "Delivery address *";
  } else {
    locationBox.hidden = false;
    locationLabel.textContent =
      kind === "service" ? "Where do you need us? *" : "Where is the event?";
  }
}

function setKind(key) {
  kind = key;
  form.querySelectorAll('input[name="bk-kind"]').forEach((input) => {
    input.checked = input.value === key;
    input.parentNode.classList.toggle("is-chosen", input.checked);
  });
  fields.hidden = false;
  title.textContent =
    key === "food"
      ? "Book Food in Advance"
      : key === "service"
        ? "Book A1 Kitchen's Services"
        : "Request Catering";

  typeBox.hidden = key === "food";
  if (key === "catering") {
    aboutTitle.textContent = "About your event";
    typeLabel.textContent = "Type of event *";
    fillSelect(typeSelect, B.EVENT_TYPES, "Choose the event");
    dateLabel.textContent = "Event date (if you know it)";
    timeLabel.textContent = "Start time";
  } else if (key === "service") {
    aboutTitle.textContent = "What you need";
    typeLabel.textContent = "Which service? *";
    fillSelect(typeSelect, B.SERVICES, "Choose the service");
    dateLabel.textContent = "Date you need us *";
    timeLabel.textContent = "Start time";
  } else {
    aboutTitle.textContent = "When you need the food";
    dateLabel.textContent = "Date you need the food *";
    timeLabel.textContent = "Time you need it";
  }
  deliveryBox.hidden = key !== "food";
  guestsBox.hidden = key === "food";
  styleBox.hidden = key !== "catering";
  budgetBox.hidden = key === "food";
  itemsTitle.textContent =
    key === "food" ? "The food you need *" : "Foods you would like (optional)";
  itemsHelp.textContent =
    key === "food"
      ? "Choose from our menu, type foods that are not on the menu, or do both. Add the quantity of each."
      : "If you already know some foods you would like, choose them from our menu or type them.";
  showLocation();
  message.textContent = "";
}

/* ---------- Choosing foods ---------- */

function priceText(item) {
  const price = toPrice(item.price);
  return price === null ? "price on request" : B.money(price);
}

async function loadMenu() {
  try {
    menu = (await fetchAvailableMenu()) || [];
  } catch (error) {
    menu = loadSavedMenu() || [];
  }
  menuSelect.textContent = "";
  const first = el(
    "option",
    null,
    menu.length ? "Choose a food from the menu" : "The menu could not load",
  );
  first.value = "";
  menuSelect.appendChild(first);
  menu.forEach((item) => {
    const option = el("option", null, item.name + " (" + priceText(item) + ")");
    option.value = item.id;
    menuSelect.appendChild(option);
  });
}

function quantity(input) {
  const n = Number(input.value);
  return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 0;
}

function drawItems() {
  itemsList.textContent = "";
  items.forEach((item, index) => {
    const row = el("li", "booking-chosen-row");
    const name = el("span", "booking-chosen-name", item.name);
    if (item.menu_item_id) {
      name.appendChild(el("span", "booking-tag", "Menu"));
    }
    const qtyId = "bk-q-" + index;
    const qtyLabel = el("label", "visually-hidden", "Quantity of " + item.name);
    qtyLabel.htmlFor = qtyId;
    const qty = el("input");
    qty.type = "number";
    qty.id = qtyId;
    qty.min = "1";
    qty.max = "10000";
    qty.inputMode = "numeric";
    qty.value = String(item.quantity);
    qty.addEventListener("input", () => {
      const n = quantity(qty);
      if (n) {
        item.quantity = n;
      }
    });
    const unit = el("span", "booking-chosen-unit", item.unit || "");
    const remove = el("button", "button button-secondary", "Remove");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove " + item.name);
    remove.addEventListener("click", () => {
      items.splice(index, 1);
      drawItems();
    });
    row.append(name, qtyLabel, qty, unit, remove);
    itemsList.appendChild(row);
  });
}

function addItem(item) {
  if (items.length >= 40) {
    itemsMsg.textContent = "You can add up to 40 foods.";
    return false;
  }
  const same = items.find(
    (old) =>
      (item.menu_item_id && old.menu_item_id === item.menu_item_id) ||
      (!item.menu_item_id &&
        !old.menu_item_id &&
        old.name.toLowerCase() === item.name.toLowerCase() &&
        (old.unit || "") === (item.unit || "")),
  );
  if (same) {
    same.quantity = Math.min(10000, same.quantity + item.quantity);
  } else {
    items.push(item);
  }
  itemsMsg.textContent = "Added: " + B.itemText(item);
  drawItems();
  return true;
}

menuAdd.addEventListener("click", () => {
  const chosen = menu.find((item) => item.id === menuSelect.value);
  if (!chosen) {
    itemsMsg.textContent = "Please choose a food from the menu first.";
    menuSelect.focus();
    return;
  }
  const n = quantity(menuQty);
  if (!n) {
    itemsMsg.textContent = "Please enter a quantity from 1 to 10000.";
    menuQty.focus();
    return;
  }
  if (addItem({ menu_item_id: chosen.id, name: chosen.name, quantity: n })) {
    menuSelect.value = "";
    menuQty.value = "1";
  }
});

ownAdd.addEventListener("click", () => {
  const name = ownName.value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    itemsMsg.textContent = "Please type the name of the food.";
    ownName.focus();
    return;
  }
  const n = quantity(ownQty);
  if (!n) {
    itemsMsg.textContent = "Please enter a quantity from 1 to 10000.";
    ownQty.focus();
    return;
  }
  const unit = ownUnit.value.trim();
  if (addItem({ name: name, quantity: n, unit: unit || undefined })) {
    ownName.value = "";
    ownQty.value = "1";
    ownUnit.value = "";
  }
});

/* ---------- Sending ---------- */

function readForm() {
  return {
    kind: kind,
    full_name: nameInput.value.trim(),
    phone: phoneInput.value.trim(),
    email: emailInput.value.trim(),
    event_type: kind === "food" ? "Food booking" : typeSelect.value,
    event_date: dateInput.value,
    event_time: timeInput.value,
    guest_count: kind === "food" ? "" : guestsInput.value.trim(),
    location: locationBox.hidden ? "" : locationInput.value.trim(),
    service_style: kind === "catering" ? styleSelect.value : "",
    budget: kind === "food" ? "" : budgetInput.value.trim(),
    delivery_method: kind === "food" ? deliveryValue() : "",
    items: items.map((item) => ({
      menu_item_id: item.menu_item_id || null,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit || null,
    })),
    details: detailsInput.value.trim(),
  };
}

function check(data) {
  if (!data.kind) {
    return "Please choose what you would like to book.";
  }
  if (data.full_name.length < 2) {
    nameInput.focus();
    return "Please enter your full name.";
  }
  const digits = data.phone.replace(/\D/g, "").length;
  if (!/^\+?[0-9 ()-]+$/.test(data.phone) || digits < 8 || digits > 15) {
    phoneInput.focus();
    return "Please enter a valid phone number, for example +232 79 123456.";
  }
  if (data.kind !== "food" && !data.event_type) {
    typeSelect.focus();
    return data.kind === "service"
      ? "Please choose the service you would like to book."
      : "Please choose the type of event.";
  }
  if (data.kind !== "catering" && !data.event_date) {
    dateInput.focus();
    return data.kind === "food"
      ? "Please choose the date you need the food."
      : "Please choose the date you need A1 Kitchen.";
  }
  if (data.event_date && data.event_date < B.todayText()) {
    dateInput.focus();
    return "The date cannot be in the past.";
  }
  if (data.kind === "food" && !data.delivery_method) {
    return "Please choose delivery or pickup.";
  }
  if (data.kind === "food" && data.items.length === 0) {
    ownName.focus();
    return "Please choose or type at least one food, with the quantity, then press Add.";
  }
  if (
    (data.delivery_method === "delivery" || data.kind === "service") &&
    data.location.length < 3
  ) {
    locationInput.focus();
    return data.kind === "service"
      ? "Please tell us where you need A1 Kitchen."
      : "Please enter the delivery address.";
  }
  if (data.guest_count) {
    const n = Number(data.guest_count);
    if (!Number.isInteger(n) || n < 1 || n > 5000) {
      guestsInput.focus();
      return "The number of guests must be between 1 and 5000.";
    }
  }
  return "";
}

function showDone(result, name) {
  document.getElementById("bk-done-title").textContent =
    "Thank you, " + (name.split(" ")[0] || "friend") + "!";
  document.getElementById("bk-done-number").textContent = result.request_number;
  const link = B.statusLink(result.code);
  document.getElementById("bk-done-status").href = link;
  document.getElementById("bk-done-whatsapp").href = B.whatsappA1(
    "Hello A1 Kitchen, I have sent my request " +
      result.request_number +
      ". " +
      link,
  );
  const copy = document.getElementById("bk-done-copy");
  copy.addEventListener("click", async () => {
    const note = document.getElementById("bk-done-msg");
    try {
      await navigator.clipboard.writeText(link);
      note.textContent = "Link copied.";
    } catch (error) {
      note.textContent = link;
    }
  });
  form.hidden = true;
  doneView.hidden = false;
  window.scrollTo(0, 0);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (trap.value || Date.now() - openedAt < 2000) {
    message.textContent = "Please wait a moment, then press Send again.";
    return;
  }
  // A food typed but not yet added is added for the customer
  if (ownName.value.trim().length >= 2 && quantity(ownQty)) {
    ownAdd.click();
  }
  const data = readForm();
  const problem = check(data);
  if (problem) {
    message.textContent = problem;
    return;
  }
  submitButton.disabled = true;
  message.textContent = "Sending your request...";
  try {
    const result = await B.callRpc("booking_submit", {
      p_code: code && CODE_PATTERN.test(code) ? code : null,
      p_data: data,
    });
    message.textContent = "";
    showDone(result, data.full_name);
  } catch (error) {
    message.textContent = B.friendly(error);
  }
  submitButton.disabled = false;
});

form.addEventListener("change", (event) => {
  if (event.target.name === "bk-delivery") {
    form.querySelectorAll('input[name="bk-delivery"]').forEach((input) => {
      input.parentNode.classList.toggle("is-chosen", input.checked);
    });
    showLocation();
  }
});

/* ---------- A private link from A1 Kitchen ---------- */

function fillFrom(data) {
  setKind(data.kind || "catering");
  nameInput.value = data.full_name || "";
  phoneInput.value = data.phone || "";
  emailInput.value = data.email || "";
  if (data.event_type && data.status !== "Invited") {
    if (![...typeSelect.options].some((o) => o.value === data.event_type)) {
      const option = el("option", null, data.event_type);
      option.value = data.event_type;
      typeSelect.appendChild(option);
    }
    typeSelect.value = data.event_type;
  }
  dateInput.value = data.event_date || "";
  timeInput.value = data.event_time || "";
  guestsInput.value = data.guest_count || "";
  locationInput.value = data.location || "";
  styleSelect.value = data.service_style || "";
  budgetInput.value = data.budget || "";
  detailsInput.value = data.details || "";
  form.querySelectorAll('input[name="bk-delivery"]').forEach((input) => {
    input.checked = input.value === data.delivery_method;
    input.parentNode.classList.toggle("is-chosen", input.checked);
  });
  items = (data.items || []).map((item) => ({
    menu_item_id: item.menu_item_id,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
  }));
  drawItems();
  showLocation();
  hello.textContent =
    (data.status === "Invited"
      ? "Hello " + (data.full_name || "").split(" ")[0] + ", "
      : "You can still change your request " + data.request_number + ". ") +
    "There is no payment now. A1 Kitchen will contact you to agree the details and the price.";
  submitButton.textContent =
    data.status === "Invited" ? "Send my request" : "Save my changes";
}

async function start() {
  buildKinds();
  fillSelect(styleSelect, B.STYLES, "Choose (optional)");
  dateInput.min = B.todayText();
  const wanted = params.get("k");
  await loadMenu();
  if (code && CODE_PATTERN.test(code)) {
    form.hidden = true;
    loadingView.hidden = false;
    try {
      const data = await B.callRpc("booking_get", { p_code: code });
      if (!data || !data.found) {
        throw new Error("This request link is not valid.");
      }
      if (!data.editable) {
        window.location.replace(B.statusLink(code));
        return;
      }
      fillFrom(data);
    } catch (error) {
      message.textContent = B.friendly(error);
    }
    loadingView.hidden = true;
    form.hidden = false;
    return;
  }
  if (wanted && B.KINDS[wanted]) {
    setKind(wanted);
  }
}

start();
