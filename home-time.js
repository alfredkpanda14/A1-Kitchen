/* A1 Kitchen: home page wall calendar, wall clock and the message of the month or week */
(function () {
  const section = document.getElementById("home-time");
  const calendarBox = document.getElementById("wall-calendar");
  const clockBox = document.getElementById("wall-clock");
  const messageBox = document.getElementById("wall-message");
  if (!section || typeof A1Seasons === "undefined") {
    return;
  }

  let shownDay = "";
  let custom = { month: null, week: null, weekend: null };

  async function loadCustom(day) {
    try {
      const monday = A1Seasons.mondayOf(day);
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/rpc/get_site_messages",
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            p_month: A1Seasons.toText(day),
            p_week: A1Seasons.toText(monday),
            p_weekend: A1Seasons.toText(day),
          }),
        },
      );
      if (response.ok) {
        custom = (await response.json()) || custom;
      }
    } catch (error) {
      /* the website's own wording is used */
    }
  }

  async function draw() {
    const day = A1Seasons.today();
    const key = A1Seasons.toText(day);
    if (key === shownDay) {
      return;
    }
    shownDay = key;
    A1Seasons.calendar(calendarBox, day);
    const kind = A1Seasons.kindFor(day);
    A1Seasons.card(messageBox, A1Seasons.message(kind, day, null, true));
    // Mark A1 events and important days, and get the staff wording
    const [daysLoaded] = await Promise.all([
      A1Seasons.loadMonthDays(day),
      loadCustom(day),
    ]);
    if (daysLoaded) {
      A1Seasons.calendar(calendarBox, day);
    }
    A1Seasons.card(
      messageBox,
      A1Seasons.message(kind, day, custom[kind], true),
    );
  }

  section.hidden = false;
  A1Seasons.clock(clockBox);
  draw();
  // A new day: turn the calendar page and change the message
  setInterval(draw, 60000);
})();
