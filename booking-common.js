/*
  A1 KITCHEN: BOOKINGS (shared words and helpers)
  Used by the booking form, the customer's status page, the receipt page
  and the staff Catering & Bookings page.
*/
const A1Booking = (function () {
  const KINDS = {
    catering: {
      icon: "🍽️",
      label: "Catering for an event",
      short: "Catering",
      help: "Weddings, naming ceremonies, funerals, meetings, parties and more.",
    },
    service: {
      icon: "👩‍🍳",
      label: "Book A1 Kitchen's services",
      short: "Service booking",
      help: "A private chef at home, a cook-out, kitchen help or serving staff.",
    },
    food: {
      icon: "🥘",
      label: "Book food in advance",
      short: "Food booking",
      help: "Choose from the menu or type any food, with the quantity and the date you need it.",
    },
  };

  const EVENT_TYPES = [
    "Wedding Reception",
    "Naming Ceremony",
    "Birthday Party",
    "Funeral Ceremony",
    "Dinner",
    "Workshop",
    "Office Meeting",
    "Pool Party",
    "Family Event",
    "Church or Mosque Event",
    "School Event",
    "Other",
  ];

  const SERVICES = [
    "Private chef at home",
    "Outdoor cooking (cook-out)",
    "Kitchen help for my event",
    "Serving staff for my event",
    "Cooking lessons",
    "Other",
  ];

  const STYLES = [
    "Buffet",
    "Served at the tables",
    "Packed meals (takeaway packs)",
    "Food delivered only",
    "Not sure yet",
  ];

  // What the customer sees for each status
  const STATUS = {
    Invited: { label: "Waiting for your details", tone: "" },
    Pending: { label: "Received", tone: "badge-warn" },
    Contacted: { label: "We are talking with you", tone: "badge-warn" },
    Verified: { label: "Price agreed", tone: "badge-good" },
    Confirmed: { label: "Confirmed", tone: "badge-good" },
    Declined: { label: "Not possible", tone: "badge-bad" },
    Completed: { label: "Completed", tone: "badge-good" },
  };

  const PAY_METHODS = [
    "Orange Money",
    "Afrimoney",
    "Cash",
    "Bank transfer",
    "Other",
  ];

  function kind(key) {
    return KINDS[key] || KINDS.catering;
  }

  function status(key) {
    return STATUS[key] || { label: key || "", tone: "" };
  }

  function money(value) {
    if (value === null || value === undefined || value === "") {
      return "";
    }
    const n = Number(value);
    if (!Number.isFinite(n)) {
      return "";
    }
    return (
      "NLe " +
      n.toLocaleString("en-GB", {
        minimumFractionDigits: Math.round(n) === n ? 0 : 2,
        maximumFractionDigits: 2,
      })
    );
  }

  function niceDate(value, withDay) {
    if (!value) {
      return "";
    }
    const text = String(value);
    const date = new Date(text.length === 10 ? text + "T00:00:00" : text);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    const options = { day: "numeric", month: "long", year: "numeric" };
    if (withDay) {
      options.weekday = "long";
    }
    return date.toLocaleDateString("en-GB", options);
  }

  function niceTime(value) {
    if (!value) {
      return "";
    }
    const parts = String(value).split(":");
    let hour = Number(parts[0]);
    const minute = parts[1] || "00";
    if (!Number.isFinite(hour)) {
      return "";
    }
    const suffix = hour >= 12 ? "pm" : "am";
    hour = hour % 12 || 12;
    return hour + ":" + minute + " " + suffix;
  }

  function itemText(item) {
    return (
      item.quantity +
      (item.unit ? " " + item.unit : " ×") +
      " " +
      item.name +
      (item.note ? " (" + item.note + ")" : "")
    );
  }

  function todayText() {
    const now = new Date();
    return (
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0")
    );
  }

  function pageLink(page, key, code) {
    return (
      new URL(page, window.location.href).href.split("#")[0] +
      "#" +
      key +
      "=" +
      code
    );
  }

  function statusLink(code) {
    return pageLink("request-status.html", "r", code);
  }

  function formLink(code) {
    return pageLink("request.html", "r", code);
  }

  function receiptLink(code) {
    return pageLink("receipt.html", "p", code);
  }

  // WhatsApp needs the number with the country code, for example 23276123456
  function waNumber(phone) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (!digits) {
      return "";
    }
    if (digits.indexOf("00") === 0) {
      digits = digits.slice(2);
    }
    if (digits.indexOf("232") === 0 && digits.length >= 11) {
      return digits;
    }
    if (digits.charAt(0) === "0") {
      digits = digits.slice(1);
    }
    if (digits.length === 8) {
      return "232" + digits;
    }
    return digits;
  }

  function whatsappTo(phone, text) {
    return (
      "https://wa.me/" + waNumber(phone) + "?text=" + encodeURIComponent(text)
    );
  }

  // A message to A1 Kitchen's own WhatsApp
  function whatsappA1(text) {
    const number =
      typeof SITE_INFO !== "undefined" && SITE_INFO.whatsapp
        ? SITE_INFO.whatsapp
        : "";
    return whatsappTo(number, text);
  }

  async function callRpc(name, params) {
    const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(params || {}),
    });
    let body = null;
    try {
      body = await response.json();
    } catch (error) {
      body = null;
    }
    if (!response.ok) {
      throw new Error((body && body.message) || "Request failed");
    }
    return body;
  }

  function friendly(error) {
    const text = (error && error.message) || "";
    if (/failed to fetch|networkerror|load failed/i.test(text)) {
      return "No connection. Please check your internet and try again.";
    }
    if (text && text.length < 200 && text !== "Request failed") {
      return text;
    }
    return "Something went wrong. Please try again.";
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

  // A row of "Label: value" lines
  function factList(rows) {
    const list = el("dl", "booking-facts");
    rows
      .filter((row) => row[1])
      .forEach((row) => {
        list.append(el("dt", null, row[0]), el("dd", null, row[1]));
      });
    return list;
  }

  // The main details of a request, for any page
  function detailRows(data) {
    const k = data.kind;
    return [
      [
        k === "service" ? "Service" : k === "food" ? "Booking" : "Event",
        data.event_type,
      ],
      [
        k === "food" ? "Date needed" : "Date",
        niceDate(data.event_date, true) ||
          (k === "catering" ? "Not decided yet" : ""),
      ],
      [k === "food" ? "Time needed" : "Start time", niceTime(data.event_time)],
      ["Guests", data.guest_count ? String(data.guest_count) : ""],
      ["Service style", data.service_style],
      [
        k === "food" ? "Delivery or pickup" : "",
        data.delivery_method === "delivery"
          ? "Delivery"
          : data.delivery_method === "pickup"
            ? "Pickup at A1 Kitchen"
            : "",
      ],
      [
        data.delivery_method === "delivery" ? "Delivery address" : "Place",
        data.location,
      ],
      ["Budget", data.budget],
    ];
  }

  function itemsBlock(items) {
    const list = el("ul", "booking-items");
    (items || []).forEach((item) => {
      const row = el("li");
      row.appendChild(el("span", null, itemText(item)));
      if (item.menu_item_id) {
        row.appendChild(el("span", "booking-tag", "Menu"));
      }
      list.appendChild(row);
    });
    return list;
  }

  return {
    KINDS: KINDS,
    EVENT_TYPES: EVENT_TYPES,
    SERVICES: SERVICES,
    STYLES: STYLES,
    PAY_METHODS: PAY_METHODS,
    kind: kind,
    status: status,
    money: money,
    niceDate: niceDate,
    niceTime: niceTime,
    itemText: itemText,
    todayText: todayText,
    statusLink: statusLink,
    formLink: formLink,
    receiptLink: receiptLink,
    waNumber: waNumber,
    whatsappTo: whatsappTo,
    whatsappA1: whatsappA1,
    callRpc: callRpc,
    friendly: friendly,
    el: el,
    factList: factList,
    detailRows: detailRows,
    itemsBlock: itemsBlock,
  };
})();
