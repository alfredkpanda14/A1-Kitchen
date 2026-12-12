/* ---------- Page elements ---------- */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const refreshButton = document.getElementById("refresh-button");
const signOutButton = document.getElementById("signout-button");
const summaryBox = document.getElementById("summary-box");
const staffSection = document.getElementById("staff-section");
const staffList = document.getElementById("staff-list");
const pendingList = document.getElementById("pending-list");
const auditSection = document.getElementById("audit-section");
const auditSearch = document.getElementById("audit-search");
const auditWho = document.getElementById("audit-who");
const auditCount = document.getElementById("audit-count");
const auditList = document.getElementById("audit-list");
const auditMore = document.getElementById("audit-more");
const addForm = document.getElementById("add-staff-form");
const addName = document.getElementById("add-name");
const addEmail = document.getElementById("add-email");
const addRole = document.getElementById("add-role");
const addButton = document.getElementById("add-button");
const credentialBox = document.getElementById("credential-box");
const helpList = document.getElementById("help-list");

const ROLES = [
  "developer",
  "head_chef",
  "manager",
  "senior_staff",
  "junior_staff",
];

let staff = null;
let myId = "";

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

function setMessage(text) {
  dashMessage.textContent = text || "";
}

function can(permission) {
  return Boolean(staff && staff.permissions.includes(permission));
}

function money(value) {
  return "NLe " + Number(value || 0);
}

function roleName(role) {
  return String(role || "").replace("_", " ");
}

