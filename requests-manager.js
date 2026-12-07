/* A1 Kitchen: catering and booking requests (staff) */
const B = A1Booking;
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const summary = document.getElementById("bm-summary");
const signOutButton = document.getElementById("signout-button");
const inviteForm = document.getElementById("invite-form");
const inviteKind = document.getElementById("invite-kind");
const inviteName = document.getElementById("invite-name");
const invitePhone = document.getElementById("invite-phone");
const inviteButton = document.getElementById("invite-button");
const inviteMessage = document.getElementById("invite-message");
const inviteResult = document.getElementById("invite-result");
const tabs = document.getElementById("bm-tabs");
const searchInput = document.getElementById("bm-search");
const list = document.getElementById("bm-list");

const FILTERS = [
  ["Pending", "New"],
  ["Contacted", "Talking"],
  ["Verified", "Price agreed"],
  ["Confirmed", "Confirmed"],
  ["Completed", "Completed"],
  ["Declined", "Not possible"],
  ["Invited", "Waiting for the customer"],
  ["", "All"],
];

let staff = null;
let filter = "Pending";
let canUpdate = false;
let canPay = false;
let searchTimer = null;

/* ---------- Small helpers ---------- */

const el = B.el;

function say(text) {
  dashMessage.textContent = text || "";
}

function can(permission) {
  return Boolean(staff && staff.permissions.includes(permission));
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
    if (error.code === "PGRST301" || /jwt/i.test(error.message || "")) {
      goTo("staff-login.html");
    }
    throw new Error(error.message || "Request failed");
  }
  return data;
}

function button(text, secondary) {
  const node = el(
    "button",
    secondary ? "button button-secondary" : "button",
    text,
  );
  node.type = "button";
  return node;
}

function linkButton(text, href, secondary) {
  const link = el("a", secondary ? "button button-secondary" : "button", text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function firstName(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)[0] || "there"
  );
}

function field(labelText, input, id) {
  const wrap = el("div", "menu-field");
  input.id = id;
  const label = el("label", null, labelText);
  label.htmlFor = id;
  wrap.append(label, input);
  return wrap;
}

function numberInput(value) {
  const input = el("input");
  input.type = "number";
  input.min = "0";
  input.step = "0.01";
  input.inputMode = "decimal";
  if (value !== null && value !== undefined) {
    input.value = String(value);
  }
  return input;
}

/* ---------- WhatsApp messages ---------- */

function inviteText(item) {
  return (
    "Hello " +
    firstName(item.full_name) +
    " 👋\n\nThank you for contacting A1 Kitchen. Please fill in this short form for your " +
    B.kind(item.kind).short.toLowerCase() +
    ", so we can prepare everything:\n" +
    B.formLink(item.code) +
    "\n\nThere is no payment now. We will agree the price with you first.\n\nThank you!\nA1 Kitchen"
  );
}

function priceText(item) {
  const deposit = Number(item.deposit_amount) || 0;
  return (
    "Hello " +
    firstName(item.full_name) +
    ",\n\nThank you for your request " +
    item.request_number +
    ". The agreed price is " +
    B.money(item.agreed_total) +
    "." +
    (deposit > 0
      ? " To confirm your booking, please pay a deposit of " +
        B.money(deposit) +
        ". Deposits are not refundable if you cancel."
      : "") +
    (item.customer_note ? "\n\n" + item.customer_note : "") +
    "\n\nSee the details and how to pay here:\n" +
    B.statusLink(item.code) +
    "\n\nThank you!\nA1 Kitchen"
  );
}

function receiptText(item, receipt) {
  const left = Number(receipt.balance) || 0;
  return (
    "Hello " +
    firstName(item.full_name) +
    ",\n\nThank you! We have received your payment of " +
    B.money(receipt.amount) +
    " for request " +
    item.request_number +
    ". Here is your receipt " +
    receipt.receipt_number +
    ":\n" +
    B.receiptLink(receipt.code) +
    "\n\n" +
    (left > 0
      ? "Left to pay: " + B.money(left) + "."
      : "Your booking is fully paid.") +
    "\n\nA1 Kitchen"
  );
}

