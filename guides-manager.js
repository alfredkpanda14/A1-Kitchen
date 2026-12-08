/* A1 Kitchen: Staff Guide Manager (Developer) */
const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const refreshButton = document.getElementById("refresh-button");
const signOutButton = document.getElementById("signout-button");
const formHeading = document.getElementById("form-heading");
const form = document.getElementById("guide-form");
const titleInput = document.getElementById("g-title");
const topicInput = document.getElementById("g-topic");
const topicList = document.getElementById("topic-list");
const whoBoxes = document.getElementById("who-boxes");
const bodyInput = document.getElementById("g-body");
const videoInput = document.getElementById("g-video");
const videoUrlInput = document.getElementById("g-video-url");
const videoCurrent = document.getElementById("video-current");
const videoNote = document.getElementById("video-note");
const pictureInput = document.getElementById("g-picture");
const pictureCurrent = document.getElementById("picture-current");
const pictureNote = document.getElementById("picture-note");
const voiceSlot = document.getElementById("voice-slot");
const orderInput = document.getElementById("g-order");
const publishedInput = document.getElementById("g-published");
const saveButton = document.getElementById("save-button");
const cancelButton = document.getElementById("cancel-button");
const formMessage = document.getElementById("form-message");
const roleTabs = document.getElementById("role-tabs");
const listSearch = document.getElementById("list-search");
const listCount = document.getElementById("list-count");
const adminList = document.getElementById("guide-admin-list");

const BUCKET = "staff-guides";
const MAX_VIDEO = 50 * 1024 * 1024;
const MAX_PICTURE = 10 * 1024 * 1024;
const AUDIENCES = [
  ["all", "Everyone"],
  ["developer", "Developer"],
  ["head_chef", "Head Chef"],
  ["manager", "Manager"],
  ["senior_staff", "Senior Staff"],
  ["junior_staff", "Junior Staff"],
];
const VIDEO_TYPES = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/3gpp": "3gp",
};
const VIDEO_ENDINGS = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  "3gp": "video/3gpp",
};
const PICTURE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

let guides = [];
let links = {};
let tab = "";
let editing = null; // the guide being changed, or null for a new one
let newVideo = null;
let newPicture = null;
let keepVideo = null;
let keepPicture = null;
let voice = null;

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

function note(text) {
  formMessage.textContent = text || "";
}

function goTo(page) {
  window.location.href = page;
}

