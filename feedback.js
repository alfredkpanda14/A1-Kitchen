/* A1 Kitchen: the customer's feedback form (opened from a private link) */
const CODE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VOICE_URL = SUPABASE_URL + "/storage/v1/object/public/feedback-voice/";
const STAR_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent!"];

const views = {
  loading: document.getElementById("fb-loading"),
  error: document.getElementById("fb-error"),
  form: document.getElementById("fb-form"),
  done: document.getElementById("fb-done"),
  closed: document.getElementById("fb-closed"),
};
const hello = document.getElementById("fb-hello");
const intro = document.getElementById("fb-intro");
const starBox = document.getElementById("fb-stars");
const starWord = document.getElementById("fb-stars-word");
const messageInput = document.getElementById("fb-message");
const voiceSlot = document.getElementById("fb-voice");
const nameInput = document.getElementById("fb-name");
const phoneInput = document.getElementById("fb-phone");
const publicBox = document.getElementById("fb-public");
const submitButton = document.getElementById("fb-submit");
const note = document.getElementById("fb-message-box");
const doneTitle = document.getElementById("fb-done-title");
const editButton = document.getElementById("fb-edit");

const code = new URLSearchParams(window.location.hash.replace(/^#/, "")).get(
  "f",
);

let current = null;
let voice = null;
let rating = 0;
const starInputs = [];

function show(name) {
  Object.keys(views).forEach((key) => {
    views[key].hidden = key !== name;
  });
  window.scrollTo(0, 0);
}

async function callRpc(name, params) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(params || {}),
  });
  let body = null;
  try {
    body = await response.json();
  } catch (error) {
    body = null;
  }
  if (!response.ok) {
    throw new Error((body && body.message) || "Request failed");
  }
  return body;
}

function friendly(error) {
  const text = (error && error.message) || "";
  if (/failed to fetch|networkerror|load failed/i.test(text)) {
    return "No connection. Please check your internet and try again.";
  }
  if (text && text.length < 200 && text !== "Request failed") {
    return text;
  }
  return "Something went wrong. Please try again.";
}

function firstName(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)[0] || ""
  );
}

/* ---------- Stars ---------- */

function setStars(value) {
  rating = value;
  starInputs.forEach((input, index) => {
    input.checked = index + 1 === value;
    input.parentNode.classList.toggle("is-on", index < value);
  });
  starWord.textContent = value ? STAR_WORDS[value] : "Tap the stars.";
}

function buildStars() {
  for (let n = 1; n <= 5; n += 1) {
    const label = document.createElement("label");
    label.className = "star-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "fb-rating";
    input.value = String(n);
    input.className = "visually-hidden";
    const star = document.createElement("span");
    star.className = "star-shape";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "★";
    const words = document.createElement("span");
    words.className = "visually-hidden";
    words.textContent = n === 1 ? "1 star" : n + " stars";
    label.append(input, star, words);
    input.addEventListener("change", () => setStars(n));
    starInputs.push(input);
    starBox.appendChild(label);
  }
}

/* ---------- The form ---------- */

function makeVoice(data) {
  voiceSlot.textContent = "";
  voice = A1Voice.widget({
    id: "fb-voice",
    existingUrl: data && data.voice_path ? VOICE_URL + data.voice_path : "",
    existingSeconds: data && data.voice_seconds,
    onChange: () => {
      note.textContent = "";
    },
  });
  voiceSlot.appendChild(voice.box);
}

function fillForm(data) {
  hello.textContent = data.greeting
    ? "Hello " + firstName(data.greeting) + ","
    : "Hello,";
  intro.textContent =
    (data.event_name
      ? "Thank you for choosing A1 Kitchen for the " + data.event_name + ". "
      : "Thank you for choosing A1 Kitchen. ") +
    "We would love to hear what you think. It only takes a minute.";
  setStars(Number(data.rating) || 0);
  messageInput.value = data.message || "";
  nameInput.value = data.display_name || "";
  phoneInput.value = data.phone || "";
  publicBox.checked = Boolean(data.public_ok);
  makeVoice(data);
  note.textContent = "";
}

async function uploadVoice(newNote) {
  if (typeof supabaseClient === "undefined" || !supabaseClient) {
    throw new Error(
      "The page could not send the voice note. Please refresh and try again.",
    );
  }
  const path = code + "/" + crypto.randomUUID() + "." + newNote.ending;
  const upload = await supabaseClient.storage
    .from("feedback-voice")
    .upload(path, newNote.blob, {
      contentType: newNote.type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (upload.error) {
    throw new Error(
      "The voice note could not be sent. Please check your internet and try again.",
    );
  }
  return path;
}

async function load() {
  if (!code || !CODE_PATTERN.test(code)) {
    show("error");
    return;
  }
  try {
    current = await callRpc("feedback_form_get", { p_code: code });
  } catch (error) {
    views.error.querySelector(".gift-lead").textContent = friendly(error);
    show("error");
    return;
  }
  if (!current || !current.found) {
    show("error");
    return;
  }
  if (current.state === "closed") {
    show("closed");
    return;
  }
  fillForm(current);
  if (current.state === "submitted") {
    doneTitle.textContent =
      "Thank you, " + (firstName(current.display_name) || "friend") + "!";
    show("done");
    return;
  }
  show("form");
}

views.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (voice && voice.busy()) {
    note.textContent = "Please press Stop to finish your voice note first.";
    return;
  }
  if (!rating) {
    note.textContent = "Please choose from 1 to 5 stars.";
    starInputs[0].focus();
    return;
  }
  const message = messageInput.value.trim();
  const sound = voice ? voice.value() : null;
  if (!message && !sound) {
    note.textContent = "Please write a message or record a voice note.";
    messageInput.focus();
    return;
  }
  const name = nameInput.value.trim().replace(/\s+/g, " ");
  if (name.length < 2) {
    note.textContent = "Please enter your name.";
    nameInput.focus();
    return;
  }
  submitButton.disabled = true;
  try {
    let voicePath = null;
    let voiceSeconds = null;
    if (sound && sound.note) {
      note.textContent = "Sending your voice note...";
      voicePath = await uploadVoice(sound.note);
      voiceSeconds = sound.note.seconds;
    } else if (sound && current.voice_path) {
      voicePath = current.voice_path;
      voiceSeconds = current.voice_seconds;
    }
    note.textContent = "Sending your feedback...";
    await callRpc("feedback_form_submit", {
      p_code: code,
      p_name: name,
      p_phone: phoneInput.value.trim(),
      p_rating: rating,
      p_message: message,
      p_voice_path: voicePath,
      p_voice_seconds: voiceSeconds,
      p_public_ok: publicBox.checked,
    });
    Object.assign(current, {
      display_name: name,
      phone: phoneInput.value.trim(),
      rating: rating,
      message: message,
      voice_path: voicePath,
      voice_seconds: voiceSeconds,
      public_ok: publicBox.checked,
    });
    note.textContent = "";
    doneTitle.textContent = "Thank you, " + (firstName(name) || "friend") + "!";
    show("done");
  } catch (error) {
    note.textContent = friendly(error);
  }
  submitButton.disabled = false;
});

editButton.addEventListener("click", () => {
  fillForm(current);
  show("form");
});

// A different feedback link opened in the same tab
window.addEventListener("hashchange", () => window.location.reload());

buildStars();
load();
