/* A1 Kitchen: Birthday Greetings (Developer, Head Chef, Manager) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const templateInput = document.getElementById("greeting-text");
const searchInput = document.getElementById("b-search");
const listBox = document.getElementById("birthday-list");

const MONTHS = [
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
// WhatsApp shows *bold* and _italic_. No emoji, so nothing can break on a phone.
const DEFAULT_TEXT =
  "*Happy Birthday, {name}!*\n\n" +
  "_From all of us at A1 Kitchen_\n\n" +
  "We wish you a blessed day, good health and many happy years ahead. " +
  "Thank you for being part of our family.\n\n" +
  "*A1 Kitchen*\nAwan Kitchen and Catering Service";
const SIERRA_LEONE_CODE = "232";
const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;
const NAVY = "#0c2340";
const GOLD = "#f2a900";
const SOFT_GOLD = "#f6d77a";

let people = [];
let logoImage = null;
const photoCache = new Map();
const PHOTO_MAX_SIDE = 600;
const PHOTO_MAX_FILE = 15 * 1024 * 1024;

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

/* Turns a saved phone number into digits for a WhatsApp link */
function whatsappDigits(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = SIERRA_LEONE_CODE + digits.slice(1);
  } else if (digits.length === 8) {
    digits = SIERRA_LEONE_CODE + digits;
  }
  return digits;
}

function firstName(person) {
  return (
    String(person.full_name || "")
      .trim()
      .split(/\s+/)[0] || "friend"
  );
}

function birthdayText(person) {
  return person.birth_day + " " + MONTHS[person.birth_month - 1];
}

function whenText(days) {
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "Tomorrow";
  }
  return "In " + days + " days";
}

/* The WhatsApp message text, with the first name filled in */
function greetingFor(person) {
  const text = templateInput.value.trim() || DEFAULT_TEXT;
  return text.replace(/\{name\}/g, firstName(person));
}

/* ---------- The birthday card (a picture with the A1 Kitchen logo) ---------- */

function loadLogo() {
  if (logoImage) {
    return Promise.resolve(logoImage);
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      logoImage = image;
      resolve(image);
    };
    image.onerror = () => resolve(null);
    image.src = "images/logo-mark.png";
  });
}

/* Writes text centred, making it smaller until it fits the width */
function fitText(ctx, text, maxWidth, startSize, font) {
  let size = startSize;
  do {
    ctx.font = "bold " + size + "px " + font;
    size -= 4;
  } while (ctx.measureText(text).width > maxWidth && size > 30);
}

/* Splits a sentence into lines that fit the width */
function wrapLines(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  });
  if (line) {
    lines.push(line);
  }
  return lines;
}

async function makeCard(person) {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  const centre = CARD_WIDTH / 2;

  // Background: navy, slightly darker at the bottom
  const background = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  background.addColorStop(0, NAVY);
  background.addColorStop(1, "#061426");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Gold frame, with a thin inner line
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 14;
  ctx.strokeRect(50, 50, CARD_WIDTH - 100, CARD_HEIGHT - 100);
  ctx.lineWidth = 3;
  ctx.strokeRect(84, 84, CARD_WIDTH - 168, CARD_HEIGHT - 168);

  // Top circle: the customer's photo if there is one, otherwise the logo.
  // With a photo, the logo sits as a small badge on its lower right edge.
  const photo = await photoFor(person);
  const logo = await loadLogo();
  const logoSize = 300;
  const logoTop = 150;
  if (photo) {
    drawCircleImage(ctx, photo, centre, logoTop + logoSize / 2, logoSize / 2);
    drawBadge(ctx, logo, centre + 110, logoTop + logoSize - 40, 56);
  } else {
    ctx.beginPath();
    ctx.arc(centre, logoTop + logoSize / 2, logoSize / 2 + 12, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
    if (logo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(centre, logoTop + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logo, centre - logoSize / 2, logoTop, logoSize, logoSize);
      ctx.restore();
    }
  }

  // Heading
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = SOFT_GOLD;
  fitText(ctx, "HAPPY BIRTHDAY", 880, 118, "Georgia, serif");
  ctx.fillText("HAPPY BIRTHDAY", centre, 640);

  // Name
  ctx.fillStyle = "#ffffff";
  fitText(ctx, person.full_name, 860, 150, "Georgia, serif");
  ctx.fillText(person.full_name, centre, 790);

  // Gold divider with a small diamond
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centre - 260, 890);
  ctx.lineTo(centre - 40, 890);
  ctx.moveTo(centre + 40, 890);
  ctx.lineTo(centre + 260, 890);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(centre, 870);
  ctx.lineTo(centre + 20, 890);
  ctx.lineTo(centre, 910);
  ctx.lineTo(centre - 20, 890);
  ctx.closePath();
  ctx.fill();

  // Wishes
  ctx.fillStyle = "#f4f1ea";
  ctx.font = "italic 46px Georgia, serif";
  const lines = wrapLines(
    ctx,
    "A blessed day, good health and many happy years ahead. Thank you for being part of our family.",
    820,
  );
  lines.forEach((line, index) => {
    ctx.fillText(line, centre, 1000 + index * 62);
  });

  // Brand block at the bottom
  ctx.fillStyle = SOFT_GOLD;
  ctx.font = "bold 62px Arial, sans-serif";
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "8px";
  }
  ctx.fillText("A1 KITCHEN", centre, 1190);
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0px";
  }
  ctx.fillStyle = "#e8e4da";
  ctx.font = "34px Arial, sans-serif";
  ctx.fillText("Awan Kitchen and Catering Service", centre, 1250);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/* Loads a picture from a web address or a data address */
