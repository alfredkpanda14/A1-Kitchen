/* A1 Kitchen: customer feedback and testimonies (Manager, Head Chef, Developer) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const summary = document.getElementById("fb-summary");
const signOutButton = document.getElementById("signout-button");
const askForm = document.getElementById("ask-form");
const askName = document.getElementById("ask-name");
const askPhone = document.getElementById("ask-phone");
const askEvent = document.getElementById("ask-event");
const askDate = document.getElementById("ask-date");
const askButton = document.getElementById("ask-button");
const askMessage = document.getElementById("ask-message");
const askResult = document.getElementById("ask-result");
const addForm = document.getElementById("add-form");
const addName = document.getElementById("add-name");
const addRating = document.getElementById("add-rating");
const addEvent = document.getElementById("add-event");
const addDate = document.getElementById("add-date");
const addMessage = document.getElementById("add-message");
const addVoiceSlot = document.getElementById("add-voice");
const addConsent = document.getElementById("add-consent");
const addButton = document.getElementById("add-button");
const addMessageBox = document.getElementById("add-message-box");
const tabs = document.getElementById("fb-tabs");
const searchInput = document.getElementById("fb-search");
const list = document.getElementById("fb-list");

const VOICE_URL = SUPABASE_URL + "/storage/v1/object/public/feedback-voice/";
const BUCKET = "feedback-voice";
const FILTERS = [
  ["Submitted", "New to review"],
  ["Approved", "Shown on website"],
  ["Hidden", "Kept private"],
  ["Waiting", "Waiting for the customer"],
  ["", "All"],
];
const STATUS_LOOK = {
  Waiting: ["Waiting for the customer", ""],
  Submitted: ["New - please review", "badge-warn"],
  Approved: ["Shown on website", "badge-good"],
  Hidden: ["Kept private", ""],
};

let staff = null;
let filter = "Submitted";
let searchTimer = null;
let addVoice = null;

/* ---------- Small helpers ---------- */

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

function niceDate(value) {
  if (!value) {
    return "";
  }
  const date = new Date(
    String(value).length === 10 ? value + "T00:00:00" : value,
  );
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function firstName(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)[0] || ""
  );
}

function stars(rating) {
  const n = Math.max(0, Math.min(5, Number(rating) || 0));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function feedbackLink(item) {
  return (
    new URL("feedback.html", window.location.href).href.split("#")[0] +
    "#f=" +
    item.code
  );
}

// WhatsApp needs the number with the country code, for example 23276123456
function waNumber(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (!digits) {
    return "";
  }
  if (digits.indexOf("00") === 0) {
    digits = digits.slice(2);
  }
  if (digits.indexOf("232") === 0 && digits.length >= 11) {
    return digits;
  }
  if (digits.charAt(0) === "0") {
    digits = digits.slice(1);
  }
  if (digits.length === 8) {
    return "232" + digits;
  }
  return digits;
}

function askText(item) {
  return (
    "Hello " +
    (firstName(item.invite_name) || "there") +
    " 👋\n\nThank you for choosing A1 Kitchen" +
    (item.event_name ? " for the " + item.event_name : "") +
    ". We would love to hear how we did.\n\nPlease tap this link to give us stars and write a message or send a voice note. It only takes a minute:\n" +
    feedbackLink(item) +
    "\n\nThank you!\nA1 Kitchen"
  );
}

function whatsappUrl(item) {
  return (
    "https://wa.me/" +
    waNumber(item.phone || item.invite_phone) +
    "?text=" +
    encodeURIComponent(askText(item))
  );
}

function linkButtons(item, note) {
  const row = el("div", "action-row");
  const wa = el("a", "button", "Send on WhatsApp");
  wa.href = whatsappUrl(item);
  wa.target = "_blank";
  wa.rel = "noopener noreferrer";
  wa.addEventListener("click", () => {
    rpc("staff_feedback_mark_sent", { p_id: item.id }).catch(() => {});
  });
  const copy = button("Copy link", true);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(feedbackLink(item));
      note.textContent = "Link copied.";
    } catch (error) {
      note.textContent = "Could not copy. Press and hold the link to copy it.";
    }
  });
  row.append(wa, copy);
  return row;
}

