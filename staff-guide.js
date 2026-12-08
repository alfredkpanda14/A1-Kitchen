/* A1 Kitchen: How to Use A1 Kitchen (the guides for my role) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const refreshButton = document.getElementById("refresh-button");
const signOutButton = document.getElementById("signout-button");
const searchInput = document.getElementById("guide-search");
const topicChips = document.getElementById("topic-chips");
const countText = document.getElementById("guide-count");
const guideList = document.getElementById("guide-list");

const BUCKET = "staff-guides";
const ROLE_NAMES = {
  developer: "Developer",
  head_chef: "Head Chef",
  manager: "Manager",
  senior_staff: "Senior Staff",
  junior_staff: "Junior Staff",
};

let guides = [];
let links = {};
let topic = "";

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
  dashMessage.textContent = text || "";
}

function goTo(page) {
  window.location.href = page;
}

function friendlyError(error) {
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
    if (error.code === "PGRST301" || /jwt/i.test(error.message || "")) {
      goTo("staff-login.html");
    }
    throw new Error(error.message || "Request failed");
  }
  return data;
}

// Private files open with a link that works for a few hours
async function signFiles(list) {
  const paths = [];
  list.forEach((guide) => {
    ["video_path", "picture_path", "voice_path"].forEach((key) => {
      if (guide[key]) {
        paths.push(guide[key]);
      }
    });
  });
  links = {};
  if (!paths.length) {
    return;
  }
  const { data, error } = await supabaseClient.storage
    .from(BUCKET)
    .createSignedUrls(paths, 4 * 3600);
  if (error) {
    throw new Error("The videos and pictures could not be opened.");
  }
  (data || []).forEach((item) => {
    if (item && item.signedUrl && !item.error) {
      links[item.path] = item.signedUrl;
    }
  });
}

function niceDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* ---------- One guide ---------- */

function mediaColumn(guide) {
  const media = el("div", "guide-media");

  if (guide.video_path && links[guide.video_path]) {
    const video = el("video");
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;
    video.src = links[guide.video_path];
    video.setAttribute("aria-label", "Video: " + guide.title);
    media.appendChild(video);
  }

  if (guide.video_url) {
    const watch = el("a", "button guide-watch", "▶ Watch the video");
    watch.href = guide.video_url;
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    media.appendChild(watch);
  }

  if (guide.picture_path && links[guide.picture_path]) {
    const link = el("a", "guide-picture");
    link.href = links[guide.picture_path];
    link.target = "_blank";
    link.rel = "noopener";
    link.title = "Open the picture full size";
    const image = el("img");
    image.src = links[guide.picture_path];
    image.alt = "Picture: " + guide.title;
    image.loading = "lazy";
    link.appendChild(image);
    media.appendChild(link);
  }

  if (guide.voice_path && links[guide.voice_path]) {
    const voice = el("div", "guide-voice");
    voice.appendChild(el("p", null, "🎙️ Voice note"));
    const audio = el("audio");
    audio.controls = true;
    audio.preload = "metadata";
    audio.src = links[guide.voice_path];
    audio.setAttribute("aria-label", "Voice note: " + guide.title);
    voice.appendChild(audio);
    media.appendChild(voice);
  }

  return media.childNodes.length ? media : null;
}

function guideCard(guide) {
  const card = el("article", "guide-card");
  const media = mediaColumn(guide);
  if (media) {
    card.appendChild(media);
  } else {
    card.classList.add("is-text-only");
  }

  const words = el("div", "guide-words");
  words.appendChild(el("span", "guide-topic", guide.topic || "General"));
  words.appendChild(el("h3", "guide-title", guide.title));

  if (guide.body) {
    const fold = el("details", "guide-fold");
    fold.open = !media;
    const summary = el("summary", null, "Read the steps");
    const text = el("div", "guide-text", guide.body);
    fold.append(summary, text);
    words.appendChild(fold);
  }

  words.appendChild(
    el("p", "guide-updated", "Updated " + niceDate(guide.updated_at)),
  );
  card.appendChild(words);
  return card;
}

/* ---------- The list ---------- */

function topics() {
  return Array.from(new Set(guides.map((g) => g.topic || "General"))).sort();
}

function drawChips() {
  topicChips.textContent = "";
  const all = topics();
  if (all.length < 2) {
    return;
  }
  [""].concat(all).forEach((name) => {
    const chip = el("button", "topic-chip", name || "All topics");
    chip.type = "button";
    chip.setAttribute("aria-pressed", String(name === topic));
    chip.addEventListener("click", () => {
      topic = name;
      drawChips();
      drawList();
    });
    topicChips.appendChild(chip);
  });
}

function drawList() {
  const words = searchInput.value.trim().toLowerCase();
  const shown = guides.filter(
    (guide) =>
      (!topic || (guide.topic || "General") === topic) &&
      (!words ||
        [guide.title, guide.topic, guide.body]
          .join(" ")
          .toLowerCase()
          .includes(words)),
  );

  guideList.textContent = "";

  if (!guides.length) {
    guideList.appendChild(
      el(
        "p",
        "guide-empty",
        "There are no guides for your role yet. The developer will add them soon.",
      ),
    );
    countText.textContent = "";
    return;
  }

  if (!shown.length) {
    guideList.appendChild(
      el(
        "p",
        "guide-empty",
        "No guide matches your search. Try another word, or choose All topics.",
      ),
    );
  }

  shown.forEach((guide) => guideList.appendChild(guideCard(guide)));
  countText.textContent =
    shown.length +
    (shown.length === 1 ? " guide" : " guides") +
    (shown.length !== guides.length ? " of " + guides.length : "");
}

async function load() {
  say("Loading...");
  try {
    const result = (await rpc("staff_guides_mine")) || {};
    guides = Array.isArray(result.guides) ? result.guides : [];
    await signFiles(guides);
    if (!topics().includes(topic)) {
      topic = "";
    }
    drawChips();
    drawList();
    say("");
  } catch (error) {
    say(friendlyError(error));
  }
}

searchInput.addEventListener("input", drawList);
refreshButton.addEventListener("click", load);
signOutButton.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  goTo("staff-login.html");
});

async function start() {
  const { data } = await supabaseClient.auth.getSession();
  if (!data || !data.session) {
    goTo("staff-login.html");
    return;
  }
  const { data: info, error } = await supabaseClient.rpc("my_staff_info");
  if (error || !info) {
    await supabaseClient.auth.signOut();
    goTo("staff-login.html");
    return;
  }
  const permissions = info.permissions || [];
  document.getElementById("nav-guides").hidden =
    !permissions.includes("guides.manage");
  document.getElementById("nav-developer").hidden =
    !permissions.includes("staff.manage");
  welcome.textContent =
    "Hello " +
    info.full_name +
    ". These guides are for " +
    (ROLE_NAMES[info.role] || "your role") +
    ". Watch, listen or read, then try it yourself.";
  await load();
}

start();
