/*
  A1 KITCHEN: VOICE NOTES
  Records a short voice note in the browser (up to 4 minutes), or checks a
  voice note file chosen from the phone. Used by the customer feedback form
  and by staff when they add a testimony.
*/
const A1Voice = (function () {
  const MAX_SECONDS = 240;
  const MAX_BYTES = 10 * 1024 * 1024;

  // The audio types we accept, and the file ending we save them with
  const TYPES = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/aac": "aac",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
  };
  const BY_ENDING = {
    webm: "audio/webm",
    ogg: "audio/ogg",
    opus: "audio/ogg",
    oga: "audio/ogg",
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    mp3: "audio/mpeg",
    aac: "audio/aac",
    wav: "audio/wav",
  };

  function baseType(type) {
    return String(type || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
  }

  // The type to save with (one the storage folder accepts) and the file ending
  function typeInfo(type, fileName) {
    let base = baseType(type);
    if (base === "video/webm") {
      base = "audio/webm";
    }
    if (base === "video/mp4") {
      base = "audio/mp4";
    }
    if (!TYPES[base]) {
      const ending = String(fileName || "")
        .split(".")
        .pop()
        .toLowerCase();
      base = BY_ENDING[ending] || "";
    }
    if (!TYPES[base]) {
      return null;
    }
    const save = base === "audio/mp3" ? "audio/mpeg" : base;
    return { type: save, ending: TYPES[base] };
  }

  function canRecord() {
    return Boolean(
      window.MediaRecorder &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function",
    );
  }

  function clock(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function pickRecordType() {
    const wanted = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
    ];
    for (let i = 0; i < wanted.length; i += 1) {
      if (
        typeof MediaRecorder.isTypeSupported === "function" &&
        MediaRecorder.isTypeSupported(wanted[i])
      ) {
        return wanted[i];
      }
    }
    return "";
  }

  // Starts recording. onTick(seconds) runs every second.
  // It stops by itself at 4 minutes. Returns { stop, cancel, done }.
  async function record(onTick) {
    if (!canRecord()) {
      throw new Error(
        "This phone or browser cannot record here. You can choose a voice note file instead.",
      );
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      throw new Error(
        "We could not use the microphone. Please allow the microphone for this page and try again.",
      );
    }
    const chosen = pickRecordType();
    const options = { audioBitsPerSecond: 48000 };
    if (chosen) {
      options.mimeType = chosen;
    }
    const recorder = new MediaRecorder(stream, options);
    const parts = [];
    const started = Date.now();
    let cancelled = false;
    let timer = null;

    const done = new Promise((resolve, reject) => {
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) {
          parts.push(event.data);
        }
      });
      recorder.addEventListener("stop", () => {
        clearInterval(timer);
        stream.getTracks().forEach((track) => track.stop());
        if (cancelled) {
          resolve(null);
          return;
        }
        const seconds = Math.min(
          MAX_SECONDS,
          Math.max(1, Math.round((Date.now() - started) / 1000)),
        );
        const type = recorder.mimeType || chosen || "audio/webm";
        const info = typeInfo(type) || { type: "audio/webm", ending: "webm" };
        const blob = new Blob(parts, { type: info.type });
        if (blob.size === 0) {
          reject(new Error("Nothing was recorded. Please try again."));
          return;
        }
        if (blob.size > MAX_BYTES) {
          reject(
            new Error(
              "The voice note is too large. Please record a shorter one.",
            ),
          );
          return;
        }
        resolve({
          blob: blob,
          type: info.type,
          ending: info.ending,
          seconds: seconds,
        });
      });
      recorder.addEventListener("error", () => {
        clearInterval(timer);
        stream.getTracks().forEach((track) => track.stop());
        reject(new Error("The recording stopped. Please try again."));
      });
    });

    recorder.start(1000);
    timer = setInterval(() => {
      const seconds = (Date.now() - started) / 1000;
      if (onTick) {
        onTick(seconds);
      }
      if (seconds >= MAX_SECONDS && recorder.state === "recording") {
        recorder.stop();
      }
    }, 250);

    return {
      stop() {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      },
      cancel() {
        cancelled = true;
        if (recorder.state === "recording") {
          recorder.stop();
        }
      },
      done: done,
    };
  }

  function durationOf(blob) {
    return new Promise((resolve) => {
      const audio = document.createElement("audio");
      const url = URL.createObjectURL(blob);
      let finished = false;
      function finish(value) {
        if (!finished) {
          finished = true;
          URL.revokeObjectURL(url);
          resolve(value);
        }
      }
      audio.preload = "metadata";
      audio.addEventListener("loadedmetadata", () => {
        finish(Number.isFinite(audio.duration) ? audio.duration : null);
      });
      audio.addEventListener("error", () => finish(null));
      setTimeout(() => finish(null), 6000);
      audio.src = url;
    });
  }

  // A voice note chosen from the phone (for example a WhatsApp voice note)
  async function fromFile(file) {
    if (!file) {
      throw new Error("Please choose a voice note.");
    }
    const info = typeInfo(file.type, file.name);
    if (!info) {
      throw new Error(
        "Please choose a voice note or audio file (MP3, M4A, OGG, OPUS, WEBM, AAC or WAV).",
      );
    }
    if (file.size > MAX_BYTES) {
      throw new Error("The voice note is too large. It can be up to 10 MB.");
    }
    const length = await durationOf(file);
    if (length !== null && length > MAX_SECONDS + 5) {
      throw new Error(
        "The voice note is " +
          clock(length) +
          " long. It can be up to 4 minutes.",
      );
    }
    return {
      blob:
        file.type === info.type ? file : new Blob([file], { type: info.type }),
      type: info.type,
      ending: info.ending,
      seconds: Math.min(
        MAX_SECONDS,
        Math.max(1, Math.round(length || file.size / 12000)),
      ),
    };
  }

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (text !== undefined && text !== null) {
      el.textContent = text;
    }
    return el;
  }

  // The voice note box: Record, Stop, listen, Remove, or choose a file.
  // options: { id, existingUrl, existingSeconds, onChange }
  function widget(options) {
    const opts = options || {};
    const box = node("div", "voice-box");
    const start = node("div", "voice-actions");
    const recordButton = node(
      "button",
      "button voice-record",
      "🎙️ Record a voice note",
    );
    recordButton.type = "button";
    const fileInput = node("input", "gift-file");
    fileInput.type = "file";
    fileInput.accept = "audio/*,.opus,.m4a,.ogg";
    fileInput.id = (opts.id || "voice") + "-file";
    const fileLabel = node(
      "label",
      "button button-secondary voice-choose",
      "Choose a voice note file",
    );
    fileLabel.htmlFor = fileInput.id;
    if (canRecord()) {
      start.appendChild(recordButton);
    }
    start.append(fileLabel, fileInput);

    const live = node("div", "voice-live");
    live.hidden = true;
    const dot = node("span", "voice-dot");
    dot.setAttribute("aria-hidden", "true");
    const time = node("span", "voice-time", "0:00 / " + clock(MAX_SECONDS));
    const stopButton = node("button", "button", "Stop");
    stopButton.type = "button";
    const cancelButton = node("button", "button button-secondary", "Cancel");
    cancelButton.type = "button";
    live.append(dot, time, stopButton, cancelButton);

    const ready = node("div", "voice-ready");
    ready.hidden = true;
    const audio = node("audio");
    audio.controls = true;
    audio.preload = "metadata";
    const length = node("span", "field-help");
    const removeButton = node(
      "button",
      "button button-secondary",
      "Remove voice note",
    );
    removeButton.type = "button";
    ready.append(audio, length, removeButton);

    const message = node("p", "field-help voice-message");
    message.setAttribute("role", "status");
    message.setAttribute("aria-live", "polite");

    box.append(start, live, ready, message);

    let current = null; // { note } for a new one, { url, seconds } for a saved one
    let session = null;
    let objectUrl = "";

    function changed() {
      if (opts.onChange) {
        opts.onChange(current);
      }
    }

    function showReady(url, seconds) {
      audio.src = url;
      length.textContent = "Length: " + clock(seconds);
      start.hidden = true;
      live.hidden = true;
      ready.hidden = false;
    }

    function showStart() {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = "";
      }
      audio.removeAttribute("src");
      start.hidden = false;
      live.hidden = true;
      ready.hidden = true;
    }

    function useNote(note) {
      current = { note: note };
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      objectUrl = URL.createObjectURL(note.blob);
      showReady(objectUrl, note.seconds);
      changed();
    }

    recordButton.addEventListener("click", async () => {
      message.textContent = "";
      try {
        session = await record((seconds) => {
          time.textContent = clock(seconds) + " / " + clock(MAX_SECONDS);
        });
      } catch (error) {
        message.textContent = error.message;
        return;
      }
      time.textContent = "0:00 / " + clock(MAX_SECONDS);
      start.hidden = true;
      live.hidden = false;
      stopButton.focus();
      try {
        const note = await session.done;
        session = null;
        if (note) {
          useNote(note);
          message.textContent =
            "Your voice note is ready. Press play to listen to it. It will be sent with your form.";
        } else {
          showStart();
        }
      } catch (error) {
        session = null;
        showStart();
        message.textContent = error.message;
      }
    });
    stopButton.addEventListener("click", () => session && session.stop());
    cancelButton.addEventListener("click", () => session && session.cancel());

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!file) {
        return;
      }
      message.textContent = "Checking the voice note...";
      try {
        useNote(await fromFile(file));
        message.textContent = "";
      } catch (error) {
        message.textContent = error.message;
      }
    });

    removeButton.addEventListener("click", () => {
      current = null;
      showStart();
      message.textContent = "Voice note removed.";
      changed();
    });

    if (opts.existingUrl) {
      current = { url: opts.existingUrl, seconds: opts.existingSeconds || 0 };
      showReady(opts.existingUrl, opts.existingSeconds || 0);
    }

    return {
      box: box,
      value() {
        return current;
      },
      busy() {
        return Boolean(session);
      },
      reset() {
        if (session) {
          session.cancel();
        }
        current = null;
        message.textContent = "";
        showStart();
      },
    };
  }

  return {
    MAX_SECONDS: MAX_SECONDS,
    canRecord: canRecord,
    record: record,
    fromFile: fromFile,
    clock: clock,
    widget: widget,
  };
})();

if (typeof module !== "undefined") {
  module.exports = A1Voice;
}
