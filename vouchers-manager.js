/* A1 Kitchen: Gift Vouchers (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const form = document.getElementById("voucher-form");
const valueInput = document.getElementById("v-value");
const recipientInput = document.getElementById("v-recipient");
const fromInput = document.getElementById("v-from");
const phoneInput = document.getElementById("v-phone");
const endInput = document.getElementById("v-end");
const messageInput = document.getElementById("v-message");
const saveButton = document.getElementById("v-save");
const searchInput = document.getElementById("v-search");
const voucherList = document.getElementById("voucher-list");
const printArea = document.getElementById("voucher-print");

const SITE = "https://a1-kitchen.netlify.app";
const KIND_WORDS = {
  order: "Used on",
  manual: "Used by hand",
  restore: "Given back",
};

let staff = null;
let vouchers = [];
let today = "";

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

function niceDate(text) {
  if (!text) {
    return "";
  }
  const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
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

/* One year from today, as the default end date */
function inOneYear() {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
}

/* ---------- Make a voucher ---------- */

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const value = Number(valueInput.value);
  if (!(value > 0)) {
    say("Please enter the voucher value in NLe.");
    valueInput.focus();
    return;
  }
  if (recipientInput.value.trim().length < 2) {
    say("Please write who the voucher is for.");
    recipientInput.focus();
    return;
  }
  saveButton.disabled = true;
  say("Making the voucher...");
  try {
    const result = await rpc("staff_voucher_create", {
      p_value: value,
      p_recipient: recipientInput.value,
      p_from_name: fromInput.value || null,
      p_message: messageInput.value || null,
      p_buyer_phone: phoneInput.value || null,
      p_expires_on: endInput.value || null,
    });
    form.reset();
    endInput.value = inOneYear();
    await load();
    say(
      "Done! Voucher " +
        result.code +
        " is ready. Press Print or Share on WhatsApp below.",
    );
  } catch (error) {
    say(friendlyError(error));
  }
  saveButton.disabled = false;
});

/* ---------- Print and share ---------- */

function shareText(voucher) {
  return (
    "🎁 A gift for you from A1 Kitchen!\n\n" +
    "For: " +
    voucher.recipient +
    (voucher.from_name ? "\nFrom: " + voucher.from_name : "") +
    (voucher.message ? "\n\n" + voucher.message : "") +
    "\n\nValue: " +
    money(voucher.value) +
    "\nVoucher code: " +
    voucher.code +
    (voucher.expires_on ? "\nUse it by: " + niceDate(voucher.expires_on) : "") +
    "\n\nHow to use it: choose your food at " +
    SITE +
    '/menu.html, then type the code in the "Have a gift voucher?" box ' +
    "on the order page."
  );
}

