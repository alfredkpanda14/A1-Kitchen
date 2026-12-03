/* A1 Kitchen: Customer appreciation gifts (Developer and Head Chef) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const summary = document.getElementById("gift-summary");
const yearSelect = document.getElementById("gift-year");
const signOutButton = document.getElementById("signout-button");
const inviteForm = document.getElementById("invite-form");
const inviteKind = document.getElementById("invite-kind");
const inviteNameLabel = document.getElementById("invite-name-label");
const inviteName = document.getElementById("invite-name");
const invitePhone = document.getElementById("invite-phone");
const inviteEmail = document.getElementById("invite-email");
const inviteButton = document.getElementById("invite-button");
const inviteMessage = document.getElementById("invite-message");
const inviteResult = document.getElementById("invite-result");
const searchInput = document.getElementById("gift-search");
const list = document.getElementById("gift-list");

let staff = null;
let settings = null;
let items = [];
let searchTimer = null;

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

function shortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function firstName(name) {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)[0] || ""
  );
}

function isOrg(item) {
  return item.kind === "organisation";
}

// Who the message speaks to: a first name, or the organisation
function greetingName(item) {
  if (isOrg(item)) {
    return item.contact_name
      ? firstName(item.contact_name)
      : item.full_name || item.invite_name;
  }
  return firstName(item.full_name || item.invite_name) || "there";
}

function selectedYear() {
  return Number(yearSelect.value);
}

function giftLink(item) {
  return (
    new URL("gift.html", window.location.href).href.split("#")[0] +
    "#g=" +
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

function formText(item) {
  if (isOrg(item)) {
    return (
      "Dear " +
      item.invite_name +
      " 👋\n\nA1 Kitchen management has a small New Year gift for your organisation, to thank you for your support this year 🎁\n\nPlease fill in this short form so we can prepare it:\n" +
      giftLink(item) +
      "\n\nThank you!\nA1 Kitchen"
    );
  }
  return (
    "Hello " +
    (firstName(item.invite_name) || "there") +
    " 👋\n\nA1 Kitchen management has a small New Year gift for you, to thank you for your support this year 🎁\n\nPlease fill in this short form so we can prepare it:\n" +
    giftLink(item) +
    "\n\nThank you!\nA1 Kitchen"
  );
}

function giftText(item) {
  return (
    (isOrg(item) ? "Dear " : "Hello ") +
    greetingName(item) +
    " 🎉\n\n" +
    (isOrg(item)
      ? "Your organisation's New Year gift from A1 Kitchen is ready! Open it here:\n"
      : "Your New Year gift from A1 Kitchen is ready! Open it here:\n") +
    giftLink(item) +
    "\n\nThank you for your loyalty and support. Happy New Year!\nA1 Kitchen"
  );
}

function whatsappUrl(item, text) {
  const number = waNumber(item.phone || item.invite_phone);
  return (
    "https://wa.me/" + (number || "") + "?text=" + encodeURIComponent(text)
  );
}

function emailUrl(item, subject, text) {
  const address = item.email || item.invite_email || "";
  return (
    "mailto:" +
    encodeURIComponent(address).replace(/%40/g, "@") +
    "?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(text)
  );
}

function linkButton(text, href, onClick) {
  const link = el("a", "button button-secondary", text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  if (onClick) {
    link.addEventListener("click", onClick);
  }
  return link;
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

async function copyText(text, note) {
  try {
    await navigator.clipboard.writeText(text);
    note.textContent = "Link copied.";
  } catch (error) {
    note.textContent = "Could not copy. Press and hold the link to copy it.";
  }
}

function mark(item, what) {
  rpc("staff_appr_mark", { p_id: item.id, p_what: what }).catch(() => {});
}

function fileName(cert) {
  const safe = String(cert.recipient_name || "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return (
    "A1-Kitchen-Appreciation-" + cert.certificate_number + "-" + safe + ".pdf"
  );
}

/* ---------- Sending the form or the gift ---------- */

// Opens WhatsApp (new tab) and the email app together, with the message ready
function sendBoth(item, subject, text, note, marks) {
  window.open(whatsappUrl(item, text), "_blank", "noopener");
  window.location.href = emailUrl(item, subject, text);
  marks.forEach((what) => mark(item, what));
  note.textContent =
    "WhatsApp opened in a new tab and your email app opened, both with the message ready. Press Send in each one.";
}

function hasEmail(item) {
  return Boolean(item.email || item.invite_email);
}