function statusText(item, status, note) {
  const name = firstName(item.full_name);
  if (status === "Declined") {
    return (
      "Hello " +
      name +
      ",\n\nThank you for your request " +
      item.request_number +
      ". We are sorry, A1 Kitchen cannot take this booking." +
      (note ? "\n\n" + note : "") +
      "\n\nA1 Kitchen"
    );
  }
  if (status === "Confirmed") {
    return (
      "Hello " +
      name +
      ",\n\nGood news! Your booking " +
      item.request_number +
      " is confirmed. See the details here:\n" +
      B.statusLink(item.code) +
      "\n\nThank you!\nA1 Kitchen"
    );
  }
  if (status === "Completed") {
    return (
      "Hello " +
      name +
      ",\n\nThank you for choosing A1 Kitchen for " +
      item.request_number +
      ". It was a pleasure to serve you!\n\nA1 Kitchen"
    );
  }
  return (
    "Hello " +
    name +
    ",\n\nHere is the latest on your request " +
    item.request_number +
    ":\n" +
    B.statusLink(item.code) +
    "\n\nA1 Kitchen"
  );
}

/* ---------- Panels: price, status, payment ---------- */

function pricePanel(item, area, note) {
  area.textContent = "";
  const id = item.id.slice(0, 8);
  const box = el("div", "booking-panel");
  const total = numberInput(item.agreed_total);
  const deposit = numberInput(item.deposit_amount);
  const message = el("textarea");
  message.rows = 3;
  message.maxLength = 600;
  message.value = item.customer_note || "";
  const privateNote = el("textarea");
  privateNote.rows = 2;
  privateNote.maxLength = 600;
  privateNote.value = item.staff_note || "";
  const grid = el("div", "booking-panel-grid");
  grid.append(
    field("Agreed price (NLe) *", total, "bp-total-" + id),
    field("Deposit to confirm (NLe)", deposit, "bp-dep-" + id),
  );
  const messageField = field(
    "Message to the customer (they will see it)",
    message,
    "bp-msg-" + id,
  );
  const privateField = field(
    "Private note for staff (the customer does not see it)",
    privateNote,
    "bp-note-" + id,
  );
  const quick = el("div", "action-row");
  [30, 50].forEach((percent) => {
    const fill = button(percent + "% deposit", true);
    fill.addEventListener("click", () => {
      const n = Number(total.value);
      if (n > 0) {
        deposit.value = String(Math.round((n * percent) / 100));
      }
    });
    quick.appendChild(fill);
  });
  const save = button("Save the price", false);
  save.addEventListener("click", async () => {
    save.disabled = true;
    note.textContent = "Saving...";
    try {
      await rpc("staff_booking_verify", {
        p_id: item.id,
        p_total: Number(total.value),
        p_deposit: deposit.value === "" ? 0 : Number(deposit.value),
        p_customer_note: message.value,
        p_staff_note: privateNote.value,
      });
      Object.assign(item, {
        agreed_total: Number(total.value),
        deposit_amount: deposit.value === "" ? 0 : Number(deposit.value),
        customer_note: message.value.trim(),
      });
      area.textContent = "";
      const done = el("div", "booking-panel");
      done.appendChild(
        el("p", "success-message", "Price saved. Now send it to the customer:"),
      );
      const row = el("div", "action-row");
      row.appendChild(
        linkButton(
          "Send price on WhatsApp",
          B.whatsappTo(item.phone, priceText(item)),
        ),
      );
      const refresh = button("Done", true);
      refresh.addEventListener("click", () => load());
      row.appendChild(refresh);
      done.appendChild(row);
      area.appendChild(done);
      note.textContent = "";
    } catch (error) {
      note.textContent = friendlyError(error);
      save.disabled = false;
    }
  });
  const row = el("div", "action-row");
  row.appendChild(save);
  box.append(grid, quick, messageField, privateField, row);
  area.appendChild(box);
  total.focus();
}