function voicePlayer(path, seconds) {
  const wrap = el("div", "fb-voice-play");
  wrap.appendChild(
    el(
      "span",
      "fb-voice-label",
      "🎙️ Voice note (" + A1Voice.clock(seconds) + ")",
    ),
  );
  const audio = el("audio");
  audio.controls = true;
  audio.preload = "none";
  audio.src = VOICE_URL + path;
  wrap.appendChild(audio);
  return wrap;
}

async function removeFiles(result) {
  if (!result || typeof supabaseClient.storage === "undefined") {
    return;
  }
  try {
    let names = [];
    if (result.folder) {
      names =
        (await rpc("staff_feedback_files", { p_folder: result.folder })) || [];
    }
    if (result.voice_path && names.indexOf(result.voice_path) === -1) {
      names.push(result.voice_path);
    }
    if (names.length) {
      await supabaseClient.storage.from(BUCKET).remove(names);
    }
  } catch (error) {
    console.error("Voice note clean-up:", error);
  }
}

/* ---------- Editing a feedback ---------- */

function openEditor(item, area, note) {
  area.textContent = "";
  const form = el("div", "fb-edit");
  function field(labelText, input) {
    const wrap = el("div", "menu-field");
    const label = el("label", null, labelText);
    input.id =
      "fe-" +
      labelText.replace(/\W+/g, "").toLowerCase() +
      "-" +
      item.id.slice(0, 8);
    label.htmlFor = input.id;
    wrap.append(label, input);
    return wrap;
  }
  const name = el("input");
  name.type = "text";
  name.maxLength = 80;
  name.value = item.display_name || item.invite_name || "";
  const rating = el("select");
  [5, 4, 3, 2, 1].forEach((n) => {
    const option = el("option", null, stars(n));
    option.value = String(n);
    rating.appendChild(option);
  });
  rating.value = String(item.rating || 5);
  const event = el("input");
  event.type = "text";
  event.maxLength = 120;
  event.value = item.event_name || "";
  const message = el("textarea");
  message.rows = 5;
  message.maxLength = 2000;
  message.value = item.message || "";
  const messageField = field("Message", message);
  messageField.classList.add("fb-wide");
  form.append(
    field("Name shown", name),
    field("Stars", rating),
    field("Program or order", event),
    messageField,
  );
  const save = button("Save changes", false);
  save.addEventListener("click", async () => {
    save.disabled = true;
    note.textContent = "Saving...";
    try {
      await rpc("staff_feedback_edit", {
        p_id: item.id,
        p_name: name.value.trim(),
        p_message: message.value,
        p_event_name: event.value.trim(),
        p_rating: Number(rating.value),
      });
      say("Saved the changes for " + name.value.trim() + ".");
      await load();
    } catch (error) {
      note.textContent = friendlyError(error);
      save.disabled = false;
    }
  });
  const row = el("div", "action-row");
  row.appendChild(save);
  area.append(form, row);
}

/* ---------- The list ---------- */

