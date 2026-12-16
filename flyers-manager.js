/* A1 Kitchen: Event Flyers (staff with events.view) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const listBox = document.getElementById("flyer-list");
const previewBox = document.getElementById("flyer-preview");
const printArea = document.getElementById("print-area");
// Move the print area to the top of the page, so printing can hide everything else
document.body.appendChild(printArea);

let events = [];
const selected = new Set();
let canManage = false;

const SOON = "Coming soon";
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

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

/* "2026-12-23" becomes "Wednesday 23 December 2026" (no time zone shift) */
function dateText(value) {
  if (!value) {
    return "";
  }
  const parts = String(value).split("-").map(Number);
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekdays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return (
    weekdays[date.getDay()] +
    " " +
    date.getDate() +
    " " +
    MONTHS_LONG[date.getMonth()] +
    " " +
    date.getFullYear()
  );
}

function feeText(fees) {
  if (!fees || fees.length === 0) {
    return "";
  }
  return fees
    .map((fee) =>
      Number(fee.price) === 0
        ? fee.name + ": Free"
        : fee.name + ": NLe " + Number(fee.price),
    )
    .join("   ·   ");
}
/* Simple drawn pictures for the flyer: food dish, drink and water bottle */
const FLYER_ICONS = [
  {
    name: "Food",
    svg: '<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="31" rx="17" ry="4" fill="#f2a900"/><path d="M6 30 A14 14 0 0 1 34 30 Z" fill="#0c2340"/><circle cx="20" cy="13" r="2.5" fill="#0c2340"/><rect x="4" y="30" width="32" height="3" rx="1.5" fill="#0c2340"/></svg>',
  },
  {
    name: "Drinks",
    svg: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 12 L30 12 L27 36 L13 36 Z" fill="#0c2340"/><path d="M11.5 20 L28.5 20 L27 36 L13 36 Z" fill="#f2a900"/><rect x="24" y="2" width="3" height="16" rx="1.5" fill="#f2a900" transform="rotate(15 25 10)"/></svg>',
  },
  {
    name: "Water",
    svg: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="15" y="2" width="10" height="5" rx="1.5" fill="#0c2340"/><path d="M14 7 H26 V11 Q31 14 31 20 V35 Q31 38 28 38 H12 Q9 38 9 35 V20 Q9 14 14 11 Z" fill="#7fc8f8"/><rect x="11" y="22" width="18" height="10" rx="2" fill="#0c2340"/></svg>',
  },
];

/* Three picture tiles. Each tile's photo is a background set in style.css,
   so the picture fills the whole tile. */
const FLYER_PHOTOS = [
  { name: "Food", cls: "f-photo-food" },
  { name: "Drinks", cls: "f-photo-drinks" },
  { name: "Water", cls: "f-photo-water" },
];