function statusPanel(item, area, note, status, wording) {
  area.textContent = "";
  const id = item.id.slice(0, 8);
  const box = el("div", "booking-panel");
  const message = el("textarea");
  message.rows = 3;
  message.maxLength = 600;
  box.appendChild(
    field(
      status === "Declined"
        ? "Reason for the customer (optional)"
        : "Message to the customer (optional)",
      message,
      "bs-msg-" + id,
    ),
  );
  const save = button(wording, status !== "Declined");
  save.addEventListener("click", async () => {
    save.disabled = true;
    note.textContent = "Saving...";
    try {
      await rpc("staff_booking_status", {
        p_id: item.id,
        p_status: status,
        p_customer_note: message.value,
      });
      area.textContent = "";
      const done = el("div", "booking-panel");
      done.appendChild(
        el("p", "success-message", "Saved. Let the customer know on WhatsApp:"),
      );
      const row = el("div", "action-row");
      row.appendChild(
        linkButton(
          "Send on WhatsApp",
          B.whatsappTo(
            item.phone,
            statusText(item, status, message.value.trim()),
          ),
        ),
      );
      const refresh = button("Done", true);
      refresh.addEventListener("click", () => load());
      row.appendChild(refresh);
      done.appendChild(row);
      area.appendChild(done);
      note.textContent = "";
    } catch (error) {
      note.textContent = friendlyError(error);
      save.disabled = false;
    }
  });
  const row = el("div", "action-row");
  row.appendChild(save);
  box.appendChild(row);
  area.appendChild(box);
  message.focus();
}

function payPanel(item, area, note) {
  area.textContent = "";
  const id = item.id.slice(0, 8);
  const paid = Number(item.paid_total) || 0;
  const left = Math.max((Number(item.agreed_total) || 0) - paid, 0);
  const depositLeft = Math.max((Number(item.deposit_amount) || 0) - paid, 0);
  const box = el("div", "booking-panel");
  box.appendChild(
    el(
      "p",
      "field-help",
      "Left to pay: " +
        B.money(left) +
        (depositLeft > 0
          ? ". Deposit still needed: " + B.money(depositLeft) + "."
          : "."),
    ),
  );
  const amount = numberInput(depositLeft > 0 ? depositLeft : left);
  const method = el("select");
  B.PAY_METHODS.forEach((name) => {
    const option = el("option", null, name);
    option.value = name;
    method.appendChild(option);
  });
  const reference = el("input");
  reference.type = "text";
  reference.maxLength = 80;
  reference.placeholder = "For example the Orange Money transaction ID";
  const date = el("input");
  date.type = "date";
  date.value = B.todayText();
  date.max = B.todayText();
  const extra = el("input");
  extra.type = "text";
  extra.maxLength = 200;
  const grid = el("div", "booking-panel-grid");
  grid.append(
    field("Amount received (NLe) *", amount, "py-amt-" + id),
    field("Paid by *", method, "py-method-" + id),
    field("Payment reference", reference, "py-ref-" + id),
    field("Date paid *", date, "py-date-" + id),
    field("Note on the receipt (optional)", extra, "py-note-" + id),
  );
  const save = button("Save payment and make the receipt", false);
  save.addEventListener("click", async () => {
    const value = Number(amount.value);
    if (!(value > 0)) {
      note.textContent = "Please enter the amount received.";
      amount.focus();
      return;
    }
    save.disabled = true;
    note.textContent = "Saving...";
    try {
      const receipt = await rpc("staff_booking_pay", {
        p_id: item.id,
        p_amount: value,
        p_method: method.value,
        p_reference: reference.value.trim() || null,
        p_paid_on: date.value || null,
        p_note: extra.value.trim() || null,
      });
      receipt.amount = value;
      area.textContent = "";
      const done = el("div", "booking-panel");
      done.appendChild(
        el(
          "p",
          "success-message",
          "Receipt " +
            receipt.receipt_number +
            " is ready. The booking is confirmed.",
        ),
      );
      const row = el("div", "action-row");
      row.append(
        linkButton(
          "Send receipt on WhatsApp",
          B.whatsappTo(item.phone, receiptText(item, receipt)),
        ),
        linkButton("Open the receipt", B.receiptLink(receipt.code), true),
      );
      const refresh = button("Done", true);
      refresh.addEventListener("click", () => load());
      row.appendChild(refresh);
      done.appendChild(row);
      area.appendChild(done);
      note.textContent = "";
    } catch (error) {
      note.textContent = friendlyError(error);
      save.disabled = false;
    }
  });
  const row = el("div", "action-row");
  row.appendChild(save);
  box.append(grid, row);
  area.appendChild(box);
  amount.focus();
}

