const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = loginForm.querySelector('button[type="submit"]');
const passkeyBox = document.getElementById("passkey-box");
const passkeyButton = document.getElementById("passkey-button");
const offerBox = document.getElementById("passkey-offer");
const offerDevice = document.getElementById("offer-device");
const offerYes = document.getElementById("offer-yes");
const offerNo = document.getElementById("offer-no");
const newPasswordBox = document.getElementById("new-password");
const newPasswordForm = document.getElementById("new-password-form");
const newPassword1 = document.getElementById("new-password-1");
const newPassword2 = document.getElementById("new-password-2");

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
      const user = data.session.user;
      if (A1Password.mustChange(user)) {
        askForNewPassword((user && user.email) || "");
        return;
      }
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

/* ---------- First sign-in with a temporary password ---------- */

let signedInEmail = "";

function askForNewPassword(email) {
  signedInEmail = email;
  loginForm.hidden = true;
  passkeyBox.hidden = true;
  newPasswordBox.hidden = false;
  setMessage("");
  newPassword1.focus();
}

newPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const problem = A1Password.problem(
    newPassword1.value,
    newPassword2.value,
    signedInEmail,
  );
  if (problem) {
    setMessage(problem);
    newPassword1.focus();
    return;
  }
  const button = newPasswordForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setMessage("Saving your password...");
  const result = await A1Password.save(newPassword1.value);
  if (!result.ok) {
    setMessage(result.message);
    button.disabled = false;
    return;
  }
  newPasswordForm.reset();
  newPasswordBox.hidden = true;
  setMessage("Your password has been saved.");
  await offerOrContinue();
});

/* ---------- Email and password ---------- */

// The real reason a sign-in was refused, in plain words
function signInProblem(error) {
  const code = String((error && error.code) || "");
  const text = String((error && error.message) || "");
  const status = Number(error && error.status);

  if (
    code === "over_request_rate_limit" ||
    status === 429 ||
    /rate limit|too many/i.test(text)
  ) {
    return "Too many sign-in tries. Please wait 5 to 10 minutes, then try again.";
  }
  if (code === "email_not_confirmed" || /not confirmed/i.test(text)) {
    return "This email address has not been confirmed yet. Please ask the developer.";
  }
  if (code === "user_banned") {
    return "This account has been stopped. Please speak to the developer.";
  }
  if (/failed to fetch|networkerror|load failed/i.test(text) || status === 0) {
    return "No connection to A1 Kitchen. Please check your internet and try again.";
  }
  if (code === "invalid_credentials" || /invalid login/i.test(text)) {
    return "The email or password is not correct. Press Show to check what you typed, or use Forgot your password? below.";
  }
  return (
    "Sign-in did not work (" +
    (code || text || "unknown reason") +
    "). Please try again."
  );
}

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
    const { data: signedIn, error } =
      await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password,
      });

    if (error) {
      console.error("Sign-in refused:", error.code || "", error.message);
      setMessage(signInProblem(error));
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

    // A temporary password from the developer: choose your own first
    if (A1Password.mustChange(signedIn && signedIn.user)) {
      askForNewPassword(email);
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

A1Password.addShowButtons(document);
showPasskeyButton();
checkExistingSession();
