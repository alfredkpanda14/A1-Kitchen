/* A1 Kitchen: order page (details, delivery area and fee, send order) */
const orderForm = document.getElementById("order-form");
const orderSummary = document.getElementById("order-summary");
const orderTotal = document.getElementById("order-total");
const orderMessage = document.getElementById("order-message");
const deliveryMethod = document.getElementById("delivery-method");
const deliveryLocationContainer = document.getElementById(
  "delivery-location-container",
);
const deliveryLocation = document.getElementById("delivery-location");
const submitButton = orderForm.querySelector('button[type="submit"]');
const whatsappSection = document.getElementById("whatsapp-order");
const whatsappLink = document.getElementById("whatsapp-order-link");
const deliveryAreaField = document.getElementById("delivery-area-field");
const deliveryArea = document.getElementById("delivery-area");
const deliveryFeeNote = document.getElementById("delivery-fee-note");
const orderFeeLine = document.getElementById("order-fee-line");
const orderSavings = document.getElementById("order-savings");
const promoInput = document.getElementById("promo-code");
const promoButton = document.getElementById("promo-apply");
const promoMessage = document.getElementById("promo-message");
const pointsBox = document.getElementById("points-box");
const pointsText = document.getElementById("points-text");
const usePointsField = document.getElementById("use-points-field");
const usePoints = document.getElementById("use-points");
const usePointsLabel = document.getElementById("use-points-label");
const voucherInput = document.getElementById("voucher-code");
const voucherButton = document.getElementById("voucher-apply");
const voucherMessage = document.getElementById("voucher-message");

const MAX_PER_ITEM = 20;

const AREA_NOT_LISTED = "__not_listed__";

let cart = [];
let isSubmitting = false;
let areas = [];
let appliedCode = null; // the promo code the customer applied, if any
let points = null; // the customer's loyalty points, when this phone has them
let pointsProof = null; // an earlier order from this phone (proves it is them)
let appliedVoucher = null; // the gift voucher the customer applied, if any

/* A short note above the button explaining what happens next */
const quoteNote = document.createElement("p");
quoteNote.className = "menu-notice";
orderForm.insertBefore(quoteNote, submitButton);

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("a1KitchenCart")) || [];

    return saved
      .filter(
        (item) =>
          item &&
          typeof item.name === "string" &&
          (toPrice(item.price) !== null ||
            item.price === null ||
            item.price === undefined) &&
          Number.isInteger(Number(item.quantity)) &&
          Number(item.quantity) >= 1 &&
          Number(item.quantity) <= MAX_PER_ITEM,
      )
      .map((item) => ({
        name: item.name,
        price: toPrice(item.price),
        quantity: Number(item.quantity),
      }));
  } catch (error) {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("a1KitchenCart", JSON.stringify(cart));
}

function setMessage(text) {
  orderMessage.textContent = text;
}

function hasUnpricedItems() {
  return cart.some((item) => toPrice(item.price) === null);
}

function cartTotal() {
  return cart.reduce(
    (sum, item) => sum + toPrice(item.price) * Number(item.quantity),
    0,
  );
}

/* ---------- Offers and promo code (the server checks them again) ---------- */

function typedCode() {
  return promoInput.value.replace(/\s/g, "").toUpperCase();
}

