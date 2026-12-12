/* A1 Kitchen: monthly and weekly messages, and important days (Head Chef and Developer) */
const S = A1Seasons;
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const signOutButton = document.getElementById("signout-button");
const monthBox = document.getElementById("msg-month-box");
const weekBox = document.getElementById("msg-week-box");
const monthInput = document.getElementById("msg-month");
const weekInput = document.getElementById("msg-week");
const periodText = document.getElementById("msg-period");
const titleInput = document.getElementById("msg-title");
const bodyInput = document.getElementById("msg-body");
const sourceText = document.getElementById("msg-source");
const saveButton = document.getElementById("msg-save");
const resetButton = document.getElementById("msg-reset");
const downloadButton = document.getElementById("msg-download");
const shareButton = document.getElementById("msg-share");
const note = document.getElementById("msg-note");
const preview = document.getElementById("msg-image");
const dayForm = document.getElementById("day-form");
const dayDate = document.getElementById("day-date");
const dayLabel = document.getElementById("day-label");
const dayYearly = document.getElementById("day-yearly");
const daySave = document.getElementById("day-save");
const dayCancel = document.getElementById("day-cancel");
const dayNote = document.getElementById("day-note");
const listOnce = document.getElementById("day-list-once");
const listYearly = document.getElementById("day-list-yearly");
const listEvents = document.getElementById("day-list-events");

let staff = null;
let saved = [];
let kind = "month";
let previewTimer = null;
let lastCanvas = null;
let daysFor = "";
let importantDays = { days: [], events: [] };
let editingId = null;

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

function chosenDay() {
  if (kind === "month") {
    return S.fromText(
      (monthInput.value || S.toText(S.today()).slice(0, 7)) + "-01",
    );
  }
  return S.fromText(weekInput.value || S.toText(S.today()));
}

function savedFor(info) {
  const start = S.toText(info.start);
  return saved.find(
    (item) => item.kind === info.kind && item.period_start === start,
  );
}

function contactLine() {
  const info = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
  const parts = [];
  if (info.phone) {
    parts.push("Call " + info.phone);
  }
  if (info.whatsapp) {
    parts.push("WhatsApp " + info.whatsapp);
  }
  parts.push("a1-kitchen.netlify.app");
  return parts.join("  •  ");
}

/* ---------- Weekend picture (typed each time, never saved) ---------- */

const WEEKEND_TEXT = {
  title: "Have a Blessed Weekend!",
  body: "Enjoy your weekend with your family and friends. From all of us at A1 Kitchen, thank you for being part of our family.",
};