function formatDate(value) {
  if (!value) {
    return "never";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function goTo(page) {
  window.location.href = page;
}

function friendlyError(error) {
  const text = (error && error.message) || "";

  if (/failed to fetch|networkerror/i.test(text)) {
    return "No connection. Please check your internet and try again.";
  }

  if (text.length > 0 && text.length < 160) {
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

async function runAction(button, work, doneMessage) {
  button.disabled = true;
  setMessage("Working...");

  try {
    await work();
    await loadAll();
    setMessage(doneMessage);
  } catch (error) {
    console.error("Action failed:", error);
    setMessage(friendlyError(error));
    button.disabled = false;
  }
}

/* ---------- Overview ---------- */
function statCard(label, value) {
  const card = el("div", "card");
  card.appendChild(el("p", "order-number", String(value)));
  card.appendChild(el("p", null, label));
  return card;
}

function renderSummary(data) {
  summaryBox.textContent = "";

  const grid = el("div", "card-container");
  grid.appendChild(statCard("Orders today", data.orders_today));
  grid.appendChild(statCard("Orders waiting for a price", data.needs_price));
  grid.appendChild(statCard("Payments to check", data.payments_to_check));
  grid.appendChild(statCard("Orders in progress", data.in_progress));
  grid.appendChild(statCard("Completed orders", data.completed));
  grid.appendChild(statCard("Cancelled orders", data.cancelled));
  grid.appendChild(statCard("All orders ever", data.orders_total));
  grid.appendChild(statCard("Customers", data.customers));
  grid.appendChild(
    statCard("Pending catering requests", data.catering_pending),
  );
  grid.appendChild(
    statCard("Family Outing registrations", data.event_registrations),
  );
  summaryBox.appendChild(grid);

  summaryBox.appendChild(el("h3", null, "Verified payments (by order date)"));
  const money_grid = el("div", "card-container");
  money_grid.appendChild(statCard("Today", money(data.paid_today)));
  money_grid.appendChild(statCard("Last 7 days", money(data.paid_7_days)));
  money_grid.appendChild(statCard("This month", money(data.paid_month)));
  summaryBox.appendChild(money_grid);
}

/* ---------- The staff-admin helper (create accounts, reset passwords) ---------- */
async function adminCall(body) {
  const { data, error } = await supabaseClient.functions.invoke("staff-admin", {
    body: body,
  });

  if (error) {
    let text = "";

    try {
      if (error.context && typeof error.context.json === "function") {
        const answer = await error.context.json();
        text = (answer && answer.error) || "";
      }
    } catch (readError) {
      text = "";
    }

    if (!text) {
      text =
        "Could not reach the staff helper. Please check that the staff-admin Edge Function is set up in Supabase.";
    }

    throw new Error(text);
  }

  if (!data || data.error) {
    throw new Error((data && data.error) || "Something went wrong.");
  }

  return data;
}

// Always the real website, even when testing on your own computer
function signInLink() {
  return "https://a1-kitchen.netlify.app/staff-login.html";
}

function credentialText(result, isNew) {
  return (
    "Hello " +
    result.full_name +
    ",\n\n" +
    (isNew
      ? "Your A1 Kitchen staff account is ready."
      : "Here is a temporary password for your A1 Kitchen account.") +
    "\n\nSign in here: " +
    signInLink() +
    "\nEmail: " +
    result.email +
    "\nTemporary password: " +
    result.temporary_password +
    "\n\nWhen you sign in, you will choose your own password. Please delete this message afterwards.\n\nA1 Kitchen"
  );
}

function showCredentials(result, isNew) {
  credentialBox.textContent = "";
  credentialBox.appendChild(
    el(
      "h3",
      null,
      isNew
        ? "✅ Account ready for " + result.full_name
        : "🔑 New temporary password for " + result.full_name,
    ),
  );
  addLine(credentialBox, "Email:", result.email);
  if (isNew && result.role) {
    addLine(credentialBox, "Role:", roleName(result.role));
  }

  const passwordLine = el("p", "credential-password");
  passwordLine.appendChild(el("span", null, "Temporary password"));
  passwordLine.appendChild(el("code", null, result.temporary_password));
  credentialBox.appendChild(passwordLine);

  credentialBox.appendChild(
    el(
      "p",
      "credential-warning",
      "This password is shown only once. Send it now. If it gets lost, press Reset password on their card to make a new one.",
    ),
  );

  const text = credentialText(result, isNew);
  const actions = el("div", "action-row");

  const whatsapp = el("a", "button", "Send on WhatsApp");
  whatsapp.href = "https://wa.me/?text=" + encodeURIComponent(text);
  whatsapp.target = "_blank";
  whatsapp.rel = "noopener noreferrer";

  const copy = el("button", "button button-secondary", "Copy message");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "Copied";
    } catch (error) {
      window.prompt("Copy this message:", text);
    }
  });

  const close = el("button", "button button-secondary", "I have sent it");
  close.type = "button";
  close.addEventListener("click", () => {
    credentialBox.hidden = true;
    credentialBox.textContent = "";
  });

  actions.append(whatsapp, copy, close);
  credentialBox.appendChild(actions);
  credentialBox.hidden = false;
  credentialBox.scrollIntoView({ behavior: "smooth", block: "center" });
  credentialBox.focus({ preventScroll: true });
}

async function resetPassword(button, person) {
  const name = person.full_name || person.email || "this person";

  if (
    !window.confirm(
      "Reset the password for " +
        name +
        "?\n\nTheir old password will stop working. You will get a temporary password to send them on WhatsApp.",
    )
  ) {
    return;
  }

  button.disabled = true;
  setMessage("Working...");

  try {
    const result = await adminCall({
      action: "reset",
      user_id: person.user_id,
    });
    setMessage("New temporary password made for " + name + ".");
    await loadStaff();
    showCredentials(result, false);
  } catch (error) {
    setMessage(friendlyError(error));
    button.disabled = false;
  }
}

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = addName.value.trim();
  const email = addEmail.value.trim().toLowerCase();

  if (name.length < 2) {
    setMessage("Please enter the person's full name.");
    addName.focus();
    return;
  }

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    setMessage("Please enter a correct email address.");
    addEmail.focus();
    return;
  }

  if (
    !window.confirm(
      "Create an account for " +
        name +
        " (" +
        email +
        ") as " +
        roleName(addRole.value) +
        "?",
    )
  ) {
    return;
  }

  addButton.disabled = true;
  setMessage("Creating the account...");

  try {
    const result = await adminCall({
      action: "create",
      full_name: name,
      email: email,
      role: addRole.value,
    });
    addForm.reset();
    addRole.value = "junior_staff";
    setMessage(name + " now has an account as " + roleName(result.role) + ".");
    await loadStaff();
    showCredentials(result, true);
  } catch (error) {
    setMessage(friendlyError(error));
  }

  addButton.disabled = false;
});