/* Works out the price the customer will pay, with today's offers */
function pricing() {
  const food = cartTotal();
  const area = selectedArea();
  const fee = area ? Number(area.fee) : 0;
  const result = {
    food: food,
    fee: fee,
    orderOff: 0,
    orderTitle: "",
    usesCode: false,
    deliveryOff: 0,
    deliveryTitle: "",
  };
  if (typeof A1Promos === "undefined") {
    result.total = food + fee;
    return result;
  }

  const auto = A1Promos.bestOrderOffer(food);
  let codeOff = 0;
  if (appliedCode && food >= Number(appliedCode.min_order || 0)) {
    codeOff = A1Promos.cut(
      food,
      appliedCode.percent_off,
      appliedCode.amount_off,
    );
  }
  if (appliedCode && codeOff > 0 && codeOff >= (auto ? auto.off : 0)) {
    result.orderOff = codeOff;
    result.orderTitle = "Promo code " + appliedCode.code;
    result.usesCode = true;
  } else if (auto) {
    result.orderOff = auto.off;
    result.orderTitle = auto.title;
  }

  const delivery = A1Promos.bestDeliveryOffer(food, fee);
  if (delivery) {
    result.deliveryOff = delivery.off;
    result.deliveryTitle = delivery.title;
  }

  const plan = pointsPlan(Math.max(0, food - result.orderOff));
  result.pointsUsed = usePoints.checked ? plan.points : 0;
  result.pointsOff = usePoints.checked ? plan.value : 0;

  result.total = Math.max(
    0,
    Math.max(0, food - result.orderOff) +
      fee -
      result.deliveryOff -
      result.pointsOff,
  );

  // A gift voucher pays last, up to what is left on it
  result.voucherOff = appliedVoucher
    ? Math.min(Number(appliedVoucher.left) || 0, result.total)
    : 0;
  result.total = Math.round((result.total - result.voucherOff) * 100) / 100;
  return result;
}

/* ---------- Gift voucher (the server checks it again) ---------- */

