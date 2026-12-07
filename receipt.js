/* A1 Kitchen: payment receipt (print it, or save it as a PDF) */
const B = A1Booking;
const code = new URLSearchParams(window.location.hash.replace(/^#/, "")).get(
  "p",
);
const CODE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SVG = "http://www.w3.org/2000/svg";

function $(id) {
  return document.getElementById(id);
}

function drawQr(box, text) {
  if (typeof A1Qr === "undefined") {
    return;
  }
  const qr = A1Qr.make(text, "M");
  const quiet = 3;
  const size = qr.size + quiet * 2;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 " + size + " " + size);
  svg.setAttribute("shape-rendering", "crispEdges");
  const back = document.createElementNS(SVG, "rect");
  back.setAttribute("width", size);
  back.setAttribute("height", size);
  back.setAttribute("fill", "#ffffff");
  svg.appendChild(back);
  let path = "";
  for (let y = 0; y < qr.size; y += 1) {
    for (let x = 0; x < qr.size; x += 1) {
      if (qr.isDark(x, y)) {
        path += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z";
      }
    }
  }
  const dots = document.createElementNS(SVG, "path");
  dots.setAttribute("d", path);
  dots.setAttribute("fill", "#000000");
  svg.appendChild(dots);
  box.textContent = "";
  box.appendChild(svg);
}

function row(label, value, strong) {
  const tr = document.createElement("tr");
  const th = B.el("th", null, label);
  th.scope = "row";
  const td = B.el("td", strong ? "receipt-strong" : null, value);
  tr.append(th, td);
  return tr;
}

function fill(data) {
  const kind = B.kind(data.kind);
  const info = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
  $("rc-contact").textContent = [info.address, info.phone, info.email]
    .filter(Boolean)
    .join(" • ");
  $("rc-kind").textContent = kind.short;
  $("rc-number").textContent = data.receipt_number;
  $("rc-issued").textContent = "Issued " + B.niceDate(data.issued_at);
  $("rc-void").hidden = !data.voided;
  $("rc-name").textContent = data.full_name;
  $("rc-phone").textContent = data.phone;
  $("rc-for").textContent = data.event_type;
  $("rc-request").textContent = "Request " + data.request_number;
  $("rc-date").textContent = data.event_date
    ? (data.kind === "food" ? "Needed on " : "Date: ") +
      B.niceDate(data.event_date, true)
    : "";
  $("rc-amount").textContent = B.money(data.amount);
  $("rc-method").textContent =
    "Paid by " + data.method + " on " + B.niceDate(data.paid_on);

  const table = $("rc-table");
  table.textContent = "";
  if (data.reference) {
    table.appendChild(row("Payment reference", data.reference));
  }
  if (data.agreed_total !== null && data.agreed_total !== undefined) {
    table.appendChild(row("Agreed price", B.money(data.agreed_total)));
    table.appendChild(row("Paid before", B.money(data.paid_before)));
    table.appendChild(row("This payment", B.money(data.amount)));
    table.appendChild(row("Total paid", B.money(data.paid_after), true));
    table.appendChild(row("Left to pay", B.money(data.balance_after), true));
  }

  const balance = Number(data.balance_after) || 0;
  $("rc-state").textContent = data.voided
    ? "This receipt was cancelled and is not valid."
    : balance > 0
      ? Number(data.paid_before) > 0
        ? "PART PAYMENT"
        : "DEPOSIT (PART PAYMENT)"
      : "PAID IN FULL";
  $("rc-state").classList.toggle("is-full", !data.voided && balance <= 0);
  $("rc-note").hidden = !data.note;
  $("rc-note").textContent = data.note ? "Note: " + data.note : "";
  $("rc-by").textContent = data.received_by;
  drawQr($("rc-qr"), B.receiptLink(code));
  $("rc-back").href = B.statusLink(data.request_code);
  document.title = "A1 Kitchen | Receipt " + data.receipt_number;
}

async function load() {
  if (!code || !CODE_PATTERN.test(code)) {
    $("rc-msg").textContent =
      "We could not open this receipt. Please check that you opened the full link.";
    return;
  }
  try {
    const data = await B.callRpc("receipt_get", { p_code: code });
    if (!data || !data.found) {
      throw new Error(
        "We could not find this receipt. Please contact A1 Kitchen.",
      );
    }
    fill(data);
    $("rc-msg").textContent = "";
    $("rc-paper").hidden = false;
    $("rc-tools").hidden = false;
  } catch (error) {
    $("rc-msg").textContent = B.friendly(error);
  }
}

$("rc-print").addEventListener("click", () => window.print());
$("rc-share").addEventListener("click", async () => {
  const link = B.receiptLink(code);
  try {
    if (navigator.share) {
      await navigator.share({ title: document.title, url: link });
    } else {
      await navigator.clipboard.writeText(link);
      $("rc-msg").textContent = "Link copied.";
    }
  } catch (error) {
    /* the person closed the share window */
  }
});
window.addEventListener("hashchange", () => window.location.reload());
load();
