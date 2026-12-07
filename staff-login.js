const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = loginForm.querySelector('button[type="submit"]');
const passkeyBox = document.getElementById("passkey-box");
const passkeyButton = document.getElementById("passkey-button");
const offerBox = document.getElementById("passkey-offer");
const offerDevice = document.getElementById("offer-device");
const offerYes = document.getElementById("offer-yes");
const offerNo = document.getElementById("offer-no");

const DASHBOARD = "chef-dashboard.html";

function setMessage(text) {
  loginMessage.textContent = text;
}

function goToDashboard() {
  window.location.href = DASHBOARD;
}

// Only A1 Kitchen staff may go further
async function isStaff() {
  const { data: info, error } = await supabaseClient.rpc("my_staff_info");
  return Boolean(info) && !error;
}

async function checkExistingSession() {
  const { data } = await supabaseClient.auth.getSession();

  if (data && data.session) {
    if (await isStaff()) {
      goToDashboard();
    }
  }
}

/* ---------- Fingerprint, face or phone PIN ---------- */

function showPasskeyButton() {
  if (!A1Passkey.supported()) {
    return;
  }
  passkeyBox.hidden = false;
  // On a device that is already set up, this is the main way in
  passkeyBox.classList.toggle("is-ready", A1Passkey.setUpHere());
}

passkeyButton.addEventListener("click", async () => {
  passkeyButton.disabled = true;
  loginButton.disabled = true;
  setMessage("Follow the fingerprint, face or PIN request on your screen...");

  const result = await A1Passkey.signIn();

  if (!result.ok) {
    setMessage(result.message);
    passkeyButton.disabled = false;
    loginButton.disabled = false;
    return;
  }

  try {
    if (!(await isStaff())) {
      await supabaseClient.auth.signOut();
      setMessage("This account does not have staff access.");
      passkeyButton.disabled = false;
      loginButton.disabled = false;
      return;
    }
  } catch (error) {
    setMessage("We could not sign you in. Please check your connection.");
    passkeyButton.disabled = false;
    loginButton.disabled = false;
    return;
  }

  setMessage("Signed in. Opening your dashboard...");
  goToDashboard();
});

// After a password sign-in: offer to set up this device
async function offerOrContinue() {
  let offer = false;
  try {
    offer = await A1Passkey.shouldOffer();
  } catch (error) {
    offer = false;
  }

  if (!offer) {
    goToDashboard();
    return;
  }

  loginForm.hidden = true;
  passkeyBox.hidden = true;
  const device = A1Passkey.deviceName().replace(/\s*\(.*\)$/, "");
  offerDevice.textContent = device === "Computer" ? "computer" : device;
  offerBox.hidden = false;
  setMessage("");
  offerYes.focus();
}

offerYes.addEventListener("click", async () => {
  offerYes.disabled = true;
  offerNo.disabled = true;
  setMessage("Follow the fingerprint, face or PIN request on your screen...");

  const result = await A1Passkey.register();

  if (result.ok) {
    setMessage(
      "Done! Next time, press Sign in with fingerprint, face or phone PIN. Opening your dashboard...",
    );
    setTimeout(goToDashboard, 2200);
    return;
  }

  setMessage(
    result.message + " You can set it up later on the My Sign-in page.",
  );
  offerYes.disabled = false;
  offerNo.disabled = false;
  offerNo.textContent = "Go to my dashboard";
});

offerNo.addEventListener("click", () => {
  A1Passkey.askLater();
  goToDashboard();
});

/* ---------- Email and password ---------- */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (email === "" || password === "") {
    setMessage("Please enter your email and password.");
    return;
  }

  loginButton.disabled = true;
  passkeyButton.disabled = true;
  setMessage("Signing in...");

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password,
    });

    if (error) {
      setMessage("The email or password is not correct.");
      loginButton.disabled = false;
      passkeyButton.disabled = false;
      return;
    }

    if (!(await isStaff())) {
      await supabaseClient.auth.signOut();
      setMessage("This account does not have staff access.");
      loginButton.disabled = false;
      passkeyButton.disabled = false;
      return;
    }

    await offerOrContinue();
  } catch (error) {
    console.error("Sign-in error:", error);
    setMessage("We could not sign you in. Please check your connection.");
    loginButton.disabled = false;
    passkeyButton.disabled = false;
  }
});

showPasskeyButton();
checkExistingSession();