function typedVoucher() {
  return voucherInput.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

function showVoucherResult() {
  if (!appliedVoucher) {
    return;
  }
  let text =
    "✓ Gift voucher for " +
    appliedVoucher.recipient +
    ": " +
    money(appliedVoucher.left) +
    " left.";
  if (needsQuote()) {
    text += " A1 Kitchen will take it off when they send your price.";
  } else {
    const price = pricing();
    if (price.total <= 0) {
      text += " It pays for your whole order!";
    } else {
      text += " Please pay the rest: " + money(price.total) + ".";
    }
  }
  voucherMessage.textContent = text;
}

async function applyVoucher() {
  const code = typedVoucher();
  appliedVoucher = null;
  if (!code) {
    voucherMessage.textContent = "Please type your gift voucher code.";
    displayOrder();
    voucherInput.focus();
    return;
  }
  voucherButton.disabled = true;
  voucherMessage.textContent = "Checking...";
  try {
    const { data, error } = await supabaseClient.rpc("check_gift_voucher", {
      p_code: code,
    });
    if (error) {
      throw error;
    }
    if (data && data.ok) {
      appliedVoucher = data;
    } else {
      voucherMessage.textContent =
        (data && data.message) || "This gift voucher could not be used.";
    }
  } catch (error) {
    voucherMessage.textContent =
      "We could not check your voucher. Please check your internet and try again.";
  }
  voucherButton.disabled = false;
  displayOrder();
}

/* ---------- Loyalty points ---------- */

/* How many points can be used on this much food, and what they are worth */
function pointsPlan(foodLeft) {
  if (!points || !points.enabled) {
    return { points: 0, value: 0 };
  }
  const block = Number(points.block_points);
  const value = Number(points.block_value);
  const blocks = Math.min(
    Math.floor(Number(points.balance) / block),
    Math.floor((foodLeft * Number(points.max_percent)) / 100 / value),
  );
  if (!(blocks > 0)) {
    return { points: 0, value: 0 };
  }
  return { points: blocks * block, value: blocks * value };
}

/* The newest order saved on this phone, if any */
function findPointsProof() {
  const pattern = /^A1-\d{8}-[A-Z0-9]{6}$/;
  const list = [];
  list.push({
    o: (localStorage.getItem("a1KitchenOrderNumber") || "").trim(),
    t: (localStorage.getItem("a1KitchenCustomerToken") || "").trim(),
  });
  try {
    const saved = JSON.parse(localStorage.getItem("a1KitchenMyOrders") || "[]");
    if (Array.isArray(saved)) {
      saved.forEach((item) => item && list.push({ o: item.o, t: item.t }));
    }
  } catch (error) {
    /* nothing saved */
  }
  return list.find((item) => pattern.test(String(item.o)) && item.t) || null;
}

function showPoints() {
  if (!points || !points.enabled) {
    pointsBox.hidden = true;
    usePoints.checked = false;
    return;
  }
  pointsBox.hidden = false;
  const earn =
    "Earn " +
    Number(points.points_per_10) +
    (Number(points.points_per_10) === 1 ? " point" : " points") +
    " for every NLe 10 of food. " +
    points.block_points +
    " points = " +
    money(points.block_value) +
    " off.";
  if (!pointsProof) {
    pointsText.textContent = "⭐ " + earn;
    usePointsField.hidden = true;
    usePoints.checked = false;
    return;
  }
  const balance = Number(points.balance) || 0;
  pointsText.textContent =
    "⭐ You have " +
    balance +
    (balance === 1 ? " point" : " points") +
    " (phone ending " +
    points.phone_end +
    "). " +
    earn;
  const food = cartTotal();
  const plan =
    hasUnpricedItems() || needsQuote()
      ? { points: 0, value: 0 }
      : pointsPlan(Math.max(0, food - pricingWithoutPoints()));
  if (plan.points > 0) {
    usePointsField.hidden = false;
    usePointsLabel.textContent =
      "Use " + plan.points + " points for " + money(plan.value) + " off";
  } else {
    usePointsField.hidden = true;
    usePoints.checked = false;
  }
}

/* The whole-order saving, without points (used to size the points) */
function pricingWithoutPoints() {
  const checked = usePoints.checked;
  usePoints.checked = false;
  const price = pricing();
  usePoints.checked = checked;
  return price.orderOff;
}

async function loadPoints() {
  pointsProof = findPointsProof();
  try {
    if (pointsProof) {
      const { data } = await supabaseClient.rpc("loyalty_balance", {
        p_order_number: pointsProof.o,
        p_customer_token: pointsProof.t,
      });
      if (data && data.ok) {
        points = data;
      } else {
        pointsProof = null;
      }
    }
    if (!points) {
      const { data } = await supabaseClient.rpc("get_loyalty_info");
      points = data && data.enabled ? data : null;
    }
  } catch (error) {
    points = null;
  }
  displayOrder();
}

/* A quote is needed when a food has no price or the area is not listed */
function needsQuote() {
  return (
    hasUnpricedItems() ||
    (deliveryMethod.value === "delivery" &&
      deliveryArea.value === AREA_NOT_LISTED)
  );
}

function showSavings(price) {
  orderSavings.textContent = "";
  const lines = [];
  if (needsQuote()) {
    if (
      appliedCode ||
      (typeof A1Promos !== "undefined" && A1Promos.hasOffers())
    ) {
      lines.push(
        "🎉 Your offers" +
          (appliedCode ? " and promo code " + appliedCode.code : "") +
          " will be included when A1 Kitchen sends your price.",
      );
    }
  } else if (price) {
    if (price.orderOff > 0) {
      lines.push("🎉 " + price.orderTitle + ": − " + money(price.orderOff));
    }
    if (price.deliveryOff > 0) {
      lines.push(
        "🛵 " + price.deliveryTitle + ": − " + money(price.deliveryOff),
      );
    }
    if (price.pointsOff > 0) {
      lines.push(
        "⭐ " + price.pointsUsed + " points: − " + money(price.pointsOff),
      );
    }
    if (price.voucherOff > 0) {
      lines.push("🎁 Gift voucher: − " + money(price.voucherOff));
    }
  }
  lines.forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    orderSavings.appendChild(item);
  });
  orderSavings.hidden = lines.length === 0;
}

function showCodeResult() {
  if (!appliedCode) {
    return;
  }
  const food = cartTotal();
  const min = Number(appliedCode.min_order || 0);
  let text = "✓ " + appliedCode.code + ": " + appliedCode.text + ".";
  if (needsQuote()) {
    text += " A1 Kitchen will include it when they send your price.";
  } else if (food < min) {
    text += " Add " + money(min - food) + " more food to use this code.";
  } else {
    const price = pricing();
    if (!price.usesCode && price.orderOff > 0) {
      text +=
        " Good news: " +
        price.orderTitle +
        " saves you more, so that offer is used instead.";
    }
  }
  promoMessage.textContent = text;
}