/* ---------- Password help requests ---------- */
function helpCard(request) {
  const card = el("div", "card order-card");
  card.appendChild(el("h3", null, request.full_name || request.email));
  addLine(card, "Email:", request.email);
  addLine(card, "Role:", roleName(request.role));
  addLine(card, "Asked for help:", formatDate(request.created_at));

  const actions = el("div", "action-row");
  const reset = el("button", "button", "Reset password");
  reset.type = "button";
  reset.addEventListener("click", () =>
    resetPassword(reset, {
      user_id: request.user_id,
      full_name: request.full_name,
      email: request.email,
    }),
  );

  const dismiss = el("button", "button button-secondary", "Dismiss");
  dismiss.type = "button";
  dismiss.addEventListener("click", () => {
    if (
      !window.confirm(
        "Dismiss this request without resetting the password? Use this if they remembered it or the request was not from them.",
      )
    ) {
      return;
    }

    runAction(
      dismiss,
      () => rpc("staff_password_request_dismiss", { p_id: request.id }),
      "Request dismissed.",
    );
  });

  actions.append(reset, dismiss);
  card.appendChild(actions);
  return card;
}

/* ---------- Staff ---------- */
function roleSelect(id, current) {
  const select = el("select");
  select.id = id;

  ROLES.forEach((role) => {
    const option = el("option", null, roleName(role));
    option.value = role;
    option.selected = role === current;
    select.appendChild(option);
  });

  return select;
}

function addLine(parent, label, value) {
  const paragraph = el("p");
  paragraph.appendChild(el("strong", null, label + " "));
  paragraph.appendChild(document.createTextNode(value));
  parent.appendChild(paragraph);
}

function staffCard(person) {
  const card = el("div", "card order-card");
  const isMe = person.user_id === myId;

  card.appendChild(el("h3", null, person.full_name + (isMe ? " (you)" : "")));

  const badges = el("p");
  badges.appendChild(el("span", "badge", roleName(person.role)));
  badges.appendChild(
    el(
      "span",
      "badge " + (person.active ? "badge-good" : "badge-bad"),
      person.active ? "Active" : "Blocked",
    ),
  );
  card.appendChild(badges);

  addLine(card, "Email:", person.email || "");
  addLine(card, "Last signed in:", formatDate(person.last_sign_in_at));

  if (isMe) {
    return card;
  }

  const actions = el("div", "action-row");

  const select = roleSelect("role-" + person.user_id, person.role);
  const label = el("label", null, "Role");
  label.htmlFor = select.id;

  const saveRole = el("button", "button", "Save role");
  saveRole.type = "button";
  saveRole.addEventListener("click", () => {
    if (select.value === person.role) {
      setMessage("That is already their role.");
      return;
    }

    if (
      !window.confirm(
        "Change " + person.full_name + " to " + roleName(select.value) + "?",
      )
    ) {
      return;
    }

    runAction(
      saveRole,
      () =>
        rpc("staff_set_role", {
          p_user_id: person.user_id,
          p_role: select.value,
        }),
      person.full_name + " is now " + roleName(select.value) + ".",
    );
  });

  actions.append(label, select, saveRole, el("br"));

  const blockButton = el(
    "button",
    person.active ? "button button-danger" : "button",
    person.active ? "Block access" : "Unblock",
  );
  blockButton.type = "button";
  blockButton.addEventListener("click", () => {
    const question = person.active
      ? "Block " +
        person.full_name +
        "? They will be signed out and cannot use the dashboard."
      : "Unblock " + person.full_name + "? They will be able to sign in again.";

    if (!window.confirm(question)) {
      return;
    }

    runAction(
      blockButton,
      () =>
        rpc("staff_set_active", {
          p_user_id: person.user_id,
          p_active: !person.active,
        }),
      person.full_name +
        (person.active ? " has been blocked." : " has been unblocked."),
    );
  });

  const deleteButton = el(
    "button",
    "button button-secondary",
    "Delete account",
  );
  deleteButton.type = "button";
  deleteButton.addEventListener("click", () => {
    const typed = window.prompt(
      "This permanently deletes " +
        person.full_name +
        "'s account. Their past actions stay in the activity log.\n\nType DELETE to confirm.",
    );

    if (typed !== "DELETE") {
      return;
    }

    runAction(
      deleteButton,
      () => rpc("staff_delete", { p_user_id: person.user_id }),
      person.full_name + "'s account has been deleted.",
    );
  });

  const resetButton = el("button", "button button-secondary", "Reset password");
  resetButton.type = "button";
  resetButton.addEventListener("click", () =>
    resetPassword(resetButton, person),
  );

  actions.append(blockButton, resetButton, deleteButton);
  card.appendChild(actions);
  return card;
}

