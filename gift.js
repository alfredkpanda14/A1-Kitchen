/* A1 Kitchen: the customer's gift form (opened from a private link) */
const CODE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const views = {
  loading: document.getElementById("gift-loading"),
  error: document.getElementById("gift-error"),
  form: document.getElementById("gift-form"),
  done: document.getElementById("gift-done"),
  ready: document.getElementById("gift-ready"),
  closed: document.getElementById("gift-closed"),
};
const hello = document.getElementById("gift-hello");
const nameInput = document.getElementById("gift-name");
const phoneInput = document.getElementById("gift-phone");
const emailInput = document.getElementById("gift-email");
const photoInput = document.getElementById("gift-photo-input");
const photoPreview = document.getElementById("gift-photo-preview");
const photoEmpty = document.getElementById("gift-photo-empty");
const photoLabel = document.getElementById("gift-photo-label");
const consent = document.getElementById("gift-consent");
const submitButton = document.getElementById("gift-submit");
const message = document.getElementById("gift-message");
const doneTitle = document.getElementById("gift-done-title");
const editButton = document.getElementById("gift-edit");
const readyTitle = document.getElementById("gift-ready-title");
const openButton = document.getElementById("gift-open");
const readyMessage = document.getElementById("gift-ready-message");
const intro = document.getElementById("gift-intro");
const nameLabel = document.getElementById("gift-name-label");
const contactBox = document.getElementById("gift-contact-box");
const contactInput = document.getElementById("gift-contact");
const photoTitle = document.getElementById("gift-photo-title");
const photoHelp = document.getElementById("gift-photo-help");
const consentText = document.getElementById("gift-consent-text");