async function applyCode() {
  const code = typedCode();
  appliedCode = null;
  if (!code) {
    promoMessage.textContent = "Please type your promo code.";
    displayOrder();
    promoInput.focus();
    return;
  }
  promoButton.disabled = true;
  promoMessage.textContent = "Checking...";
  try {
    const { data, error } = await supabaseClient.rpc("check_promo_code", {
      p_code: code,
    });
    if (error) {
      throw error;
    }
    if (data && data.ok) {
      appliedCode = data;
    } else {
      promoMessage.textContent =
        (data && data.message) || "This promo code could not be used.";
    }
  } catch (error) {
    promoMessage.textContent =
      "We could not check your code. Please check your internet and try again.";
  }
  promoButton.disabled = false;
  displayOrder();
}

/* ---------- Delivery areas and fees ---------- */

function money(value) {
  return "NLe " + Number(value || 0).toLocaleString("en-GB");
}

/* The area the customer picked, or null (pickup, nothing chosen, or not listed) */
function selectedArea() {
  if (deliveryMethod.value !== "delivery") {
    return null;
  }
  return areas.find((area) => area.name === deliveryArea.value) || null;
}

function fillAreas() {
  const chosen = deliveryArea.value;
  deliveryArea.textContent = "";
  const first = document.createElement("option");
  first.value = "";
  first.textContent = "Choose your area";
  deliveryArea.appendChild(first);
  areas.forEach((area) => {
    const option = document.createElement("option");
    option.value = area.name;
    option.textContent = area.name + " — " + money(area.fee);
    deliveryArea.appendChild(option);
  });
  const other = document.createElement("option");
  other.value = AREA_NOT_LISTED;
  other.textContent = "My area is not listed";
  deliveryArea.appendChild(other);
  if (
    chosen &&
    Array.from(deliveryArea.options).some((o) => o.value === chosen)
  ) {
    deliveryArea.value = chosen;
  }
}

async function loadAreas() {
  try {
    const { data, error } = await supabaseClient.rpc("get_delivery_areas");
    if (error) {
      throw error;
    }
    areas = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Could not load delivery areas:", error);
    areas = [];
  }
  if (areas.length > 0) {
    fillAreas();
  }
  updateDeliveryFields();
  displayOrder();
}

function updateAreaNote() {
  const area = selectedArea();
  if (area) {
    deliveryFeeNote.textContent =
      "Delivery fee to " + area.name + ": " + money(area.fee) + ".";
  } else if (deliveryArea.value === AREA_NOT_LISTED) {
    deliveryFeeNote.textContent =
      "No problem. A1 Kitchen will tell you the delivery fee for your location.";
  } else {
    deliveryFeeNote.textContent = "";
  }
}

/* ---------- Notes and button label ---------- */
function updateQuoteInfo() {
  const unpriced = hasUnpricedItems();
  const isDelivery = deliveryMethod.value === "delivery";
  const isPickup = deliveryMethod.value === "pickup";

  const pickupText = isPickup
    ? " For pickup, please confirm the pickup address with A1 Kitchen " +
      "before you collect your order."
    : "";

  if (unpriced) {
    quoteNote.textContent =
      "Prices are confirmed by A1 Kitchen. After you send your order, we " +
      "will contact you with your price and any delivery fee. You pay only " +
      "after you agree." +
      pickupText;
    quoteNote.hidden = false;
    submitButton.textContent = "Send My Order";
  } else if (isDelivery && selectedArea()) {
    const area = selectedArea();
    quoteNote.textContent =
      "Delivery to " +
      area.name +
      " costs " +
      money(area.fee) +
      ", already added to your total. You can pay straight after sending " +
      "your order.";
    quoteNote.hidden = false;
    submitButton.textContent = "Continue to Payment";
  } else if (isDelivery) {
    quoteNote.textContent =
      "A1 Kitchen will add your delivery fee, which depends on your " +
      "location, and then you can pay.";
    quoteNote.hidden = false;
    submitButton.textContent = "Send My Order";
  } else {
    quoteNote.textContent = pickupText.trim();
    quoteNote.hidden = pickupText === "";
    submitButton.textContent = "Continue to Payment";
  }
}

