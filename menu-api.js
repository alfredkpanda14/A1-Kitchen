/* Shared menu helpers (used by the menu page and the order page) */

const MENU_URL =
  SUPABASE_URL +
  "/rest/v1/menu_items?select=id,name,description,price,image_path,category,sort_order" +
  "&available=eq.true&order=sort_order.asc,name.asc";

const MENU_CACHE_KEY = "a1KitchenMenuCache";

/* Turns a price into a number, or null when the food has no price yet */
function toPrice(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function fetchAvailableMenu() {
  const response = await fetch(MENU_URL, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Menu request failed with status " + response.status);
  }

  const data = await response.json();

  try {
    localStorage.setItem(MENU_CACHE_KEY, JSON.stringify(data));
  } catch (error) {
    // Saving a copy is optional, so ignore storage problems
  }

  return applyDeals(data);
}

function loadSavedMenu() {
  try {
    return JSON.parse(localStorage.getItem(MENU_CACHE_KEY));
  } catch (error) {
    return null;
  }
}

/* Today's offers: the offer price becomes the price, and the normal
   price is kept as old_price so it can be shown crossed out */
async function applyDeals(items) {
  if (!Array.isArray(items) || typeof A1Promos === "undefined") {
    return items;
  }
  await A1Promos.load();
  return items.map((item) => {
    const deal = A1Promos.foodDeal(item.id);
    if (!deal || toPrice(item.price) === null) {
      return item;
    }
    return Object.assign({}, item, {
      old_price: toPrice(item.price),
      price: toPrice(deal.new_price),
      promo_title: deal.title,
    });
  });
}

/*
  Updates cart prices from the live menu and removes foods that are no
  longer available. Returns the new cart and a list of messages.
*/
function syncCartWithMenu(cartItems, menuItems) {
  const liveByName = new Map(menuItems.map((item) => [item.name, item]));
  const messages = [];
  const updated = [];

  cartItems.forEach((item) => {
    const live = liveByName.get(item.name);

    if (!live) {
      messages.push(
        item.name + " is no longer available and was removed from your order.",
      );
      return;
    }

    const livePrice = toPrice(live.price);
    const oldPrice = toPrice(item.price);

    if (livePrice !== null && oldPrice !== null && livePrice !== oldPrice) {
      messages.push(
        live.old_price && livePrice < oldPrice
          ? item.name +
              " is on offer: now NLe " +
              livePrice +
              " (was NLe " +
              live.old_price +
              ")."
          : "The price of " + item.name + " is now NLe " + livePrice + ".",
      );
    }

    updated.push({
      name: item.name,
      price: livePrice,
      quantity: item.quantity,
    });
  });

  return { cart: updated, messages: messages };
}
