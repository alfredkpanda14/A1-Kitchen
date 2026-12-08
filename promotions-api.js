/* A1 Kitchen: today's offers for customers (menu, order page, home page).
   The server always works out the real price. This file only shows it. */
const A1Promos = (function () {
  let loading = null;
  let data = { foods: [], offers: [], codes: false };

  function money(value) {
    return "NLe " + Number(value || 0).toLocaleString("en-GB");
  }

  // How much comes off an amount (never more than the amount)
  function cut(amount, percentOff, amountOff) {
    const total = Number(amount) || 0;
    let off =
      percentOff !== null && percentOff !== undefined
        ? (total * Number(percentOff)) / 100
        : Number(amountOff) || 0;
    off = Math.round(off * 100) / 100;
    return Math.max(0, Math.min(total, off));
  }

  function load() {
    if (loading) {
      return loading;
    }
    if (typeof SUPABASE_URL === "undefined") {
      loading = Promise.resolve(data);
      return loading;
    }
    loading = fetch(SUPABASE_URL + "/rest/v1/rpc/get_active_promotions", {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: "{}",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (result && Array.isArray(result.foods)) {
          data = {
            foods: result.foods,
            offers: Array.isArray(result.offers) ? result.offers : [],
            codes: Boolean(result.codes),
          };
        }
        return data;
      })
      .catch(() => data);
    return loading;
  }

  // The offer price for one food (by id or name), or null
  function foodDeal(idOrName) {
    return (
      data.foods.find(
        (food) => food.id === idOrName || food.name === idOrName,
      ) || null
    );
  }

  function hasOffers() {
    return data.offers.length > 0 || data.foods.length > 0;
  }

  // The best whole-order offer for this food total
  function bestOrderOffer(foodTotal) {
    let best = null;
    data.offers
      .filter((offer) => offer.kind === "order")
      .forEach((offer) => {
        if (Number(offer.min_order) > foodTotal) {
          return;
        }
        const off = cut(foodTotal, offer.percent_off, offer.amount_off);
        if (off > 0 && (!best || off > best.off)) {
          best = { off: off, title: offer.title };
        }
      });
    return best;
  }

  // The best delivery offer for this food total and delivery fee
  function bestDeliveryOffer(foodTotal, fee) {
    let best = null;
    if (!(fee > 0)) {
      return null;
    }
    data.offers
      .filter((offer) => offer.kind === "delivery")
      .forEach((offer) => {
        if (Number(offer.min_order) > foodTotal) {
          return;
        }
        const off = offer.free_delivery
          ? fee
          : cut(fee, offer.percent_off, offer.amount_off);
        if (off > 0 && (!best || off > best.off)) {
          best = { off: off, title: offer.title, free: offer.free_delivery };
        }
      });
    return best;
  }

  function endText(offer) {
    if (!offer.ends_on) {
      return "";
    }
    const date = new Date(String(offer.ends_on).slice(0, 10) + "T00:00:00Z");
    return (
      " · until " +
      date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      })
    );
  }

  // Fill a banner such as <div id="promo-banner" class="promo-banner" hidden>
  function showBanner(banner) {
    if (!banner) {
      return;
    }
    banner.textContent = "";
    const lines = [];
    data.offers.forEach((offer) => {
      lines.push({
        title: offer.title,
        text: offer.text + endText(offer),
        icon: offer.kind === "delivery" ? "🛵" : "🎉",
      });
    });
    if (data.foods.length > 0) {
      lines.push({
        title: "Foods on offer",
        text: data.foods.map((food) => food.name).join(", "),
        icon: "🏷️",
      });
    }
    if (data.codes) {
      lines.push({
        title: "Promo codes",
        text: "Have one? Type it on the order page before you send your order.",
        icon: "🎟️",
      });
    }
    if (lines.length === 0) {
      banner.hidden = true;
      return;
    }
    const heading = document.createElement("p");
    heading.className = "promo-banner-title";
    heading.textContent = "Today's offers";
    banner.appendChild(heading);
    const list = document.createElement("ul");
    list.className = "promo-banner-list";
    lines.forEach((line) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      icon.className = "promo-banner-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = line.icon;
      const words = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = line.title + ": ";
      words.append(strong, document.createTextNode(line.text));
      item.append(icon, words);
      list.appendChild(item);
    });
    banner.appendChild(list);
    banner.hidden = false;
  }

  // A price with the old one crossed out, e.g. <s>NLe 100</s> NLe 90
  function priceNode(oldPrice, newPrice, tag) {
    const holder = document.createElement(tag || "strong");
    holder.className = "promo-price";
    const was = document.createElement("s");
    was.className = "promo-was";
    was.textContent = money(oldPrice);
    const now = document.createElement("span");
    now.className = "promo-now";
    now.textContent = money(newPrice);
    holder.append(was, " ", now);
    return holder;
  }

  // Show the banner by itself on pages that have one
  document.addEventListener("DOMContentLoaded", () => {
    const banner = document.getElementById("promo-banner");
    if (banner) {
      load().then(() => showBanner(banner));
    }
  });

  return {
    load: load,
    cut: cut,
    money: money,
    foodDeal: foodDeal,
    hasOffers: hasOffers,
    bestOrderOffer: bestOrderOffer,
    bestDeliveryOffer: bestDeliveryOffer,
    showBanner: showBanner,
    priceNode: priceNode,
  };
})();
