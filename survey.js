/* A1 Kitchen: survey (customer answers) */
const card = document.getElementById("survey-card");
const message = document.getElementById("survey-message");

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

/* One question, with the right kind of answer box */
function questionField(question) {
  const wrap = el("fieldset", "poll-choices survey-question");
  wrap.dataset.qid = question.id;
  wrap.dataset.kind = question.kind;
  const legend = el(
    "legend",
    null,
    question.prompt + (question.required ? " *" : ""),
  );
  wrap.appendChild(legend);

  if (question.kind === "text") {
    const area = el("textarea");
    area.rows = 3;
    area.maxLength = 500;
    area.name = "answer-" + question.id;
    area.setAttribute("aria-label", question.prompt);
    wrap.appendChild(area);
    return wrap;
  }

  const options =
    question.kind === "rating"
      ? ["1", "2", "3", "4", "5"]
      : question.choices || [];
  options.forEach((choice) => {
    const label = el("label", "poll-option");
    const input = el("input");
    input.type = "radio";
    input.name = "answer-" + question.id;
    input.value = choice;
    label.append(input, el("span", null, choice));
    wrap.appendChild(label);
  });
  return wrap;
}

/* Reads the answers from the form, in the shape the server expects */
function collectAnswers(form, questions) {
  return questions.map((question) => {
    const item = { question_id: question.id };
    if (question.kind === "text") {
      item.text = form.querySelector(
        'textarea[name="answer-' + question.id + '"]',
      ).value;
    } else {
      const checked = form.querySelector(
        'input[name="answer-' + question.id + '"]:checked',
      );
      if (checked) {
        if (question.kind === "rating") {
          item.rating = checked.value;
        } else {
          item.choice = checked.value;
        }
      }
    }
    return item;
  });
}

function surveyForm(data) {
  const form = el("form", "survey-form");
  form.noValidate = true;
  data.questions.forEach((question) =>
    form.appendChild(questionField(question)),
  );

  const nameField = el("div", "menu-field");
  const nameLabel = el("label", null, "Your name *");
  nameLabel.htmlFor = "survey-name";
  const nameInput = el("input");
  nameInput.type = "text";
  nameInput.id = "survey-name";
  nameInput.maxLength = 60;
  nameInput.autocomplete = "name";
  nameField.append(nameLabel, nameInput);

  const phoneField = el("div", "menu-field");
  const phoneLabel = el("label", null, "Your WhatsApp phone number *");
  phoneLabel.htmlFor = "survey-phone";
  const phoneInput = el("input");
  phoneInput.type = "tel";
  phoneInput.id = "survey-phone";
  phoneInput.maxLength = 20;
  phoneInput.autocomplete = "tel";
  phoneInput.placeholder = "For example +232 79 123456";
  phoneField.append(phoneLabel, phoneInput);
  phoneField.appendChild(
    el(
      "p",
      "field-help",
      "Each phone number can answer once. We use your number only to check this. It is never shown to anyone.",
    ),
  );

  const button = el("button", "button", "Send my answers");
  button.type = "submit";
  const actions = el("div", "promo-form-actions");
  actions.appendChild(button);
  form.append(nameField, phoneField, actions);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const answers = collectAnswers(form, data.questions);
    const missing = data.questions.find((question, index) => {
      if (!question.required) {
        return false;
      }
      const item = answers[index];
      return !(item.rating || item.choice || (item.text && item.text.trim()));
    });
    if (missing) {
      setMessage("Please answer: " + missing.prompt, true);
      form.querySelector('[data-qid="' + missing.id + '"]').scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }
    if (nameInput.value.trim().length < 2) {
      setMessage("Please enter your name.", true);
      nameInput.focus();
      return;
    }
    if (!phoneInput.value.trim()) {
      setMessage("Please enter your phone number.", true);
      phoneInput.focus();
      return;
    }

    button.disabled = true;
    setMessage("Sending your answers...", false);
    try {
      const { data: result, error } = await supabaseClient.rpc(
        "submit_survey",
        {
          p_survey_id: data.id,
          p_name: nameInput.value.trim(),
          p_phone: phoneInput.value.trim(),
          p_answers: answers.filter((item) => Object.keys(item).length > 1),
        },
      );
      if (error) {
        throw error;
      }
      setMessage((result && result.message) || "Thank you!", false);
      await show(phoneInput.value.trim());
    } catch (error) {
      setMessage(friendlyError(error), true);
      button.disabled = false;
    }
  });
  return form;
}

function drawSurvey(data) {
  card.textContent = "";
  if (!data || !data.ok) {
    card.appendChild(
      el(
        "p",
        null,
        (data && data.message) || "The survey could not be loaded.",
      ),
    );
    return;
  }
  card.appendChild(el("h2", null, data.title));
  if (data.intro) {
    card.appendChild(el("p", null, data.intro));
  }
  if (data.closes_on) {
    card.appendChild(
      el(
        "p",
        "field-help",
        "Please answer by " + niceDate(data.closes_on) + ".",
      ),
    );
  }
  if (data.voted) {
    card.appendChild(
      el(
        "p",
        "success-message",
        "Thank you! You have already answered this survey.",
      ),
    );
    return;
  }
  card.appendChild(surveyForm(data));
}

async function show(phone) {
  const { data, error } = await supabaseClient.rpc("get_open_survey", {
    p_phone: phone || null,
  });
  if (error) {
    throw error;
  }
  drawSurvey(data);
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