/* ---------- WhatsApp fallback ---------- */

function whatsappNumber() {
  if (typeof SITE_INFO === "undefined" || !SITE_INFO.whatsapp) {
    return "";
  }

  return SITE_INFO.whatsapp.replace(/\D/g, "");
}

function buildWhatsAppMessage() {
  const priced = !hasUnpricedItems();
  const lines = ["Hello A1 Kitchen, I would like to order:"];

  cart.forEach((item) => {
    lines.push(
      "- " +
        item.quantity +
        " × " +
        item.name +
        (priced ? " (NLe " + toPrice(item.price) + " each)" : ""),
    );
  });

  if (priced) {
    lines.push("Total: NLe " + pricing().total);
  }

  if (typedCode()) {
    lines.push("Promo code: " + typedCode());
  }

  const nameValue = document.getElementById("customer-name").value.trim();
  const phoneValue = document.getElementById("phone").value.trim();
  const methodValue = deliveryMethod.value;
  const locationValue = deliveryLocation.value.trim();
  const notesValue = document.getElementById("order-notes").value.trim();

  if (nameValue) {
    lines.push("Name: " + nameValue);
  }

  if (phoneValue) {
    lines.push("Phone: " + phoneValue);
  }

  if (methodValue === "delivery") {
    const area = selectedArea();
    if (area) {
      lines.push("Area: " + area.name + " (delivery fee NLe " + area.fee + ")");
    }
    lines.push("Delivery" + (locationValue ? " to: " + locationValue : ""));
  } else if (methodValue === "pickup") {
    lines.push("Pickup");
  }

  if (notesValue) {
    lines.push("Notes: " + notesValue);
  }

  return lines.join("\n");
}

function updateWhatsAppLink() {
  const number = whatsappNumber();

  if (!number || cart.length === 0) {
    whatsappSection.hidden = true;
    return;
  }

  whatsappSection.hidden = false;
  whatsappLink.href =
    "https://wa.me/" +
    number +
    "?text=" +
    encodeURIComponent(buildWhatsAppMessage());
}

/* ---------- Order summary ---------- */

function displayOrder() {
  orderSummary.textContent = "";

  if (cart.length === 0) {
    const empty = document.createElement("p");
    empty.textContent =
      "Your order is empty. Please return to the menu and add food first.";
    orderSummary.appendChild(empty);
    orderTotal.textContent = "0";
    orderTotal.parentElement.hidden = false;
    updateQuoteInfo();
    updateWhatsAppLink();
    return;
  }

  cart.forEach((item) => {
    const price = toPrice(item.price);

    const row = document.createElement("div");
    row.className = "cart-item";

    const info = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = item.name;
    const line = document.createElement("p");

    const deal =
      typeof A1Promos !== "undefined" ? A1Promos.foodDeal(item.name) : null;

    if (price === null) {
      line.textContent = "Quantity: " + item.quantity;
    } else if (deal && Number(deal.new_price) === price) {
      // On offer: 2 × NLe 150 NLe 135 = NLe 270 (old price crossed out)
      const was = document.createElement("s");
      was.className = "promo-was";
      was.textContent = "NLe " + Number(deal.price);
      line.append(
        item.quantity + " × ",
        was,
        " NLe " + price + " = NLe " + price * item.quantity + " 🏷️",
      );
    } else {
      line.textContent =
        item.quantity + " × NLe " + price + " = NLe " + price * item.quantity;
    }

    info.append(name, line);
    row.appendChild(info);
    orderSummary.appendChild(row);
  });

  const unpriced = hasUnpricedItems();
  const area = selectedArea();
  const price = unpriced ? null : pricing();
  orderTotal.parentElement.hidden = unpriced;

  if (!unpriced) {
    // Before a quote, staff include the offers; otherwise show them now
    orderTotal.textContent = needsQuote()
      ? price.food + price.fee
      : price.total;
  }

  if (area && !unpriced) {
    orderFeeLine.textContent =
      "Food " +
      money(cartTotal()) +
      " + delivery to " +
      area.name +
      " " +
      money(area.fee);
    orderFeeLine.hidden = false;
  } else if (area) {
    orderFeeLine.textContent =
      "Delivery to " + area.name + ": " + money(area.fee);
    orderFeeLine.hidden = false;
  } else {
    orderFeeLine.hidden = true;
  }

  showPoints();
  showSavings(unpriced ? null : pricing());
  showCodeResult();
  showVoucherResult();
  updateAreaNote();

  updateQuoteInfo();
  updateWhatsAppLink();
}

