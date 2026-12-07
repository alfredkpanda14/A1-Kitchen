/*
  A1 KITCHEN: SIGN IN WITH FINGERPRINT, FACE OR PHONE PIN (staff only)
  Uses Supabase passkeys. The fingerprint, face or PIN never leaves the
  phone or computer: the device only proves to A1 Kitchen that it is you.
*/
const A1Passkey = (function () {
  const HERE_KEY = "a1-passkey-here";
  const LATER_KEY = "a1-passkey-later";
  const LATER_DAYS = 14;

  function store(key, value) {
    try {
      if (value === null) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, value);
      }
    } catch (error) {
      /* private browsing: nothing is remembered */
    }
  }

  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  // Can this browser use passkeys at all?
  function supported() {
    return (
      typeof window.PublicKeyCredential !== "undefined" &&
      Boolean(navigator.credentials) &&
      typeof supabaseClient !== "undefined" &&
      Boolean(supabaseClient && supabaseClient.auth) &&
      typeof supabaseClient.auth.signInWithPasskey === "function"
    );
  }

  // Does this phone or computer have a fingerprint, face or screen lock?
  async function deviceCanUnlock() {
    if (!supported()) {
      return false;
    }
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch (error) {
      return false;
    }
  }

  // A sensible name for this device, for example "Android phone (Chrome)"
  function deviceName() {
    const agent = navigator.userAgent || "";
    let device = "Computer";
    if (/iPhone/i.test(agent)) {
      device = "iPhone";
    } else if (/iPad/i.test(agent)) {
      device = "iPad";
    } else if (/Android/i.test(agent)) {
      device = /Mobile/i.test(agent) ? "Android phone" : "Android tablet";
    } else if (/Macintosh/i.test(agent)) {
      device = "Mac";
    } else if (/Windows/i.test(agent)) {
      device = "Windows computer";
    }
    let browser = "";
    if (/SamsungBrowser/i.test(agent)) {
      browser = "Samsung Internet";
    } else if (/Edg\//i.test(agent)) {
      browser = "Edge";
    } else if (/OPR\/|Opera/i.test(agent)) {
      browser = "Opera";
    } else if (/Firefox|FxiOS/i.test(agent)) {
      browser = "Firefox";
    } else if (/Chrome|CriOS/i.test(agent)) {
      browser = "Chrome";
    } else if (/Safari/i.test(agent)) {
      browser = "Safari";
    }
    return browser ? device + " (" + browser + ")" : device;
  }

  // Turn any passkey problem into plain words
  function friendly(error) {
    const code = String((error && error.code) || "");
    const cause = (error && error.cause) || {};
    const text = String((error && error.message) || "");
    if (
      cause.name === "NotAllowedError" ||
      cause.name === "AbortError" ||
      code === "ERROR_CEREMONY_ABORTED" ||
      /not allowed|cancel|timed out|abort/i.test(text)
    ) {
      return "It was cancelled or took too long. Please try again.";
    }
    if (code === "passkey_disabled") {
      return "Fingerprint and face sign-in is not switched on yet. Please use your email and password.";
    }
    if (
      code === "webauthn_credential_not_found" ||
      /credential.*not found/i.test(text)
    ) {
      return "This sign-in is not saved for A1 Kitchen any more. Please sign in with your email and password, then set it up again on the My Sign-in page.";
    }
    if (
      code === "webauthn_credential_exists" ||
      code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED" ||
      cause.name === "InvalidStateError"
    ) {
      return "This phone or computer is already set up for your account.";
    }
    if (code === "too_many_passkeys") {
      return "You have too many devices set up. Please remove an old one first.";
    }
    if (
      code === "webauthn_challenge_expired" ||
      code === "webauthn_challenge_not_found"
    ) {
      return "That took too long. Please try again.";
    }
    if (code === "user_banned") {
      return "This account has been stopped. Please speak to the developer.";
    }
    if (code === "email_not_confirmed") {
      return "This email address has not been confirmed yet.";
    }
    if (
      code === "ERROR_INVALID_DOMAIN" ||
      code === "ERROR_INVALID_RP_ID" ||
      cause.name === "SecurityError"
    ) {
      return "Fingerprint and face sign-in only works on the real A1 Kitchen website.";
    }
    if (/browser does not support/i.test(text)) {
      return "This browser cannot use fingerprint or face sign-in. Please use your email and password.";
    }
    if (/failed to fetch|networkerror/i.test(text)) {
      return "No connection. Please check your internet and try again.";
    }
    return "It did not work this time. Please try again, or use your email and password.";
  }

  // Sign in. Returns { ok: true } or { ok: false, message }
  async function signIn() {
    try {
      const { data, error } = await supabaseClient.auth.signInWithPasskey();
      if (error || !data || !data.session) {
        return { ok: false, message: friendly(error) };
      }
      store(HERE_KEY, "yes");
      return { ok: true };
    } catch (error) {
      return { ok: false, message: friendly(error) };
    }
  }

  // Set up this device for the signed-in staff member
  async function register(name) {
    try {
      const { data, error } = await supabaseClient.auth.registerPasskey();
      if (error || !data) {
        return { ok: false, message: friendly(error) };
      }
      store(HERE_KEY, "yes");
      store(LATER_KEY, null);
      const wanted = String(name || deviceName())
        .trim()
        .slice(0, 60);
      if (wanted && data.id) {
        try {
          await supabaseClient.auth.passkey.update({
            passkeyId: data.id,
            friendlyName: wanted,
          });
        } catch (error) {
          /* the automatic name stays */
        }
      }
      return { ok: true, id: data.id };
    } catch (error) {
      return { ok: false, message: friendly(error) };
    }
  }

  async function list() {
    const { data, error } = await supabaseClient.auth.passkey.list();
    if (error) {
      throw new Error(friendly(error));
    }
    return Array.isArray(data) ? data : [];
  }

  async function rename(id, name) {
    const { error } = await supabaseClient.auth.passkey.update({
      passkeyId: id,
      friendlyName: String(name || "")
        .trim()
        .slice(0, 60),
    });
    if (error) {
      throw new Error(friendly(error));
    }
  }

  async function remove(id) {
    const { error } = await supabaseClient.auth.passkey.delete({
      passkeyId: id,
    });
    if (error) {
      throw new Error(friendly(error));
    }
  }

  // Remembered on this device only
  function setUpHere() {
    return read(HERE_KEY) === "yes";
  }

  function forgetHere() {
    store(HERE_KEY, null);
  }

  function askLater() {
    store(LATER_KEY, String(Date.now()));
  }

  // Should we offer to set it up after a password sign-in?
  async function shouldOffer() {
    if (setUpHere()) {
      return false;
    }
    const later = Number(read(LATER_KEY) || 0);
    if (later && Date.now() - later < LATER_DAYS * 86400000) {
      return false;
    }
    return deviceCanUnlock();
  }

  return {
    supported: supported,
    deviceCanUnlock: deviceCanUnlock,
    deviceName: deviceName,
    friendly: friendly,
    signIn: signIn,
    register: register,
    list: list,
    rename: rename,
    remove: remove,
    setUpHere: setUpHere,
    forgetHere: forgetHere,
    askLater: askLater,
    shouldOffer: shouldOffer,
  };
})();
