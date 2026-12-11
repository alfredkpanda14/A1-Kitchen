/* A1 Kitchen: Refer-a-Friend (customer side) */
const myCodeForm = document.getElementById("my-code-form");
const myCodeName = document.getElementById("my-name");
const myCodePhone = document.getElementById("my-phone");
const myCodeButton = document.getElementById("my-code-button");
const myCodeBox = document.getElementById("my-code-box");
const joinForm = document.getElementById("join-form");
const joinCode = document.getElementById("join-code");
const joinName = document.getElementById("join-name");
const joinPhone = document.getElementById("join-phone");
const joinButton = document.getElementById("join-button");
const rewardLine = document.getElementById("reward-line");
const message = document.getElementById("refer-message");

const PAGE_LINK = "https://a1-kitchen.netlify.app/refer-a-friend.html";

let rewardText = "a discount on your next order";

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

function setMessage(text, isError) {
  message.textContent = text;
  message.className = isError ? "error-message" : "success-message";
}

function friendlyError(error) {
  const text = (error && error.message) || "";
  if (/failed to fetch|networkerror/i.test(text)) {
    return "We could not reach A1 Kitchen. Please check your internet and try again.";
  }
  if (text.length > 0 && text.length < 220) {
    return text;
  }
  return "Something went wrong. Please try again.";
}

function shareMessage(code) {
  return (
    "I enjoy A1 Kitchen! Join with my referral code " +
    code +
    " and you will get " +
    rewardText +
    ". Sign up here: " +
    PAGE_LINK +
    "?code=" +
    code
  );
}

/* Shows my code, my count, and a WhatsApp share button */
function showMyCode(data) {
  myCodeBox.textContent = "";
  myCodeBox.appendChild(
    el(
      "p",
      null,
      "Hello " + data.name + ", this is your personal referral code:",
    ),
  );
  myCodeBox.appendChild(el("p", "poll-code", data.code));
  myCodeBox.appendChild(
    el(
      "p",
      "field-help",
      "Friends joined: " +
        data.friends_joined +
        ". Friends who have ordered: " +
        data.friends_ordered +
        ".",
    ),
  );
  const share = el("a", "button", "Share on WhatsApp");
  share.href =
    "https://wa.me/?text=" + encodeURIComponent(shareMessage(data.code));
  share.target = "_blank";
  share.rel = "noopener";
  myCodeBox.appendChild(share);
  myCodeBox.hidden = false;
}

myCodeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = myCodeName.value.trim();
  const phone = myCodePhone.value.trim();
  if (name.length < 2) {
    setMessage("Please enter your name.", true);
    myCodeName.focus();
    return;
  }
  if (!phone) {
    setMessage("Please enter your phone number.", true);
    myCodePhone.focus();
    return;
  }
  myCodeButton.disabled = true;
  setMessage("Getting your code...", false);
  try {
    const { data, error } = await supabaseClient.rpc("get_my_referral", {
      p_name: name,
      p_phone: phone,
    });
    if (error) {
      throw error;
    }
    rewardText = data.reward_text || rewardText;
    showMyCode(data);
    setMessage("Your code is ready. Share it with your friends!", false);
  } catch (error) {
    setMessage(friendlyError(error), true);
  }
  myCodeButton.disabled = false;
});

joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = joinCode.value.trim();
  const name = joinName.value.trim();
  const phone = joinPhone.value.trim();
  if (!code) {
    setMessage("Please type your friend's referral code.", true);
    joinCode.focus();
    return;
  }
  if (name.length < 2) {
    setMessage("Please enter your name.", true);
    joinName.focus();
    return;
  }
  if (!phone) {
    setMessage("Please enter your phone number.", true);
    joinPhone.focus();
    return;
  }
  joinButton.disabled = true;
  setMessage("Saving...", false);
  try {
    const { data, error } = await supabaseClient.rpc("add_referral", {
      p_code: code,
      p_name: name,
      p_phone: phone,
    });
    if (error) {
      throw error;
    }
    joinForm.reset();
    setMessage((data && data.message) || "Thank you for joining!", false);
  } catch (error) {
    setMessage(friendlyError(error), true);
  }
  joinButton.disabled = false;
});

async function start() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  if (code) {
    joinCode.value = code.toUpperCase();
  }
  try {
    const { data } = await supabaseClient.rpc("get_referral_reward");
    if (data && data.reward_text) {
      rewardText = data.reward_text;
    }
  } catch (error) {
    /* keep the default wording */
  }
  rewardLine.textContent =
    "Share your code with a friend. When they order and pay, they get " +
    rewardText +
    ", and you get your reward too.";
}

start();