/* Check the live menu so the customer sees today's prices */
async function refreshPrices() {
  if (cart.length === 0) {
    return;
  }

  try {
    const menu = await fetchAvailableMenu();
    const result = syncCartWithMenu(cart, menu);

    cart = result.cart;
    saveCart();
    displayOrder();

    if (result.messages.length > 0) {
      setMessage(result.messages.join(" "));
    }
  } catch (error) {
    console.error("Could not refresh prices:", error);
    // The server always works out the final price, so we can carry on
  }
}

/* ---------- Form ---------- */

function updateDeliveryFields() {
  const isDelivery = deliveryMethod.value === "delivery";

  deliveryLocationContainer.hidden = !isDelivery;
  deliveryLocation.required = isDelivery;
  deliveryAreaField.hidden = !isDelivery || areas.length === 0;
  deliveryArea.required = isDelivery && areas.length > 0;

  if (!isDelivery) {
    deliveryLocation.value = "";
    deliveryArea.value = "";
  }

  displayOrder();
}

function isValidPhone(value) {
  if (!/^\+?[0-9\s\-()]+$/.test(value)) {
    return false;
  }

  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

function showProblem(message, field) {
  setMessage(message);

  if (field) {
    field.focus();
  }
}

function friendlyOrderError(error) {
  const text = (error && error.message) || "";

  if (text.includes("Failed to fetch") || text.includes("NetworkError")) {
    return (
      "We could not reach A1 Kitchen. Please check your internet " +
      "connection and try again."
    );
  }
  if (text.includes("Too many orders") || text.includes("a lot of requests")) {
    return text;
  }
  if (text.startsWith("Gift voucher:")) {
    appliedVoucher = null;
    voucherInput.focus();
    return text + " You can remove the voucher code and send your order.";
  }
  if (text.startsWith("Points:")) {
    usePoints.checked = false;
    return text.replace("Points: ", "") + " You can untick the points box.";
  }
  if (text.startsWith("Promo code:")) {
    appliedCode = null;
    promoInput.focus();
    return text + " You can remove the code and send your order without it.";
  }
  if (text.includes("Delivery area not found")) {
    loadAreas();
    return "Your delivery area has just changed. Please choose your area again.";
  }
  if (text.includes("Food item is unavailable")) {
    const foodName = text.split("unavailable:")[1];
    return (
      "Sorry, " +
      (foodName ? foodName.trim() : "a food in your order") +
      " is no longer available. Please go back to the menu and review your order."
    );
  }

  return (
    "Something went wrong while saving your order. Please try again, " +
    "or contact A1 Kitchen if it keeps happening."
  );
}

deliveryMethod.addEventListener("change", updateDeliveryFields);
deliveryArea.addEventListener("change", displayOrder);
orderForm.addEventListener("input", updateWhatsAppLink);
promoButton.addEventListener("click", applyCode);
usePoints.addEventListener("change", displayOrder);
voucherButton.addEventListener("click", applyVoucher);
voucherInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    applyVoucher();
  }
});
voucherInput.addEventListener("input", () => {
  if (appliedVoucher && typedVoucher() !== appliedVoucher.code) {
    appliedVoucher = null;
    voucherMessage.textContent = "";
    displayOrder();
  }
});
promoInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    applyCode();
  }
});
promoInput.addEventListener("input", () => {
  if (appliedCode && typedCode() !== appliedCode.code) {
    appliedCode = null;
    promoMessage.textContent = "";
    displayOrder();
  }
});
orderForm.addEventListener("change", updateWhatsAppLink);

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (isSubmitting) {
    return;
  }

  if (cart.length === 0) {
    showProblem("Your order is empty. Please return to the menu.");
    return;
  }

  const customerNameField = document.getElementById("customer-name");
  const phoneField = document.getElementById("phone");
  const whatsappField = document.getElementById("whatsapp");

  const customerName = customerNameField.value.trim();
  const phone = phoneField.value.trim();
  const whatsapp = whatsappField.value.trim();
  const method = deliveryMethod.value;
  const location = deliveryLocation.value.trim();
  const deliveryNotes = document.getElementById("delivery-notes").value.trim();
  const orderNotes = document.getElementById("order-notes").value.trim();

  if (customerName.length < 2) {
    showProblem("Please enter your full name.", customerNameField);
    return;
  }

  if (!isValidPhone(phone)) {
    showProblem(
      "Please enter a valid phone number, for example +232 79 123456.",
      phoneField,
    );
    return;
  }

  if (whatsapp !== "" && !isValidPhone(whatsapp)) {
    showProblem(
      "Please enter a valid WhatsApp number, or leave it empty.",
      whatsappField,
    );
    return;
  }

  if (method !== "delivery" && method !== "pickup") {
    showProblem("Please choose delivery or pickup.", deliveryMethod);
    return;
  }

  if (method === "delivery" && areas.length > 0 && deliveryArea.value === "") {
    showProblem(
      'Please choose your area, or "My area is not listed".',
      deliveryArea,
    );
    return;
  }

  if (method === "delivery" && location.length < 5) {
    showProblem(
      "Please enter your delivery location so we can find you.",
      deliveryLocation,
    );
    return;
  }

  isSubmitting = true;
  submitButton.disabled = true;
  setMessage("Submitting your order...");

  const orderDetails = {
    p_full_name: customerName,
    p_phone: phone,
    p_whatsapp: whatsapp || null,
    p_delivery_method: method,
    p_delivery_location: location || null,
    p_delivery_notes: deliveryNotes || null,
    p_order_notes: orderNotes || null,
    p_items: cart.map((item) => ({
      name: item.name,
      quantity: Number(item.quantity),
    })),
    p_delivery_area:
      method === "delivery" && selectedArea() ? selectedArea().name : null,
  };
  // Only send a promo code when the customer typed one
  if (typedCode()) {
    orderDetails.p_promo_code = typedCode();
  }
  // Use points only when ticked (an earlier order proves it is the customer)
  if (usePoints.checked && pointsProof && !usePointsField.hidden) {
    orderDetails.p_points_order = pointsProof.o;
    orderDetails.p_points_token = pointsProof.t;
  }
  // Only send a gift voucher when the customer typed one
  if (typedVoucher()) {
    orderDetails.p_voucher_code = typedVoucher();
  }

  const { data, error } = await supabaseClient.rpc(
    "create_a1_order",
    orderDetails,
  );

  if (error) {
    console.error("A1 Kitchen order submission error:", error);
    setMessage(friendlyOrderError(error));
    isSubmitting = false;
    submitButton.disabled = false;
    return;
  }

  localStorage.setItem("a1KitchenCurrentOrder", JSON.stringify(data));
  localStorage.setItem("a1KitchenOrderNumber", data.order_number);
  localStorage.setItem("a1KitchenCustomerToken", data.customer_token);
  localStorage.setItem(
    "a1KitchenOrderSummary",
    JSON.stringify({
      items: cart.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        price: toPrice(item.price),
      })),
      method: method,
      location: location,
      area: data.delivery_area || null,
      delivery_fee: Number(data.delivery_fee) || 0,
      discount: Number(data.discount) || 0,
      delivery_discount: Number(data.delivery_discount) || 0,
      promo_note: data.promo_note || null,
      voucher_amount: Number(data.voucher_amount) || 0,
    }),
  );
  localStorage.removeItem("a1KitchenCart");

  window.location.href = "payment.html";
});

cart = loadCart();
updateDeliveryFields();
displayOrder();
if (typeof A1Promos !== "undefined") {
  A1Promos.load().then(displayOrder);
}
refreshPrices();
loadAreas();
loadPoints();
