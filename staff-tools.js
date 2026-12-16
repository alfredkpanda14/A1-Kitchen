/*
  A1 KITCHEN: STAFF TOOLS PANEL
  -----------------------------
  Shows the tools each staff member may use as big tiles, with small
  counters (payments to check, guests waiting...) and, for people who may
  see reports, an "at a glance" row. It runs by itself and cannot clash
  with the dashboard scripts.
*/
(function () {
  const grid = document.getElementById("tool-grid");
  const glance = document.getElementById("glance-grid");
  if (!grid || typeof supabaseClient === "undefined" || !supabaseClient) {
    return;
  }

  let permissions = [];

  const TOOLS = [
    {
      id: "orders",
      href: "chef-dashboard.html",
      icon: "🧾",
      title: "Orders and Requests",
      text: "Food orders, payments, catering requests and problems.",
      needs: [],
    },
    {
      id: "bookings",
      href: "requests-manager.html",
      icon: "📋",
      title: "Catering and Bookings",
      text: "Catering, service and food bookings: agree prices, take deposits and give receipts.",
      needs: ["catering.view"],
    },
    {
      id: "messages",
      href: "messages-manager.html",
      icon: "🗓️",
      title: "Messages and Important Days",
      text: "Happy New Month and Blessed Week messages, pictures to share, and the important days marked on the home page calendar.",
      needs: ["messages.manage"],
    },
    {
      id: "events",
      href: "events-manager.html",
      icon: "🎟️",
      title: "Events and Payments",
      text: "Family Outing, prices, ticket payments and registrations.",
      needs: ["events.view"],
    },
    {
      id: "flyers",
      href: "flyers-manager.html",
      icon: "🖨️",
      title: "Event Flyers",
      text: "Print flyers for upcoming events. Empty details show Coming soon until they are entered.",
      needs: ["events.view"],
    },
    {
      id: "catering",
      href: "catering-manager.html",
      icon: "🍽️",
      title: "Catering Events",
      text: "Guest QR registration, approvals and meal tickets.",
      needs: ["cevents.approve", "cevents.manage"],
    },
    {
      id: "passes",
      href: "passes-manager.html",
      icon: "🎫",
      title: "Feast Coupons",
      text: "Paid and guest coupons for free food, drink and water. Print and track them.",
      needs: ["passes.manage"],
    },
    {
      id: "gatetickets",
      href: "gate-tickets.html",
      icon: "🚪",
      title: "Gate Tickets and Discount",
      text: "Sell tickets to walk-in visitors and set the online discount.",
      needs: ["gatetickets.manage"],
    },
    {
      id: "competitions",
      href: "competitions-manager.html",
      icon: "🏆",
      title: "Competitions",
      text: "Eating and cooking competitions: verify participants, results and certificates.",
      needs: ["competitions.manage", "competitions.admin"],
    },
    {
      id: "certificates",
      href: "certificates-manager.html",
      icon: "🎓",
      title: "Certificates",
      text: "Create, preview, issue, revoke and replace certificates. Signature settings.",
      needs: ["certificates.manage"],
    },
    {
      id: "gifts",
      href: "appreciation-manager.html",
      icon: "🎁",
      title: "Customer Gifts",
      text: "Appreciation certificates for New Year, Ramadan, birthdays, weddings and events: send forms, issue and share.",
      needs: ["certificates.manage"],
    },
    {
      id: "gate",
      href: "gate.html",
      icon: "📱",
      title: "Gate and Serving Scanner",
      text: "Scan event tickets and food tickets.",
      needs: ["events.view", "cevents.serve"],
    },
    {
      id: "menu",
      href: "menu-manager.html",
      icon: "📖",
      title: "Menu Manager",
      text: "Foods, prices, photos and availability.",
      needs: ["menu.manage"],
    },
    {
      id: "specials",
      href: "specials-manager.html",
      icon: "⭐",
      title: "Today's Specials",
      text: "Choose the foods shown as specials on the home page.",
      needs: ["menu.manage"],
    },
    {
      id: "promotions",
      href: "promotions-manager.html",
      icon: "🎉",
      title: "Promotions and Discounts",
      text: "Food discounts, promo codes and delivery offers.",
      needs: ["promotions.manage"],
    },
    {
      id: "loyalty",
      href: "loyalty-manager.html",
      icon: "⭐",
      title: "Loyalty Points",
      text: "Switch points on, look up a customer, add or remove points.",
      needs: ["loyalty.manage"],
    },
    {
      id: "vouchers",
      href: "vouchers-manager.html",
      icon: "🎁",
      title: "Gift Vouchers",
      text: "Make, print and share gift vouchers, and see what is left.",
      needs: ["vouchers.manage"],
    },
    {
      id: "birthdays",
      href: "birthday-greetings-manager.html",
      icon: "🎂",
      title: "Birthday Greetings",
      text: "Send birthday greetings on WhatsApp to people who agreed to receive them.",
      needs: ["birthdays.manage"],
    },
    {
      id: "polls",
      href: "food-polls-manager.html",
      icon: "🗳️",
      title: "Food Polls",
      text: "Ask customers which food they want next, and see the results.",
      needs: ["polls.manage"],
    },
    {
      id: "surveys",
      href: "survey-manager.html",
      icon: "📝",
      title: "Surveys",
      text: "Ask customers short questions and read their answers.",
      needs: ["surveys.manage"],
    },
    {
      id: "referrals",
      href: "referrals-manager.html",
      icon: "🤝",
      title: "Refer a Friend",
      text: "Referral codes, friends who have ordered, and rewards given.",
      needs: ["referrals.manage"],
    },
    {
      id: "announcements",
      href: "announcements-manager.html",
      icon: "📢",
      title: "Announcements",
      text: "Short news for the home page, with dates and an optional link.",
      needs: ["announcements.manage"],
    },
    {
      id: "delivery",
      href: "delivery-areas.html",
      icon: "🛵",
      title: "Delivery Areas and Fees",
      text: "The areas you deliver to and the fee for each one.",
      needs: ["delivery.manage"],
    },
    {
      id: "ratings",
      href: "ratings-manager.html",
      icon: "⭐",
      title: "Customer Ratings",
      text: "Star ratings after delivery. Approve the ones shown on the home page.",
      needs: ["ratings.manage"],
    },
    {
      id: "feedback",
      href: "feedback-manager.html",
      icon: "💬",
      title: "Customer Feedback",
      text: "Send feedback links after a program. Read, listen and approve testimonies.",
      needs: ["feedback.manage"],
    },
    {
      id: "reports",
      href: "reports.html",
      icon: "📊",
      title: "Sales Report",
      text: "Sales, best-selling dishes and busiest days. Download as a PDF.",
      needs: ["reports.view"],
    },
    {
      id: "attendees",
      href: "attendee-lists.html",
      icon: "📋",
      title: "Attendee Lists",
      text: "Download everyone registered for an event, as a spreadsheet.",
      needs: ["events.view"],
    },
    {
      id: "help",
      href: "help-desk.html",
      icon: "🛟",
      title: "Customer Help Desk",
      text: "Resend a lost ticket link, or give a catering guest a new PIN safely.",
      needs: ["help.tools"],
    },
    {
      id: "gallery",
      href: "gallery-manager.html",
      icon: "🖼️",
      title: "Gallery Manager",
      text: "Photos, videos, testimonies and About page pictures.",
      needs: ["gallery.manage"],
    },
    {
      id: "guide",
      href: "staff-guide.html",
      icon: "📘",
      title: "How to Use A1 Kitchen",
      text: "Videos, pictures, voice notes and steps that show you how to do your work on the website.",
      needs: [],
    },
    {
      id: "guides",
      href: "guides-manager.html",
      icon: "🎓",
      title: "Staff Guide Manager",
      text: "Add videos, pictures, text and voice notes that teach each staff role.",
      needs: ["guides.manage"],
    },
    {
      id: "signin",
      href: "my-sign-in.html",
      icon: "👆",
      title: "My Sign-in",
      text: "Sign in with your fingerprint, face or phone PIN instead of typing your password.",
      needs: [],
    },
    {
      id: "developer",
      href: "master-dashboard.html",
      icon: "🛠️",
      title: "Developer Dashboard",
      text: "Staff access, business overview and activity log.",
      needs: ["staff.manage"],
    },
  ];

  function can(permission) {
    return permissions.includes(permission);
  }

  function allowed(tool) {
    return (
      tool.needs.length === 0 ||
      tool.needs.some((permission) => can(permission))
    );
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

  function money(value) {
    return "NLe " + Number(value || 0);
  }

  async function rpc(name, params) {
    const { data, error } = await supabaseClient.rpc(name, params || {});
    if (error) {
      throw new Error(error.message || "Request failed");
    }
    return data;
  }

  /* ---------- Tiles ---------- */

  const counters = {};

  function drawTiles() {
    grid.textContent = "";
    const page = window.location.pathname.split("/").pop() || "index.html";
    TOOLS.filter(allowed).forEach((tool) => {
      const tile = el("a", "tool-tile");
      tile.href = tool.href;
      if (page === tool.href) {
        tile.classList.add("is-current");
        tile.setAttribute("aria-current", "page");
      }
      tile.appendChild(el("span", "tool-icon", tool.icon));
      const body = el("span", "tool-body");
      body.appendChild(el("strong", null, tool.title));
      body.appendChild(el("span", null, tool.text));
      tile.appendChild(body);
      const count = el("span", "tool-count");
      count.hidden = true;
      tile.appendChild(count);
      counters[tool.id] = count;
      grid.appendChild(tile);
    });
  }

  function setCount(id, number, label) {
    const node = counters[id];
    if (!node) {
      return;
    }
    if (number > 0) {
      node.textContent = number + " " + label;
      node.hidden = false;
    } else {
      node.hidden = true;
    }
  }

  /* ---------- At a glance ---------- */

  function glanceCard(label, value, alert, note) {
    const card = el("div", "glance-card" + (alert ? " is-alert" : ""));
    card.appendChild(el("strong", null, String(value)));
    card.appendChild(el("span", null, label));
    if (note) {
      card.title = note;
      card.appendChild(el("small", "glance-note", note));
    }
    return card;
  }

  /* People using A1 Kitchen: one phone number = one person, plus staff */
  function drawUsers(users) {
    if (!glance || !users) {
      return;
    }
    const by = users.by_source || {};
    const parts = [
      ["orders", "ordered food"],
      ["events", "events"],
      ["catering", "catering"],
      ["competitions", "competitions"],
    ]
      .filter(([key]) => Number(by[key]) > 0)
      .map(([key, name]) => by[key] + " " + name);
    glance.appendChild(
      glanceCard(
        "Users (customers + staff)",
        Number(users.total).toLocaleString("en-GB"),
        false,
        Number(users.customers) +
          " customers and " +
          Number(users.staff) +
          " staff",
      ),
    );
    glance.appendChild(
      glanceCard(
        "New customers this month",
        Number(users.new_this_month).toLocaleString("en-GB"),
        false,
        parts.length > 0 ? parts.join(" · ") : null,
      ),
    );
  }

  function drawGlance(summary) {
    if (!glance) {
      return;
    }
    glance.textContent = "";
    glance.appendChild(glanceCard("Orders today", summary.orders_today, false));
    glance.appendChild(
      glanceCard(
        "Waiting for a price",
        summary.needs_price,
        summary.needs_price > 0,
      ),
    );
    glance.appendChild(
      glanceCard(
        "Payments to check",
        summary.payments_to_check,
        summary.payments_to_check > 0,
      ),
    );
    glance.appendChild(
      glanceCard("Orders in progress", summary.in_progress, false),
    );
    glance.appendChild(
      glanceCard("Paid today", money(summary.paid_today), false),
    );
    glance.hidden = false;
    const heading = document.getElementById("glance-heading");
    if (heading) {
      heading.hidden = false;
    }
  }

  /* ---------- Loading ---------- */

  async function refreshCounts() {
    if (can("staff.manage")) {
      try {
        const waiting = await rpc("staff_password_requests_list");
        setCount("developer", (waiting || []).length, "need password help");
      } catch (error) {
        /* needs the Step 147 SQL */
      }
    }
    if (can("reports.view")) {
      try {
        const summary = await rpc("staff_dashboard_summary");
        drawGlance(summary);
        try {
          drawUsers(await rpc("staff_user_count"));
        } catch (userError) {
          /* the user count needs the Step 121 SQL */
        }
        setCount(
          "orders",
          Number(summary.needs_price) + Number(summary.payments_to_check),
          "to do",
        );
      } catch (error) {
        /* not everyone can see reports */
      }
    }
    if (can("event_payments.verify")) {
      try {
        const result = await rpc("staff_get_event_payments", {
          p_status: "Pending",
        });
        setCount("events", Number(result.pending_count), "to check");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("passes.manage")) {
      try {
        const count = await rpc("staff_unprinted_pass_count");
        setCount("passes", Number(count), "to print");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("competitions.manage") || can("competitions.admin")) {
      try {
        const waitingEntries = await rpc("staff_competition_pending_count");
        setCount("competitions", Number(waitingEntries), "waiting");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("certificates.manage")) {
      try {
        const drafts = await rpc("staff_cert_list", {
          p_status: "Draft",
          p_limit: 1,
        });
        setCount("certificates", Number(drafts.total), "draft");
      } catch (error) {
        /* ignore */
      }
      try {
        const now = new Date();
        const giftYear =
          now.getMonth() <= 1 ? now.getFullYear() - 1 : now.getFullYear();
        const gifts = await rpc("staff_appr_list", { p_year: giftYear });
        const ready = ((gifts && gifts.items) || []).filter(
          (item) => item.status === "Submitted" && !item.certificate_number,
        ).length;
        setCount("gifts", ready, "to check");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("ratings.manage")) {
      try {
        const ratings = await rpc("staff_list_ratings", {
          p_status: "Pending",
        });
        setCount(
          "ratings",
          Number(ratings.pending),
          Number(ratings.low_pending) > 0
            ? "new (" + ratings.low_pending + " low)"
            : "new",
        );
      } catch (error) {
        /* ignore */
      }
    }
    if (can("feedback.manage")) {
      try {
        const newFeedback = await rpc("staff_feedback_pending_count");
        setCount("feedback", Number(newFeedback), "new");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("catering.view")) {
      try {
        const newBookings = await rpc("staff_booking_pending_count");
        setCount("bookings", Number(newBookings), "new");
      } catch (error) {
        /* ignore */
      }
    }
    if (can("cevents.approve") || can("cevents.manage")) {
      try {
        const waiting = await rpc("staff_get_catering_pending");
        setCount("catering", (waiting || []).length, "waiting");
      } catch (error) {
        /* ignore */
      }
    }
  }

  async function start() {
    const { data } = await supabaseClient.auth.getSession();
    if (!data || !data.session) {
      return;
    }
    const { data: info, error } = await supabaseClient.rpc("my_staff_info");
    if (error || !info) {
      return;
    }
    permissions = info.permissions || [];
    drawTiles();
    await refreshCounts();
    setInterval(() => {
      if (!document.hidden) {
        refreshCounts();
      }
    }, 30000);
  }

  start();
})();
