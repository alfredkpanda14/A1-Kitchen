/* A1 Kitchen: festive cards (Christmas, New Year and others).
   Works in the browser. Staff can download and share; the public only sees the card.
   Used by festive-card.html (staff page) and by the home page on festive days. */

const FESTIVE_GOLD = "#f2a900";
const FESTIVE_SOFT_GOLD = "#f6d77a";
const FESTIVE_SIGNATURE = "From Chef A1 and the A1 Kitchen family";
const FESTIVE_CARD_W = 1080;
const FESTIVE_CARD_H = 1350;
const SIERRA_LEONE_CODE = "232";
const PHOTO_MAX_SIDE = 900;

// Festive days built into the website. To add or change a day, edit this list.
// Month 1 = January ... 12 = December.
const FESTIVE_OCCASIONS = [
  {
    id: "new-year",
    month: 1,
    day: 1,
    title: "Happy New Year",
    message:
      "May the new year bring you good health, success and many blessings. Thank you for being part of our family.",
  },
  {
    id: "valentines-day",
    month: 2,
    day: 14,
    title: "Happy Valentine's Day",
    message:
      "Wishing you a day full of love and warmth. Thank you for sharing your special moments with A1 Kitchen.",
  },
  {
    id: "womens-day",
    month: 3,
    day: 8,
    title: "Happy Women's Day",
    message:
      "We celebrate the women in our lives and their strength, courage and achievements. Thank you for being part of our family.",
  },
  {
    id: "christmas",
    month: 12,
    day: 25,
    title: "Merry Christmas",
    message:
      "Wishing you and your family a joyful Christmas filled with peace, good health and good food. Thank you for being part of our family.",
  },
  {
    id: "boxing-day",
    month: 12,
    day: 26,
    title: "Happy Boxing Day",
    message:
      "Wishing you a blessed Boxing Day. Enjoy the day with the people you love. Thank you for choosing A1 Kitchen.",
  },
];

const FESTIVE_MONTH_NAMES = [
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

const FESTIVE_DEFAULT_MESSAGE =
  "Wishing you a joyful day. Thank you for being part of the A1 Kitchen family.";

// Dates added on the website. They are loaded from Supabase by festiveLoadCustomDates().
let festiveCustomDates = [];

// The built-in days and the dates added on the website, together
function festiveAllOccasions() {
  return FESTIVE_OCCASIONS.concat(festiveCustomDates);
}

// For example "25 December"
function festiveDateText(item) {
  return item.day + " " + FESTIVE_MONTH_NAMES[item.month - 1];
}

// The look of each occasion. "custom" is used for any other occasion.
const FESTIVE_THEMES = {
  christmas: {
    top: "#0b3d2e",
    bottom: "#041a13",
    band: "#a3202c",
    soft: "#f3dc8f",
    decor: "snow",
  },
  "boxing-day": {
    top: "#4d0f1f",
    bottom: "#220610",
    band: "#1f5e3a",
    soft: "#f6d77a",
    decor: "ribbon",
  },
  "new-year": {
    top: "#0c2340",
    bottom: "#040d1c",
    band: "#1b3f73",
    soft: "#f6d77a",
    decor: "sparks",
  },
  "valentines-day": {
    top: "#5c1030",
    bottom: "#250613",
    band: "#9b1d4a",
    soft: "#ffd9e2",
    decor: "hearts",
  },
  "womens-day": {
    top: "#3a1d5c",
    bottom: "#170a28",
    band: "#6b2d8f",
    soft: "#f6d77a",
    decor: "flowers",
  },
  custom: {
    top: "#0c2340",
    bottom: "#061426",
    band: "#15335f",
    soft: "#f6d77a",
    decor: "dots",
  },
};

function festiveThemeFor(occasion) {
  return FESTIVE_THEMES[occasion.id] || FESTIVE_THEMES.custom;
}

// Which festive day is it today?
// To preview any day, add ?festive=christmas (or another id) to the home page address.
function festiveForToday() {
  const preview = new URLSearchParams(window.location.search).get("festive");
  const all = festiveAllOccasions();
  if (preview) {
    return all.find((item) => item.id === preview) || null;
  }
  const now = new Date();
  return (
    all.find(
      (item) => item.month === now.getMonth() + 1 && item.day === now.getDate(),
    ) || null
  );
}

/* ---------- Dates added on the website (Supabase) ---------- */

// Loads the dates the team has added. If the list cannot be loaded, only the built-in days are used.
async function festiveLoadCustomDates() {
  festiveCustomDates = [];
  if (typeof supabaseClient === "undefined") {
    return festiveCustomDates;
  }
  try {
    const { data, error } = await supabaseClient.rpc("festive_dates_list");
    if (!error && Array.isArray(data)) {
      festiveCustomDates = data.map((row) => ({
        id: "custom-" + row.id,
        dbId: row.id,
        title: row.title,
        message: row.message || FESTIVE_DEFAULT_MESSAGE,
        day: row.day,
        month: row.month,
      }));
    }
  } catch (error) {
    festiveCustomDates = [];
  }
  return festiveCustomDates;
}

/* ---------- Staff check ---------- */

// Returns the signed-in staff member's details, or null. The public never gets them.
async function festiveStaffInfo() {
  if (typeof supabaseClient === "undefined") {
    return null;
  }
  try {
    const { data: session } = await supabaseClient.auth.getSession();
    if (!session || !session.session) {
      return null;
    }
    const { data: info, error } = await supabaseClient.rpc("my_staff_info");
    if (error || !info) {
      return null;
    }
    return info;
  } catch (error) {
    return null;
  }
}

// True only when a staff member is signed in. The public never gets the staff buttons.
async function festiveIsStaff() {
  return Boolean(await festiveStaffInfo());
}

/* ---------- Pictures ---------- */

let festiveLogo = null;

function loadFestiveLogo() {
  if (festiveLogo) {
    return Promise.resolve(festiveLogo);
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      festiveLogo = image;
      resolve(image);
    };
    image.onerror = () => resolve(null);
    image.src = "images/logo-mark.png";
  });
}

