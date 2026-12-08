/* A1 Kitchen: choose a new password from the emailed reset link (staff) */
const intro = document.getElementById("reset-intro");
const resetForm = document.getElementById("reset-form");
const password1 = document.getElementById("reset-password-1");
const password2 = document.getElementById("reset-password-2");
const doneBox = document.getElementById("reset-done");
const againBox = document.getElementById("reset-again");
const message = document.getElementById("reset-message");

let resetEmail = "";

function say(text) {
  message.textContent = text;
}

function linkProblem() {
  intro.textContent =
    "This reset link has expired or has already been used. Each link works once, for about 1 hour.";
  resetForm.hidden = true;
  againBox.hidden = false;
}

function showForm(user) {
  resetEmail = (user && user.email) || "";
  intro.textContent =
    "Choose a new password for " +
    (resetEmail || "your account") +
    ". Keep it secret and do not share it.";
  resetForm.hidden = false;
  password1.focus();
}

resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const problem = A1Password.problem(
    password1.value,
    password2.value,
    resetEmail,
  );
  if (problem) {
    say(problem);
    password1.focus();
    return;
  }
  const button = resetForm.querySelector('button[type="submit"]');
  button.disabled = true;
  say("Saving your new password...");
  const result = await A1Password.save(password1.value);
  if (!result.ok) {
    say(result.message);
    button.disabled = false;
    return;
  }
  resetForm.reset();
  resetForm.hidden = true;
  intro.textContent = "Your new password has been saved.";
  say("Please sign in with your new password.");
  doneBox.hidden = false;
  try {
    await supabaseClient.auth.signOut();
  } catch (error) {
    /* signed out on this device anyway */
  }
});

async function start() {
  A1Password.addShowButtons(document);

  // A link that expired or was used: Supabase says so in the address
  const details = new URLSearchParams(
    window.location.hash.replace(/^#/, "") ||
      window.location.search.replace(/^\?/, ""),
  );
  const linkError = details.get("error_code") || details.get("error");
  const isRecovery = details.get("type") === "recovery" || details.has("code");

  let shown = false;
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (!shown && event === "PASSWORD_RECOVERY" && session) {
      shown = true;
      showForm(session.user);
    }
  });

  // Supabase reads the link first; this waits until it has finished
  const { data } = await supabaseClient.auth.getSession();

  // Then remove the secret part of the link from the address bar
  if (window.location.hash || window.location.search) {
    history.replaceState(null, "", window.location.pathname);
  }

  if (linkError) {
    linkProblem();
    return;
  }

  if (!shown && data && data.session && isRecovery) {
    shown = true;
    showForm(data.session.user);
    return;
  }

  // Give the link a moment to finish signing in
  setTimeout(() => {
    if (!shown) {
      linkProblem();
    }
  }, 2500);
}

start();
