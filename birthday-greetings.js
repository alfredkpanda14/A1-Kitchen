/* A1 Kitchen: birthday greetings sign-up (public page) */
const form = document.getElementById("birthday-form");
const nameInput = document.getElementById("b-name");
const phoneInput = document.getElementById("b-phone");
const daySelect = document.getElementById("b-day");
const monthSelect = document.getElementById("b-month");
const consentInput = document.getElementById("b-consent");
const submitButton = document.getElementById("b-submit");
const message = document.getElementById("b-message");

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function fillDates() {
  daySelect.appendChild(new Option("Day", ""));
  for (let day = 1; day <= 31; day += 1) {
    daySelect.appendChild(new Option(String(day), String(day)));
  }
  monthSelect.appendChild(new Option("Month", ""));
  MONTHS.forEach((name, index) => {
    monthSelect.appendChild(new Option(name, String(index + 1)));
  });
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

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  const day = Number(daySelect.value);
  const month = Number(monthSelect.value);

  if (name.length < 2) {
    setMessage("Please enter your name.", true);
    nameInput.focus();
    return;
  }
  if (!phone) {
    setMessage("Please enter your phone number.", true);
    phoneInput.focus();
    return;
  }
  if (!day || !month) {
    setMessage("Please choose the day and the month of your birthday.", true);
    (day ? monthSelect : daySelect).focus();
    return;
  }
  if (!consentInput.checked) {
    setMessage(
      "Please tick the box so we know you agree to receive a birthday greeting.",
      true,
    );
    consentInput.focus();
    return;
  }

  submitButton.disabled = true;
  setMessage("Saving...", false);
  try {
    const { data, error } = await supabaseClient.rpc(
      "join_birthday_greetings",
      {
        p_name: name,
        p_phone: phone,
        p_day: day,
        p_month: month,
        p_consent: true,
      },
    );
    if (error) {
      throw error;
    }
    if (data && data.ok) {
      form.reset();
      fillDates();
      setMessage(data.message, false);
    } else {
      setMessage("Something went wrong. Please try again.", true);
    }
  } catch (error) {
    setMessage(friendlyError(error), true);
  }
  submitButton.disabled = false;
});

fillDates();
