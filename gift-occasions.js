/*
  A1 KITCHEN: GIFT OCCASIONS
  The wording for each kind of appreciation gift. Used by the staff
  Customer Gifts page and by the customer's gift form.
  Staff can always change the wording before issuing a certificate.
*/
const A1Occasions = (function () {
  const BUSINESS = "Awan Kitchen and Catering Services";

  function niceDate(dateText) {
    if (!dateText) {
      return "";
    }
    const date = new Date(String(dateText).slice(0, 10) + "T00:00:00");
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function onDate(dateText) {
    const text = niceDate(dateText);
    return text ? " on " + text : "";
  }

  const LIST = {
    new_year: {
      label: "New Year",
      icon: "🎆",
      gift: "New Year gift",
      heading: "A Little Gift For You",
      title: "Certificate of Appreciation",
      greeting: "Happy New Year!",
      eventHint: "",
      dateLabel: "",
      intro:
        "A1 Kitchen management has a small New Year gift for you, to say thank you for your support this year.",
      wording: function (d) {
        return (
          "in appreciation of your loyalty and support to " +
          BUSINESS +
          " throughout " +
          d.year +
          ". We wish you a happy and prosperous " +
          (d.year + 1) +
          " and look forward to serving you again."
        );
      },
    },
    ramadan: {
      label: "Ramadan",
      icon: "🌙",
      gift: "Ramadan gift",
      heading: "A Ramadan Gift For You",
      title: "Certificate of Appreciation",
      greeting: "Ramadan Mubarak!",
      eventHint: "For example: Ramadan 2027",
      dateLabel: "Date Ramadan starts (you enter it each year)",
      intro:
        "A1 Kitchen management has a small Ramadan gift for you, to thank you for your support and to wish you a blessed month.",
      wording: function () {
        return (
          "in appreciation of your loyalty and support to " +
          BUSINESS +
          ". As you observe the holy month of Ramadan, we wish you and your family a blessed and peaceful month, filled with joy, good health and many blessings."
        );
      },
    },
    birthday: {
      label: "Birthday",
      icon: "🎂",
      gift: "birthday gift",
      heading: "A Birthday Gift For You",
      title: "Certificate of Celebration",
      greeting: "Happy Birthday!",
      eventHint: "",
      dateLabel: "Birthday (the customer can also fill it in)",
      intro:
        "A1 Kitchen management has a small birthday gift for you, to celebrate you and to thank you for your support.",
      wording: function () {
        return (
          "on your special day, " +
          BUSINESS +
          " celebrates you and thanks you for your loyalty and support. May your new year be filled with joy, good health and many blessings."
        );
      },
    },
    wedding: {
      label: "Wedding",
      icon: "💍",
      gift: "wedding gift",
      heading: "A Wedding Gift For You",
      title: "Certificate of Celebration",
      greeting: "Happy Married Life!",
      eventHint: "For example: Wedding of Aminata and Mohamed",
      dateLabel: "Wedding date",
      intro:
        "Congratulations on your wedding! A1 Kitchen management has a small wedding gift for you both, to celebrate with you and to thank you for your support.",
      wording: function (d) {
        return (
          "on the joyful occasion of your wedding" +
          onDate(d.date) +
          ". " +
          BUSINESS +
          " thanks you for your loyalty and support, and wishes you a lifetime of love, joy and many blessings together."
        );
      },
    },
    naming: {
      label: "Naming ceremony",
      icon: "👶",
      gift: "gift",
      heading: "A Little Gift For You",
      title: "Certificate of Appreciation",
      greeting: "Congratulations!",
      eventHint: "For example: Naming ceremony of baby Fatmata",
      dateLabel: "Date of the naming ceremony",
      intro:
        "Congratulations on your new baby! A1 Kitchen management has a small gift for you, to thank you for trusting us with your ceremony.",
      wording: function (d) {
        return (
          "in appreciation of the trust you placed in " +
          BUSINESS +
          " to cater for the " +
          (d.eventName || "naming ceremony") +
          onDate(d.date) +
          ". Congratulations on your new baby. May the child grow in good health, wisdom and many blessings."
        );
      },
    },
    memorial: {
      label: "Funeral / memorial",
      icon: "🕊️",
      gift: "token of appreciation",
      heading: "A Token of Appreciation",
      title: "Certificate of Appreciation",
      greeting: "",
      eventHint: "For example: Funeral of the late Pa Musa Kamara",
      dateLabel: "Date of the funeral or memorial",
      intro:
        "Please accept our heartfelt condolences. A1 Kitchen management has a small token of appreciation for your family, to thank you for trusting us.",
      wording: function (d) {
        return (
          "in appreciation of the trust you placed in " +
          BUSINESS +
          " to serve your family and guests at the " +
          (d.eventName || "funeral") +
          onDate(d.date) +
          ". Please accept our heartfelt condolences. We pray for comfort, peace and strength for you and your family."
        );
      },
    },
    event: {
      label: "Event we catered",
      icon: "🎉",
      gift: "gift",
      heading: "A Little Gift For You",
      title: "Certificate of Appreciation",
      greeting: "Thank you!",
      eventHint: "For example: 25th Anniversary Thanksgiving",
      dateLabel: "Date of the event",
      intro:
        "A1 Kitchen management has a small gift for you, to thank you for choosing us for your event.",
      wording: function (d) {
        return (
          "in appreciation of the trust you placed in " +
          BUSINESS +
          " to cater for the " +
          (d.eventName || "event") +
          onDate(d.date) +
          ". Thank you for choosing us. We wish you joy, good health and many blessings."
        );
      },
    },
    custom: {
      label: "Custom appreciation",
      icon: "⭐",
      gift: "gift",
      heading: "A Little Gift For You",
      title: "Certificate of Appreciation",
      greeting: "",
      eventHint: "For example: Volunteer at our Christmas outreach",
      dateLabel: "Date (if any)",
      intro:
        "A1 Kitchen management has a small gift for you, to show our appreciation.",
      wording: function (d) {
        return (
          "in appreciation of your " +
          (d.eventName ? "support at the " + d.eventName : "kind support") +
          onDate(d.date) +
          ". " +
          BUSINESS +
          " is grateful for you and wishes you every blessing."
        );
      },
    },
  };

  const TITLES = [
    "Certificate of Appreciation",
    "Certificate of Celebration",
    "Certificate of Recognition",
    "Certificate of Honour",
    "Certificate of Congratulations",
  ];

  function get(key) {
    return LIST[key] || LIST.new_year;
  }

  return {
    LIST: LIST,
    KEYS: Object.keys(LIST),
    TITLES: TITLES,
    get: get,
    niceDate: niceDate,
  };
})();

if (typeof module !== "undefined") {
  module.exports = A1Occasions;
}