function pendingCard(account) {
  const card = el("div", "card order-card");
  card.appendChild(el("h3", null, account.email || "(no email)"));
  addLine(card, "Account created:", formatDate(account.created_at));

  const nameField = el("div", "inline-field");
  const nameLabel = el("label", null, "Full name");
  nameLabel.htmlFor = "grant-name-" + account.user_id;
  const nameInput = el("input");
  nameInput.id = "grant-name-" + account.user_id;
  nameInput.type = "text";
  nameInput.maxLength = 100;
  nameInput.autocomplete = "off";
  nameField.append(nameLabel, nameInput);

  const roleField = el("div", "inline-field");
  const roleLabel = el("label", null, "Role");
  const select = roleSelect("grant-role-" + account.user_id, "junior_staff");
  roleLabel.htmlFor = select.id;
  roleField.append(roleLabel, select);

  const grant = el("button", "button", "Grant access");
  grant.type = "button";
  grant.addEventListener("click", () => {
    const name = nameInput.value.trim();

    if (name.length < 2) {
      setMessage("Please enter the person's full name.");
      nameInput.focus();
      return;
    }

    const question =
      "Give " +
      name +
      " (" +
      account.email +
      ") access as " +
      roleName(select.value) +
      "?";

    if (!window.confirm(question)) {
      return;
    }

    runAction(
      grant,
      () =>
        rpc("staff_grant_access", {
          p_user_id: account.user_id,
          p_full_name: name,
          p_role: select.value,
        }),
      name + " now has access as " + roleName(select.value) + ".",
    );
  });

  card.append(nameField, roleField, el("br"), grant);
  return card;
}

async function loadStaff() {
  const [people, pending, helpRequests] = await Promise.all([
    rpc("staff_list"),
    rpc("staff_list_pending"),
    rpc("staff_password_requests_list"),
  ]);

  helpList.textContent = "";

  if (!helpRequests || helpRequests.length === 0) {
    helpList.appendChild(el("p", null, "Nobody is waiting for password help."));
  } else {
    helpRequests.forEach((request) => helpList.appendChild(helpCard(request)));
  }

  staffList.textContent = "";
  (people || []).forEach((person) => staffList.appendChild(staffCard(person)));

  pendingList.textContent = "";

  if (!pending || pending.length === 0) {
    pendingList.appendChild(
      el("p", null, "No accounts are waiting for approval."),
    );
    return;
  }

  pending.forEach((account) => pendingList.appendChild(pendingCard(account)));
}

/* ---------- Activity log ---------- */
const AUDIT_PAGE = 15;
let auditRows = [];
let auditShown = AUDIT_PAGE;

