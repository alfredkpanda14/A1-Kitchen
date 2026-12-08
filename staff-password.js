/*
  A1 KITCHEN: STAFF PASSWORDS
  Checking a new password, saving it, and the "show password" buttons.
*/
const A1Password = (function () {
  const COMMON = [
    "password",
    "password1",
    "password123",
    "12345678",
    "123456789",
    "1234567890",
    "qwerty123",
    "a1kitchen",
    "a1kitchen1",
    "a1kitchen123",
    "freetown1",
    "freetown123",
    "sierraleone",
  ];

  // Returns a problem in plain words, or "" when the password is good
  function problem(password, repeat, email) {
    const text = String(password || "");
    if (text.length < 8) {
      return "Your new password needs at least 8 characters.";
    }
    if (text.length > 72) {
      return "Your new password is too long. Please use 72 characters or fewer.";
    }
    if (!/[A-Za-z]/.test(text) || !/[0-9]/.test(text)) {
      return "Please use both letters and numbers in your new password.";
    }
    const plain = text.toLowerCase();
    if (COMMON.includes(plain)) {
      return "That password is too easy to guess. Please choose another.";
    }
    const name = String(email || "")
      .toLowerCase()
      .split("@")[0];
    if (name.length >= 3 && plain.includes(name)) {
      return "Please do not use your email name in your password.";
    }
    if (
      /^A1-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(text) ||
      /^A1[A-HJ-NP-Za-km-z2-9]{12}$/.test(text)
    ) {
      return "Please choose your own password, not the temporary one.";
    }
    if (repeat !== undefined && text !== repeat) {
      return "The two passwords are not the same. Please type them again.";
    }
    return "";
  }

  function friendly(error) {
    const code = String((error && error.code) || "");
    const text = String((error && error.message) || "");
    if (code === "same_password" || /different from the old/i.test(text)) {
      return "Your new password must be different from your old one.";
    }
    if (code === "weak_password" || /weak|should be at least/i.test(text)) {
      return "That password is too weak. Please choose a longer one with letters and numbers.";
    }
    if (code === "reauthentication_needed" || /reauthenticat/i.test(text)) {
      return "For your safety, please sign out, sign in again, and then change your password.";
    }
    if (
      code === "session_not_found" ||
      code === "session_expired" ||
      /session/i.test(text)
    ) {
      return "Your sign-in has ended. Please sign in again.";
    }
    if (/failed to fetch|networkerror/i.test(text)) {
      return "No connection. Please check your internet and try again.";
    }
    return "Your password could not be changed. Please try again.";
  }

  // Save the new password for the signed-in person
  async function save(password) {
    try {
      const { error } = await supabaseClient.auth.updateUser({
        password: password,
        data: { must_change_password: false },
      });
      if (error) {
        return { ok: false, message: friendly(error) };
      }
      return { ok: true };
    } catch (error) {
      return { ok: false, message: friendly(error) };
    }
  }

  // Does this person still have a temporary password?
  function mustChange(user) {
    return Boolean(
      user && user.user_metadata && user.user_metadata.must_change_password,
    );
  }

  // Add a "Show" button to every password box inside a container
  function addShowButtons(container) {
    container.querySelectorAll('input[type="password"]').forEach((input) => {
      if (input.dataset.showReady) {
        return;
      }
      input.dataset.showReady = "yes";
      const wrap = document.createElement("div");
      wrap.className = "pw-wrap";
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pw-show";
      button.textContent = "Show";
      button.setAttribute("aria-label", "Show password");
      button.addEventListener("click", () => {
        const hidden = input.type === "password";
        input.type = hidden ? "text" : "password";
        button.textContent = hidden ? "Hide" : "Show";
        button.setAttribute(
          "aria-label",
          hidden ? "Hide password" : "Show password",
        );
      });
      wrap.appendChild(button);
    });
  }

  return {
    problem: problem,
    save: save,
    mustChange: mustChange,
    addShowButtons: addShowButtons,
  };
})();