function printVoucher(voucher) {
  printArea.textContent = "";
  const card = el("div", "voucher-card");

  const logo = el("img", "voucher-logo");
  logo.src = "images/logo-mark.png";
  logo.alt = "";
  card.appendChild(logo);
  card.appendChild(el("p", "voucher-brand", "A1 KITCHEN"));
  card.appendChild(el("h1", "voucher-heading", "Gift Voucher"));
  card.appendChild(el("p", "voucher-value", money(voucher.value)));
  card.appendChild(el("p", "voucher-for", "For " + voucher.recipient));
  if (voucher.from_name) {
    card.appendChild(el("p", "voucher-from", "From " + voucher.from_name));
  }
  if (voucher.message) {
    card.appendChild(el("p", "voucher-message", voucher.message));
  }
  card.appendChild(el("p", "voucher-code-label", "Voucher code"));
  card.appendChild(el("p", "voucher-code", voucher.code));
  card.appendChild(
    el(
      "p",
      "voucher-how",
      "Order at " +
        SITE.replace("https://", "") +
        ' and type this code in the "Have a gift voucher?" box.' +
        (voucher.expires_on
          ? " Use it by " + niceDate(voucher.expires_on) + "."
          : ""),
    ),
  );
  printArea.appendChild(card);

  document.body.classList.add("is-printing-voucher");
  const done = () => {
    document.body.classList.remove("is-printing-voucher");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  // Wait for the logo so it appears on the paper
  if (logo.complete) {
    window.print();
  } else {
    logo.addEventListener("load", () => window.print(), { once: true });
    logo.addEventListener("error", () => window.print(), { once: true });
  }
}

/* ---------- The list ---------- */

function statusOf(voucher) {
  if (!voucher.active) {
    return { text: "Switched off", kind: "off" };
  }
  if (voucher.expires_on && voucher.expires_on < today) {
    return { text: "Ended", kind: "off" };
  }
  if (Number(voucher.left) <= 0) {
    return { text: "Fully used", kind: "off" };
  }
  return { text: "Can be used", kind: "on" };
}

function voucherCard(voucher) {
  const card = el("article", "promo-card");
  const status = statusOf(voucher);
  card.classList.add("is-" + status.kind);

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "🎁 Gift voucher"));
  head.appendChild(el("span", "promo-status is-" + status.kind, status.text));
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", "For " + voucher.recipient));
  card.appendChild(el("p", "promo-code-big", voucher.code));
  card.appendChild(
    el(
      "p",
      "promo-card-text",
      money(voucher.left) + " left of " + money(voucher.value),
    ),
  );

  const facts = [];
  if (voucher.from_name) {
    facts.push("From " + voucher.from_name);
  }
  if (voucher.buyer_phone) {
    facts.push("Buyer's phone: " + voucher.buyer_phone);
  }
  facts.push(
    voucher.expires_on
      ? "Use by " + niceDate(voucher.expires_on)
      : "No end date",
  );
  facts.push(
    "Made by " +
      (voucher.created_by || "staff") +
      " · " +
      niceTime(voucher.created_at),
  );
  facts.forEach((text) => card.appendChild(el("p", "promo-card-fact", text)));

  // History (folded)
  if (voucher.uses && voucher.uses.length > 0) {
    const details = el("details", "voucher-history");
    details.appendChild(
      el("summary", null, "History (" + voucher.uses.length + ")"),
    );
    const list = el("ul", "loyalty-history");
    voucher.uses.forEach((use) => {
      const line = el("li", use.amount > 0 ? "is-minus" : "is-plus");
      line.appendChild(
        el(
          "strong",
          "loyalty-points",
          (use.amount > 0 ? "− " : "+ ") + money(Math.abs(use.amount)),
        ),
      );
      line.appendChild(
        el(
          "span",
          null,
          (KIND_WORDS[use.kind] || use.kind) +
            (use.note ? ": " + use.note : "") +
            (use.staff ? " (by " + use.staff + ")" : "") +
            " · " +
            niceTime(use.at),
        ),
      );
      list.appendChild(line);
    });
    details.appendChild(list);
    card.appendChild(details);
  }

  // Use by hand (folded)
  const hand = el("details", "voucher-hand");
  hand.appendChild(el("summary", null, "Use by hand"));
  const amountLabel = el("label", null, "Amount (NLe)");
  const amountInput = el("input");
  amountInput.type = "number";
  amountInput.step = "0.01";
  amountInput.inputMode = "decimal";
  amountInput.id = "use-amount-" + voucher.id;
  amountLabel.htmlFor = amountInput.id;
  const noteLabel = el("label", null, "Note (e.g. order number)");
  const noteInput = el("input");
  noteInput.type = "text";
  noteInput.maxLength = 120;
  noteInput.id = "use-note-" + voucher.id;
  noteLabel.htmlFor = noteInput.id;
  const useButton = el("button", "button", "Take off the voucher");
  useButton.type = "button";
  useButton.addEventListener("click", async () => {
    const amount = Number(amountInput.value);
    if (!amount) {
      say("Please enter the amount. (Use − to put money back, e.g. -20.)");
      amountInput.focus();
      return;
    }
    if (noteInput.value.trim().length < 3) {
      say("Please write a short note, such as the order number.");
      noteInput.focus();
      return;
    }
    useButton.disabled = true;
    try {
      const result = await rpc("staff_voucher_use", {
        p_id: voucher.id,
        p_amount: amount,
        p_note: noteInput.value,
      });
      await load();
      say(
        "Saved. " + voucher.code + " now has " + money(result.left) + " left.",
      );
    } catch (error) {
      say(friendlyError(error));
      useButton.disabled = false;
    }
  });
  hand.append(amountLabel, amountInput, noteLabel, noteInput, useButton);
  card.appendChild(hand);

  // Buttons
  const actions = el("div", "promo-card-actions");
  const print = el("button", "button", "Print");
  print.type = "button";
  print.addEventListener("click", () => printVoucher(voucher));
  actions.appendChild(print);

  const share = el("a", "button button-secondary", "Share on WhatsApp");
  share.href = "https://wa.me/?text=" + encodeURIComponent(shareText(voucher));
  share.target = "_blank";
  share.rel = "noopener";
  actions.appendChild(share);

  const toggle = el(
    "button",
    "button button-secondary",
    voucher.active ? "Switch off" : "Switch on",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      voucher.active &&
      !window.confirm(
        "Switch off " +
          voucher.code +
          "? It cannot be used until you switch it on again.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_voucher_switch", {
        p_id: voucher.id,
        p_active: !voucher.active,
      });
      await load();
      say(
        voucher.code +
          (voucher.active ? " is switched off." : " is switched on."),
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

function drawList() {
  voucherList.textContent = "";
  const query = searchInput.value.trim().toLowerCase();
  const shown = vouchers.filter(
    (voucher) =>
      !query ||
      voucher.code.toLowerCase().includes(query.replace(/[^a-z0-9]/g, "")) ||
      String(voucher.recipient).toLowerCase().includes(query) ||
      String(voucher.from_name || "")
        .toLowerCase()
        .includes(query),
  );
  if (vouchers.length === 0) {
    voucherList.appendChild(
      el("p", "field-help", "No vouchers yet. Make your first one above."),
    );
    return;
  }
  const open = vouchers.filter((v) => statusOf(v).kind === "on");
  const owed = open.reduce((sum, v) => sum + Number(v.left), 0);
  voucherList.appendChild(
    el(
      "p",
      "field-help",
      vouchers.length +
        (vouchers.length === 1 ? " voucher, " : " vouchers, ") +
        open.length +
        " can still be used (" +
        money(owed) +
        " not yet spent).",
    ),
  );
  if (shown.length === 0) {
    voucherList.appendChild(
      el("p", "field-help", "No voucher matches your search."),
    );
    return;
  }
  const grid = el("div", "promo-grid");
  shown.forEach((voucher) => grid.appendChild(voucherCard(voucher)));
  voucherList.appendChild(grid);
}

async function load() {
  const data = await rpc("staff_vouchers_list");
  today = data.today;
  vouchers = data.vouchers || [];
  drawList();
}

/* ---------- Start ---------- */

searchInput.addEventListener("input", drawList);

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
  staff = info;
  if (!staff.permissions.includes("vouchers.manage")) {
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
  endInput.value = inOneYear();
  try {
    await load();
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