function shortDate(value) {
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// {"rows":14,"competition":"Cook-off"} becomes ["rows: 14", "competition: Cook-off"]
function detailParts(details) {
  if (!details || typeof details !== "object") {
    return [];
  }

  return Object.keys(details)
    .slice(0, 6)
    .map((key) => {
      let value = details[key];

      if (value === null || value === undefined || value === "") {
        return "";
      }

      if (typeof value === "object") {
        value = JSON.stringify(value);
      }

      value = String(value);

      if (value.length > 60) {
        value = value.slice(0, 57) + "...";
      }

      return key.replace(/_/g, " ") + ": " + value;
    })
    .filter(Boolean);
}

function auditText(row) {
  return [
    row.actor_name,
    String(row.action || "").replace(/_/g, " "),
    row.target_id,
    detailParts(row.details).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function auditItem(row) {
  const item = el("li", "audit-item");
  const top = el("p", "audit-what");
  top.appendChild(
    el("strong", null, String(row.action || "").replace(/_/g, " ")),
  );

  if (row.target_id) {
    top.appendChild(el("span", "audit-target", row.target_id));
  }

  item.appendChild(top);
  item.appendChild(
    el(
      "p",
      "audit-meta",
      (row.actor_name || "(unknown)") + "  ·  " + shortDate(row.created_at),
    ),
  );

  const parts = detailParts(row.details);

  if (parts.length) {
    const chips = el("p", "audit-details");
    parts.forEach((part) => chips.appendChild(el("span", null, part)));
    item.appendChild(chips);
  }

  return item;
}

function showAudit() {
  const words = auditSearch.value.trim().toLowerCase();
  const who = auditWho.value;
  const matches = auditRows.filter(
    (row) =>
      (!who || (row.actor_name || "(unknown)") === who) &&
      (!words || auditText(row).includes(words)),
  );

  auditList.textContent = "";

  if (matches.length === 0) {
    auditList.appendChild(
      el(
        "li",
        "audit-item audit-empty",
        auditRows.length ? "Nothing matches your search." : "No activity yet.",
      ),
    );
  }

  matches
    .slice(0, auditShown)
    .forEach((row) => auditList.appendChild(auditItem(row)));

  auditCount.textContent = matches.length
    ? "Showing " +
      Math.min(auditShown, matches.length) +
      " of " +
      matches.length +
      (matches.length === 1 ? " action" : " actions")
    : "";
  auditMore.hidden = matches.length <= auditShown;
}

function renderAudit(rows) {
  auditRows = Array.isArray(rows) ? rows : [];
  auditShown = AUDIT_PAGE;

  const chosen = auditWho.value;
  const names = Array.from(
    new Set(auditRows.map((row) => row.actor_name || "(unknown)")),
  ).sort();

  auditWho.textContent = "";
  const everyone = el("option", null, "Everyone");
  everyone.value = "";
  auditWho.appendChild(everyone);
  names.forEach((name) => {
    const option = el("option", null, name);
    option.value = name;
    auditWho.appendChild(option);
  });
  auditWho.value = names.includes(chosen) ? chosen : "";

  showAudit();
}

auditSearch.addEventListener("input", () => {
  auditShown = AUDIT_PAGE;
  showAudit();
});

auditWho.addEventListener("change", () => {
  auditShown = AUDIT_PAGE;
  showAudit();
});

auditMore.addEventListener("click", () => {
  auditShown += AUDIT_PAGE;
  showAudit();
});

/* ---------- Loading ---------- */
async function loadAll() {
  if (can("reports.view")) {
    renderSummary(await rpc("staff_dashboard_summary"));
  }

  if (can("staff.manage")) {
    await loadStaff();
  }

  if (can("audit.view")) {
    renderAudit(await rpc("staff_get_audit", { p_limit: 100 }));
  }
}

async function refresh() {
  setMessage("Loading...");

  try {
    await loadAll();
    setMessage("");
  } catch (error) {
    console.error("Load error:", error);
    setMessage(friendlyError(error));
  }
}

signOutButton.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  goTo("staff-login.html");
});

refreshButton.addEventListener("click", refresh);
/* ---------- Birthday sign-up link ---------- */
const BIRTHDAY_LINK = "https://a1-kitchen.netlify.app/birthday-greetings.html";

function setupBirthdayLink() {
  const link = document.getElementById("birthday-link");
  const whatsapp = document.getElementById("birthday-whatsapp");
  const copy = document.getElementById("birthday-copy-button");
  const note = document.getElementById("birthday-copy-note");

  link.href = BIRTHDAY_LINK;
  link.textContent = BIRTHDAY_LINK;
  whatsapp.href =
    "https://wa.me/?text=" +
    encodeURIComponent(
      "Join the A1 Kitchen birthday list and we will send you a greeting on your special day: " +
        BIRTHDAY_LINK,
    );

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(BIRTHDAY_LINK);
      note.textContent = "The link is copied. You can paste it anywhere.";
    } catch (error) {
      window.prompt("Copy this link:", BIRTHDAY_LINK);
      note.textContent = "";
    }
  });
}
/* ---------- Start ---------- */
async function start() {
  const { data } = await supabaseClient.auth.getSession();

  if (!data || !data.session) {
    goTo("staff-login.html");
    return;
  }

  myId = data.session.user.id;

  const { data: info, error } = await supabaseClient.rpc("my_staff_info");

  if (error || !info) {
    await supabaseClient.auth.signOut();
    goTo("staff-login.html");
    return;
  }

  staff = info;
  document.getElementById("nav-menu").hidden = !can("menu.manage");
  document.getElementById("nav-events").hidden = !can("events.view");
  if (!can("staff.manage")) {
    // This page is for the Developer role only
    goTo("chef-dashboard.html");
    return;
  }

  welcome.textContent =
    "Signed in as " + staff.full_name + " (" + roleName(staff.role) + ")";

  supabaseClient.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      goTo("staff-login.html");
    }
  });

  ROLES.forEach((role) => {
    const option = el("option", null, roleName(role));
    option.value = role;
    option.selected = role === "junior_staff";
    addRole.appendChild(option);
  });
  staffSection.hidden = false;
  setupBirthdayLink();
  auditSection.hidden = !can("audit.view");
  await refresh();
}

start();