function loadPicture(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Splits text into lines that fit in maxWidth, using the font already set on ctx
function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  let line = "";
  String(text)
    .split(" ")
    .forEach((word) => {
      const test = line ? line + " " + word : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
  if (line) {
    lines.push(line);
  }
  return lines;
}

// Makes the font smaller until the text fits in maxWidth (never below minSize)
function fitFont(ctx, text, maxSize, minSize, maxWidth, style) {
  let size = maxSize;
  do {
    ctx.font = style.replace("SIZE", size + "px");
    if (ctx.measureText(text).width <= maxWidth || size <= minSize) {
      return;
    }
    size -= 2;
  } while (size >= minSize);
}

async function drawWeekend() {
  const title = titleInput.value.trim() || WEEKEND_TEXT.title;
  const body = bodyInput.value.trim().replace(/\s+/g, " ") || WEEKEND_TEXT.body;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, "#0c2340");
  bg.addColorStop(1, "#15365e");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.strokeStyle = "#f2a900";
  ctx.lineWidth = 14;
  ctx.strokeRect(50, 50, 980, 1250);
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 78, 924, 1194);

  const logo = await loadPicture("images/logo-mark.png");
  if (logo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, 205, 92, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logo, 448, 113, 184, 184);
    ctx.restore();
  }
  ctx.strokeStyle = "#f2a900";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(540, 205, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 58px Arial, sans-serif";
  ctx.fillText("A1 KITCHEN", 540, 345);
  ctx.fillStyle = "#f2a900";
  ctx.font = "bold 36px Arial, sans-serif";
  ctx.fillText("WEEKEND", 540, 440);

  // Title: smaller type when it would take more than two lines
  let titleSize = 118;
  let titleLines = [];
  for (;;) {
    ctx.font = "bold " + titleSize + "px Georgia, serif";
    titleLines = wrapLines(ctx, title, 860);
    if (titleLines.length <= 2 || titleSize <= 72) {
      break;
    }
    titleSize -= 4;
  }
  const titleLineHeight = titleSize * 1.1;
  const titleTop = 520;
  ctx.fillStyle = "#f2a900";
  titleLines.forEach((line, i) => {
    ctx.fillText(
      line,
      540,
      titleTop + i * titleLineHeight + titleLineHeight / 2,
    );
  });

  // Body: smaller type when the text is long, so it stays between the title and the footer
  const bodyTop = titleTop + titleLines.length * titleLineHeight + 40;
  const bodyBottom = 1130;
  let bodySize = 50;
  let bodyLines = [];
  for (;;) {
    ctx.font = "italic " + bodySize + "px Georgia, serif";
    bodyLines = wrapLines(ctx, body, 820);
    if (
      bodyLines.length * bodySize * 1.3 <= bodyBottom - bodyTop ||
      bodySize <= 22
    ) {
      break;
    }
    bodySize -= 2;
  }
  const bodyLineHeight = bodySize * 1.3;
  ctx.fillStyle = "#f4f1ea";
  bodyLines.forEach((line, i) => {
    ctx.fillText(line, 540, bodyTop + i * bodyLineHeight + bodyLineHeight / 2);
  });

  ctx.fillStyle = "#ffffff";
  fitFont(
    ctx,
    "Awan Kitchen and Catering Services (A1 Kitchen)",
    30,
    22,
    900,
    "bold SIZE Arial, sans-serif",
  );
  ctx.fillText("Awan Kitchen and Catering Services (A1 Kitchen)", 540, 1190);
  ctx.fillStyle = "#f4f1ea";
  fitFont(ctx, contactLine(), 28, 18, 900, "SIZE Arial, sans-serif");
  ctx.fillText(contactLine(), 540, 1240);
  return canvas;
}

function fileNameNow() {
  return kind === "weekend"
    ? "A1-Kitchen-Weekend.png"
    : S.fileName(currentInfo());
}

function currentInfo() {
  const title = titleInput.value.trim();
  const body = bodyInput.value.trim().replace(/\s+/g, " ");
  const day = chosenDay();
  return S.message(
    kind,
    day,
    title || body ? { title: title, body: body } : null,
  );
}

// The marked days for the chosen month or week (loaded once for each)
async function daysForPicture(info) {
  const from = info.start;
  const to =
    info.kind === "month"
      ? S.makeDay(from.y, from.m, S.daysInMonth(from.y, from.m))
      : S.makeDay(from.y, from.m, from.d + 6);
  const key = S.toText(from) + "/" + S.toText(to);
  if (key !== daysFor && (await S.loadDays(from, to))) {
    daysFor = key;
  }
}

async function drawPreview() {
  if (kind === "weekend") {
    lastCanvas = await drawWeekend();
    preview.src = lastCanvas.toDataURL("image/png");
    return;
  }
  const info = currentInfo();
  await daysForPicture(info);
  lastCanvas = await S.picture(info, contactLine());
  preview.src = lastCanvas.toDataURL("image/png");
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    drawPreview().catch((error) => console.error(error));
  }, 300);
}

// Fill the boxes for the chosen month or week
function choose() {
  document.getElementById("msg-weekend-note").hidden = kind !== "weekend";
  const day = chosenDay();
  const plain = S.message(kind, day, null);
  const mine = savedFor(plain);
  titleInput.value = mine ? mine.title : plain.title;
  bodyInput.value = mine ? mine.body : plain.body;
  periodText.textContent =
    kind === "weekend"
      ? "Shown on the home page on " + plain.period + "."
      : kind === "month"
        ? "Shown on the home page from 1 to 7 " +
          S.MONTHS[plain.start.m] +
          " " +
          plain.start.y +
          "."
        : "Shown on the home page in the " +
          plain.period.replace(/^Week/, "week") +
          " (from the 8th of the month).";
  sourceText.textContent = mine
    ? "Your own wording, saved by " +
      (mine.updated_by || "staff") +
      " on " +
      new Date(mine.updated_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }) +
      "."
    : "This is the website's own wording. You can change it and press Save.";
  resetButton.hidden = !mine;
  note.textContent = "";
  schedulePreview();
}