const code = new URLSearchParams(window.location.hash.replace(/^#/, "")).get(
  "g",
);

let current = null;
let newPhoto = "";
let hasPhoto = false;
let isOrg = false;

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

function setPhoto(dataUrl) {
  hasPhoto = Boolean(dataUrl);
  photoPreview.hidden = !hasPhoto;
  photoEmpty.hidden = hasPhoto;
  if (dataUrl) {
    photoPreview.src = dataUrl;
  }
  if (isOrg) {
    photoLabel.textContent = hasPhoto ? "Change the logo" : "Add your logo";
  } else {
    photoLabel.textContent = hasPhoto ? "Change my photo" : "Add your photo";
  }
}

// The form speaks to a person, or to an organisation or institution
function applyKind() {
  contactBox.hidden = !isOrg;
  if (!isOrg) {
    return;
  }
  intro.textContent =
    "A1 Kitchen management has a small New Year gift for your organisation, to say thank you for your support this year. Please fill in this short form so we can prepare it.";
  nameLabel.textContent = "Name of your organisation or institution *";
  nameInput.autocomplete = "organization";
  photoTitle.textContent = "Your logo (if you have one)";
  photoHelp.textContent =
    "A clear picture of your organisation's logo. If you do not have one, you can leave it out and we will use the first letters of your name.";
  photoEmpty.textContent = "🏢";
  photoPreview.alt = "Your logo";
  consentText.textContent =
    "I agree that A1 Kitchen may use our organisation's name and logo to prepare this gift.";
}

function fillForm(data) {
  if (isOrg) {
    hello.textContent = data.greeting
      ? "Dear " + data.greeting + ","
      : "Hello,";
  } else {
    hello.textContent = data.greeting
      ? "Hello " + firstName(data.greeting) + ","
      : "Hello,";
  }
  nameInput.value = data.full_name || data.greeting || "";
  contactInput.value = data.contact_name || "";
  phoneInput.value = data.phone || "";
  emailInput.value = data.email || "";
  consent.checked = Boolean(data.consent);
  newPhoto = "";
  setPhoto(data.photo || "");
  message.textContent = "";
}

function showDone(name) {
  const who = isOrg ? current.contact_name || "" : name;
  doneTitle.textContent = "Thank you, " + (firstName(who) || "friend") + "!";
  show("done");
}

function fileName(cert) {
  const safe = String(cert.recipient_name || "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return "A1-Kitchen-Gift-" + (safe || "for-you") + ".pdf";
}

async function openGift() {
  if (!current || !current.certificate) {
    return;
  }
  openButton.disabled = true;
  readyMessage.textContent = "Preparing your gift...";
  try {
    const signer = await callRpc("get_signatory", {});
    await A1CertPdf.download(
      current.certificate,
      {
        signature_image: signer && signer.signature,
        signatory_name: signer && signer.name,
        signatory_titles: signer && signer.titles,
        signatory_honorific: signer && signer.honorific,
      },
      fileName(current.certificate),
    );
    readyMessage.textContent =
      "Your gift is downloading. Look for it in your downloads or files.";
  } catch (error) {
    console.error("Gift PDF error:", error);
    readyMessage.textContent =
      "We could not open your gift. Please check your internet and try again.";
  }
  openButton.disabled = false;
}

async function load() {
  if (!code || !CODE_PATTERN.test(code)) {
    show("error");
    return;
  }
  try {
    current = await callRpc("appr_form_get", { p_code: code });
  } catch (error) {
    views.error.querySelector(".gift-lead").textContent = friendly(error);
    show("error");
    return;
  }
  if (!current || !current.found) {
    show("error");
    return;
  }
  isOrg = current.kind === "organisation";
  applyKind();
  if (current.state === "ready") {
    readyTitle.textContent = isOrg
      ? "Your gift is ready!"
      : "Your gift is ready, " +
        (firstName(current.greeting) || "friend") +
        "!";
    show("ready");
    return;
  }
  if (current.state === "closed") {
    show("closed");
    return;
  }
  fillForm(current);
  if (current.state === "submitted") {
    showDone(current.full_name);
    return;
  }
  show("form");
}

photoInput.addEventListener("change", async () => {
  const file = photoInput.files && photoInput.files[0];
  photoInput.value = "";
  if (!file) {
    return;
  }
  message.textContent = isOrg
    ? "Preparing your logo..."
    : "Preparing your photo...";
  try {
    newPhoto = await A1GiftPhoto.fromFile(file, isOrg ? "logo" : "photo");
    setPhoto(newPhoto);
    message.textContent = "";
  } catch (error) {
    message.textContent = error.message;
  }
});

views.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim().replace(/\s+/g, " ");
  if (name.length < 3) {
    message.textContent = isOrg
      ? "Please enter the name of your organisation."
      : "Please enter your full name.";
    nameInput.focus();
    return;
  }
  const contact = contactInput.value.trim().replace(/\s+/g, " ");
  if (isOrg && contact.length < 2) {
    message.textContent = "Please enter your name.";
    contactInput.focus();
    return;
  }
  if (phoneInput.value.replace(/\D/g, "").length < 8) {
    message.textContent = "Please enter your phone number.";
    phoneInput.focus();
    return;
  }
  if (!hasPhoto && !isOrg) {
    message.textContent = "Please add a photo of yourself.";
    return;
  }
  if (!consent.checked) {
    message.textContent = isOrg
      ? "Please tick the box to agree that A1 Kitchen may use these details for the gift."
      : "Please tick the box to agree that A1 Kitchen may use your photo for your gift.";
    consent.focus();
    return;
  }
  submitButton.disabled = true;
  message.textContent = "Sending...";
  try {
    await callRpc("appr_form_submit", {
      p_code: code,
      p_full_name: name,
      p_phone: phoneInput.value.trim(),
      p_email: emailInput.value.trim(),
      p_photo: newPhoto,
      p_consent: true,
      p_contact_name: isOrg ? contact : null,
    });
    current.full_name = name;
    current.phone = phoneInput.value.trim();
    current.email = emailInput.value.trim();
    current.consent = true;
    current.contact_name = isOrg ? contact : null;
    if (newPhoto) {
      current.photo = newPhoto;
    }
    newPhoto = "";
    message.textContent = "";
    showDone(name);
  } catch (error) {
    message.textContent = friendly(error);
  }
  submitButton.disabled = false;
});

editButton.addEventListener("click", () => {
  fillForm(current);
  show("form");
});

openButton.addEventListener("click", openGift);

// A different gift link opened in the same tab
window.addEventListener("hashchange", () => window.location.reload());

load();
