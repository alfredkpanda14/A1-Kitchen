/*
  A1 KITCHEN: CALENDAR, CLOCK AND MESSAGES
  - A wall calendar and a wall clock (Freetown time) for the home page
  - A "Happy New Month" message for the first 7 days of each month,
    then a "Blessed Week" message from each Monday
  - A picture of the message (1080 x 1350) that staff can download and share
  Staff can change the wording of any month or week on the Messages page.
*/
const A1Seasons = (function () {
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
  const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const DAYS_LONG = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const SIGN_OFF = "From Chef A1 and the A1 Kitchen family";
  const NEW_MONTH_DAYS = 7;

  // Used only when the important days cannot be loaded (for example, no internet).
  // The real list is kept by staff on the Messages page, and A1 events come
  // from the Events page.
  const HOLIDAYS = {
    "01-01": "New Year's Day",
    "02-14": "Valentine's Day",
    "04-27": "Independence Day",
    "12-25": "Christmas Day",
    "12-31": "New Year's Eve",
  };

  // Important days loaded from A1 Kitchen: { "2026-12-27": [{ label, kind }] }
  let loadedDays = null;

  const MONTH_WORDS = [
    "Welcome to January! A brand new year and a brand new month. May it bring you good health, new beginnings and many happy meals with the people you love.",
    "Welcome to February, the month of love. May your home be full of warmth, kindness and delicious moments shared together.",
    "Welcome to March! May this month bring you fresh strength, steady progress and plenty of reasons to smile.",
    "Welcome to April! As Sierra Leone celebrates Independence, may this month bring you peace, freedom and joy in all you do.",
    "Welcome to May! May this month be full of blessings, good news and good food around your table.",
    "Welcome to June, the middle of the year! May the second half be even better than the first. Keep going, you are doing well.",
    "Welcome to July! May this month refresh your body and spirit, and may every day bring something to be thankful for.",
    "Welcome to August! May this month bring rest, family time and sweet memories that last.",
    "Welcome to September! May this new season bring open doors, wisdom and success in every step you take.",
    "Welcome to October! May your hard work bear good fruit, and may your days be filled with peace and plenty.",
    "Welcome to November, a month of thanks. We are grateful for you, and we wish you a month full of blessings.",
    "Welcome to December, the month of joy and celebration! May you finish the year strong and celebrate with love, laughter and good food.",
  ];

  const WEEK_WORDS = [
    "A new week is a new chance. May this week bring you peace, strength and good things in every way.",
    "May your week be filled with blessings, good health and moments that make you smile.",
    "Start the week with a grateful heart. May every day bring you something good, and something delicious!",
    "May this week open new doors for you and your family, and may all your plans succeed.",
    "Be strong and keep going. May this week reward your hard work with joy and peace.",
    "May love, kindness and good company fill your week, from Monday to Sunday.",
    "New week, new blessings. May you find rest for your body and peace for your mind.",
    "May this week bring you good news, safe journeys and happy tables shared with the people you love.",
  ];
  // Saturday and Sunday on the home page: the weekend message (changes every weekend)
  const WEEKEND_WORDS = [
    "Happy weekend! Rest well, share a good meal with family and friends, and give thanks for the week.",
    "Enjoy your weekend! May this time bring you rest, laughter and happy tables with the people you love.",
    "It is the weekend! May your days off be peaceful, and may your home be filled with good food and kindness.",
    "Blessed weekend to you and your family. Take time to rest, pray, and enjoy the company of those you love.",
    "Have a wonderful weekend! Thank you for choosing A1 Kitchen. May your weekend be full of joy and good things.",
    "Happy weekend from all of us at A1 Kitchen. May you find rest for your body and peace for your mind.",
  ];
  // Tuesday to Sunday on the home page: a greeting for the day.
  // Two choices for each day, so the words change from week to week.
  const DAY_WORDS = {
    2: [
      "Happy Tuesday! Keep going strong. May today bring you good news and a reason to smile.",
      "It is Tuesday! May your hard work today be rewarded, and may your plate be full of good things.",
    ],
    3: [
      "Happy Wednesday! You are halfway through the week. Keep your head up and your heart full.",
      "Midweek blessings to you! May today be calm, productive and delicious.",
    ],
    4: [
      "Happy Thursday! The weekend is close. May today open new doors for you and your family.",
      "It is Thursday! Stay strong and keep smiling. Good things are on their way to you.",
    ],
    5: [
      "Happy Friday! Well done for a great week. Treat yourself to something good. You deserve it!",
      "It is Friday! May you end the week with joy, rest and a happy table with the people you love.",
    ],
    6: [
      "Happy Saturday! Enjoy your weekend, rest well and share a good meal with family and friends.",
      "It is Saturday! A day for family, fun and good food. Have a wonderful weekend.",
    ],
    0: [
      "Happy Sunday! May today bring you peace, rest and blessings for the week ahead.",
      "Blessed Sunday to you and your family. Rest, give thanks and enjoy a good meal together.",
    ],
  };
  /* ---------- Dates (Freetown time is the same as GMT) ---------- */

  function today() {
    const now = new Date();
    return {
      y: now.getUTCFullYear(),
      m: now.getUTCMonth(),
      d: now.getUTCDate(),
      dow: now.getUTCDay(),
    };
  }

  function makeDay(y, m, d) {
    const date = new Date(Date.UTC(y, m, d));
    return {
      y: date.getUTCFullYear(),
      m: date.getUTCMonth(),
      d: date.getUTCDate(),
      dow: date.getUTCDay(),
    };
  }

  function fromText(text) {
    const parts = String(text || "")
      .slice(0, 10)
      .split("-")
      .map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
      return today();
    }
    return makeDay(parts[0], parts[1] - 1, parts[2]);
  }

  function toText(day) {
    return (
      day.y +
      "-" +
      String(day.m + 1).padStart(2, "0") +
      "-" +
      String(day.d).padStart(2, "0")
    );
  }

  function mondayOf(day) {
    const back = (day.dow + 6) % 7;
    return makeDay(day.y, day.m, day.d - back);
  }

  // The Saturday that starts the weekend a day belongs to (Saturday and Sunday)
  function weekendOf(day) {
    const back = (day.dow + 1) % 7;
    return makeDay(day.y, day.m, day.d - back);
  }

  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  }

  function weekNumber(monday) {
    const start = Date.UTC(monday.y, 0, 1);
    const here = Date.UTC(monday.y, monday.m, monday.d);
    return Math.floor((here - start) / (7 * 86400000));
  }

  // Give the calendar the important days (from get_calendar_days)
  function setDays(list) {
    loadedDays = {};
    (Array.isArray(list) ? list : []).forEach((item) => {
      const key = String((item && item.day) || "").slice(0, 10);
      const label = String((item && item.label) || "").trim();
      if (!key || !label) {
        return;
      }
      loadedDays[key] = loadedDays[key] || [];
      loadedDays[key].push({
        label: label,
        kind: item.kind === "event" ? "event" : "a1",
      });
    });
  }

  // The important things on one day: [{ label, kind }]
  function specialsOn(day) {
    if (loadedDays) {
      return loadedDays[toText(day)] || [];
    }
    const label =
      HOLIDAYS[
        String(day.m + 1).padStart(2, "0") +
          "-" +
          String(day.d).padStart(2, "0")
      ];
    return label ? [{ label: label, kind: "a1" }] : [];
  }

  function specialOf(day) {
    return specialsOn(day)
      .map((item) => item.label)
      .join(" and ");
  }

  // Load the important days of one month from A1 Kitchen.
  // Returns true when they were loaded.
  async function loadMonthDays(day) {
    return loadDays(
      makeDay(day.y, day.m, 1),
      makeDay(day.y, day.m, daysInMonth(day.y, day.m)),
    );
  }

  // Load the important days between two days (at most about two months)
  async function loadDays(fromDay, toDay) {
    if (typeof SUPABASE_URL === "undefined") {
      return false;
    }
    try {
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/rpc/get_calendar_days",
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            p_from: toText(fromDay),
            p_to: toText(toDay),
          }),
        },
      );
      if (!response.ok) {
        return false;
      }
      setDays(await response.json());
      return true;
    } catch (error) {
      return false;
    }
  }

  /* ---------- The message ---------- */

  // kind: "month" or "week". day: any day in that month or week.
  // daily: true on the home page, so Tuesday to Sunday get their own greeting.
  function message(kind, day, custom, daily) {
    if (kind === "month") {
      const first = makeDay(day.y, day.m, 1);
      return {
        kind: "month",
        start: first,
        kicker: "New month message",
        title: (custom && custom.title) || "Happy New Month!",
        period: MONTHS[first.m] + " " + first.y,
        body: (custom && custom.body) || MONTH_WORDS[first.m],
        signOff: SIGN_OFF,
        custom: Boolean(custom),
      };
    }
    if (kind === "weekend") {
      const saturday = weekendOf(day);
      const sundayDay = makeDay(saturday.y, saturday.m, saturday.d + 1);
      return {
        kind: "weekend",
        start: saturday,
        kicker: "Weekend message",
        title: (custom && custom.title) || "Have a Blessed Weekend!",
        period:
          "Saturday " +
          saturday.d +
          " " +
          MONTHS[saturday.m] +
          " and Sunday " +
          sundayDay.d +
          " " +
          MONTHS[sundayDay.m] +
          " " +
          sundayDay.y,
        body:
          (custom && custom.body) ||
          WEEKEND_WORDS[weekNumber(saturday) % WEEKEND_WORDS.length],
        signOff: SIGN_OFF,
        custom: Boolean(custom),
      };
    }
    const monday = mondayOf(day);
    const sunday = makeDay(monday.y, monday.m, monday.d + 6);
    if (daily && day.dow !== 1) {
      const dayName = DAYS_LONG[day.dow];
      const words = DAY_WORDS[day.dow];
      return {
        kind: "week",
        daily: true,
        start: monday,
        kicker: custom ? "This week's message" : dayName + " message",
        title: (custom && custom.title) || "Happy " + dayName + "!",
        period: dayName + ", " + day.d + " " + MONTHS[day.m] + " " + day.y,
        body:
          (custom && custom.body) || words[weekNumber(monday) % words.length],
        signOff: SIGN_OFF,
        custom: Boolean(custom),
      };
    }
    return {
      kind: "week",
      start: monday,
      kicker: "Monday message",
      title: (custom && custom.title) || "Have a Blessed Week!",
      period:
        "Week of " +
        monday.d +
        " " +
        MONTHS[monday.m] +
        (monday.m !== sunday.m
          ? " to " + sunday.d + " " + MONTHS[sunday.m]
          : "") +
        " " +
        sunday.y,
      body:
        (custom && custom.body) ||
        WEEK_WORDS[weekNumber(monday) % WEEK_WORDS.length],
      signOff: SIGN_OFF,
      custom: Boolean(custom),
    };
  }

  // Which message the home page shows today
  function kindFor(day) {
    if (day.d <= NEW_MONTH_DAYS) {
      return "month";
    }
    if (day.dow === 6 || day.dow === 0) {
      return "weekend";
    }
    return "week";
  }

  /* ---------- Small helpers ---------- */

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

  const SVG = "http://www.w3.org/2000/svg";

  function svg(tag, attrs) {
    const node = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach((key) => {
      node.setAttribute(key, attrs[key]);
    });
    return node;
  }

  /* ---------- The wall calendar ---------- */

  function calendar(box, day) {
    const now = today();
    box.textContent = "";
    const rings = el("div", "wall-cal-rings");
    rings.setAttribute("aria-hidden", "true");
    rings.append(el("span"), el("span"));
    const head = el("div", "wall-cal-head");
    head.append(
      el("span", "wall-cal-month", MONTHS[day.m]),
      el("span", "wall-cal-year", String(day.y)),
    );
    const grid = el("table", "wall-cal-grid");
    const caption = el(
      "caption",
      "visually-hidden",
      MONTHS[day.m] + " " + day.y,
    );
    grid.appendChild(caption);
    const thead = el("thead");
    const headRow = el("tr");
    DAYS_SHORT.forEach((name, index) => {
      const th = el("th", index === 6 ? "is-sunday" : "", name.charAt(0));
      th.scope = "col";
      th.setAttribute("abbr", name);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    const body = el("tbody");
    const first = makeDay(day.y, day.m, 1);
    const blanks = (first.dow + 6) % 7;
    const total = daysInMonth(day.y, day.m);
    let row = el("tr");
    for (let i = 0; i < blanks; i += 1) {
      row.appendChild(el("td", "is-empty"));
    }
    const notes = [];
    for (let d = 1; d <= total; d += 1) {
      const thisDay = makeDay(day.y, day.m, d);
      const cell = el("td");
      const classes = [];
      if (thisDay.dow === 0) {
        classes.push("is-sunday");
      }
      const special = specialOf(thisDay);
      if (special) {
        classes.push("is-special");
        specialsOn(thisDay).forEach((item) => {
          notes.push({
            text: d + " " + MONTHS[day.m].slice(0, 3) + ": " + item.label,
            kind: item.kind,
          });
        });
      }
      const isToday = now.y === day.y && now.m === day.m && now.d === d;
      if (isToday) {
        classes.push("is-today");
      }
      cell.className = classes.join(" ");
      const number = el("span", null, String(d));
      cell.appendChild(number);
      if (isToday) {
        cell.setAttribute("aria-current", "date");
        cell.appendChild(el("span", "visually-hidden", " (today)"));
      }
      if (special) {
        cell.title = special;
      }
      row.appendChild(cell);
      if (row.children.length === 7) {
        body.appendChild(row);
        row = el("tr");
      }
    }
    if (row.children.length) {
      while (row.children.length < 7) {
        row.appendChild(el("td", "is-empty"));
      }
      body.appendChild(row);
    }
    grid.append(thead, body);
    // The A1 Kitchen logo, faint behind the dates
    const page = el("div", "wall-cal-body");
    const mark = el("img", "wall-cal-watermark");
    mark.src = "images/logo-mark.png";
    mark.alt = "";
    mark.setAttribute("aria-hidden", "true");
    mark.decoding = "async";
    page.append(mark, grid);
    const foot = el("div", "wall-cal-foot");
    foot.appendChild(
      el(
        "p",
        "wall-cal-today",
        DAYS_LONG[now.dow] + ", " + now.d + " " + MONTHS[now.m] + " " + now.y,
      ),
    );
    notes.forEach((item) => {
      const line = el("p", "wall-cal-note", "★ ");
      if (item.kind === "event") {
        const link = el("a", null, item.text);
        link.href = "events.html";
        line.appendChild(link);
      } else {
        line.appendChild(document.createTextNode(item.text));
      }
      foot.appendChild(line);
    });
    box.append(rings, head, page, foot);
  }

  /* ---------- The wall clock ---------- */

  function clock(box) {
    box.textContent = "";
    const face = svg("svg", {
      viewBox: "0 0 240 240",
      role: "img",
      "aria-label": "Clock showing the time in Freetown",
    });
    const defs = svg("defs");
    const rim = svg("linearGradient", {
      id: "a1-rim",
      x1: "0",
      y1: "0",
      x2: "1",
      y2: "1",
    });
    [
      ["0", "#f6d77a"],
      ["0.45", "#d9a121"],
      ["1", "#8a6a12"],
    ].forEach(([offset, color]) => {
      rim.appendChild(svg("stop", { offset: offset, "stop-color": color }));
    });
    const dial = svg("radialGradient", {
      id: "a1-dial",
      cx: "0.5",
      cy: "0.42",
      r: "0.6",
    });
    [
      ["0", "#1c4a80"],
      ["1", "#0c2340"],
    ].forEach(([offset, color]) => {
      dial.appendChild(svg("stop", { offset: offset, "stop-color": color }));
    });
    defs.append(rim, dial);
    face.appendChild(defs);
    face.appendChild(
      svg("circle", { cx: 120, cy: 120, r: 116, fill: "url(#a1-rim)" }),
    );
    face.appendChild(
      svg("circle", { cx: 120, cy: 120, r: 104, fill: "url(#a1-dial)" }),
    );
    face.appendChild(
      svg("circle", {
        cx: 120,
        cy: 120,
        r: 98,
        fill: "none",
        stroke: "#d9a121",
        "stroke-width": 0.8,
        opacity: 0.7,
      }),
    );
    for (let i = 0; i < 60; i += 1) {
      const big = i % 5 === 0;
      face.appendChild(
        svg("line", {
          x1: 120,
          y1: big ? 26 : 24,
          x2: 120,
          y2: big ? 38 : 30,
          stroke: big ? "#f6d77a" : "#9fb3cc",
          "stroke-width": big ? 3 : 1.2,
          "stroke-linecap": "round",
          transform: "rotate(" + i * 6 + " 120 120)",
        }),
      );
    }
    [
      ["12", 120, 58],
      ["3", 186, 128],
      ["6", 120, 196],
      ["9", 54, 128],
    ].forEach(([text, x, y]) => {
      const label = svg("text", {
        x: x,
        y: y,
        "text-anchor": "middle",
        fill: "#ffffff",
        "font-family": "Georgia, 'Times New Roman', serif",
        "font-size": 22,
        "font-weight": 700,
      });
      label.textContent = text;
      face.appendChild(label);
    });
    const brand = svg("text", {
      x: 120,
      y: 92,
      "text-anchor": "middle",
      fill: "#f6d77a",
      "font-family": "Arial, sans-serif",
      "font-size": 11,
      "font-weight": 700,
      "letter-spacing": 2,
    });
    brand.textContent = "A1 KITCHEN";
    const place = svg("text", {
      x: 120,
      y: 162,
      "text-anchor": "middle",
      fill: "#c9d7e8",
      "font-family": "Arial, sans-serif",
      "font-size": 8,
      "letter-spacing": 1.5,
    });
    place.textContent = "FREETOWN";
    face.append(brand, place);

    const hour = svg("line", {
      x1: 120,
      y1: 132,
      x2: 120,
      y2: 70,
      stroke: "#ffffff",
      "stroke-width": 6,
      "stroke-linecap": "round",
    });
    const minute = svg("line", {
      x1: 120,
      y1: 136,
      x2: 120,
      y2: 44,
      stroke: "#ffffff",
      "stroke-width": 4,
      "stroke-linecap": "round",
    });
    const second = svg("g");
    second.append(
      svg("line", {
        x1: 120,
        y1: 142,
        x2: 120,
        y2: 36,
        stroke: "#f2a900",
        "stroke-width": 1.6,
        "stroke-linecap": "round",
      }),
      svg("circle", { cx: 120, cy: 142, r: 4, fill: "#f2a900" }),
    );
    face.append(hour, minute, second);
    face.appendChild(
      svg("circle", { cx: 120, cy: 120, r: 7, fill: "#f2a900" }),
    );
    face.appendChild(
      svg("circle", { cx: 120, cy: 120, r: 3, fill: "#0c2340" }),
    );

    const digital = el("p", "wall-clock-time");
    digital.setAttribute("aria-live", "off");
    box.append(face, digital);

    function tick() {
      const now = new Date();
      const h = now.getUTCHours();
      const m = now.getUTCMinutes();
      const s = now.getUTCSeconds();
      hour.setAttribute(
        "transform",
        "rotate(" + ((h % 12) * 30 + m * 0.5) + " 120 120)",
      );
      minute.setAttribute(
        "transform",
        "rotate(" + (m * 6 + s * 0.1) + " 120 120)",
      );
      second.setAttribute("transform", "rotate(" + s * 6 + " 120 120)");
      const shown = ((h + 11) % 12) + 1;
      digital.textContent =
        shown +
        ":" +
        String(m).padStart(2, "0") +
        " " +
        (h < 12 ? "am" : "pm") +
        " in Freetown";
    }
    tick();
    return setInterval(tick, 1000);
  }

  /* ---------- The message card on a web page ---------- */

  function card(box, info) {
    box.textContent = "";
    box.classList.toggle("is-month", info.kind === "month");
    box.classList.toggle("is-week", info.kind === "week");
    const deco = el(
      "span",
      "wall-message-deco",
      info.kind === "month" ? "🎉" : info.daily ? "☀️" : "🌿",
    );
    deco.setAttribute("aria-hidden", "true");
    const logo = el("img", "wall-message-logo");
    logo.src = "images/logo-mark.png";
    logo.alt = "A1 Kitchen";
    logo.width = 72;
    logo.height = 72;
    logo.decoding = "async";
    box.append(
      deco,
      logo,
      el("p", "wall-message-kicker", info.kicker),
      el("h3", "wall-message-title", info.title),
      el("p", "wall-message-period", info.period),
      el("p", "wall-message-body", info.body),
      el("p", "wall-message-sign", info.signOff),
    );
  }

  /* ---------- The picture to download ---------- */

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "")
      .split(/\s+/)
      .filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      const test = line ? line + " " + word : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) {
      lines.push(line);
    }
    return lines;
  }

  function star(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 === 0 ? r : r * 0.42;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      ctx.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadLogo() {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = "images/logo-wide.webp";
    });
  }

  function drawMonthGrid(ctx, info, x, y, w) {
    const day = info.start;
    const cell = w / 7;
    const rows = Math.ceil(
      (((makeDay(day.y, day.m, 1).dow + 6) % 7) + daysInMonth(day.y, day.m)) /
        7,
    );
    const h = 70 + rows * 54 + 20;
    ctx.save();
    roundRect(ctx, x, y, w, h, 26);
    ctx.fillStyle = "#fffaf0";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#d9a121";
    ctx.stroke();
    ctx.font = "700 26px Arial, sans-serif";
    ctx.textAlign = "center";
    DAYS_SHORT.forEach((name, index) => {
      ctx.fillStyle = index === 6 ? "#b91c1c" : "#0c2340";
      ctx.fillText(name.toUpperCase(), x + cell * index + cell / 2, y + 50);
    });
    ctx.strokeStyle = "#ecdcae";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 68);
    ctx.lineTo(x + w - 20, y + 68);
    ctx.stroke();
    const blanks = (makeDay(day.y, day.m, 1).dow + 6) % 7;
    for (let d = 1; d <= daysInMonth(day.y, day.m); d += 1) {
      const index = blanks + d - 1;
      const cx = x + cell * (index % 7) + cell / 2;
      const cy = y + 70 + Math.floor(index / 7) * 54 + 38;
      const thisDay = makeDay(day.y, day.m, d);
      if (d === 1) {
        ctx.fillStyle = "#f2a900";
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 24, 0, Math.PI * 2);
        ctx.fill();
      } else if (specialOf(thisDay)) {
        ctx.strokeStyle = "#d9a121";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy - 10, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = "700 28px Arial, sans-serif";
      ctx.fillStyle =
        d === 1 ? "#0c2340" : thisDay.dow === 0 ? "#b91c1c" : "#1f2937";
      ctx.fillText(String(d), cx, cy);
    }
    ctx.restore();
    return h;
  }

  function drawWeekStrip(ctx, info, x, y, w) {
    const gap = 12;
    const box = (w - gap * 6) / 7;
    ctx.save();
    ctx.textAlign = "center";
    for (let i = 0; i < 7; i += 1) {
      const day = makeDay(info.start.y, info.start.m, info.start.d + i);
      const bx = x + i * (box + gap);
      roundRect(ctx, bx, y, box, 150, 18);
      ctx.fillStyle = i === 0 ? "#f2a900" : "#fffaf0";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#d9a121";
      ctx.stroke();
      ctx.font = "700 24px Arial, sans-serif";
      ctx.fillStyle = i === 6 ? "#b91c1c" : "#0c2340";
      ctx.fillText(DAYS_SHORT[i].toUpperCase(), bx + box / 2, y + 42);
      ctx.font = "700 52px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = "#0c2340";
      ctx.fillText(String(day.d), bx + box / 2, y + 104);
      ctx.font = "600 20px Arial, sans-serif";
      ctx.fillStyle = "#4b5563";
      ctx.fillText(
        MONTHS[day.m].slice(0, 3).toUpperCase(),
        bx + box / 2,
        y + 134,
      );
      if (specialOf(day)) {
        star(ctx, bx + box - 18, y + 18, 10, i === 0 ? "#0c2340" : "#d9a121");
      }
    }
    ctx.restore();
    return 150;
  }

  // "★ 25 Dec Christmas Day  ★ 27 Dec Family Outing" for the picture
  function markedNames(info) {
    const days = [];
    if (info.kind === "month") {
      for (let d = 1; d <= daysInMonth(info.start.y, info.start.m); d += 1) {
        days.push(makeDay(info.start.y, info.start.m, d));
      }
    } else {
      for (let i = 0; i < 7; i += 1) {
        days.push(makeDay(info.start.y, info.start.m, info.start.d + i));
      }
    }
    const parts = [];
    days.forEach((day) => {
      specialsOn(day).forEach((item) => {
        parts.push(day.d + " " + MONTHS[day.m].slice(0, 3) + ": " + item.label);
      });
    });
    return parts.length ? "★ " + parts.join("   ★ ") : "";
  }

  async function picture(info, contact) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const logo = await loadLogo();

    // Background, frame and stars
    const back = ctx.createLinearGradient(0, 0, W, H);
    back.addColorStop(0, "#0c2340");
    back.addColorStop(0.55, "#12396b");
    back.addColorStop(1, "#0a1c33");
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#d9a121";
    ctx.lineWidth = 8;
    roundRect(ctx, 30, 30, W - 60, H - 60, 36);
    ctx.stroke();
    ctx.lineWidth = 2;
    roundRect(ctx, 46, 46, W - 92, H - 92, 28);
    ctx.stroke();
    [
      [110, 120, 14],
      [970, 130, 18],
      [940, 210, 9],
      [130, 220, 8],
      [100, 1180, 12],
      [985, 1170, 14],
    ].forEach(([x, y, r]) => star(ctx, x, y, r, "#f6d77a"));

    // Logo
    let y = 80;
    if (logo) {
      const lw = 460;
      const lh = (lw * logo.naturalHeight) / logo.naturalWidth;
      ctx.drawImage(logo, (W - lw) / 2, y, lw, lh);
      y += lh + 40;
    } else {
      ctx.font = "700 64px Arial, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText("A1 KITCHEN", W / 2, y + 60);
      y += 110;
    }

    // The words, the calendar and the message, placed in the middle
    // of the space between the logo and the footer
    function content(c, startY) {
      let y = startY;
      c.textAlign = "center";
      c.font = "700 26px Arial, sans-serif";
      c.fillStyle = "#f6d77a";
      c.fillText(info.kicker.toUpperCase().split("").join(" "), W / 2, y);
      y += 30;

      // Title
      c.font = "700 86px Georgia, 'Times New Roman', serif";
      const titleLines = wrapLines(c, info.title, W - 200);
      titleLines.forEach((line) => {
        y += 92;
        const gold = c.createLinearGradient(0, y - 70, 0, y + 10);
        gold.addColorStop(0, "#fff3c4");
        gold.addColorStop(0.5, "#f6d77a");
        gold.addColorStop(1, "#d9a121");
        c.fillStyle = gold;
        c.fillText(line, W / 2, y);
      });
      y += 56;
      c.font = "italic 600 38px Georgia, 'Times New Roman', serif";
      c.fillStyle = "#ffffff";
      c.fillText(info.period, W / 2, y);
      y += 40;

      // Calendar or the days of the week
      y +=
        info.kind === "month"
          ? drawMonthGrid(c, info, 150, y, W - 300)
          : drawWeekStrip(c, info, 110, y, W - 220);
      y += 60;

      // The names of the marked days (at most three lines)
      const marked = markedNames(info);
      if (marked) {
        c.font = "600 26px Arial, sans-serif";
        c.fillStyle = "#f6d77a";
        let named = wrapLines(c, marked, W - 220);
        if (named.length > 3) {
          named = [named[0], named[1], named[2].replace(/\s*\S*$/, "") + " …"];
        }
        y -= 6;
        named.forEach((line) => {
          c.fillText(line, W / 2, y);
          y += 36;
        });
        y += 14;
      }

      // The words
      let size = 40;
      let lines;
      do {
        c.font = "italic " + size + "px Georgia, 'Times New Roman', serif";
        lines = wrapLines(c, info.body, W - 220);
        size -= 2;
      } while (y + lines.length * (size + 16) > H - 250 && size > 26);
      c.fillStyle = "#ffffff";
      lines.forEach((line) => {
        y += size + 14;
        c.fillText(line, W / 2, y);
      });
      y += 64;
      c.font = "700 30px Arial, sans-serif";
      c.fillStyle = "#f6d77a";
      c.fillText("— " + info.signOff + " —", W / 2, Math.min(y, H - 190));
      return y;
    }
    const scratch = document.createElement("canvas");
    scratch.width = W;
    scratch.height = H;
    const used = content(scratch.getContext("2d"), y) - y;
    const room = H - 190 - y;
    content(ctx, y + Math.max(0, (room - used) / 2));

    // Footer
    ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
    ctx.fillRect(70, H - 150, W - 140, 2);
    ctx.font = "700 26px Arial, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(
      "Awan Kitchen and Catering Services (A1 Kitchen)",
      W / 2,
      H - 108,
    );
    ctx.font = "24px Arial, sans-serif";
    ctx.fillStyle = "#c9d7e8";
    ctx.fillText(contact || "a1-kitchen.netlify.app", W / 2, H - 72);
    return canvas;
  }

  function fileName(info) {
    return (
      "A1-Kitchen-" +
      (info.kind === "month" ? "New-Month-" : "Blessed-Week-") +
      toText(info.start) +
      ".png"
    );
  }

  return {
    MONTHS: MONTHS,
    today: today,
    makeDay: makeDay,
    daysInMonth: daysInMonth,
    setDays: setDays,
    loadMonthDays: loadMonthDays,
    loadDays: loadDays,
    fromText: fromText,
    toText: toText,
    mondayOf: mondayOf,
    weekendOf: weekendOf,
    kindFor: kindFor,
    message: message,
    calendar: calendar,
    clock: clock,
    card: card,
    picture: picture,
    fileName: fileName,
  };
})();
