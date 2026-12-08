/* A1 Kitchen: Meal of the Day spotlight on the home page */
(function () {
  const section = document.getElementById("meal-of-day");
  if (!section) {
    return;
  }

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

  function longDay(text) {
    const date = new Date(String(text).slice(0, 10) + "T00:00:00Z");
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  }

  function priceText(price) {
    if (price === null || price === undefined || price === "") {
      return "Price on request";
    }
    return "NLe " + Number(price).toLocaleString("en-GB");
  }

  function draw(meal) {
    section.textContent = "";

    const photo = el("div", "meal-photo");
    if (meal.image_path) {
      const image = el("img");
      image.src = meal.image_path;
      image.alt = meal.name;
      image.decoding = "async";
      photo.appendChild(image);
    } else {
      const plate = el("span", "meal-noimg", "🍲");
      plate.setAttribute("aria-hidden", "true");
      photo.appendChild(plate);
    }
    const badge = el("span", "meal-badge", "⭐ Meal of the Day");
    photo.appendChild(badge);

    const words = el("div", "meal-words");
    words.appendChild(el("p", "meal-kicker", longDay(meal.day)));
    const title = el("h2", "meal-title", meal.name);
    title.id = "meal-title";
    words.appendChild(title);
    if (meal.note) {
      words.appendChild(el("p", "meal-note", meal.note));
    }
    if (meal.description) {
      words.appendChild(el("p", "meal-desc", meal.description));
    }

    const facts = el("p", "meal-facts");
    const deal =
      typeof A1Promos !== "undefined" ? A1Promos.foodDeal(meal.name) : null;
    if (deal && Number(deal.price) === Number(meal.price)) {
      const offer = A1Promos.priceNode(deal.price, deal.new_price);
      offer.classList.add("meal-price");
      facts.appendChild(offer);
    } else {
      facts.appendChild(el("strong", "meal-price", priceText(meal.price)));
    }
    facts.appendChild(
      el(
        "span",
        meal.available ? "meal-state is-on" : "meal-state is-off",
        meal.available ? "Available today" : "Sold out today",
      ),
    );
    words.appendChild(facts);

    const actions = el("div", "meal-actions");
    if (meal.available) {
      const order = el("a", "button meal-order", "Order Now");
      order.href = "menu.html#add=" + encodeURIComponent(meal.name);
      order.setAttribute("aria-label", "Order " + meal.name + " now");
      actions.appendChild(order);
    }
    const menu = el("a", "button button-secondary", "See the full menu");
    menu.href = "menu.html";
    actions.appendChild(menu);
    words.appendChild(actions);

    section.append(photo, words);
    section.setAttribute("aria-labelledby", "meal-title");
    section.hidden = false;
  }

  async function load() {
    if (typeof SUPABASE_URL === "undefined") {
      return;
    }
    try {
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/rpc/get_meal_of_day",
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: "{}",
        },
      );
      if (!response.ok) {
        return;
      }
      const meal = await response.json();
      if (meal && meal.name && typeof A1Promos !== "undefined") {
        await A1Promos.load();
      }
      if (meal && meal.name) {
        draw(meal);
      }
    } catch (error) {
      /* no Meal of the Day today */
    }
  }

  load();
})();