function photoRow() {
  const row = el("div", "f-photos");
  FLYER_PHOTOS.forEach((photo) => {
    const tile = el("div", "f-photo " + photo.cls);
    tile.setAttribute("role", "img");
    tile.setAttribute("aria-label", photo.name);
    tile.appendChild(el("span", "f-photo-cap", photo.name));
    row.appendChild(tile);
  });
  return row;
}
/* One printed flyer (A4). Empty details show "Coming soon". */
function buildFlyer(event) {
  const sheet = el("article", "flyer-sheet");

  const head = el("div", "f-head");
  const logo = el("img", "f-logo");
  logo.src = "images/logo-wide.webp";
  logo.alt = "A1 Kitchen";
  head.appendChild(logo);
  sheet.appendChild(head);

  sheet.appendChild(el("p", "f-kicker", "Coming up at A1 Kitchen"));
  const title = el("h1", "f-title", event.title || SOON);
  if ((event.title || "").length > 28) {
    title.classList.add("f-title-long");
  }
  sheet.appendChild(title);

  if (event.description) {
    sheet.appendChild(el("p", "f-desc", event.description));
  }

  const details = el("div", "f-details");
  const rows = [
    ["Date", dateText(event.event_date)],
    ["Time", event.start_time || ""],
    ["Place", event.location || ""],
    ["Fee", feeText(event.fees)],
  ];
  rows.forEach(([label, value]) => {
    const row = el("div", "f-row");
    row.appendChild(el("div", "f-label", label));
    row.appendChild(
      el("div", value ? "f-value" : "f-value f-soon", value || SOON),
    );
    details.appendChild(row);
  });
  sheet.appendChild(details);

  const food = (event.flyer_food_line || "").trim();
  if (food) {
    sheet.appendChild(el("div", "f-free", food));
    sheet.appendChild(photoRow());
  }
  const fun = (event.flyer_fun_line || "").trim();
  if (fun) {
    sheet.appendChild(el("p", "f-fun", fun));
  }

  const dishes = event.flyer_dishes || [];
  if (dishes.length > 0) {
    const menu = el("div", "f-menu");
    menu.appendChild(el("p", "f-menu-title", "On the menu"));
    const chips = el("div", "f-dishes");
    dishes.slice(0, 10).forEach((dish) => {
      chips.appendChild(el("span", "f-dish", dish));
    });
    menu.appendChild(chips);
    sheet.appendChild(menu);
  }

  const foot = el("div", "f-foot");
  const info = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
  const url = info.website || "https://a1-kitchen.netlify.app/events.html";
  const tickets = el("p", "f-foot-line f-tickets-line");
  tickets.appendChild(el("span", "f-tickets-label", "Tickets:"));
  tickets.appendChild(document.createTextNode(" register online at"));
  foot.appendChild(tickets);
  const link = el("a", "f-tickets-link", url.replace(/^https?:\/\//, ""));
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  const linkLine = el("p", "f-foot-line");
  linkLine.appendChild(link);
  foot.appendChild(linkLine);
  const parts = [];
  if (info.phone) {
    parts.push(
      "Chef A1: " +
        (info.phoneLabel || "Call") +
        " " +
        info.phone.replace(/^\+232/, "0"),
    );
  }
  if (info.whatsapp) {
    parts.push("WhatsApp " + info.whatsapp.replace(/^\+232/, "0"));
  }
  if (parts.length > 0) {
    const contactLine = el("p", "f-foot-line");
    parts.forEach((part, index) => {
      if (index > 0) {
        contactLine.appendChild(document.createTextNode("   ·   "));
      }
      contactLine.appendChild(el("span", "f-nowrap", part));
    });
    foot.appendChild(contactLine);
  }
  if (info.address) {
    foot.appendChild(el("p", "f-foot-line f-foot-small", info.address));
  }
  sheet.appendChild(foot);

  return sheet;
}

/* If a flyer is too full for one A4 page, shrink it in steps so the footer still fits */
function fitSheet(sheet) {
  const steps = ["f-tight", "f-tighter", "f-tightest"];
  if (sheet.scrollHeight <= sheet.clientHeight + 1) {
    return;
  }
  for (const step of steps) {
    // Each step keeps the earlier shrinking and adds more
    sheet.classList.add(step);
    if (sheet.scrollHeight <= sheet.clientHeight + 1) {
      return;
    }
  }
}

function showPreview(event) {
  previewBox.textContent = "";
  const sheet = buildFlyer(event);
  previewBox.appendChild(sheet);
  fitSheet(sheet);
  previewBox.scrollIntoView({ behavior: "smooth", block: "start" });
}

function fieldBlock(title, input, help) {
  const wrap = el("label", "flyer-field");
  wrap.appendChild(el("strong", null, title));
  wrap.appendChild(input);
  wrap.appendChild(el("small", "field-help", help));
  return wrap;
}

/* Editable flyer details for one event: food line, highlights line and dishes */
function editPanel(event) {
  const box = el("details", "flyer-edit");
  box.appendChild(
    el("summary", null, "Flyer details: food line, highlights and dishes"),
  );

  const foodInput = el("input");
  foodInput.type = "text";
  foodInput.maxLength = 120;
  foodInput.value = event.flyer_food_line || "";
  foodInput.placeholder = "Food, drinks and water are FREE";

  const funInput = el("input");
  funInput.type = "text";
  funInput.maxLength = 120;
  funInput.value = event.flyer_fun_line || "";
  funInput.placeholder = "Music, games, fun, grilling and more";

  const dishBox = el("textarea");
  dishBox.rows = 5;
  dishBox.maxLength = 900;
  dishBox.value = (event.flyer_dishes || []).join("\n");
  dishBox.placeholder =
    "One dish per line, for example:\nJollof rice\nGrilled fish";

  const save = el("button", "button", "Save flyer details");
  save.type = "button";

  const note = el(
    "p",
    "field-help",
    canManage
      ? "Empty food line = the yellow band is hidden. Empty highlights = that line is hidden. Up to 10 dishes show on the flyer."
      : "Only staff with the event management permission can change these.",
  );

  [foodInput, funInput, dishBox, save].forEach((node) => {
    node.disabled = !canManage;
  });

  save.addEventListener("click", async () => {
    save.disabled = true;
    const dishes = dishBox.value
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    try {
      await rpc("staff_flyer_update", {
        p_event_id: event.id,
        p_food_line: foodInput.value,
        p_fun_line: funInput.value,
        p_dishes: dishes,
      });
      event.flyer_food_line = foodInput.value.trim();
      event.flyer_fun_line = funInput.value.trim();
      event.flyer_dishes = dishes.slice(0, 12).map((dish) => dish.slice(0, 60));
      say((event.title || "This event") + ": flyer details saved.");
    } catch (error) {
      say(friendlyError(error));
    }
    save.disabled = !canManage;
  });

  box.append(
    fieldBlock(
      "Food, drinks and water line",
      foodInput,
      "Shown in a yellow band. Leave empty when this event does not have free food and drinks.",
    ),
    fieldBlock(
      "Highlights line",
      funInput,
      "Shown in italics under the band. Leave empty to hide it.",
    ),
    fieldBlock(
      "Dishes (one per line)",
      dishBox,
      "Shown as stylish tags under the title area.",
    ),
    save,
    note,
  );
  return box;
}

function drawList() {
  listBox.textContent = "";
  if (events.length === 0) {
    listBox.appendChild(
      el(
        "p",
        "field-help",
        "There are no upcoming events. Add one on the Events page.",
      ),
    );
    return;
  }
  events.forEach((event) => {
    const row = el("div", "flyer-row");
    const check = el("input");
    check.type = "checkbox";
    check.id = "fl-" + event.id;
    check.checked = selected.has(event.id);
    check.addEventListener("change", () => {
      if (check.checked) {
        selected.add(event.id);
      } else {
        selected.delete(event.id);
      }
    });
    const label = el("label");
    label.htmlFor = check.id;
    label.appendChild(el("strong", null, event.title || SOON));
    const missing = [];
    if (!event.event_date) missing.push("date");
    if (!event.start_time) missing.push("time");
    if (!event.location) missing.push("place");
    if (!event.fees || event.fees.length === 0) missing.push("fee");
    label.appendChild(
      el(
        "small",
        "field-help",
        missing.length === 0
          ? dateText(event.event_date) +
              " · " +
              event.start_time +
              " · " +
              event.location
          : "Coming soon on the flyer: " + missing.join(", "),
      ),
    );
    const preview = el("button", "button button-secondary", "Preview");
    preview.type = "button";
    preview.addEventListener("click", () => showPreview(event));
    row.append(check, label, preview);

    row.appendChild(editPanel(event));
    listBox.appendChild(row);
  });
}

document.getElementById("select-all-button").addEventListener("click", () => {
  events.forEach((event) => selected.add(event.id));
  drawList();
});

document.getElementById("clear-button").addEventListener("click", () => {
  selected.clear();
  drawList();
});

document.getElementById("print-button").addEventListener("click", () => {
  const chosen = events.filter((event) => selected.has(event.id));
  if (chosen.length === 0) {
    say("Tick at least one event to print.");
    return;
  }
  printArea.textContent = "";
  // Measure the flyers while the print area is briefly visible (off screen)
  printArea.style.display = "block";
  printArea.style.position = "absolute";
  printArea.style.left = "-10000px";
  printArea.style.width = "520px";
  chosen.forEach((event) => {
    const sheet = buildFlyer(event);
    printArea.appendChild(sheet);
    fitSheet(sheet);
  });
  printArea.style.display = "";
  printArea.style.position = "";
  printArea.style.left = "";
  printArea.style.width = "";
  window.print();
});

async function load() {
  events = (await rpc("staff_flyer_events")) || [];
  drawList();
}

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
  if (!info.permissions.includes("events.view")) {
    goTo("chef-dashboard.html");
    return;
  }
  canManage = info.permissions.includes("events.manage");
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