function friendlyError(error) {
  const text = (error && error.message) || "";
  if (/failed to fetch|networkerror/i.test(text)) {
    return "No connection. Please check your internet and try again.";
  }
  return text && text.length < 200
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

function megabytes(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function audienceName(value) {
  const found = AUDIENCES.find(([key]) => key === value);
  return found ? found[1] : value;
}

/* ---------- Files ---------- */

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
  const { data } = await supabaseClient.storage
    .from(BUCKET)
    .createSignedUrls(paths, 3600);
  (data || []).forEach((item) => {
    if (item && item.signedUrl && !item.error) {
      links[item.path] = item.signedUrl;
    }
  });
}

async function upload(kind, blob, type, ending) {
  const path = crypto.randomUUID() + "/" + kind + "." + ending;
  const { error } = await supabaseClient.storage
    .from(BUCKET)
    .upload(path, blob, {
      contentType: type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) {
    const text = String(error.message || "");
    if (/size|too large|exceeded/i.test(text)) {
      throw new Error(
        "The " + kind + " is too big. Please use a smaller file.",
      );
    }
    throw new Error(
      "The " +
        kind +
        " could not be uploaded. Please check your internet and try again.",
    );
  }
  return path;
}

async function removeFiles(paths) {
  const list = (paths || []).filter(Boolean);
  if (list.length) {
    await supabaseClient.storage.from(BUCKET).remove(list);
  }
}

function videoInfo(file) {
  const type = String(file.type || "").toLowerCase();
  const ending = String(file.name || "")
    .split(".")
    .pop()
    .toLowerCase();
  if (VIDEO_TYPES[type]) {
    return { type: type, ending: VIDEO_TYPES[type] };
  }
  if (VIDEO_ENDINGS[ending]) {
    return {
      type: VIDEO_ENDINGS[ending],
      ending: ending === "m4v" ? "mp4" : ending,
    };
  }
  return null;
}

/* ---------- The form ---------- */

function drawWhoBoxes() {
  whoBoxes.textContent = "";
  AUDIENCES.forEach(([value, label]) => {
    const box = el("label", "guide-who-box");
    const input = el("input");
    input.type = "checkbox";
    input.value = value;
    input.name = "who";
    input.addEventListener("change", () => {
      if (value === "all" && input.checked) {
        whoBoxes.querySelectorAll('input[name="who"]').forEach((other) => {
          if (other !== input) {
            other.checked = false;
          }
        });
      } else if (input.checked) {
        whoBoxes.querySelector('input[value="all"]').checked = false;
      }
    });
    box.append(input, document.createTextNode(" " + label));
    whoBoxes.appendChild(box);
  });
}

function chosenAudience() {
  return Array.from(whoBoxes.querySelectorAll('input[name="who"]:checked')).map(
    (input) => input.value,
  );
}

function setAudience(values) {
  whoBoxes.querySelectorAll('input[name="who"]').forEach((input) => {
    input.checked = (values || []).includes(input.value);
  });
}

function showCurrentVideo() {
  videoCurrent.textContent = "";
  if (newVideo) {
    videoCurrent.appendChild(
      el("p", "guide-chosen", "New video: " + newVideo.file.name),
    );
  } else if (keepVideo) {
    if (links[keepVideo]) {
      const video = el("video");
      video.controls = true;
      video.preload = "metadata";
      video.src = links[keepVideo];
      videoCurrent.appendChild(video);
    } else {
      videoCurrent.appendChild(el("p", "guide-chosen", "A video is saved."));
    }
  }
  if (newVideo || keepVideo) {
    const remove = el("button", "button button-secondary", "Remove video");
    remove.type = "button";
    remove.addEventListener("click", () => {
      newVideo = null;
      keepVideo = null;
      videoNote.textContent = "Video removed. Press Save guide to keep this.";
      showCurrentVideo();
    });
    videoCurrent.appendChild(remove);
  }
}

function showCurrentPicture() {
  pictureCurrent.textContent = "";
  const url = newPicture ? newPicture.preview : links[keepPicture];
  if (newPicture || keepPicture) {
    if (url) {
      const image = el("img", "guide-thumb");
      image.src = url;
      image.alt = "The guide picture";
      pictureCurrent.appendChild(image);
    }
    const remove = el("button", "button button-secondary", "Remove picture");
    remove.type = "button";
    remove.addEventListener("click", () => {
      if (newPicture) {
        URL.revokeObjectURL(newPicture.preview);
      }
      newPicture = null;
      keepPicture = null;
      pictureNote.textContent =
        "Picture removed. Press Save guide to keep this.";
      showCurrentPicture();
    });
    pictureCurrent.appendChild(remove);
  }
}

function makeVoice(existing) {
  voiceSlot.textContent = "";
  voice = A1Voice.widget({
    id: "guide-voice",
    existingUrl: existing ? links[existing.path] || "" : "",
    existingSeconds: existing ? existing.seconds : 0,
  });
  voice.savedPath = existing ? existing.path : null;
  voiceSlot.appendChild(voice.box);
}

function resetForm() {
  editing = null;
  form.reset();
  orderInput.value = "100";
  publishedInput.checked = true;
  setAudience([]);
  if (newPicture) {
    URL.revokeObjectURL(newPicture.preview);
  }
  newVideo = null;
  newPicture = null;
  keepVideo = null;
  keepPicture = null;
  videoNote.textContent = "";
  pictureNote.textContent = "";
  showCurrentVideo();
  showCurrentPicture();
  makeVoice(null);
  formHeading.textContent = "Add a guide";
  saveButton.textContent = "Save guide";
  cancelButton.hidden = true;
}

function startEdit(guide) {
  resetForm();
  editing = guide;
  titleInput.value = guide.title || "";
  topicInput.value = guide.topic || "";
  bodyInput.value = guide.body || "";
  videoUrlInput.value = guide.video_url || "";
  orderInput.value = guide.sort_order ?? 100;
  publishedInput.checked = guide.published !== false;
  setAudience(guide.audience || []);
  keepVideo = guide.video_path || null;
  keepPicture = guide.picture_path || null;
  showCurrentVideo();
  showCurrentPicture();
  makeVoice(
    guide.voice_path
      ? { path: guide.voice_path, seconds: guide.voice_seconds || 0 }
      : null,
  );
  formHeading.textContent = "Change: " + guide.title;
  saveButton.textContent = "Save changes";
  cancelButton.hidden = false;
  note("");
  document
    .getElementById("form-panel")
    .scrollIntoView({ behavior: "smooth", block: "start" });
  titleInput.focus({ preventScroll: true });
}

videoInput.addEventListener("change", () => {
  const file = videoInput.files && videoInput.files[0];
  videoInput.value = "";
  if (!file) {
    return;
  }
  const info = videoInfo(file);
  if (!info) {
    videoNote.textContent = "Please choose an MP4, MOV, WEBM or 3GP video.";
    return;
  }
  if (file.size > MAX_VIDEO) {
    videoNote.textContent =
      "This video is " +
      megabytes(file.size) +
      ". The most is 50 MB. Please make it shorter, or upload it to YouTube or Google Drive and paste the link.";
    return;
  }
  newVideo = { file: file, type: info.type, ending: info.ending };
  videoNote.textContent =
    "Ready: " + file.name + " (" + megabytes(file.size) + ").";
  showCurrentVideo();
});

pictureInput.addEventListener("change", () => {
  const file = pictureInput.files && pictureInput.files[0];
  pictureInput.value = "";
  if (!file) {
    return;
  }
  const type = String(file.type || "").toLowerCase();
  if (!PICTURE_TYPES[type]) {
    pictureNote.textContent = "Please choose a JPG, PNG or WEBP picture.";
    return;
  }
  if (file.size > MAX_PICTURE) {
    pictureNote.textContent =
      "This picture is " +
      megabytes(file.size) +
      ". The most is 10 MB. Please choose a smaller one.";
    return;
  }
  if (newPicture) {
    URL.revokeObjectURL(newPicture.preview);
  }
  newPicture = {
    file: file,
    type: type,
    ending: PICTURE_TYPES[type],
    preview: URL.createObjectURL(file),
  };
  pictureNote.textContent = "Ready: " + file.name + ".";
  showCurrentPicture();
});

cancelButton.addEventListener("click", () => {
  resetForm();
  note("");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (voice.busy()) {
    note("Please press Stop to finish the voice note first.");
    return;
  }
  const title = titleInput.value.trim();
  const audience = chosenAudience();
  const body = bodyInput.value.trim();
  const videoUrl = videoUrlInput.value.trim();
  const sound = voice.value();

  if (title.length < 3) {
    note("Please write a title for the guide.");
    titleInput.focus();
    return;
  }
  if (!audience.length) {
    note("Please tick who should see this guide.");
    return;
  }
  if (videoUrl && !/^https:\/\/\S+$/i.test(videoUrl)) {
    note("The video link must start with https://");
    videoUrlInput.focus();
    return;
  }
  if (
    !body &&
    !videoUrl &&
    !newVideo &&
    !keepVideo &&
    !newPicture &&
    !keepPicture &&
    !sound
  ) {
    note(
      "Please add at least one thing: a video, a picture, text or a voice note.",
    );
    return;
  }

  saveButton.disabled = true;
  cancelButton.disabled = true;
  const uploaded = [];

  try {
    let videoPath = keepVideo;
    if (newVideo) {
      note(
        "Uploading the video (" +
          megabytes(newVideo.file.size) +
          "). Please keep this page open...",
      );
      videoPath = await upload(
        "video",
        newVideo.file,
        newVideo.type,
        newVideo.ending,
      );
      uploaded.push(videoPath);
    }

    let picturePath = keepPicture;
    if (newPicture) {
      note("Uploading the picture...");
      picturePath = await upload(
        "picture",
        newPicture.file,
        newPicture.type,
        newPicture.ending,
      );
      uploaded.push(picturePath);
    }

    let voicePath = null;
    let voiceSeconds = null;
    if (sound && sound.note) {
      note("Uploading the voice note...");
      voicePath = await upload(
        "voice",
        sound.note.blob,
        sound.note.type,
        sound.note.ending,
      );
      voiceSeconds = sound.note.seconds;
      uploaded.push(voicePath);
    } else if (sound && voice.savedPath) {
      voicePath = voice.savedPath;
      voiceSeconds = sound.seconds;
    }

    note("Saving...");
    const result = await rpc("staff_guide_save", {
      p_id: editing ? editing.id : null,
      p_title: title,
      p_topic: topicInput.value.trim() || "General",
      p_body: body,
      p_audience: audience,
      p_video_path: videoPath,
      p_video_url: videoUrl || null,
      p_picture_path: picturePath,
      p_voice_path: voicePath,
      p_voice_seconds: voiceSeconds,
      p_sort_order: Number(orderInput.value || 100),
      p_published: publishedInput.checked,
    });
    await removeFiles(result && result.old_files);

    const wasEditing = Boolean(editing);
    const shownNow = publishedInput.checked;
    resetForm();
    await loadGuides();
    note(
      (wasEditing ? "Saved. " : "Guide added. ") +
        (shownNow
          ? "Staff can see it now."
          : "It is hidden until you tick Show to staff now."),
    );
  } catch (error) {
    await removeFiles(uploaded);
    note(friendlyError(error));
  }

  saveButton.disabled = false;
  cancelButton.disabled = false;
});

/* ---------- The list ---------- */

function drawTabs() {
  roleTabs.textContent = "";
  [["", "All guides"]].concat(AUDIENCES).forEach(([value, label]) => {
    const count = guides.filter((guide) =>
      !value
        ? true
        : value === "all"
          ? (guide.audience || []).includes("all")
          : (guide.audience || []).some((a) => a === value || a === "all"),
    ).length;
    const chip = el("button", "topic-chip", label + " (" + count + ")");
    chip.type = "button";
    chip.setAttribute("aria-pressed", String(value === tab));
    chip.addEventListener("click", () => {
      tab = value;
      drawTabs();
      drawList();
    });
    roleTabs.appendChild(chip);
  });
}

function adminCard(guide) {
  const card = el("article", "guide-admin-card");
  if (!guide.published) {
    card.classList.add("is-hidden-guide");
  }

  const top = el("div", "guide-admin-top");
  const thumb = el("div", "guide-admin-thumb");
  if (guide.picture_path && links[guide.picture_path]) {
    const image = el("img");
    image.src = links[guide.picture_path];
    image.alt = "";
    image.loading = "lazy";
    thumb.appendChild(image);
  } else {
    thumb.textContent = guide.video_path || guide.video_url ? "🎬" : "📘";
  }
  top.appendChild(thumb);

  const words = el("div", "guide-admin-words");
  words.appendChild(el("span", "guide-topic", guide.topic || "General"));
  words.appendChild(el("h3", null, guide.title));
  const badges = el("p", "guide-badges");
  (guide.audience || []).forEach((value) =>
    badges.appendChild(el("span", "badge", audienceName(value))),
  );
  if (!guide.published) {
    badges.appendChild(el("span", "badge badge-warn", "Hidden"));
  }
  words.appendChild(badges);

  const has = [];
  if (guide.video_path) {
    has.push("🎬 video");
  }
  if (guide.video_url) {
    has.push("🔗 video link");
  }
  if (guide.picture_path) {
    has.push("🖼️ picture");
  }
  if (guide.body) {
    has.push("📝 text");
  }
  if (guide.voice_path) {
    has.push("🎙️ voice note");
  }
  words.appendChild(el("p", "guide-has", has.join("  ·  ")));
  top.appendChild(words);
  card.appendChild(top);

  const actions = el("div", "action-row");
  const edit = el("button", "button", "Change");
  edit.type = "button";
  edit.addEventListener("click", () => startEdit(guide));
  const remove = el("button", "button button-secondary", "Delete");
  remove.type = "button";
  remove.addEventListener("click", async () => {
    if (
      !window.confirm(
        "Delete the guide " +
          guide.title +
          "?\n\nIts video, picture and voice note will be removed too. This cannot be undone.",
      )
    ) {
      return;
    }
    remove.disabled = true;
    try {
      const result = await rpc("staff_guide_delete", { p_id: guide.id });
      await removeFiles(result && result.old_files);
      if (editing && editing.id === guide.id) {
        resetForm();
      }
      await loadGuides();
      say(guide.title + " has been deleted.");
    } catch (error) {
      remove.disabled = false;
      say(friendlyError(error));
    }
  });
  actions.append(edit, remove);
  card.appendChild(actions);
  return card;
}

function drawList() {
  const words = listSearch.value.trim().toLowerCase();
  const shown = guides.filter((guide) => {
    const audience = guide.audience || [];
    const forTab = !tab
      ? true
      : tab === "all"
        ? audience.includes("all")
        : audience.some((a) => a === tab || a === "all");
    const matches =
      !words ||
      [guide.title, guide.topic, guide.body]
        .join(" ")
        .toLowerCase()
        .includes(words);
    return forTab && matches;
  });

  adminList.textContent = "";
  if (!shown.length) {
    adminList.appendChild(
      el(
        "p",
        "guide-empty",
        guides.length
          ? "No guides here yet."
          : "No guides yet. Add the first one above.",
      ),
    );
  }
  shown.forEach((guide) => adminList.appendChild(adminCard(guide)));
  listCount.textContent =
    shown.length +
    (shown.length === 1 ? " guide" : " guides") +
    (tab ? " seen by " + (tab === "all" ? "everyone" : audienceName(tab)) : "");
}

async function loadGuides() {
  guides = (await rpc("staff_guides_all")) || [];
  await signFiles(guides);
  topicList.textContent = "";
  Array.from(new Set(guides.map((g) => g.topic).filter(Boolean)))
    .sort()
    .forEach((name) => {
      const option = el("option");
      option.value = name;
      topicList.appendChild(option);
    });
  drawTabs();
  drawList();
}

listSearch.addEventListener("input", drawList);

refreshButton.addEventListener("click", async () => {
  say("Loading...");
  try {
    await loadGuides();
    say("");
  } catch (error) {
    say(friendlyError(error));
  }
});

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
  if (!(info.permissions || []).includes("guides.manage")) {
    goTo("staff-guide.html");
    return;
  }
  welcome.textContent =
    "Signed in as " +
    info.full_name +
    " (" +
    String(info.role || "").replace(/_/g, " ") +
    ")";
  drawWhoBoxes();
  resetForm();
  say("Loading...");
  try {
    await loadGuides();
    say("");
  } catch (loadError) {
    say(friendlyError(loadError));
  }
}

start();
