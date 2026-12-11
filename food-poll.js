/* A1 Kitchen: food poll (customer vote and results) */
const card = document.getElementById("poll-card");
const message = document.getElementById("poll-message");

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

function niceDate(text) {
  const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* Shows each food with its share of the votes */
function resultsList(options, total) {
  const list = el("ul", "poll-results");
  options.forEach((option) => {
    const share = total > 0 ? Math.round((option.votes / total) * 100) : 0;
    const item = el("li", "poll-result");
    const head = el("div", "poll-result-head");
    head.appendChild(el("span", null, option.name));
    head.appendChild(el("span", null, option.votes + " (" + share + "%)"));
    const bar = el("div", "poll-bar");
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", option.name + ": " + share + " percent");
    const fill = el("div", "poll-fill");
    fill.style.width = share + "%";
    bar.appendChild(fill);
    item.append(head, bar);
    list.appendChild(item);
  });
  return list;
}

function voteForm(data) {
  const form = el("form", "poll-form");
  form.noValidate = true;

  const fieldset = el("fieldset", "poll-choices");
  fieldset.appendChild(
    el("legend", null, "Which food would you like us to cook next?"),
  );
  data.options.forEach((option, index) => {
    const label = el("label", "poll-option");
    const input = el("input");
    input.type = "radio";
    input.name = "poll-choice";
    input.value = option.id;
    input.required = true;
    if (index === 0) {
      input.id = "poll-first";
    }
    label.append(input, el("span", null, option.name));
    fieldset.appendChild(label);
  });
  form.appendChild(fieldset);

  const nameField = el("div", "menu-field");
  const nameLabel = el("label", null, "Your name *");
  nameLabel.htmlFor = "poll-name";
  const nameInput = el("input");
  nameInput.type = "text";
  nameInput.id = "poll-name";
  nameInput.maxLength = 60;
  nameInput.autocomplete = "name";
  nameField.append(nameLabel, nameInput);

  const phoneField = el("div", "menu-field");
  const phoneLabel = el("label", null, "Your WhatsApp phone number *");
  phoneLabel.htmlFor = "poll-phone";
  const phoneInput = el("input");
  phoneInput.type = "tel";
  phoneInput.id = "poll-phone";
  phoneInput.maxLength = 20;
  phoneInput.autocomplete = "tel";
  phoneInput.placeholder = "For example +232 79 123456";
  phoneField.append(phoneLabel, phoneInput);
  phoneField.appendChild(
    el(
      "p",
      "field-help",
      "Each phone number can vote once. We use your number only to check this. It is never shown to anyone.",
    ),
  );

  const button = el("button", "button", "Send my vote");
  button.type = "submit";
  const actions = el("div", "promo-form-actions");
  actions.appendChild(button);

  form.append(nameField, phoneField, actions);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const chosen = form.querySelector('input[name="poll-choice"]:checked');
    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    if (!chosen) {
      setMessage("Please choose one food.", true);
      return;
    }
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
    button.disabled = true;
    setMessage("Sending your vote...", false);
    try {
      const { data: result, error } = await supabaseClient.rpc(
        "vote_food_poll",
        {
          p_poll_id: data.id,
          p_option_id: chosen.value,
          p_name: name,
          p_phone: phone,
        },
      );
      if (error) {
        throw error;
      }
      setMessage((result && result.message) || "Thank you for voting!", false);
      await show(phone);
    } catch (error) {
      setMessage(friendlyError(error), true);
      button.disabled = false;
    }
  });
  return form;
}

function drawPoll(data) {
  card.textContent = "";
  if (!data || !data.ok) {
    card.appendChild(
      el("p", null, (data && data.message) || "The poll could not be loaded."),
    );
    return;
  }
  card.appendChild(el("h2", null, data.question));
  if (data.closes_on) {
    card.appendChild(
      el(
        "p",
        "field-help",
        "Voting closes on " + niceDate(data.closes_on) + ".",
      ),
    );
  }

  if (data.voted) {
    card.appendChild(
      el(
        "p",
        "success-message",
        "Thank you! You have already voted in this poll.",
      ),
    );
  } else {
    card.appendChild(voteForm(data));
  }

  if (data.show_results) {
    card.appendChild(
      el(
        "p",
        "field-help",
        data.total +
          (data.total === 1 ? " vote so far" : " votes so far") +
          ".",
      ),
    );
    card.appendChild(resultsList(data.options, data.total));
  } else if (data.voted) {
    card.appendChild(
      el("p", "field-help", "Thank you! The results will be shared soon."),
    );
  }
}

async function show(phone) {
  const { data, error } = await supabaseClient.rpc("get_food_poll", {
    p_phone: phone || null,
  });
  if (error) {
    throw error;
  }
  drawPoll(data);
}

async function start() {
  try {
    await show(null);
  } catch (error) {
    card.textContent = "";
    card.appendChild(el("p", null, friendlyError(error)));
  }
}

start();