function receiptList(item, note) {
  const wrap = el("div", "booking-receipt-box");
  wrap.appendChild(el("p", "gift-label", "Payments and receipts"));
  const listBox = el("ul", "booking-receipts");
  let paidSoFar = 0;
  item.payments.forEach((payment) => {
    const row = el("li", payment.voided ? "is-void" : "");
    const text = el(
      "span",
      null,
      payment.receipt_number +
        ": " +
        B.money(payment.amount) +
        " • " +
        payment.method +
        " • " +
        B.niceDate(payment.paid_on) +
        " • by " +
        payment.received_by +
        (payment.voided ? " • CANCELLED: " + payment.void_reason : ""),
    );
    row.appendChild(text);
    const actions = el("span", "booking-receipt-actions");
    actions.appendChild(linkButton("Open", B.receiptLink(payment.code), true));
    if (!payment.voided) {
      paidSoFar += Number(payment.amount);
      actions.appendChild(
        linkButton(
          "WhatsApp",
          B.whatsappTo(
            item.phone,
            receiptText(item, {
              amount: payment.amount,
              receipt_number: payment.receipt_number,
              code: payment.code,
              balance: Math.max(Number(item.agreed_total) - paidSoFar, 0),
            }),
          ),
          true,
        ),
      );
      if (canPay) {
        const cancel = button("Cancel receipt", true);
        cancel.addEventListener("click", () => {
          const reasonBox = el("div", "booking-panel");
          const reason = el("input");
          reason.type = "text";
          reason.maxLength = 200;
          reasonBox.appendChild(
            field(
              "Why is this receipt cancelled? *",
              reason,
              "vr-" + payment.id.slice(0, 8),
            ),
          );
          const confirm = button("Yes, cancel this receipt", true);
          confirm.addEventListener("click", async () => {
            confirm.disabled = true;
            try {
              await rpc("staff_booking_void_payment", {
                p_payment_id: payment.id,
                p_reason: reason.value.trim(),
              });
              say("Receipt " + payment.receipt_number + " was cancelled.");
              await load();
            } catch (error) {
              note.textContent = friendlyError(error);
              confirm.disabled = false;
            }
          });
          reasonBox.appendChild(confirm);
          row.appendChild(reasonBox);
          cancel.disabled = true;
          reason.focus();
        });
        actions.appendChild(cancel);
      }
    }
    row.appendChild(actions);
    listBox.appendChild(row);
  });
  wrap.appendChild(listBox);
  return wrap;
}

/* ---------- One request ---------- */