function loadImageFrom(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/* The customer's photo, fetched once and kept. Null when there is none. */
function photoFor(person) {
  if (!person.has_photo) {
    return Promise.resolve(null);
  }
  if (!photoCache.has(person.id)) {
    photoCache.set(
      person.id,
      rpc("staff_birthday_photo", { p_id: person.id })
        .then((dataAddress) => loadImageFrom(dataAddress))
        .catch(() => null)
        .then((image) => {
          // Try again next time if the picture could not be loaded
          if (!image) {
            photoCache.delete(person.id);
          }
          return image;
        }),
    );
  }
  return photoCache.get(person.id);
}

/* Draws a picture inside a circle with a gold ring, centred like the logo */
function drawCircleImage(ctx, image, cx, cy, radius) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  // Fill the circle, keeping the picture's proportions (crops the edges)
  const scale = Math.max(
    (radius * 2) / image.width,
    (radius * 2) / image.height,
  );
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.drawImage(image, cx - width / 2, cy - height / 2, width, height);
  ctx.restore();
}

/* A small navy and gold circle with the logo, used as a badge */
function drawBadge(ctx, logo, cx, cy, radius) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = NAVY;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = GOLD;
  ctx.fill();
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      logo,
      cx - radius + 6,
      cy - radius + 6,
      (radius - 6) * 2,
      (radius - 6) * 2,
    );
    ctx.restore();
  }
}

function cardFileName(person) {
  const slug = String(person.full_name)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return "A1-Kitchen-Birthday-" + (slug || "greeting") + ".png";
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* Share card + message together (phones), otherwise download and open WhatsApp */
async function sendGreeting(person) {
  const text = greetingFor(person);
  const blob = await makeCard(person);
  const file = new File([blob], cardFileName(person), { type: "image/png" });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: text });
      say("Shared. When it has gone, press Mark as sent.");
      return;
    } catch (error) {
      if (error && error.name === "AbortError") {
        say("Sharing was cancelled. Nothing was sent.");
        return;
      }
    }
  }

  downloadBlob(blob, file.name);
  window.open(
    "https://wa.me/" +
      whatsappDigits(person.phone) +
      "?text=" +
      encodeURIComponent(text),
    "_blank",
    "noopener",
  );
  say(
    "The card was downloaded. In WhatsApp, attach the card picture to the message, send it, then press Mark as sent.",
  );
}

/* ---------- Customer photos ---------- */

/* Opens the file picker. Calls onChosen with the picked file. */
function choosePhoto(onChosen) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/jpeg,image/png";
  input.hidden = true;
  document.body.appendChild(input);
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    input.remove();
    if (file) {
      onChosen(file);
    }
  });
  input.click();
}

