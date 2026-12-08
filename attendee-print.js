/* A1 Kitchen: a designed attendee list to save as PDF or print */
const message = document.getElementById("print-message");
const printButton = document.getElementById("print-button");
const sheet = document.getElementById("print-sheet");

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
  message.textContent = text || "";
}

function money(value) {
  return Number(value || 0).toLocaleString("en-GB");
}

function longDate(text) {
  const date = new Date(String(text || "").slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function stamp(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function rpc(name, params) {
  const { data, error } = await supabaseClient.rpc(name, params || {});
  if (error) {
    if (error.code === "PGRST301" || /jwt/i.test(error.message || "")) {
      window.location.href = "staff-login.html";
    }
    throw new Error(error.message || "Request failed");
  }
  return data;
}

function summaryBox(label, value) {
  const box = el("div", "print-stat");
  box.append(el("strong", null, String(value)), el("span", null, label));
  return box;
}

function draw(item, result, staffName) {
  const rows = result.rows || [];
  const title = result.title || item.title || "Event";
  document.getElementById("print-title").textContent = title;
  document.getElementById("print-date").textContent = longDate(item.event_date);

  const people = rows.reduce((sum, row) => sum + Number(row.people || 0), 0);
  const paid = rows.reduce((sum, row) => sum + Number(row.paid || 0), 0);
  const balance = rows.reduce((sum, row) => sum + Number(row.balance || 0), 0);
  const cameIn = rows.filter((row) => row.entered_at).length;

  const summary = document.getElementById("print-summary");
  summary.append(
    summaryBox("Registrations", rows.length),
    summaryBox("People", people),
    summaryBox("Paid (NLe)", money(paid)),
    summaryBox("Balance (NLe)", money(balance)),
    summaryBox("Came in", cameIn + " of " + rows.length),
  );

  const body = document.getElementById("print-rows");
  rows.forEach((row, index) => {
    const tr = el("tr");
    const ended = row.status && row.status !== "Registered";
    if (ended) {
      tr.className = "is-muted";
    }
    [
      [String(index + 1), "num"],
      [row.reg_number || "", ""],
      [row.full_name || "", "name"],
      [row.phone || "", ""],
      [String(row.people || 0), "num"],
      [row.tickets || "", "small"],
      [money(row.paid), "num"],
      [money(row.balance), Number(row.balance) > 0 ? "num is-owing" : "num"],
      [row.payment_status || "", "small"],
      [row.entered_at ? "✓ " + stamp(row.entered_at) : "", "small"],
    ].forEach(([text, className]) => {
      tr.appendChild(el("td", className || null, text));
    });
    body.appendChild(tr);
  });

  if (rows.length === 0) {
    const tr = el("tr");
    const td = el("td", null, "Nobody has registered yet.");
    td.colSpan = 10;
    tr.appendChild(td);
    body.appendChild(tr);
  }

  const total = document.getElementById("print-total");
  const label = el("td", null, "Total");
  label.colSpan = 4;
  total.append(
    label,
    el("td", "num", String(people)),
    el("td"),
    el("td", "num", money(paid)),
    el("td", "num", money(balance)),
    el("td"),
    el("td", "small", cameIn + " came in"),
  );

  const now = new Date().toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  document.getElementById("print-made").textContent =
    "Made by " + staffName + " on " + now + "  ·  A1 Kitchen, Freetown";

  // The PDF file name comes from the page title
  document.title =
    "A1-Attendees-" +
    title.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") +
    "-" +
    String(item.event_date || "").slice(0, 4);

  sheet.hidden = false;
  printButton.disabled = false;
  say(
    rows.length +
      (rows.length === 1 ? " registration" : " registrations") +
      " ready. Press Save as PDF.",
  );
}

printButton.addEventListener("click", () => {
  window.print();
});

async function start() {
  const { data: session } = await supabaseClient.auth.getSession();
  if (!session || !session.session) {
    window.location.href = "staff-login.html";
    return;
  }
  const { data: info, error } = await supabaseClient.rpc("my_staff_info");
  if (error || !info || !(info.permissions || []).includes("events.view")) {
    window.location.href = "staff-login.html";
    return;
  }

  // Which list: #e=<event id> or #y=<year>
  const wanted = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const eventId = wanted.get("e") || "";
  const year = Number(wanted.get("y") || 0);

  try {
    const items = (await rpc("staff_attendee_events")) || [];
    const item = items.find((one) =>
      eventId
        ? String(one.id) === eventId
        : !one.id && Number(one.year) === year,
    );
    if (!item) {
      say("This event was not found. Please go back and try again.");
      return;
    }
    const result = await rpc("staff_event_attendees", {
      p_event_id: item.id || null,
      p_year: item.id ? null : item.year,
    });
    draw(item, result || {}, info.full_name || "A1 Kitchen staff");
  } catch (loadError) {
    say(
      /failed to fetch|networkerror/i.test(loadError.message || "")
        ? "No connection. Please check your internet and try again."
        : loadError.message || "Something went wrong. Please try again.",
    );
  }
}

start();