// Opens a chosen picture file. Returns null when the file is not a picture.
function festiveOpenPhoto(file) {
  return new Promise((resolve) => {
    if (!file || !/^image\/(jpeg|png)$/.test(file.type)) {
      resolve(null);
      return;
    }
    const address = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = address;
  });
}

/* ---------- Drawing helpers ---------- */

// A rounded rectangle path
function festiveRoundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// A round logo with a gold ring, centred on (cx, cy)
function drawFestiveLogo(ctx, logo, cx, cy, radius) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
  ctx.fillStyle = FESTIVE_GOLD;
  ctx.fill();
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
  }
}

// A portrait picture with a gold border, filling the box from its top
function drawFestivePhoto(ctx, image, x, y, w, h) {
  const border = 12;
  festiveRoundedPath(
    ctx,
    x - border,
    y - border,
    w + border * 2,
    h + border * 2,
    40,
  );
  ctx.fillStyle = FESTIVE_GOLD;
  ctx.fill();
  ctx.save();
  festiveRoundedPath(ctx, x, y, w, h, 28);
  ctx.clip();
  const scale = Math.max(w / image.width, h / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  ctx.drawImage(image, x + (w - drawWidth) / 2, y, drawWidth, drawHeight);
  ctx.restore();
}

// Makes text smaller until it fits the width
function festiveFitText(ctx, text, maxWidth, startSize, family) {
  let size = startSize;
  do {
    ctx.font = "bold " + size + "px " + family;
    size -= 4;
  } while (ctx.measureText(text).width > maxWidth && size > 30);
}

// Splits a sentence into lines that fit the width
function festiveWrap(ctx, text, maxWidth) {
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

// A small random generator with a fixed seed, so a card looks the same each time
function festiveRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

function drawHeart(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.3);
  ctx.bezierCurveTo(x, y, x - size, y, x - size, y + size * 0.3);
  ctx.bezierCurveTo(
    x - size,
    y + size * 0.7,
    x,
    y + size * 0.9,
    x,
    y + size * 1.2,
  );
  ctx.bezierCurveTo(
    x,
    y + size * 0.9,
    x + size,
    y + size * 0.7,
    x + size,
    y + size * 0.3,
  );
  ctx.bezierCurveTo(x + size, y, x, y, x, y + size * 0.3);
  ctx.closePath();
  ctx.fill();
}

// A four-point sparkle star
function drawSparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function drawFlower(ctx, x, y, r) {
  for (let petal = 0; petal < 6; petal += 1) {
    const angle = (petal * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(
      x + Math.cos(angle) * r * 0.6,
      y + Math.sin(angle) * r * 0.6,
      r * 0.45,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = FESTIVE_GOLD;
  ctx.fill();
}

// The background decoration for each occasion (kept faint, so the text stays easy to read)
function drawFestiveDecor(ctx, theme, seed) {
  const random = festiveRandom(seed);
  const w = FESTIVE_CARD_W;
  const h = FESTIVE_CARD_H;
  ctx.save();

  if (theme.decor === "snow") {
    for (let i = 0; i < 70; i += 1) {
      ctx.globalAlpha = 0.25 + random() * 0.35;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(random() * w, random() * h, 2 + random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = FESTIVE_GOLD;
    for (let i = 0; i < 18; i += 1) {
      ctx.globalAlpha = 0.25 + random() * 0.3;
      drawSparkle(ctx, random() * w, random() * h, 10 + random() * 14);
    }
  } else if (theme.decor === "ribbon") {
    // A gold gift ribbon running down the card, with a bow at the top
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = FESTIVE_GOLD;
    ctx.fillRect(w / 2 - 36, 0, 72, h);
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(w / 2 - 70, 90, 60, 36, -0.4, 0, Math.PI * 2);
    ctx.ellipse(w / 2 + 70, 90, 60, 36, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.decor === "sparks") {
    ctx.strokeStyle = FESTIVE_GOLD;
    for (let burst = 0; burst < 9; burst += 1) {
      const cx = random() * w;
      const cy = random() * h;
      const reach = 40 + random() * 60;
      ctx.globalAlpha = 0.3 + random() * 0.3;
      ctx.lineWidth = 3;
      for (let ray = 0; ray < 14; ray += 1) {
        const angle = (ray * Math.PI * 2) / 14;
        ctx.beginPath();
        ctx.moveTo(
          cx + Math.cos(angle) * reach * 0.4,
          cy + Math.sin(angle) * reach * 0.4,
        );
        ctx.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 40; i += 1) {
      ctx.globalAlpha = 0.4 + random() * 0.4;
      ctx.beginPath();
      ctx.arc(random() * w, random() * h, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.decor === "hearts") {
    ctx.fillStyle = "#ff8fb1";
    for (let i = 0; i < 26; i += 1) {
      ctx.globalAlpha = 0.14 + random() * 0.2;
      drawHeart(ctx, random() * w, random() * h, 16 + random() * 26);
    }
  } else if (theme.decor === "flowers") {
    ctx.fillStyle = "#e7b6f0";
    for (let i = 0; i < 14; i += 1) {
      ctx.globalAlpha = 0.14 + random() * 0.16;
      drawFlower(ctx, random() * w, random() * h, 26 + random() * 30);
    }
  } else {
    ctx.fillStyle = FESTIVE_GOLD;
    for (let i = 0; i < 60; i += 1) {
      ctx.globalAlpha = 0.15 + random() * 0.25;
      ctx.beginPath();
      ctx.arc(random() * w, random() * h, 2 + random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ---------- Drawing the card ---------- */

// Makes the card picture. occasion: { id, title, message, personName, photo }
async function makeFestiveCard(occasion) {
  const canvas = document.createElement("canvas");
  canvas.width = FESTIVE_CARD_W;
  canvas.height = FESTIVE_CARD_H;
  const ctx = canvas.getContext("2d");
  const centre = FESTIVE_CARD_W / 2;
  const theme = festiveThemeFor(occasion);
  const seed = occasion.title.length * 97 + occasion.message.length;
  const hasPhoto = Boolean(occasion.photo);
  const personName = occasion.personName || "";

  // Background gradient
  const background = ctx.createLinearGradient(0, 0, 0, FESTIVE_CARD_H);
  background.addColorStop(0, theme.top);
  background.addColorStop(1, theme.bottom);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, FESTIVE_CARD_W, FESTIVE_CARD_H);

  drawFestiveDecor(ctx, theme, seed);

  // Gold double frame with diamonds at the corners
  ctx.strokeStyle = FESTIVE_GOLD;
  ctx.lineWidth = 14;
  ctx.strokeRect(50, 50, FESTIVE_CARD_W - 100, FESTIVE_CARD_H - 100);
  ctx.lineWidth = 3;
  ctx.strokeRect(84, 84, FESTIVE_CARD_W - 168, FESTIVE_CARD_H - 168);
  ctx.fillStyle = FESTIVE_GOLD;
  [
    [84, 84],
    [996, 84],
    [84, 1266],
    [996, 1266],
  ].forEach(([x, y]) => drawSparkle(ctx, x, y, 22));

  // Positions depend on whether there is a picture
  const layout = hasPhoto
    ? {
        logoY: 150,
        logoR: 56,
        titleY: 606,
        nameY: 688,
        dividerY: 752,
        messageY: 822,
      }
    : {
        logoY: 250,
        logoR: 125,
        titleY: 500,
        nameY: 592,
        dividerY: 682,
        messageY: 762,
      };

  // Logo
  const logo = await loadFestiveLogo();
  drawFestiveLogo(ctx, logo, centre, layout.logoY, layout.logoR);

  // Picture of the person
  if (hasPhoto) {
    drawFestivePhoto(ctx, occasion.photo, centre - 130, 240, 260, 258);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Title on a coloured band
  const title = occasion.title.toUpperCase();
  festiveFitText(ctx, title, 860, 110, "Georgia, serif");
  const titleWidth = ctx.measureText(title).width;
  ctx.fillStyle = theme.band;
  ctx.globalAlpha = 0.9;
  festiveRoundedPath(
    ctx,
    centre - titleWidth / 2 - 40,
    layout.titleY - 62,
    titleWidth + 80,
    124,
    28,
  );
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.soft;
  ctx.fillText(title, centre, layout.titleY);

  // Name of the person (if one was given)
  if (personName) {
    ctx.fillStyle = "#ffffff";
    festiveFitText(ctx, personName, 860, 92, "Georgia, serif");
    ctx.fillText(personName, centre, layout.nameY);
  }

  // Gold divider with a diamond
  const y = layout.dividerY;
  ctx.strokeStyle = FESTIVE_GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centre - 260, y);
  ctx.lineTo(centre - 40, y);
  ctx.moveTo(centre + 40, y);
  ctx.lineTo(centre + 260, y);
  ctx.stroke();
  ctx.fillStyle = FESTIVE_GOLD;
  ctx.beginPath();
  ctx.moveTo(centre, y - 20);
  ctx.lineTo(centre + 20, y);
  ctx.lineTo(centre, y + 20);
  ctx.lineTo(centre - 20, y);
  ctx.closePath();
  ctx.fill();

  // Message (smaller text when it is long)
  const messageText = occasion.message;
  ctx.fillStyle = "#f4f1ea";
  let size = hasPhoto ? 44 : 46;
  ctx.font = "italic " + size + "px Georgia, serif";
  let lines = festiveWrap(ctx, messageText, 820);
  if (lines.length > 5) {
    size = 38;
    ctx.font = "italic " + size + "px Georgia, serif";
    lines = festiveWrap(ctx, messageText, 820);
  }
  lines.forEach((line, index) => {
    ctx.fillText(
      line,
      centre,
      layout.messageY + index * Math.round(size * 1.35),
    );
  });

  // Signature line
  ctx.fillStyle = theme.soft;
  ctx.font = "bold 38px Arial, sans-serif";
  ctx.fillText(FESTIVE_SIGNATURE.toUpperCase(), centre, 1100);

  // Brand block at the bottom
  ctx.font = "bold 62px Arial, sans-serif";
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "8px";
  }
  ctx.fillText("A1 KITCHEN", centre, 1180);
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = "0px";
  }
  ctx.fillStyle = "#e8e4da";
  ctx.font = "34px Arial, sans-serif";
  ctx.fillText("(Awan Kitchen and Catering Service)", centre, 1230);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/* ---------- Sharing ---------- */

// A file name from the title (and the name, if there is one)
function festiveFileName(occasion) {
  const slug = (String(occasion.title) + " " + (occasion.personName || ""))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return "A1-Kitchen-" + (slug || "card") + ".png";
}

// The message that goes with the card when it is shared
function festiveShareText(occasion) {
  const greeting = occasion.personName
    ? "Dear " + occasion.personName + ",\n\n"
    : "";
  return (
    "*" +
    occasion.title +
    "*\n\n" +
    greeting +
    occasion.message +
    "\n\n*A1 Kitchen*\n(Awan Kitchen and Catering Service)"
  );
}

function festiveDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Turns a saved phone number into digits for a WhatsApp link
function festiveWhatsAppDigits(phone) {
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

function festiveWhatsAppLink(phone, text) {
  return (
    "https://wa.me/" +
    festiveWhatsAppDigits(phone) +
    "?text=" +
    encodeURIComponent(text)
  );
}

// Opens the phone share sheet with the card (WhatsApp, Facebook, and others).
// On a computer, the card is downloaded instead.
async function shareFestiveCard(occasion, blob) {
  const name = festiveFileName(occasion);
  const file = new File([blob], name, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        text: festiveShareText(occasion),
      });
      return "shared";
    } catch (error) {
      if (error && error.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  festiveDownload(blob, name);
  return "downloaded";
}

// Shares the card, then opens WhatsApp with the message if the card was downloaded
async function sendFestiveOnWhatsApp(occasion, blob, phone) {
  const result = await shareFestiveCard(occasion, blob);
  if (result === "downloaded") {
    window.open(
      festiveWhatsAppLink(phone, festiveShareText(occasion)),
      "_blank",
      "noopener",
    );
    return "The card was downloaded. In WhatsApp, attach the card picture to the message, then send it.";
  }
  return result === "shared"
    ? "Shared."
    : "Sharing was cancelled. Nothing was sent.";
}

function festiveShareMessage(result) {
  if (result === "shared") {
    return "Shared.";
  }
  if (result === "cancelled") {
    return "Sharing was cancelled.";
  }
  return "The card was downloaded.";
}

/* ---------- The card on the home page (festive days only) ---------- */

function festiveEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined && text !== null) {
    node.textContent = text;
  }
  return node;
}

// Shows the card near the top of the home page. Only staff get the buttons.
async function showFestiveHomeBanner(occasion) {
  const main =
    document.getElementById("main-content") || document.querySelector("main");
  if (!main) {
    return;
  }
  const blob = await makeFestiveCard(occasion);
  const staff = await festiveIsStaff();

  const section = festiveEl("section", "panel");
  section.id = "festive-home";
  section.appendChild(festiveEl("p", "home-eyebrow", "Today at A1 Kitchen"));
  section.appendChild(festiveEl("h2", null, occasion.title));

  const image = festiveEl("img");
  image.src = URL.createObjectURL(blob);
  image.alt = occasion.title + " card from A1 Kitchen";
  image.style.maxWidth = "100%";
  image.style.height = "auto";
  image.style.borderRadius = "12px";
  section.appendChild(image);

  if (staff) {
    const status = festiveEl("p", "field-help");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const row = festiveEl("div", "action-row");

    const download = festiveEl("button", "button", "Download card");
    download.type = "button";
    download.addEventListener("click", () => {
      festiveDownload(blob, festiveFileName(occasion));
      status.textContent = "The card was downloaded.";
    });
    row.appendChild(download);

    const share = festiveEl("button", "button button-secondary", "Share card");
    share.type = "button";
    share.addEventListener("click", async () => {
      status.textContent = festiveShareMessage(
        await shareFestiveCard(occasion, blob),
      );
    });
    row.appendChild(share);

    const whatsapp = festiveEl(
      "button",
      "button button-secondary",
      "Share on WhatsApp",
    );
    whatsapp.type = "button";
    whatsapp.addEventListener("click", async () => {
      status.textContent = await sendFestiveOnWhatsApp(occasion, blob, "");
    });
    row.appendChild(whatsapp);

    section.appendChild(row);
    section.appendChild(status);
  }

  // Put the card near the top: after the first section of the page
  const first = main.querySelector(":scope > section");
  main.insertBefore(section, first ? first.nextSibling : main.firstChild);
}

/* ---------- The staff page (festive-card.html) ---------- */

// A labelled form field
function festiveField(labelText, id, control) {
  const wrap = festiveEl("div", "menu-field");
  const label = festiveEl("label", null, labelText);
  label.htmlFor = id;
  control.id = id;
  wrap.appendChild(label);
  wrap.appendChild(control);
  return wrap;
}

// The list of festive dates at the bottom of the staff page.
// Anyone with the birthdays.manage permission can add and delete dates.
function initFestiveDatesManager(canManage, onChange) {
  const main =
    document.getElementById("main-content") || document.querySelector("main");
  if (!main) {
    return;
  }

  const section = festiveEl("section", "dash-panel");
  section.id = "festive-dates";
  section.appendChild(festiveEl("h2", null, "Festive dates"));
  section.appendChild(
    festiveEl(
      "p",
      "field-help",
      "These days appear on the home page for everyone. The built-in days are always there. Dates added here are shared with the whole team.",
    ),
  );

  const note = festiveEl("p", "field-help");
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");

  const list = festiveEl("ul");

  // Renders every date, with a Delete button on the ones that were added here
  function renderList() {
    list.innerHTML = "";
    festiveAllOccasions().forEach((item) => {
      const added = festiveCustomDates.includes(item);
      const line = festiveEl(
        "li",
        null,
        item.title +
          " - " +
          festiveDateText(item) +
          (added ? "" : " (built in)"),
      );
      if (canManage && added) {
        const remove = festiveEl("button", "button button-secondary", "Delete");
        remove.type = "button";
        remove.addEventListener("click", () => deleteDate(item));
        line.appendChild(document.createTextNode(" "));
        line.appendChild(remove);
      }
      list.appendChild(line);
    });
  }

  // Reloads the dates, then updates the list and the choices on the card form
  async function refresh() {
    await festiveLoadCustomDates();
    renderList();
    onChange();
  }

  async function deleteDate(item) {
    if (
      !window.confirm(
        "Delete " + item.title + " (" + festiveDateText(item) + ")?",
      )
    ) {
      return;
    }
    note.textContent = "Deleting...";
    const { error } = await supabaseClient.rpc("festive_date_delete", {
      p_id: item.dbId,
    });
    if (error) {
      note.textContent = error.message;
      return;
    }
    await refresh();
    note.textContent = "Deleted.";
  }

  if (canManage) {
    const card = festiveEl("div", "card");
    card.appendChild(festiveEl("h3", null, "Add a festive date"));

    const titleBox = festiveEl("input");
    titleBox.type = "text";
    titleBox.maxLength = 80;
    titleBox.autocomplete = "off";

    const dayBox = festiveEl("input");
    dayBox.type = "number";
    dayBox.min = "1";
    dayBox.max = "31";

    const monthBox = festiveEl("select");
    monthBox.appendChild(new Option("Choose a month", ""));
    FESTIVE_MONTH_NAMES.forEach((name, index) =>
      monthBox.appendChild(new Option(name, String(index + 1))),
    );

    const messageBox = festiveEl("textarea");
    messageBox.maxLength = 240;
    messageBox.rows = 3;

    const addButton = festiveEl("button", "button", "Add festive date");
    addButton.type = "button";

    card.appendChild(festiveField("Occasion name", "fd-title", titleBox));
    card.appendChild(festiveField("Day (1 to 31)", "fd-day", dayBox));
    card.appendChild(festiveField("Month", "fd-month", monthBox));
    card.appendChild(
      festiveField("Message (optional)", "fd-message", messageBox),
    );
    card.appendChild(addButton);
    section.appendChild(card);

    async function addDate() {
      const title = titleBox.value.trim();
      const day = Number(dayBox.value);
      const month = Number(monthBox.value);
      if (title.length < 2) {
        note.textContent = "Please type the occasion name.";
        return;
      }
      if (!day || !month) {
        note.textContent = "Please choose the day and the month.";
        return;
      }
      note.textContent = "Saving...";
      const { error } = await supabaseClient.rpc("festive_date_add", {
        p_title: title,
        p_message: messageBox.value.trim(),
        p_day: day,
        p_month: month,
      });
      if (error) {
        note.textContent = error.message;
        return;
      }
      titleBox.value = "";
      dayBox.value = "";
      monthBox.value = "";
      messageBox.value = "";
      await refresh();
      note.textContent = "Saved. The date is now on the list.";
    }

    addButton.addEventListener("click", addDate);
  }

  section.appendChild(festiveEl("h3", null, "All festive dates"));
  section.appendChild(list);
  section.appendChild(note);
  main.appendChild(section);
  renderList();
}

async function initFestiveStaffPage() {
  const select = document.getElementById("f-occasion");
  if (!select) {
    return;
  }
  // Only staff may use this page
  const info = await festiveStaffInfo();
  if (!info) {
    window.location.href = "staff-login.html";
    return;
  }
  const canManage =
    Array.isArray(info.permissions) &&
    info.permissions.includes("birthdays.manage");

  await festiveLoadCustomDates();

  const titleInput = document.getElementById("f-title");
  const messageInput = document.getElementById("f-message");
  const nameInput = document.getElementById("f-name");
  const photoInput = document.getElementById("f-photo");
  const phoneInput = document.getElementById("f-phone");
  const previewImage = document.getElementById("f-preview-image");
  const status = document.getElementById("f-status");
  let previewUrl = null;

  // Fills the occasion list: built-in days, then dates added on the website
  function fillOccasionChoices() {
    const keep = select.value;
    select.innerHTML = "";
    festiveAllOccasions().forEach((item) =>
      select.appendChild(new Option(item.title, item.id)),
    );
    select.appendChild(new Option("Other occasion (type it below)", "custom"));
    if (
      keep &&
      Array.from(select.options).some((option) => option.value === keep)
    ) {
      select.value = keep;
    }
  }

  // Fills the title and message from the chosen occasion
  function fillFromChoice() {
    const chosen = festiveAllOccasions().find(
      (item) => item.id === select.value,
    );
    titleInput.value = chosen ? chosen.title : "";
    messageInput.value = chosen ? chosen.message : "";
  }

  // Reads the form. Throws a message for the staff member if something is missing.
  async function currentOccasion() {
    const title = titleInput.value.trim();
    const message = messageInput.value.trim();
    if (title.length < 2) {
      throw new Error("Please type the title for the card.");
    }
    if (message.length < 5) {
      throw new Error("Please type the message for the card.");
    }
    const file = photoInput.files && photoInput.files[0];
    const photo = file ? await festiveOpenPhoto(file) : null;
    if (file && !photo) {
      throw new Error(
        "That picture could not be opened. Please choose a JPEG or PNG picture.",
      );
    }
    const chosen = festiveAllOccasions().find(
      (item) => item.id === select.value,
    );
    return {
      id: chosen ? chosen.id : "custom",
      title: title,
      message: message,
      personName: nameInput.value.trim(),
      photo: photo,
    };
  }

  async function makeFromForm() {
    const occasion = await currentOccasion();
    status.textContent = "Making the card. Please wait...";
    const blob = await makeFestiveCard(occasion);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    previewUrl = URL.createObjectURL(blob);
    previewImage.src = previewUrl;
    return { occasion: occasion, blob: blob };
  }

  async function run(action) {
    try {
      await action();
    } catch (error) {
      status.textContent =
        (error && error.message) || "Something went wrong. Please try again.";
    }
  }

  select.addEventListener("change", fillFromChoice);

  document.getElementById("f-preview").addEventListener("click", () =>
    run(async () => {
      await makeFromForm();
      status.textContent = "Here is the card. Download it or share it.";
    }),
  );

  document.getElementById("f-download").addEventListener("click", () =>
    run(async () => {
      const made = await makeFromForm();
      festiveDownload(made.blob, festiveFileName(made.occasion));
      status.textContent = "The card was downloaded.";
    }),
  );

  document.getElementById("f-share").addEventListener("click", () =>
    run(async () => {
      const made = await makeFromForm();
      status.textContent = festiveShareMessage(
        await shareFestiveCard(made.occasion, made.blob),
      );
    }),
  );

  document.getElementById("f-whatsapp").addEventListener("click", () =>
    run(async () => {
      const made = await makeFromForm();
      status.textContent = await sendFestiveOnWhatsApp(
        made.occasion,
        made.blob,
        phoneInput.value,
      );
    }),
  );

  fillOccasionChoices();
  initFestiveDatesManager(canManage, fillOccasionChoices);
  fillFromChoice();
}

/* ---------- Start ---------- */

async function startFestive() {
  // Read the script tag now, before anything waits
  const script = document.currentScript;
  const onHomePage = Boolean(script && script.dataset.home === "yes");
  initFestiveStaffPage();
  if (onHomePage) {
    await festiveLoadCustomDates();
    const occasion = festiveForToday();
    if (occasion) {
      try {
        await showFestiveHomeBanner(occasion);
      } catch (error) {
        // If the card cannot be made, the home page still works without it
      }
    }
  }
}

startFestive();