function card(item) {
  const box = el("div", "card order-card fb-row");
  const top = el("div", "cert-card-top");
  const heading = el("div");
  heading.appendChild(el("h3", null, item.display_name || item.invite_name));
  const badges = el("p");
  const look = STATUS_LOOK[item.status] || [item.status, ""];
  badges.appendChild(el("span", "badge " + look[1], look[0]));
  if (item.source === "staff") {
    badges.appendChild(el("span", "badge", "Added by staff"));
  }
  if (item.status !== "Waiting") {
    badges.appendChild(
      el(
        "span",
        "badge " + (item.public_ok ? "" : "badge-private"),
        item.public_ok ? "May show on website ✔" : "Private only 🔒",
      ),
    );
  }
  heading.appendChild(badges);
  top.appendChild(heading);
  if (item.rating) {
    const starText = el("span", "fb-stars", stars(item.rating));
    starText.setAttribute("aria-label", item.rating + " out of 5 stars");
    top.appendChild(starText);
  }
  box.appendChild(top);

  const facts = [];
  if (item.event_name) {
    facts.push(item.event_name);
  }
  if (item.event_date) {
    facts.push(niceDate(item.event_date));
  }
  const phone = item.phone || item.invite_phone;
  if (phone) {
    facts.push("📞 " + phone);
  }
  if (item.submitted_at && item.source === "link") {
    facts.push("Sent " + niceDate(item.submitted_at));
  } else if (item.status === "Waiting") {
    facts.push(
      item.sent_at
        ? "Link sent " + niceDate(item.sent_at)
        : "Link not sent yet",
    );
  }
  if (item.approved_by && item.status === "Approved") {
    facts.push("Approved by " + item.approved_by);
  }
  if (facts.length) {
    box.appendChild(el("p", "gift-facts", facts.join("   •   ")));
  }
  if (item.message) {
    box.appendChild(el("p", "fb-text", item.message));
  }
  if (item.voice_path) {
    box.appendChild(voicePlayer(item.voice_path, item.voice_seconds));
  }

  const note = el("p", "success-message");
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  const area = el("div", "gift-edit-area");
  const row = el("div", "action-row");

  if (item.status === "Waiting") {
    box.appendChild(el("p", "gift-link", feedbackLink(item)));
    box.appendChild(linkButtons(item, note));
  } else {
    if (item.status !== "Approved") {
      const approve = button("Approve and show", false);
      approve.disabled = !item.public_ok;
      if (!item.public_ok) {
        approve.title = "The customer did not agree to show it on the website";
      }
      approve.addEventListener("click", () =>
        decide(item, "approve", note, approve),
      );
      row.appendChild(approve);
    }
    if (item.status !== "Hidden") {
      const hide = button(
        item.status === "Approved" ? "Remove from website" : "Keep private",
        true,
      );
      hide.addEventListener("click", () => decide(item, "hide", note, hide));
      row.appendChild(hide);
    }
    const edit = button("Correct spelling or name", true);
    edit.addEventListener("click", () => {
      if (area.childNodes.length) {
        area.textContent = "";
        return;
      }
      openEditor(item, area, note);
    });
    row.appendChild(edit);
  }

  const remove = button("Delete", true);
  let sure = false;
  remove.addEventListener("click", async () => {
    if (!sure) {
      sure = true;
      remove.textContent = "Yes, delete it";
      note.textContent =
        "This removes the feedback and its voice note for good. Press again to confirm.";
      return;
    }
    remove.disabled = true;
    try {
      const result = await rpc("staff_feedback_delete", { p_id: item.id });
      await removeFiles(result);
      say("Feedback deleted.");
      await load();
    } catch (error) {
      note.textContent = friendlyError(error);
      remove.disabled = false;
    }
  });
  row.appendChild(remove);
  box.append(row, area, note);
  return box;
}

async function decide(item, action, note, control) {
  control.disabled = true;
  note.textContent = "Saving...";
  try {
    await rpc("staff_feedback_decide", { p_id: item.id, p_action: action });
    say(
      action === "approve"
        ? "Approved. It now shows under Customer testimonies on the Gallery page."
        : "Done. It is not shown on the website.",
    );
    await load();
  } catch (error) {
    note.textContent = friendlyError(error);
    control.disabled = false;
  }
}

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
  const data = await rpc("staff_feedback_list", {
    p_status: filter || null,
    p_search: searchInput.value.trim() || null,
  });
  const counts = (data && data.counts) || {};
  drawTabs(counts);
  summary.textContent =
    (counts.Submitted || 0) +
    " new to review  •  " +
    (counts.Approved || 0) +
    " shown on the website  •  " +
    (counts.Waiting || 0) +
    " waiting for the customer";
  list.textContent = "";
  const items = (data && data.items) || [];
  if (items.length === 0) {
    list.appendChild(
      el(
        "p",
        "guide-empty",
        searchInput.value.trim()
          ? "Nothing matches your search."
          : filter === "Submitted"
            ? "No new feedback to review."
            : "Nothing here yet.",
      ),
    );
    return;
  }
  items.forEach((item) => list.appendChild(card(item)));
}

