/* A1 Kitchen: public Gallery (photos, videos, customer testimonies) */
const galleryMessage = document.getElementById("gallery-message");
const galleryGrid = document.getElementById("gallery-grid");
const galleryTabs = document.getElementById("gallery-tabs");
const moreButton = document.getElementById("gallery-more");
const photoDialog = document.getElementById("photo-dialog");
const photoDialogImage = document.getElementById("photo-dialog-image");
const photoDialogCaption = document.getElementById("photo-dialog-caption");
const photoDialogClose = document.getElementById("photo-dialog-close");
const testimonyBox = document.getElementById("testimony-list");
const testimonyMore = document.getElementById("testimony-more");

const BUCKET_URL = SUPABASE_URL + "/storage/v1/object/public/gallery/";
const VOICE_URL = SUPABASE_URL + "/storage/v1/object/public/feedback-voice/";
const PAGE_SIZE = 12;
const WORDS_PAGE = 10;
const SECTIONS = [
  ["", "All"],
  ["work", "Our work"],
  ["testimony", "Customer testimonies"],
  ["event", "Events"],
];

let currentSection = "";
let offset = 0;
let wordsOffset = 0;
let wordsTotal = 0;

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

function altText(item) {
  return item.title || item.caption || "A1 Kitchen photo";
}

function openPhoto(item) {
  const url = BUCKET_URL + item.file_path;
  if (!photoDialog || typeof photoDialog.showModal !== "function") {
    window.open(url, "_blank", "noopener");
    return;
  }
  photoDialogImage.src = url;
  photoDialogImage.alt = altText(item);
  photoDialogCaption.textContent = [item.title, item.caption]
    .filter(Boolean)
    .join(": ");
  photoDialog.showModal();
}

function playVideo(item, holder) {
  const video = document.createElement("video");
  video.className = "gallery-video-player";
  video.controls = true;
  video.playsInline = true;
  video.preload = "none";
  if (item.thumb_path) {
    video.poster = BUCKET_URL + item.thumb_path;
  }
  video.src = BUCKET_URL + item.file_path;
  holder.textContent = "";
  holder.appendChild(video);
  const started = video.play();
  if (started && typeof started.catch === "function") {
    started.catch(() => {
      /* the person can press play themselves */
    });
  }
}

function mediaFor(item) {
  const holder = el("div", "gallery-media");
  const button = el("button", "gallery-thumb");
  button.type = "button";

  const thumbPath =
    item.thumb_path || (item.kind === "photo" ? item.file_path : "");
  if (thumbPath) {
    const image = el("img");
    image.src = BUCKET_URL + thumbPath;
    image.alt = item.kind === "photo" ? altText(item) : "";
    image.loading = "lazy";
    image.decoding = "async";
    button.appendChild(image);
  } else {
    button.appendChild(el("span", "gallery-noposter", "Video"));
  }

  if (item.kind === "video") {
    button.setAttribute("aria-label", "Play video: " + altText(item));
    button.appendChild(el("span", "play-badge", "▶"));
    button.addEventListener("click", () => playVideo(item, holder));
  } else {
    button.setAttribute("aria-label", "Open photo: " + altText(item));
    button.addEventListener("click", () => openPhoto(item));
  }
  holder.appendChild(button);
  return holder;
}

function card(item) {
  const node = el("div", "card gallery-card");
  node.appendChild(mediaFor(item));
  if (item.title) {
    node.appendChild(el("h3", null, item.title));
  }
  if (item.caption) {
    node.appendChild(el("p", null, item.caption));
  }
  if (item.section === "testimony" && item.person_name) {
    node.appendChild(
      el("p", "gallery-person", "Shared by " + item.person_name),
    );
  }
  if (item.event_title) {
    node.appendChild(el("span", "badge", item.event_title));
  }
  return node;
}

/* ---------- Customer testimonies (words and voice notes) ---------- */