function card(item) {
  const box = el("div", "card order-card booking-row");
  const kind = B.kind(item.kind);
  const look = B.status(item.status);
  const top = el("div", "cert-card-top");
  const heading = el("div");
  heading.appendChild(el("h3", null, item.full_name));
  const badges = el("p");
  badges.append(
    el("span", "badge badge-occasion", kind.icon + " " + kind.short),
    el("span", "badge " + look.tone, look.label),
  );
  if (item.source === "link") {
    badges.appendChild(el("span", "badge", "Sent by staff"));
  }
  heading.appendChild(badges);
  top.append(heading, el("span", "cert-number", item.request_number));
  box.appendChild(top);

  const note = el("p", "success-message");
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  const area = el("div", "gift-edit-area");

  if (item.status === "Invited") {
    box.appendChild(
      el(
        "p",
        "gift-facts",
        "📞 " +
          item.phone +
          "   •   Form link created " +
          B.niceDate(item.created_at) +
          (item.invited_by ? " by " + item.invited_by : ""),
      ),
    );
    box.appendChild(el("p", "gift-link", B.formLink(item.code)));
    const row = el("div", "action-row");
    row.appendChild(
      linkButton(
        "Send form on WhatsApp",
        B.whatsappTo(item.phone, inviteText(item)),
      ),
    );
    box.append(row, note);
    return box;
  }

  box.appendChild(
    B.factList(
      [
        ["Phone", item.phone],
        ["Email", item.email],
      ]
        .concat(B.detailRows(item))
        .concat([["Received", B.niceDate(item.created_at)]]),
    ),
  );
  if (item.items && item.items.length) {
    box.appendChild(el("p", "gift-label", "Foods"));
    box.appendChild(B.itemsBlock(item.items));
  }
  if (item.details) {
    box.appendChild(el("p", "booking-text", item.details));
  }

  if (item.agreed_total !== null && item.agreed_total !== undefined) {
    const paid = Number(item.paid_total) || 0;
    const money = el("div", "booking-money");
    money.appendChild(
      B.factList([
        ["Agreed price", B.money(item.agreed_total)],
        [
          "Deposit",
          Number(item.deposit_amount) > 0 ? B.money(item.deposit_amount) : "",
        ],
        ["Paid", B.money(paid)],
        ["Left to pay", B.money(Math.max(Number(item.agreed_total) - paid, 0))],
        ["Price agreed by", item.verified_by],
      ]),
    );
    box.appendChild(money);
  }
  if (item.customer_note) {
    box.appendChild(
      el("p", "field-help", "Message to customer: " + item.customer_note),
    );
  }
  if (item.staff_note) {
    box.appendChild(el("p", "field-help", "🔒 Staff note: " + item.staff_note));
  }
  if (item.payments && item.payments.length) {
    box.appendChild(receiptList(item, note));
  }

  const row = el("div", "action-row");
  const closed = item.status === "Declined" || item.status === "Completed";
  if (canUpdate && !closed) {
    const price = button(
      item.agreed_total ? "Change the price" : "Set the price",
      Boolean(item.agreed_total),
    );
    price.addEventListener("click", () => pricePanel(item, area, note));
    row.appendChild(price);
  }
  if (canPay && item.agreed_total && !closed) {
    const left = Number(item.agreed_total) - (Number(item.paid_total) || 0) > 0;
    if (left) {
      const pay = button("Record a payment", false);
      pay.addEventListener("click", () => payPanel(item, area, note));
      row.appendChild(pay);
    }
  }
  if (canUpdate) {
    const options = [];
    if (item.status === "Pending") {
      options.push(["Contacted", "We contacted them"]);
    }
    if (
      item.agreed_total &&
      ["Verified", "Contacted", "Pending"].includes(item.status)
    ) {
      options.push(["Confirmed", "Confirm the booking"]);
    }
    if (item.status === "Confirmed") {
      options.push(["Completed", "Mark completed"]);
    }
    if (!closed) {
      options.push(["Declined", "Not possible"]);
    }
    if (closed) {
      options.push(["Pending", "Open it again"]);
    }
    options.forEach(([status, wording]) => {
      const action = button(wording, true);
      action.addEventListener("click", () =>
        statusPanel(item, area, note, status, wording),
      );
      row.appendChild(action);
    });
  }
  row.appendChild(
    linkButton(
      "WhatsApp customer",
      B.whatsappTo(item.phone, statusText(item, item.status, "")),
      true,
    ),
  );
  row.appendChild(linkButton("Customer's page", B.statusLink(item.code), true));
  box.append(row, area, note);
  return box;
}

