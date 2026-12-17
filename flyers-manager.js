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

/* Two picture tiles under the food photo: drinks and water bottle.
   The pictures are the files in the site's images folder. */
const FLYER_PICTURES = [
  { name: "Drinks", src: "images/flyer-drinks.jpg?v=2" },
  { name: "Water", src: "images/flyer-water.jpg?v=2" },
];

function pictureRow() {
  const row = el("div", "f-photos");
  FLYER_PICTURES.forEach((picture) => {
    const tile = el("div", "f-photo");
    const img = el("img", "f-photo-img");
    img.src = picture.src;
    img.alt = picture.name;
    tile.appendChild(img);
    row.appendChild(tile);
  });
  return row;
}

/* One printed flyer (A4). Empty details show "Coming soon". */
function factCell(label, value, wide) {
  const cell = el("div", wide ? "f-fact f-fact-wide" : "f-fact");
  cell.appendChild(el("div", "f-label", label));
  cell.appendChild(
    el("div", value ? "f-value" : "f-value f-soon", value || SOON),
  );
  return cell;
}

function buildFlyer(event) {
  const info = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
  const sheet = el("article", "flyer-sheet");

  // Top: logo on a white plate
  const top = el("div", "f-top");
  const plate = el("div", "f-logo-plate");
  const logo = el("img", "f-logo");
  logo.src = "images/logo-wide.webp";
  logo.alt = "A1 Kitchen";
  plate.appendChild(logo);
  top.appendChild(plate);
  const food = (event.flyer_food_line || "").trim();
  if (food) {
    const badge = el(
      "div",
      food.length > 26 ? "f-badge f-badge-long" : "f-badge",
    );
    badge.appendChild(el("span", null, food));
    top.appendChild(badge);
  }
  sheet.appendChild(top);

  // Hero: food photo with the title on it
  const hero = el("div", "f-hero");
  // The food photo is a real picture (not a background), so it prints
  const heroPhoto = el("img", "f-hero-photo");
  heroPhoto.src = "images/flyer-food.jpg";
  heroPhoto.alt = "";
  hero.appendChild(heroPhoto);
  const title = el("h1", "f-title", event.title || SOON);
  if ((event.title || "").length > 22) {
    title.classList.add("f-title-long");
  }
  hero.appendChild(title);
  sheet.appendChild(hero);

  // Drinks and water pictures
  sheet.appendChild(pictureRow());

  // Date bar
  sheet.appendChild(
    el("div", "f-date", event.event_date ? dateText(event.event_date) : SOON),
  );

  // Time, place and fee
  const facts = el("div", "f-facts");
  facts.appendChild(factCell("Time", event.start_time || ""));
  facts.appendChild(factCell("Place", event.location || ""));
  facts.appendChild(factCell("Fee", feeText(event.fees), true));
  sheet.appendChild(facts);

  if (event.description) {
    sheet.appendChild(el("p", "f-desc", event.description));
  }
  const fun = (event.flyer_fun_line || "").trim();
  if (fun) {
    sheet.appendChild(el("p", "f-fun", fun));
  }

  // Dishes as one line of text
  const dishes = (event.flyer_dishes || []).slice(0, 10);
  if (dishes.length > 0) {
    const menu = el("div", "f-menu");
    menu.appendChild(el("p", "f-menu-title", "On the menu"));
    menu.appendChild(el("p", "f-dishes", dishes.join("  ·  ")));
    sheet.appendChild(menu);
  }

  // Footer: tickets and contact
  const foot = el("div", "f-foot");
  const url = info.website || "https://a1-kitchen.netlify.app/events.html";
  const tickets = el("p", "f-foot-line");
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
      ? "Empty food line = the gold badge is hidden. Empty highlights = that line is hidden. Up to 10 dishes show on the flyer."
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
      "Shown as a badge at the top right of the flyer. Leave empty when this event does not have free food and drinks.",
    ),
    fieldBlock(
      "Highlights line",
      funInput,
      "Shown in italics under the details. Leave empty to hide it.",
    ),
    fieldBlock(
      "Dishes (one per line)",
      dishBox,
      "Shown as one line under the details.",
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

/* Wait until every picture on the flyers has loaded, so the print includes them */
function waitForImages(root) {
  const pictures = Array.from(root.querySelectorAll("img"));
  return Promise.all(
    pictures.map((pic) =>
      pic.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            pic.onload = resolve;
            pic.onerror = resolve;
          }),
    ),
  );
}

document.getElementById("print-button").addEventListener("click", async () => {
  const chosen = events.filter((event) => selected.has(event.id));
  if (chosen.length === 0) {
    say("Tick at least one event to print.");
    return;
  }
  printArea.textContent = "";
  // Build the flyers while the print area is briefly visible (off screen)
  printArea.style.display = "block";
  printArea.style.position = "absolute";
  printArea.style.left = "-10000px";
  printArea.style.width = "520px";
  chosen.forEach((event) => {
    printArea.appendChild(buildFlyer(event));
  });
  await waitForImages(printArea);
  printArea.querySelectorAll(".flyer-sheet").forEach((sheet) => {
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