/* Makes a small JPEG (at most 600 pixels) from a chosen picture */
async function photoFromFile(file) {
  if (!/^image\/(jpeg|png)$/.test(file.type)) {
    throw new Error("Please choose a JPEG or PNG picture.");
  }
  if (file.size > PHOTO_MAX_FILE) {
    throw new Error("That picture is too large. Please choose a smaller one.");
  }
  const address = URL.createObjectURL(file);
  try {
    const image = await loadImageFrom(address);
    if (!image) {
      throw new Error("That picture could not be opened. Please try another.");
    }
    const scale = Math.min(
      1,
      PHOTO_MAX_SIDE / Math.max(image.width, image.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    // White behind the picture, so transparent PNGs do not turn black
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(address);
  }
}

/* Saves a new photo for someone, or removes it when dataAddress is null */
async function savePhoto(person, dataAddress) {
  await rpc("staff_birthday_set_photo", {
    p_id: person.id,
    p_photo: dataAddress,
  });
  photoCache.delete(person.id);
}

/* ---------- Cards on the page ---------- */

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

function personCard(person) {
  // Start loading the photo now, so the card is ready when it is sent
  photoFor(person);
  const card = el("article", "promo-card");
  card.classList.add(person.active ? "is-on" : "is-off");

  const head = el("div", "promo-card-head");
  head.appendChild(el("span", "promo-kind", "🎂 Birthday"));
  head.appendChild(
    el(
      "span",
      "promo-status is-" + (person.active ? "on" : "off"),
      !person.active
        ? "Switched off"
        : person.sent_this_year
          ? "Greeting sent this year"
          : "Not sent yet",
    ),
  );
  card.appendChild(head);

  card.appendChild(el("h3", "promo-card-title", person.full_name));
  card.appendChild(
    el(
      "p",
      "promo-card-text",
      birthdayText(person) + " · " + whenText(person.days_until),
    ),
  );
  card.appendChild(el("p", "promo-card-fact", "Phone: " + person.phone));
  card.appendChild(
    el(
      "p",
      "promo-card-fact",
      "Photo on the card: " + (person.has_photo ? "yes" : "no (optional)"),
    ),
  );

  const actions = el("div", "promo-card-actions");

  const send = el("button", "button", "Send birthday greeting");
  send.type = "button";
  send.disabled = !person.active;
  send.addEventListener("click", async () => {
    send.disabled = true;
    say("Making the birthday card...");
    try {
      await sendGreeting(person);
    } catch (error) {
      say(friendlyError(error));
    }
    send.disabled = !person.active;
  });
  actions.appendChild(send);

  const download = el("button", "button button-secondary", "Download card");
  download.type = "button";
  download.addEventListener("click", async () => {
    try {
      downloadBlob(await makeCard(person), cardFileName(person));
      say("The card was downloaded.");
    } catch (error) {
      say(friendlyError(error));
    }
  });
  actions.appendChild(download);

  const sent = el(
    "button",
    "button button-secondary",
    person.sent_this_year ? "Sent ✓" : "Mark as sent",
  );
  sent.type = "button";
  sent.disabled = person.sent_this_year || !person.active;
  sent.addEventListener("click", async () => {
    sent.disabled = true;
    try {
      await rpc("staff_birthday_mark_sent", { p_id: person.id });
      await load();
      say("Saved. " + person.full_name + " is marked as greeted this year.");
    } catch (error) {
      say(friendlyError(error));
      sent.disabled = false;
    }
  });
  actions.appendChild(sent);

  const photoButton = el(
    "button",
    "button button-secondary",
    person.has_photo ? "Change photo" : "Add photo",
  );
  photoButton.type = "button";
  photoButton.addEventListener("click", () => {
    choosePhoto(async (file) => {
      say("Saving the picture...");
      try {
        await savePhoto(person, await photoFromFile(file));
        await load();
        say("The picture is saved for " + person.full_name + ".");
      } catch (error) {
        say(friendlyError(error));
      }
    });
  });
  actions.appendChild(photoButton);

  if (person.has_photo) {
    const removePhoto = el("button", "button button-secondary", "Remove photo");
    removePhoto.type = "button";
    removePhoto.addEventListener("click", async () => {
      if (
        !window.confirm(
          "Remove the picture from " + person.full_name + "'s card?",
        )
      ) {
        return;
      }
      removePhoto.disabled = true;
      try {
        await savePhoto(person, null);
        await load();
        say("The picture is removed.");
      } catch (error) {
        say(friendlyError(error));
        removePhoto.disabled = false;
      }
    });
    actions.appendChild(removePhoto);
  }

  const toggle = el(
    "button",
    "button button-secondary",
    person.active ? "Switch off" : "Switch on",
  );
  toggle.type = "button";
  toggle.addEventListener("click", async () => {
    if (
      person.active &&
      !window.confirm(
        "Take " +
          person.full_name +
          " off the birthday list? They will not be greeted until you switch them on again.",
      )
    ) {
      return;
    }
    toggle.disabled = true;
    try {
      await rpc("staff_birthday_switch", {
        p_id: person.id,
        p_active: !person.active,
      });
      await load();
      say(
        person.full_name +
          (person.active ? " is switched off." : " is switched on."),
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

function section(title, list) {
  const wrap = el("section", "dash-panel");
  wrap.appendChild(el("h2", null, title));
  if (list.length === 0) {
    wrap.appendChild(el("p", "field-help", "Nobody in this group."));
    return wrap;
  }
  const grid = el("div", "promo-grid");
  list.forEach((person) => grid.appendChild(personCard(person)));
  wrap.appendChild(grid);
  return wrap;
}

function drawList() {
  listBox.textContent = "";
  const query = searchInput.value.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const matches = people.filter(
    (p) =>
      !query ||
      p.full_name.toLowerCase().includes(query) ||
      (digits.length > 0 &&
        String(p.phone).replace(/\D/g, "").includes(digits)),
  );
  if (people.length === 0) {
    listBox.appendChild(
      el("p", "field-help", "Nobody has joined the birthday list yet."),
    );
    return;
  }
  const active = matches.filter((p) => p.active);
  const soon = active.filter((p) => p.days_until <= 7);
  const later = active.filter((p) => p.days_until > 7);
  const off = matches.filter((p) => !p.active);
  listBox.appendChild(
    el(
      "p",
      "field-help",
      people.length +
        (people.length === 1 ? " person" : " people") +
        " on the list (" +
        people.filter((p) => p.active).length +
        " active).",
    ),
  );
  listBox.appendChild(section("Today and the next 7 days", soon));
  listBox.appendChild(section("Later", later));
  if (off.length > 0) {
    listBox.appendChild(section("Switched off", off));
  }
}

async function load() {
  const data = await rpc("staff_birthdays_list");
  people = data.people || [];
  drawList();
}

searchInput.addEventListener("input", drawList);

/* ---------- Add a customer on their behalf ---------- */
const addForm = document.getElementById("add-form");
const addMonth = document.getElementById("add-month");
const addButton = document.getElementById("add-button");

const monthPlaceholder = document.createElement("option");
monthPlaceholder.value = "";
monthPlaceholder.textContent = "Choose a month";
addMonth.appendChild(monthPlaceholder);

MONTHS.forEach((name, index) => {
  const option = document.createElement("option");
  option.value = String(index + 1);
  option.textContent = name;
  addMonth.appendChild(option);
});

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("add-name").value.trim();
  const phone = document.getElementById("add-phone").value.trim();
  const day = Number(document.getElementById("add-day").value);
  const month = Number(addMonth.value);
  const agreed = document.getElementById("add-agreed").checked;
  const photoInput = document.getElementById("add-photo");
  const file = (photoInput.files && photoInput.files[0]) || null;

  if (name.length < 2) {
    say("Please enter the customer's name.");
    return;
  }
  if (phone.replace(/\D/g, "").length < 8) {
    say("Please enter a valid phone number, for example +232 79 123456.");
    return;
  }
  if (!Number.isInteger(day) || day < 1 || day > 31 || !month) {
    say("Please choose a day and a month for the birthday.");
    return;
  }
  if (!agreed) {
    say("Please tick the box to confirm the customer agreed.");
    return;
  }

  addButton.disabled = true;
  say("Saving...");
  try {
    const photo = file ? await photoFromFile(file) : null;
    const result = await rpc("staff_birthday_add", {
      p_name: name,
      p_phone: phone,
      p_day: day,
      p_month: month,
      p_agreed: true,
      p_photo: photo,
    });
    addForm.reset();
    await load();
    say(result.message || "Saved.");
  } catch (error) {
    say(friendlyError(error));
  } finally {
    addButton.disabled = false;
  }
});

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
  templateInput.value = DEFAULT_TEXT;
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
  if (!info.permissions.includes("birthdays.manage")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden =
    !info.permissions.includes("staff.manage");
  welcome.textContent =
    "Signed in as " +
    info.full_name +
    " (" +
    String(info.role || "").replace(/_/g, " ") +
    ")";
  loadLogo();
  try {
    await load();
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