/* ---------- The list ---------- */

function drawTabs(counts) {
  tabs.textContent = "";
  FILTERS.forEach(([value, label]) => {
    const count = value ? Number((counts || {})[value]) || 0 : null;
    const tab = button(
      label + (count !== null ? " (" + count + ")" : ""),
      value !== filter,
    );
    tab.setAttribute("aria-pressed", value === filter ? "true" : "false");
    tab.addEventListener("click", () => {
      filter = value;
      load().catch((error) => say(friendlyError(error)));
    });
    tabs.appendChild(tab);
  });
}

async function load() {
  const data = await rpc("staff_booking_list", {
    p_status: filter || null,
    p_search: searchInput.value.trim() || null,
  });
  canUpdate = Boolean(data && data.can_update);
  canPay = Boolean(data && data.can_pay);
  const counts = (data && data.counts) || {};
  drawTabs(counts);
  summary.textContent =
    (counts.Pending || 0) +
    " new  •  " +
    (counts.Verified || 0) +
    " waiting for a deposit  •  " +
    (counts.Confirmed || 0) +
    " confirmed";
  list.textContent = "";
  const items = (data && data.items) || [];
  if (items.length === 0) {
    list.appendChild(
      el(
        "p",
        "guide-empty",
        searchInput.value.trim()
          ? "Nothing matches your search."
          : "Nothing here yet.",
      ),
    );
    return;
  }
  items.forEach((item) => list.appendChild(card(item)));
}

/* ---------- Sending a form link ---------- */

inviteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  inviteResult.textContent = "";
  if (inviteName.value.trim().length < 2) {
    inviteMessage.textContent = "Please enter the customer's name.";
    inviteName.focus();
    return;
  }
  if (invitePhone.value.replace(/\D/g, "").length < 8) {
    inviteMessage.textContent = "Please enter the customer's phone number.";
    invitePhone.focus();
    return;
  }
  inviteButton.disabled = true;
  inviteMessage.textContent = "Creating...";
  try {
    const created = await rpc("staff_booking_invite", {
      p_kind: inviteKind.value,
      p_name: inviteName.value.trim(),
      p_phone: invitePhone.value.trim(),
    });
    const item = {
      code: created.code,
      kind: inviteKind.value,
      full_name: inviteName.value.trim(),
      phone: invitePhone.value.trim(),
    };
    inviteMessage.textContent =
      "Form link " +
      created.request_number +
      " created for " +
      item.full_name +
      ". Now send it:";
    const box = el("div", "card gift-new");
    box.appendChild(el("p", "gift-link", B.formLink(item.code)));
    const row = el("div", "action-row");
    row.appendChild(
      linkButton(
        "Send on WhatsApp",
        B.whatsappTo(item.phone, inviteText(item)),
      ),
    );
    box.appendChild(row);
    inviteResult.appendChild(box);
    inviteForm.reset();
    filter = "Invited";
    await load();
  } catch (error) {
    inviteMessage.textContent = friendlyError(error);
  }
  inviteButton.disabled = false;
});

/* ---------- Start ---------- */

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    load().catch((error) => say(friendlyError(error)));
  }, 350);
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
  if (!can("catering.view")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden = !can("staff.manage");
  inviteForm.closest("section").hidden = !can("catering.update");
  Object.keys(B.KINDS).forEach((key) => {
    const option = el("option", null, B.KINDS[key].label);
    option.value = key;
    inviteKind.appendChild(option);
  });
  welcome.textContent =
    "Signed in as " +
    staff.full_name +
    " (" +
    String(staff.role || "").replace(/_/g, " ") +
    ")";
  try {
    await load();
  } catch (error) {
    say(friendlyError(error));
  }
}

start();
