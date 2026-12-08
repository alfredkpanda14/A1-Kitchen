/* A1 Kitchen: My Sign-in (fingerprint, face or phone PIN for staff) */
const welcome = document.getElementById("welcome");
const signOutButton = document.getElementById("signout-button");
const setupBox = document.getElementById("setup-box");
const setupNote = document.getElementById("setup-note");
const nameInput = document.getElementById("device-name");
const setupButton = document.getElementById("setup-button");
const message = document.getElementById("sign-message");
const deviceList = document.getElementById("device-list");
const passwordForm = document.getElementById("password-form");
const passwordOne = document.getElementById("my-password-1");
const passwordTwo = document.getElementById("my-password-2");
const passwordMessage = document.getElementById("password-message");

let staff = null;
let myEmail = "";

function say(text) {
  message.textContent = text || "";
}

function goTo(page) {
  window.location.href = page;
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

function niceDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function note(text) {
  setupNote.textContent = text;
  setupNote.hidden = !text;
}

/* ---------- The list of devices ---------- */

function deviceRow(item) {
  const li = el("li", "day-row passkey-row");
  const info = el("div", "passkey-row-info");
  info.appendChild(
    el("span", "day-row-name", item.friendly_name || "Unnamed device"),
  );
  const when = ["Set up " + niceDate(item.created_at)];
  if (item.last_used_at) {
    when.push("last used " + niceDate(item.last_used_at));
  }
  info.appendChild(el("span", "passkey-row-when", when.join(", ")));
  li.appendChild(info);

  const rename = el(
    "button",
    "button button-secondary day-row-button",
    "Rename",
  );
  rename.type = "button";
  rename.addEventListener("click", () => startRename(li, item));

  const remove = el(
    "button",
    "button button-secondary day-row-button",
    "Remove",
  );
  remove.type = "button";
  remove.addEventListener("click", () => removeDevice(item, remove));

  li.append(rename, remove);
  return li;
}

function startRename(li, item) {
  li.textContent = "";
  const input = el("input", "passkey-rename");
  input.type = "text";
  input.maxLength = 60;
  input.value = item.friendly_name || "";
  input.setAttribute("aria-label", "New name for this device");
  const save = el("button", "button day-row-button", "Save");
  save.type = "button";
  const cancel = el(
    "button",
    "button button-secondary day-row-button",
    "Cancel",
  );
  cancel.type = "button";
  save.addEventListener("click", async () => {
    const name = input.value.trim();
    if (name.length < 2) {
      say("Please write a name for the device.");
      input.focus();
      return;
    }
    save.disabled = true;
    try {
      await A1Passkey.rename(item.id, name);
      say("Renamed to " + name + ".");
      await loadDevices();
    } catch (error) {
      save.disabled = false;
      say(error.message);
    }
  });
  cancel.addEventListener("click", () => loadDevices());
  li.append(input, save, cancel);
  input.focus();
}

async function removeDevice(item, button) {
  const name = item.friendly_name || "this device";
  if (
    !window.confirm(
      "Remove " +
        name +
        "?\n\nIt will no longer be able to sign in with fingerprint, face or PIN. You can set it up again later.",
    )
  ) {
    return;
  }
  button.disabled = true;
  try {
    await A1Passkey.remove(item.id);
    say(name + " has been removed.");
    await loadDevices();
  } catch (error) {
    button.disabled = false;
    say(error.message);
  }
}

async function loadDevices() {
  const devices = await A1Passkey.list();
  deviceList.textContent = "";
  if (!devices.length) {
    // Nothing set up anywhere, so this device cannot be set up either
    A1Passkey.forgetHere();
    deviceList.appendChild(
      el(
        "li",
        "day-row day-row-empty",
        "No devices yet. Set up this device above.",
      ),
    );
    return;
  }
  devices
    .slice()
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .forEach((item) => deviceList.appendChild(deviceRow(item)));
}

/* ---------- Set up this device ---------- */

setupButton.addEventListener("click", async () => {
  const name = nameInput.value.trim();
  if (name.length < 2) {
    say("Please write a name for this device.");
    nameInput.focus();
    return;
  }
  setupButton.disabled = true;
  say("Follow the fingerprint, face or PIN request on your screen...");
  const result = await A1Passkey.register(name);
  setupButton.disabled = false;
  if (!result.ok) {
    say(result.message);
    return;
  }
  say(
    "Done! Next time, press Sign in with fingerprint, face or phone PIN on the staff sign-in page.",
  );
  note("✅ This device is set up.");
  try {
    await loadDevices();
  } catch (error) {
    /* the list will show next time */
  }
});

/* ---------- Change my password ---------- */

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const problem = A1Password.problem(
    passwordOne.value,
    passwordTwo.value,
    myEmail,
  );
  if (problem) {
    passwordMessage.textContent = problem;
    passwordOne.focus();
    return;
  }
  const button = passwordForm.querySelector('button[type="submit"]');
  button.disabled = true;
  passwordMessage.textContent = "Saving...";
  const result = await A1Password.save(passwordOne.value);
  button.disabled = false;
  if (!result.ok) {
    passwordMessage.textContent = result.message;
    return;
  }
  passwordForm.reset();
  passwordMessage.textContent =
    "Your new password has been saved. Use it next time you sign in with your email.";
});

signOutButton.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  goTo("staff-login.html");
});

/* ---------- Start ---------- */

async function start() {
  const { data } = await supabaseClient.auth.getSession();
  if (!data || !data.session) {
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
  myEmail = (data.session.user && data.session.user.email) || "";
  A1Password.addShowButtons(passwordForm);
  if (A1Password.mustChange(data.session.user)) {
    passwordMessage.textContent =
      "You are still using a temporary password. Please choose your own below.";
  }
  document.getElementById("nav-developer").hidden = !(
    staff.permissions || []
  ).includes("staff.manage");
  welcome.textContent =
    "Signed in as " +
    staff.full_name +
    " (" +
    String(staff.role || "").replace(/_/g, " ") +
    ")";

  nameInput.value = A1Passkey.deviceName();

  if (!A1Passkey.supported()) {
    setupBox.hidden = true;
    note(
      "This browser cannot use fingerprint or face sign-in. Please open this page in Chrome, Samsung Internet or Safari, on a phone or computer with a screen lock.",
    );
  } else if (!(await A1Passkey.deviceCanUnlock())) {
    note(
      "This device may not have a fingerprint, face or screen lock set up. Turn on a screen lock in your phone settings first, then come back here. You can still try below.",
    );
  } else if (A1Passkey.setUpHere()) {
    note(
      "✅ This device is already set up. You only need to set it up again if you removed it from the list.",
    );
  }

  try {
    await loadDevices();
  } catch (error) {
    say(error.message);
  }
}

start();