function formButtons(item, note) {
  const row = el("div", "action-row");
  if (hasEmail(item)) {
    const both = button("Send form: WhatsApp + Email", false);
    both.addEventListener("click", () =>
      sendBoth(item, "A small gift from A1 Kitchen 🎁", formText(item), note, [
        "form",
      ]),
    );
    row.appendChild(both);
  }
  row.appendChild(
    linkButton("WhatsApp form", whatsappUrl(item, formText(item)), () =>
      mark(item, "form"),
    ),
  );
  if (item.email || item.invite_email) {
    row.appendChild(
      linkButton(
        "Email form",
        emailUrl(item, "A small gift from A1 Kitchen 🎁", formText(item)),
        () => mark(item, "form"),
      ),
    );
  }
  const copy = button("Copy form link", true);
  copy.addEventListener("click", () => {
    copyText(giftLink(item), note);
    mark(item, "form");
  });
  row.appendChild(copy);
  return row;
}

async function loadCertificate(item) {
  const full = await rpc("staff_appr_get", { p_id: item.id });
  if (!full || !full.certificate) {
    throw new Error("The certificate was not found. Please refresh the page.");
  }
  return full.certificate;
}

function giftButtons(item, note) {
  const row = el("div", "action-row");

  const download = button("Download PDF", false);
  download.addEventListener("click", async () => {
    download.disabled = true;
    note.textContent = "Preparing the certificate...";
    try {
      const cert = await loadCertificate(item);
      await A1CertPdf.download(cert, settings, fileName(cert));
      note.textContent = "The certificate is downloading.";
    } catch (error) {
      note.textContent = friendlyError(error);
    }
    download.disabled = false;
  });

  const share = button("Share PDF", true);
  share.addEventListener("click", async () => {
    share.disabled = true;
    note.textContent = "Preparing the certificate...";
    try {
      const cert = await loadCertificate(item);
      const pdf = await A1CertPdf.file(cert, settings, fileName(cert));
      if (navigator.canShare && navigator.canShare({ files: [pdf] })) {
        await navigator.share({
          files: [pdf],
          title: "Your New Year gift from A1 Kitchen",
          text:
            "Thank you for your loyalty and support, " +
            (isOrg(item)
              ? cert.recipient_name
              : firstName(cert.recipient_name) || "friend") +
            ". Happy New Year! - A1 Kitchen",
        });
        note.textContent = "Shared.";
        mark(item, "whatsapp");
      } else {
        await A1CertPdf.download(cert, settings, fileName(cert));
        note.textContent =
          "This device cannot share files directly, so the PDF was downloaded. Attach it in WhatsApp or your email.";
      }
    } catch (error) {
      if (error && error.name === "AbortError") {
        note.textContent = "";
      } else {
        note.textContent = friendlyError(error);
      }
    }
    share.disabled = false;
  });

  const print = button("Print copy", true);
  print.addEventListener("click", async () => {
    print.disabled = true;
    note.textContent = "Preparing the certificate...";
    try {
      const cert = await loadCertificate(item);
      await A1CertPdf.download(cert, settings, fileName(cert));
      note.textContent =
        "Downloaded. Open the PDF and print it on A4 paper, landscape (sideways), with 'Fit to page' switched off.";
      mark(item, "print");
    } catch (error) {
      note.textContent = friendlyError(error);
    }
    print.disabled = false;
  });

  if (hasEmail(item)) {
    const both = button("Send gift: WhatsApp + Email", false);
    both.addEventListener("click", () =>
      sendBoth(
        item,
        "Your New Year gift from A1 Kitchen 🎉",
        giftText(item),
        note,
        ["whatsapp", "email"],
      ),
    );
    row.appendChild(both);
  }
  row.append(download, share);
  row.appendChild(
    linkButton("WhatsApp gift link", whatsappUrl(item, giftText(item)), () =>
      mark(item, "whatsapp"),
    ),
  );
  if (item.email || item.invite_email) {
    row.appendChild(
      linkButton(
        "Email gift link",
        emailUrl(item, "Your New Year gift from A1 Kitchen 🎉", giftText(item)),
        () => mark(item, "email"),
      ),
    );
  }
  row.appendChild(print);
  return row;
}

/* ---------- Checking and changing the details ---------- */

function textField(labelText, value, maxLength, type) {
  const wrapper = el("div", "menu-field");
  const input = el("input");
  input.type = type || "text";
  input.maxLength = maxLength;
  input.value = value || "";
  input.id = "gf-" + Math.random().toString(36).slice(2, 9);
  const label = el("label", null, labelText);
  label.htmlFor = input.id;
  wrapper.append(label, input);
  return { wrapper: wrapper, input: input };
}