/* ---------- Asking for feedback ---------- */

askForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  askResult.textContent = "";
  if (askName.value.trim().length < 2) {
    askMessage.textContent = "Please enter the customer's name.";
    askName.focus();
    return;
  }
  if (askPhone.value.replace(/\D/g, "").length < 8) {
    askMessage.textContent = "Please enter the customer's phone number.";
    askPhone.focus();
    return;
  }
  askButton.disabled = true;
  askMessage.textContent = "Creating...";
  try {
    const created = await rpc("staff_feedback_create", {
      p_name: askName.value.trim(),
      p_phone: askPhone.value.trim(),
      p_event_name: askEvent.value.trim() || null,
      p_event_date: askDate.value || null,
    });
    const item = {
      id: created.id,
      code: created.code,
      invite_name: askName.value.trim(),
      invite_phone: askPhone.value.trim(),
      event_name: askEvent.value.trim(),
    };
    askMessage.textContent =
      "Feedback link created for " + item.invite_name + ". Now send it:";
    const box = el("div", "card gift-new");
    const note = el("p", "success-message");
    note.setAttribute("role", "status");
    box.append(
      el("p", "gift-link", feedbackLink(item)),
      linkButtons(item, note),
      note,
    );
    askResult.appendChild(box);
    askForm.reset();
    filter = "Waiting";
    await load();
  } catch (error) {
    askMessage.textContent = friendlyError(error);
  }
  askButton.disabled = false;
});

/* ---------- Adding a testimony ---------- */

function newAddVoice() {
  addVoiceSlot.textContent = "";
  addVoice = A1Voice.widget({ id: "add-voice" });
  addVoiceSlot.appendChild(addVoice.box);
}

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (addVoice.busy()) {
    addMessageBox.textContent =
      "Please press Stop to finish the voice note first.";
    return;
  }
  if (addName.value.trim().length < 2) {
    addMessageBox.textContent = "Please enter the customer's name.";
    addName.focus();
    return;
  }
  const sound = addVoice.value();
  if (!addMessage.value.trim() && !sound) {
    addMessageBox.textContent =
      "Please write what the customer said or add a voice note.";
    addMessage.focus();
    return;
  }
  if (!addConsent.checked) {
    addMessageBox.textContent =
      "Please only add it when the customer agreed to share it, then tick the box.";
    addConsent.focus();
    return;
  }
  addButton.disabled = true;
  try {
    let voicePath = null;
    if (sound && sound.note) {
      addMessageBox.textContent = "Uploading the voice note...";
      voicePath = "staff/" + crypto.randomUUID() + "." + sound.note.ending;
      const upload = await supabaseClient.storage
        .from(BUCKET)
        .upload(voicePath, sound.note.blob, {
          contentType: sound.note.type,
          cacheControl: "31536000",
          upsert: false,
        });
      if (upload.error) {
        throw new Error(
          "The voice note could not be uploaded. Please try again.",
        );
      }
    }
    addMessageBox.textContent = "Saving...";
    await rpc("staff_feedback_add", {
      p_name: addName.value.trim(),
      p_rating: Number(addRating.value),
      p_message: addMessage.value,
      p_event_name: addEvent.value.trim() || null,
      p_event_date: addDate.value || null,
      p_voice_path: voicePath,
      p_voice_seconds: sound && sound.note ? sound.note.seconds : null,
    });
    addMessageBox.textContent =
      "Added. It now shows under Customer testimonies on the Gallery page.";
    addForm.reset();
    newAddVoice();
    filter = "Approved";
    await load();
  } catch (error) {
    addMessageBox.textContent = friendlyError(error);
  }
  addButton.disabled = false;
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
  if (!can("feedback.manage")) {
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
  newAddVoice();
  try {
    await load();
  } catch (error) {
    say(friendlyError(error));
  }
}

start();
