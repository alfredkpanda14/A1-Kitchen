/* A1 Kitchen: forgot password (staff) */
const forgotForm = document.getElementById("forgot-form");
const emailInput = document.getElementById("forgot-email");
const sendButton = forgotForm.querySelector('button[type="submit"]');
const askButton = document.getElementById("ask-button");
const message = document.getElementById("forgot-message");

function say(text) {
  message.textContent = text;
}

function readEmail() {
  const email = emailInput.value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    say("Please enter the email address you use to sign in.");
    emailInput.focus();
    return "";
  }
  return email;
}

function friendly(error) {
  const code = String((error && error.code) || "");
  const text = String((error && error.message) || "");
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    Number(error && error.status) === 429 ||
    /rate limit|too many|security purposes/i.test(text)
  ) {
    return "Too many requests. Please wait a few minutes and try again.";
  }
  if (/failed to fetch|networkerror/i.test(text)) {
    return "No connection. Please check your internet and try again.";
  }
  return "We could not send the email just now. Please try again, or ask the developer to help.";
}

forgotForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = readEmail();
  if (!email) {
    return;
  }
  sendButton.disabled = true;
  say("Sending...");
  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password.html",
    });
    if (error) {
      say(friendly(error));
      sendButton.disabled = false;
      return;
    }
    say(
      "If this email belongs to an A1 Kitchen staff account, a reset link is on its way. Check your inbox and your spam folder. The link works once, for about 1 hour. No email after 10 minutes? Press Ask the developer to help.",
    );
  } catch (error) {
    say(friendly(error));
  }
  setTimeout(() => {
    sendButton.disabled = false;
  }, 30000);
});

askButton.addEventListener("click", async () => {
  const email = readEmail();
  if (!email) {
    return;
  }
  askButton.disabled = true;
  say("Sending your request...");
  try {
    const response = await fetch(
      SUPABASE_URL + "/rest/v1/rpc/request_password_help",
      {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ p_email: email }),
      },
    );
    if (!response.ok) {
      let text = "";
      try {
        text = (await response.json()).message || "";
      } catch (error) {
        text = "";
      }
      say(text || "Your request could not be sent. Please try again.");
      askButton.disabled = false;
      return;
    }
    say(
      "Thank you. If this email belongs to an A1 Kitchen staff account, the developer has been told. They will send you a temporary password on WhatsApp. When you sign in with it, you will choose your own new password.",
    );
  } catch (error) {
    say("No connection. Please check your internet and try again.");
    askButton.disabled = false;
  }
});