async function openEditor(item, box, issued) {
  box.textContent = "";
  box.appendChild(el("p", "field-help", "Loading..."));
  let full;
  try {
    full = await rpc("staff_appr_get", { p_id: item.id });
  } catch (error) {
    box.textContent = "";
    box.appendChild(el("p", "success-message", friendlyError(error)));
    return;
  }
  box.textContent = "";
  const editor = el("div", "gift-editor");

  const photoWrap = el("div", "gift-editor-photo");
  const photo = el("img");
  photo.alt = "Photo or logo for the certificate";
  photo.width = 140;
  photo.height = 140;
  const noPhoto = el("p", "field-help", "No photo yet.");
  let newPhoto = null;
  function showPhoto(data) {
    photo.hidden = !data;
    noPhoto.hidden = Boolean(data);
    if (data) {
      photo.src = data;
    }
  }
  showPhoto(full.photo);
  const fileInput = el("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.id = "gp-" + item.id.slice(0, 8);
  fileInput.className = "gift-file";
  const fileLabel = el("label", "button button-secondary", "Change photo");
  fileLabel.htmlFor = fileInput.id;
  photoWrap.append(photo, noPhoto, fileLabel, fileInput);

  const fields = el("div", "gift-editor-fields");
  const kindWrap = el("div", "menu-field");
  const kindSelect = el("select");
  kindSelect.id = "gk-" + item.id.slice(0, 8);
  [
    ["person", "A person"],
    ["organisation", "An organisation or institution"],
  ].forEach((pair) => {
    const option = el("option", null, pair[1]);
    option.value = pair[0];
    kindSelect.appendChild(option);
  });
  kindSelect.value = full.kind || "person";
  const kindLabel = el("label", null, "The gift is for");
  kindLabel.htmlFor = kindSelect.id;
  kindWrap.append(kindLabel, kindSelect);
  const nameField = textField("Name on the certificate *", full.full_name, 120);
  const inviteField = textField(
    "Customer's name (for messages) *",
    full.invite_name,
    120,
  );
  const contactField = textField(
    "Contact person (who filled the form)",
    full.contact_name,
    120,
  );
  const phoneField = textField(
    "Phone",
    full.phone || full.invite_phone,
    30,
    "tel",
  );
  const emailField = textField(
    "Email",
    full.email || full.invite_email,
    120,
    "email",
  );
  fields.append(
    kindWrap,
    nameField.wrapper,
    inviteField.wrapper,
    contactField.wrapper,
    phoneField.wrapper,
    emailField.wrapper,
  );
  if (full.consent) {
    fields.appendChild(
      el(
        "p",
        "field-help",
        "✔ The customer agreed that A1 Kitchen may use their name and picture for the gift.",
      ),
    );
  }

  // Words change for an organisation (logo instead of photo)
  function showKind() {
    const org = kindSelect.value === "organisation";
    contactField.wrapper.hidden = !org;
    fileLabel.textContent = org ? "Change logo" : "Change photo";
    noPhoto.textContent = org
      ? "No logo. The first letters of the name will be used."
      : "No photo yet.";
    nameField.wrapper.querySelector("label").textContent = org
      ? "Organisation's name on the certificate *"
      : "Name on the certificate *";
    inviteField.wrapper.querySelector("label").textContent = org
      ? "Organisation's name (for messages) *"
      : "Customer's name (for messages) *";
  }
  kindSelect.addEventListener("change", showKind);
  showKind();

  const note = el("p", "success-message");
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) {
      return;
    }
    note.textContent = "Preparing the picture...";
    try {
      newPhoto = await A1GiftPhoto.fromFile(
        file,
        kindSelect.value === "organisation" ? "logo" : "photo",
      );
      showPhoto(newPhoto);
      note.textContent = "New picture ready. Press Save to keep it.";
    } catch (error) {
      note.textContent = error.message;
    }
  });

  async function save() {
    await rpc("staff_appr_save", {
      p_id: item.id,
      p_data: {
        kind: kindSelect.value,
        contact_name: contactField.input.value.trim(),
        invite_name: inviteField.input.value.trim(),
        full_name: nameField.input.value.trim(),
        phone: phoneField.input.value.trim(),
        email: emailField.input.value.trim(),
        photo: newPhoto,
      },
    });
    newPhoto = null;
  }

  const actions = el("div", "action-row");
  const saveButton = button("Save changes", true);
  saveButton.addEventListener("click", async () => {
    saveButton.disabled = true;
    note.textContent = "Saving...";
    try {
      await save();
      note.textContent = issued
        ? "Saved. The certificate keeps the old details until you press Issue corrected certificate."
        : "Saved.";
      await load();
    } catch (error) {
      note.textContent = friendlyError(error);
    }
    saveButton.disabled = false;
  });

  const issueButton = button(
    issued ? "Issue corrected certificate" : "Issue certificate",
    false,
  );
  let confirmIssue = false;
  issueButton.addEventListener("click", async () => {
    if (issued && !confirmIssue) {
      confirmIssue = true;
      issueButton.textContent = "Yes, issue a corrected certificate";
      note.textContent =
        "The old certificate " +
        (item.certificate_number || "") +
        " will be marked Replaced and a new number will be given. Press again to confirm.";
      return;
    }
    issueButton.disabled = true;
    saveButton.disabled = true;
    note.textContent = "Saving and issuing...";
    try {
      await save();
      const cert = await rpc("staff_appr_issue", { p_id: item.id });
      say(
        "Certificate " +
          cert.certificate_number +
          " issued for " +
          cert.recipient_name +
          ". It is downloading now.",
      );
      try {
        await A1CertPdf.download(cert, settings, fileName(cert));
      } catch (error) {
        console.error("PDF error:", error);
      }
      await load();
    } catch (error) {
      note.textContent = friendlyError(error);
      issueButton.disabled = false;
      saveButton.disabled = false;
    }
  });
  actions.append(issueButton, saveButton);

  editor.append(photoWrap, fields);
  box.append(editor, actions, note);
}

