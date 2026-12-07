/* A1 Kitchen: the customer's request status page */
const B = A1Booking;
const code = new URLSearchParams(window.location.hash.replace(/^#/, "")).get(
  "r",
);
const CODE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function $(id) {
  return document.getElementById(id);
}

function show(name) {
  ["rs-loading", "rs-error", "rs-view"].forEach((id) => {
    $(id).hidden = id !== name;
  });
}

function drawSteps(data) {
  const box = $("rs-steps");
  box.textContent = "";
  if (data.status === "Declined") {
    box.hidden = true;
    return;
  }
  const paid = Number(data.paid_total) > 0;
  const steps = [
    ["Request received", Boolean(data.submitted_at)],
    ["Price agreed", Boolean(data.verified_at)],
    [
      "Deposit paid, booking confirmed",
      paid || ["Confirmed", "Completed"].includes(data.status),
    ],
    ["Completed", data.status === "Completed"],
  ];
  steps.forEach(([label, done]) => {
    const item = B.el("li", done ? "is-done" : "", label);
    if (done) {
      item.setAttribute("aria-label", label + " (done)");
    }
    box.appendChild(item);
  });
}

function drawMoney(data) {
  const box = $("rs-money");
  box.textContent = "";
  if (data.agreed_total === null || data.agreed_total === undefined) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const rows = [
    ["Agreed price", B.money(data.agreed_total)],
    [
      "Deposit to confirm",
      Number(data.deposit_amount) > 0 ? B.money(data.deposit_amount) : "",
    ],
    ["Paid so far", B.money(data.paid_total || 0)],
    ["Left to pay", B.money(data.balance)],
  ];
  box.appendChild(B.factList(rows));
}

function drawPay(data) {
  const box = $("rs-pay");
  const deposit = Number(data.deposit_amount) || 0;
  const paid = Number(data.paid_total) || 0;
  const needed = Math.max(deposit - paid, 0);
  const open = ["Verified", "Confirmed"].includes(data.status);
  if (!open || needed <= 0) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  $("rs-pay-amount").textContent = "Deposit to pay: " + B.money(needed);
  $("rs-pay-ref").textContent = data.request_number;
  const ways = $("rs-pay-ways");
  ways.textContent = "";
  const info = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
  [
    ["Orange Money", info.orangeMoneyNumber, info.orangeMoneyName],
    ["Afrimoney", info.afrimoneyNumber, info.afrimoneyName],
  ].forEach(([name, number, owner]) => {
    if (!number) {
      return;
    }
    const row = B.el("li");
    row.append(
      B.el("strong", null, name + ": "),
      B.el("span", "booking-pay-number", number),
      document.createTextNode(owner ? " (" + owner + ")" : ""),
    );
    ways.appendChild(row);
  });
  ways.appendChild(
    B.el("li", null, "Or pay cash at A1 Kitchen and ask for your receipt."),
  );
  $("rs-pay-whatsapp").href = B.whatsappA1(
    "Hello A1 Kitchen, I have paid the deposit of " +
      B.money(needed) +
      " for my request " +
      data.request_number +
      ". " +
      B.statusLink(code),
  );
}

function drawReceipts(data) {
  const list = $("rs-receipt-list");
  list.textContent = "";
  const payments = data.payments || [];
  $("rs-receipts").hidden = payments.length === 0;
  payments.forEach((payment) => {
    const row = B.el("li");
    const link = B.el(
      "a",
      null,
      "Receipt " + payment.receipt_number + ": " + B.money(payment.amount),
    );
    link.href = B.receiptLink(payment.code);
    row.append(
      link,
      B.el(
        "span",
        "field-help",
        " " + B.niceDate(payment.paid_on) + " • " + payment.method,
      ),
    );
    list.appendChild(row);
  });
}

function drawDetails(data) {
  const box = $("rs-details");
  box.textContent = "";
  box.appendChild(
    B.factList(
      [
        ["Name", data.full_name],
        ["Phone", data.phone],
      ].concat(B.detailRows(data)),
    ),
  );
  if (data.items && data.items.length) {
    box.appendChild(B.el("p", "gift-label", "Foods"));
    box.appendChild(B.itemsBlock(data.items));
  }
  if (data.details) {
    box.appendChild(B.el("p", "gift-label", "Other details"));
    box.appendChild(B.el("p", "booking-text", data.details));
  }
}

async function load() {
  if (!code || !CODE_PATTERN.test(code)) {
    show("rs-error");
    return;
  }
  let data;
  try {
    data = await B.callRpc("booking_get", { p_code: code });
  } catch (error) {
    $("rs-error").querySelector(".gift-lead").textContent = B.friendly(error);
    show("rs-error");
    return;
  }
  if (!data || !data.found) {
    show("rs-error");
    return;
  }
  if (data.status === "Invited") {
    window.location.replace(B.formLink(code));
    return;
  }
  const kind = B.kind(data.kind);
  const look = B.status(data.status);
  $("rs-kind").textContent = kind.icon + " " + kind.label;
  $("rs-number").textContent = data.request_number;
  $("rs-status").textContent = look.label;
  $("rs-status").className = "badge " + look.tone;
  document.title = "A1 Kitchen | Request " + data.request_number;
  $("rs-note").hidden = !data.customer_note;
  $("rs-note-text").textContent = data.customer_note || "";
  drawSteps(data);
  drawMoney(data);
  drawPay(data);
  drawReceipts(data);
  drawDetails(data);
  $("rs-edit").hidden = !data.editable;
  $("rs-edit").href = B.formLink(code);
  $("rs-whatsapp").href = B.whatsappA1(
    "Hello A1 Kitchen, I have a question about my request " +
      data.request_number +
      ". " +
      B.statusLink(code),
  );
  show("rs-view");
}

window.addEventListener("hashchange", () => window.location.reload());
load();