async function loadSaved() {
  saved = (await rpc("staff_site_messages")) || [];
}

async function save(empty) {
  saveButton.disabled = true;
  resetButton.disabled = true;
  note.textContent = "Saving...";
  try {
    const info = S.message(kind, chosenDay(), null);
    await rpc("staff_site_message_save", {
      p_kind: kind,
      p_period: S.toText(info.start),
      p_title: empty ? "" : titleInput.value.trim(),
      p_body: empty ? "" : bodyInput.value,
    });
    await loadSaved();
    choose();
    note.textContent = empty
      ? "Done. The website's own wording will be used."
      : "Saved. The home page will show this wording.";
  } catch (error) {
    note.textContent = friendlyError(error);
  }
  saveButton.disabled = false;
  resetButton.disabled = false;
}

function pictureBlob() {
  return new Promise((resolve) => {
    lastCanvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

downloadButton.addEventListener("click", async () => {
  downloadButton.disabled = true;
  try {
    await drawPreview();
    const blob = await pictureBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileNameNow();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    note.textContent = "The picture is downloading.";
  } catch (error) {
    note.textContent = "The picture could not be made. Please try again.";
  }
  downloadButton.disabled = false;
});

shareButton.addEventListener("click", async () => {
  try {
    await drawPreview();
    const blob = await pictureBlob();
    const file = new File([blob], fileNameNow(), {
      type: "image/png",
    });
    await navigator.share({ files: [file], title: currentInfo().title });
  } catch (error) {
    if (!error || error.name !== "AbortError") {
      note.textContent =
        "Sharing did not work here. Please download it instead.";
    }
  }
});

document.querySelectorAll('input[name="msg-kind"]').forEach((input) => {
  input.addEventListener("change", () => {
    kind = input.value;
    monthBox.hidden = kind !== "month";
    weekBox.hidden = kind !== "week" && kind !== "weekend";
    choose();
  });
});
monthInput.addEventListener("change", choose);
weekInput.addEventListener("change", choose);
titleInput.addEventListener("input", schedulePreview);
bodyInput.addEventListener("input", schedulePreview);
saveButton.addEventListener("click", () => save(false));
resetButton.addEventListener("click", () => save(true));

/* ---------- Important days ---------- */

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

function longDay(text, withYear) {
  const day = S.fromText(text);
  return day.d + " " + S.MONTHS[day.m] + (withYear ? " " + day.y : "");
}

function dayRow(item, isEvent) {
  const li = el("li", "day-row");
  li.appendChild(
    el("span", "day-row-date", longDay(item.day, !item.every_year)),
  );
  li.appendChild(el("span", "day-row-name", item.label));
  if (isEvent) {
    const link = el(
      "a",
      "button button-secondary day-row-button",
      "Events page",
    );
    link.href = "events-manager.html";
    li.appendChild(link);
    return li;
  }
  const edit = el("button", "button button-secondary day-row-button", "Change");
  edit.type = "button";
  edit.addEventListener("click", () => startEdit(item));
  const remove = el(
    "button",
    "button button-secondary day-row-button",
    "Remove",
  );
  remove.type = "button";
  remove.addEventListener("click", () => removeDay(item, remove));
  li.append(edit, remove);
  return li;
}

function fillList(list, items, isEvent, emptyText) {
  list.textContent = "";
  if (!items.length) {
    list.appendChild(el("li", "day-row day-row-empty", emptyText));
    return;
  }
  items.forEach((item) => list.appendChild(dayRow(item, isEvent)));
}

function showDays() {
  const days = importantDays.days || [];
  const today = S.toText(S.today());
  fillList(
    listOnce,
    days
      .filter((item) => !item.every_year)
      .sort((a, b) => String(a.day).localeCompare(String(b.day))),
    false,
    "No dates added yet.",
  );
  fillList(
    listYearly,
    days.filter((item) => item.every_year),
    false,
    "No yearly days yet.",
  );
  fillList(
    listEvents,
    (importantDays.events || []).filter((item) => item.day >= today),
    true,
    "No upcoming published events.",
  );
}

async function loadDays() {
  importantDays = (await rpc("staff_calendar_days")) || {
    days: [],
    events: [],
  };
  showDays();
}

function resetDayForm() {
  editingId = null;
  dayForm.reset();
  daySave.textContent = "Add day";
  dayCancel.hidden = true;
}

function startEdit(item) {
  editingId = item.id;
  dayDate.value = String(item.day).slice(0, 10);
  dayLabel.value = item.label;
  dayYearly.checked = Boolean(item.every_year);
  daySave.textContent = "Save changes";
  dayCancel.hidden = false;
  dayNote.textContent = "Changing: " + item.label;
  dayForm.scrollIntoView({ behavior: "smooth", block: "center" });
  dayLabel.focus({ preventScroll: true });
}

async function afterDaysChanged(text) {
  await loadDays();
  daysFor = "";
  schedulePreview();
  dayNote.textContent = text;
}

dayForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!dayDate.value) {
    dayNote.textContent = "Please choose the date.";
    dayDate.focus();
    return;
  }
  if (dayLabel.value.trim().length < 3) {
    dayNote.textContent = "Please write the name of the day.";
    dayLabel.focus();
    return;
  }
  daySave.disabled = true;
  dayNote.textContent = "Saving...";
  try {
    const wasEditing = Boolean(editingId);
    await rpc("staff_calendar_day_save", {
      p_id: editingId,
      p_day: dayDate.value,
      p_label: dayLabel.value.trim(),
      p_every_year: dayYearly.checked,
    });
    const name = dayLabel.value.trim();
    resetDayForm();
    await afterDaysChanged(
      (wasEditing ? "Saved. " : "Added. ") +
        name +
        " is now marked on the calendar.",
    );
  } catch (error) {
    dayNote.textContent = friendlyError(error);
  }
  daySave.disabled = false;
});