/* ---------- The list ---------- */

function statusOf(item) {
  if (item.certificate_number) {
    return { text: "Certificate issued", kind: "badge-good" };
  }
  if (item.status === "Submitted") {
    return { text: "Form filled - ready to check", kind: "badge-warn" };
  }
  return { text: "Waiting for the customer", kind: "" };
}

function card(item) {
  const box = el("div", "card order-card gift-row");
  const top = el("div", "cert-card-top");
  const heading = el("div");
  heading.appendChild(el("h3", null, item.full_name || item.invite_name));
  const badges = el("p");
  const look = statusOf(item);
  badges.appendChild(el("span", "badge " + look.kind, look.text));
  if (isOrg(item)) {
    badges.appendChild(el("span", "badge", "🏢 Organisation"));
  }
  if (item.has_photo) {
    badges.appendChild(el("span", "badge", isOrg(item) ? "Logo ✔" : "Photo ✔"));
  }
  heading.appendChild(badges);
  top.appendChild(heading);
  if (item.certificate_number) {
    top.appendChild(el("span", "cert-number", item.certificate_number));
  }
  box.appendChild(top);

  const facts = [];
  if (item.full_name && item.full_name !== item.invite_name) {
    facts.push("Invited as " + item.invite_name);
  }
  if (item.contact_name) {
    facts.push("Contact: " + item.contact_name);
  }
  const phone = item.phone || item.invite_phone;
  const email = item.email || item.invite_email;
  if (phone) {
    facts.push("📞 " + phone);
  }
  if (email) {
    facts.push("✉ " + email);
  }
  if (item.submitted_at) {
    facts.push("Form filled " + shortDate(item.submitted_at));
  }
  const sent = [];
  if (item.sent_form_at) {
    sent.push("form sent " + shortDate(item.sent_form_at));
  }
  if (item.sent_whatsapp_at) {
    sent.push("WhatsApp " + shortDate(item.sent_whatsapp_at));
  }
  if (item.sent_email_at) {
    sent.push("email " + shortDate(item.sent_email_at));
  }
  if (item.printed_at) {
    sent.push("printed " + shortDate(item.printed_at));
  }
  if (facts.length) {
    box.appendChild(el("p", "gift-facts", facts.join("   •   ")));
  }
  if (sent.length) {
    box.appendChild(el("p", "field-help", "Sent: " + sent.join(", ")));
  }

  const note = el("p", "success-message");
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  const editArea = el("div", "gift-edit-area");
  const issued = Boolean(item.certificate_number);

  if (issued) {
    box.appendChild(giftButtons(item, note));
  } else {
    box.appendChild(formButtons(item, note));
  }

  const more = el("div", "action-row");
  const open = button(
    issued
      ? "Correct details"
      : item.status === "Submitted"
        ? "Check and issue"
        : "Fill in for the customer",
    !(!issued && item.status === "Submitted"),
  );
  open.addEventListener("click", () => {
    if (editArea.childNodes.length) {
      editArea.textContent = "";
      return;
    }
    openEditor(item, editArea, issued);
  });
  more.appendChild(open);

  if (!issued) {
    const remove = button("Delete", true);
    let sure = false;
    remove.addEventListener("click", async () => {
      if (!sure) {
        sure = true;
        remove.textContent = "Yes, delete this gift form";
        note.textContent =
          "The customer's link will stop working. Press again to confirm.";
        return;
      }
      remove.disabled = true;
      try {
        await rpc("staff_appr_delete", { p_id: item.id });
        say("Gift form deleted.");
        await load();
      } catch (error) {
        note.textContent = friendlyError(error);
        remove.disabled = false;
      }
    });
    more.appendChild(remove);
  }
  box.append(more, editArea, note);
  return box;
}