function starsText(rating) {
  const n = Math.max(0, Math.min(5, Number(rating) || 0));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function shortDate(value) {
  const date = new Date(String(value || "").slice(0, 10) + "T00:00:00");
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function clock(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function preview(text) {
  const flat = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return flat.length > 110 ? flat.slice(0, 107).trim() + "..." : flat;
}

function testimonyCard(item) {
  const box = el("details", "testimony");
  const head = el("summary", "testimony-head");
  const top = el("span", "testimony-top");
  top.appendChild(el("strong", "testimony-name", item.name));
  const stars = el("span", "testimony-stars", starsText(item.rating));
  stars.setAttribute("aria-label", item.rating + " out of 5 stars");
  top.appendChild(stars);
  head.appendChild(top);
  const about = [item.event_name, shortDate(item.date)].filter(Boolean);
  if (about.length) {
    head.appendChild(el("span", "testimony-about", about.join(" • ")));
  }
  if (item.message) {
    head.appendChild(
      el("span", "testimony-preview", "“" + preview(item.message) + "”"),
    );
  }
  if (item.voice_path) {
    head.appendChild(
      el(
        "span",
        "testimony-voice-tag",
        "🎙️ Voice note " + clock(item.voice_seconds),
      ),
    );
  }
  head.appendChild(
    el(
      "span",
      "testimony-open",
      !item.voice_path
        ? "Read more"
        : item.message
          ? "Read and listen"
          : "Listen",
    ),
  );
  box.appendChild(head);

  const body = el("div", "testimony-body");
  if (item.message) {
    body.appendChild(el("p", "testimony-text", item.message));
  }
  if (item.voice_path) {
    const audio = el("audio");
    audio.controls = true;
    audio.preload = "none";
    body.appendChild(audio);
    box.addEventListener("toggle", () => {
      if (box.open && !audio.getAttribute("src")) {
        audio.src = VOICE_URL + item.voice_path;
      }
      if (!box.open) {
        audio.pause();
      }
    });
  }
  box.appendChild(body);
  return box;
}

async function loadTestimonies(fresh) {
  if (fresh) {
    wordsOffset = 0;
    wordsTotal = 0;
    testimonyBox.textContent = "";
  }
  testimonyMore.hidden = true;
  try {
    const result = await callRpc("get_public_testimonies", {
      p_limit: WORDS_PAGE,
      p_offset: wordsOffset,
    });
    const items = (result && result.items) || [];
    wordsTotal = Number(result && result.total) || 0;
    if (fresh && wordsTotal > 0 && result.average) {
      const head = el("p", "testimony-summary");
      head.appendChild(
        el("span", "testimony-stars", starsText(Math.round(result.average))),
      );
      head.appendChild(
        document.createTextNode(
          " " +
            Number(result.average).toFixed(1) +
            " out of 5 from " +
            wordsTotal +
            (wordsTotal === 1 ? " customer" : " customers") +
            ". Tap a name to read or listen.",
        ),
      );
      testimonyBox.appendChild(head);
    }
    items.forEach((item) => testimonyBox.appendChild(testimonyCard(item)));
    wordsOffset += items.length;
    testimonyMore.hidden = wordsOffset >= wordsTotal;
  } catch (error) {
    console.error("Testimonies load error:", error);
  }
  testimonyBox.hidden = wordsTotal === 0;
}

function drawTabs() {
  galleryTabs.textContent = "";
  SECTIONS.forEach(([value, label]) => {
    const button = el(
      "button",
      value === currentSection ? "button" : "button button-secondary",
      label,
    );
    button.type = "button";
    button.setAttribute(
      "aria-pressed",
      value === currentSection ? "true" : "false",
    );
    button.addEventListener("click", () => {
      currentSection = value;
      drawTabs();
      loadGallery(true);
    });
    galleryTabs.appendChild(button);
  });
}

async function loadGallery(fresh) {
  if (fresh) {
    offset = 0;
    galleryGrid.textContent = "";
  }
  moreButton.hidden = true;
  galleryMessage.textContent = "Loading...";
  if (fresh) {
    if (currentSection === "testimony") {
      await loadTestimonies(true);
    } else {
      testimonyBox.hidden = true;
      testimonyMore.hidden = true;
      wordsTotal = 0;
    }
  }
  try {
    const result = await callRpc("get_public_gallery", {
      p_section: currentSection || null,
      p_limit: PAGE_SIZE,
      p_offset: offset,
    });
    galleryMessage.textContent = "";
    const items = (result && result.items) || [];
    items.forEach((item) => galleryGrid.appendChild(card(item)));
    offset += items.length;
    if (offset === 0 && !(currentSection === "testimony" && wordsTotal > 0)) {
      galleryMessage.textContent =
        currentSection === "testimony"
          ? "Customer testimonies will appear here soon."
          : "Photos and videos will appear here soon.";
    }
    moreButton.hidden = !(result && result.has_more);
  } catch (error) {
    console.error("Gallery load error:", error);
    galleryMessage.textContent =
      "We could not load the gallery. Please check your internet connection and try again.";
  }
}

moreButton.addEventListener("click", () => loadGallery(false));
testimonyMore.addEventListener("click", () => loadTestimonies(false));

if (photoDialog) {
  photoDialogClose.addEventListener("click", () => photoDialog.close());
  photoDialog.addEventListener("click", (event) => {
    if (event.target === photoDialog) {
      photoDialog.close();
    }
  });
  photoDialog.addEventListener("close", () => {
    photoDialogImage.removeAttribute("src");
  });
}

drawTabs();
loadGallery(true);
