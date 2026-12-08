/* A1 Kitchen: Meal of the Day planner (on the Today's Specials page) */
(function () {
  const panel = document.getElementById("meal-panel");
  const list = document.getElementById("meal-list");
  const message = document.getElementById("meal-message");
  const moreButton = document.getElementById("meal-more");
  if (!panel || typeof supabaseClient === "undefined") {
    return;
  }

  let days = 14;
  let plan = null;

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

  function say(text) {
    message.textContent = text || "";
  }

  function friendly(error) {
    const text = (error && error.message) || "";
    if (/failed to fetch|networkerror/i.test(text)) {
      return "No connection. Please check your internet and try again.";
    }
    return text && text.length < 160
      ? text
      : "Something went wrong. Please try again.";
  }

  async function rpc(name, params) {
    const { data, error } = await supabaseClient.rpc(name, params || {});
    if (error) {
      throw new Error(error.message || "Request failed");
    }
    return data;
  }

  function dayLabel(text, today) {
    const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
    const label = date.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    const gap = Math.round(
      (date - new Date(String(today).slice(0, 10) + "T00:00:00Z")) / 86400000,
    );
    if (gap === 0) {
      return "Today · " + label;
    }
    if (gap === 1) {
      return "Tomorrow · " + label;
    }
    return label;
  }

  function foodSelect(id, chosen) {
    const select = el("select");
    select.id = id;
    const none = el("option", null, "No Meal of the Day");
    none.value = "";
    select.appendChild(none);
    let group = null;
    let groupName = null;
    (plan.foods || []).forEach((food) => {
      const name = food.category || "Other";
      if (name !== groupName) {
        group = el("optgroup");
        group.label = name;
        select.appendChild(group);
        groupName = name;
      }
      const option = el(
        "option",
        null,
        food.name + (food.available ? "" : " (switched off)"),
      );
      option.value = food.id;
      option.selected = food.id === chosen;
      group.appendChild(option);
    });
    return select;
  }

  function dayRow(day, index) {
    const row = el("li", "meal-row");
    if (index === 0) {
      row.classList.add("is-today");
    }
    const key = "meal-" + String(day.day).slice(0, 10);

    const when = el("label", "meal-when", dayLabel(day.day, plan.today));
    when.htmlFor = key + "-food";

    const select = foodSelect(key + "-food", day.menu_item_id);
    select.className = "meal-food";

    const noteInput = el("input", "meal-note-input");
    noteInput.type = "text";
    noteInput.id = key + "-note";
    noteInput.maxLength = 80;
    noteInput.placeholder = "Short note (optional)";
    noteInput.value = day.note || "";
    noteInput.setAttribute(
      "aria-label",
      "Note for " + dayLabel(day.day, plan.today),
    );

    const save = el("button", "button meal-save", "Save");
    save.type = "button";
    save.addEventListener("click", async () => {
      save.disabled = true;
      say("Saving...");
      try {
        const result = await rpc("staff_meal_set", {
          p_day: String(day.day).slice(0, 10),
          p_menu_item_id: select.value || null,
          p_note: noteInput.value.trim() || null,
        });
        say(
          result && result.cleared
            ? "Cleared. " +
                dayLabel(day.day, plan.today) +
                " has no Meal of the Day."
            : result.name +
                " is the Meal of the Day for " +
                dayLabel(day.day, plan.today) +
                ".",
        );
        await load();
      } catch (error) {
        say(friendly(error));
        save.disabled = false;
      }
    });

    const state = el("span", "meal-state-small");
    if (day.menu_item_id && day.available === false) {
      state.textContent = "⚠️ Switched off on the menu";
    } else if (day.menu_item_id) {
      state.textContent = "✓ Planned";
    } else {
      state.textContent = "Not planned";
      row.classList.add("is-empty");
    }

    row.append(when, select, noteInput, save, state);
    return row;
  }

  function draw() {
    list.textContent = "";
    (plan.days || []).forEach((day, index) =>
      list.appendChild(dayRow(day, index)),
    );
    moreButton.hidden = days >= 60;
  }

  async function load() {
    plan = await rpc("staff_meal_plan", { p_days: days });
    draw();
  }

  moreButton.addEventListener("click", async () => {
    days = Math.min(60, days + 14);
    try {
      await load();
    } catch (error) {
      say(friendly(error));
    }
  });

  async function start() {
    const { data } = await supabaseClient.auth.getSession();
    if (!data || !data.session) {
      return;
    }
    try {
      await load();
      panel.hidden = false;
    } catch (error) {
      // Not allowed or not set up yet: the rest of the page still works
      if (!/not allowed/i.test(error.message || "")) {
        panel.hidden = false;
        say(friendly(error));
      }
    }
  }

  start();
})();