function draw() {
  list.textContent = "";
  if (items.length === 0) {
    list.appendChild(
      el(
        "p",
        "guide-empty",
        searchInput.value.trim()
          ? "No gift forms match your search."
          : "No gift forms for " +
              selectedYear() +
              " yet. Invite a customer above.",
      ),
    );
    return;
  }
  items.forEach((item) => list.appendChild(card(item)));
}

async function load() {
  const data = await rpc("staff_appr_list", {
    p_year: selectedYear(),
    p_search: searchInput.value.trim() || null,
  });
  items = (data && data.items) || [];
  const counts = (data && data.counts) || {};
  summary.textContent =
    selectedYear() +
    ": " +
    (counts.total || 0) +
    " invited  •  " +
    (counts.waiting || 0) +
    " waiting for the customer  •  " +
    (counts.issued || 0) +
    " certificates issued";
  draw();
}

/* ---------- Inviting a customer ---------- */

inviteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  inviteResult.textContent = "";
  if (inviteName.value.trim().length < 2) {
    inviteMessage.textContent =
      inviteKind.value === "organisation"
        ? "Please enter the name of the organisation."
        : "Please enter the customer's name.";
    inviteName.focus();
    return;
  }
  if (!invitePhone.value.trim() && !inviteEmail.value.trim()) {
    inviteMessage.textContent =
      "Please enter the phone number or the email address, so you can send the form.";
    invitePhone.focus();
    return;
  }
  inviteButton.disabled = true;
  inviteMessage.textContent = "Creating...";
  try {
    const created = await rpc("staff_appr_create", {
      p_name: inviteName.value.trim(),
      p_phone: invitePhone.value.trim() || null,
      p_email: inviteEmail.value.trim() || null,
      p_year: selectedYear(),
      p_kind: inviteKind.value,
    });
    const item = {
      id: created.id,
      code: created.code,
      kind: inviteKind.value,
      invite_name: inviteName.value.trim(),
      invite_phone: invitePhone.value.trim(),
      invite_email: inviteEmail.value.trim(),
    };
    inviteMessage.textContent =
      "Gift form created for " + item.invite_name + ". Now send it:";
    const box = el("div", "card gift-new");
    const note = el("p", "success-message");
    note.setAttribute("role", "status");
    box.appendChild(el("p", "gift-link", giftLink(item)));
    box.appendChild(formButtons(item, note));
    box.appendChild(note);
    inviteResult.appendChild(box);
    inviteForm.reset();
    showInviteKind();
    await load();
  } catch (error) {
    inviteMessage.textContent = friendlyError(error);
  }
  inviteButton.disabled = false;
});

function showInviteKind() {
  inviteNameLabel.textContent =
    inviteKind.value === "organisation"
      ? "Organisation's name *"
      : "Customer's name *";
}
inviteKind.addEventListener("change", showInviteKind);

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    load().catch((error) => say(friendlyError(error)));
  }, 350);
});

yearSelect.addEventListener("change", () => {
  inviteResult.textContent = "";
  inviteMessage.textContent = "";
  load().catch((error) => say(friendlyError(error)));
});

signOutButton.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  goTo("staff-login.html");
});

function fillYears() {
  const now = new Date();
  // In January and February, gifts are usually still for the year that ended
  const defaultYear =
    now.getMonth() <= 1 ? now.getFullYear() - 1 : now.getFullYear();
  for (let year = now.getFullYear() + 1; year >= 2025; year -= 1) {
    const option = el("option", null, String(year));
    option.value = String(year);
    yearSelect.appendChild(option);
  }
  yearSelect.value = String(defaultYear);
}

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
  if (!can("certificates.manage")) {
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
  fillYears();
  try {
    settings = await rpc("staff_cert_settings_get");
  } catch (error) {
    settings = null;
  }
  try {
    await load();
  } catch (error) {
    say(friendlyError(error));
  }
}

start();