dayCancel.addEventListener("click", () => {
  resetDayForm();
  dayNote.textContent = "";
});

async function removeDay(item, button) {
  if (
    !window.confirm(
      "Remove " +
        item.label +
        " (" +
        longDay(item.day, !item.every_year) +
        ") from the calendar?",
    )
  ) {
    return;
  }
  button.disabled = true;
  try {
    await rpc("staff_calendar_day_delete", { p_id: item.id });
    if (editingId === item.id) {
      resetDayForm();
    }
    await afterDaysChanged("Removed. " + item.label + " is no longer marked.");
  } catch (error) {
    button.disabled = false;
    dayNote.textContent = friendlyError(error);
  }
}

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
  if (!can("messages.manage")) {
    goTo("chef-dashboard.html");
    return;
  }
  document.getElementById("nav-developer").hidden = !can("staff.manage");
  welcome.textContent =
    "Signed in as " +
    staff.full_name +
    " (" +
    String(staff.role || "").replace(/_/g, " ") +
    ")";
  const today = S.today();
  monthInput.value = S.toText(today).slice(0, 7);
  weekInput.value = S.toText(today);
  kind = S.kindFor(today);
  document.querySelector(
    'input[name="msg-kind"][value="' + kind + '"]',
  ).checked = true;
  monthBox.hidden = kind !== "month";
  weekBox.hidden = kind !== "week" && kind !== "weekend";
  try {
    const probe = new File([new Blob()], "a.png", { type: "image/png" });
    shareButton.hidden = !(
      navigator.canShare && navigator.canShare({ files: [probe] })
    );
  } catch (error) {
    shareButton.hidden = true;
  }
  try {
    await loadSaved();
  } catch (error) {
    say(friendlyError(error));
  }
  choose();
  try {
    await loadDays();
  } catch (error) {
    dayNote.textContent = friendlyError(error);
  }
}

start();
