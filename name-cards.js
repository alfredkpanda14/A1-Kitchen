/* A1 Kitchen: Dish name cards (staff only).
   Makes A5 cards, A5 cut sheets (2 per A4), A6 cut sheets (4 per A4), and one A4 dish list, as PDF files, in the browser. */
const CHEF_NAME = "Alpha Kpanda";
const WEBSITE_URL = "https://a1-kitchen.netlify.app/";
const WEBSITE_SHOW = "a1-kitchen.netlify.app";
const MAX_DISHES = 40;
const MAX_LETTERS = 70;
const FILE_NAME = "A1-Dish-Name-Cards.pdf";

// Contact details come from site-info.js (the same details the website uses)
const CONTACT_INFO = typeof SITE_INFO !== "undefined" ? SITE_INFO : {};
function localNumber(number) {
  return String(number).replace(/^\+232/, "0");
}
const PHONE_LINE =
  "Chef A1: " +
  (CONTACT_INFO.phoneLabel || "Orange") +
  " " +
  localNumber(CONTACT_INFO.phone || "+23279665540");
const WHATSAPP_LINE =
  "WhatsApp " + localNumber(CONTACT_INFO.whatsapp || "+23231857434");
const ADDRESS =
  CONTACT_INFO.address || "70 Bass Street, Brookfields, Freetown, Sierra Leone";

// A5 paper in points (1 point = 1/72 inch)
const PAGE_W = 419.53;
const PAGE_H = 595.28;

// Colours (red, green, blue, each from 0 to 1)
const NAVY = [0.047, 0.137, 0.251];
const GOLD = [0.949, 0.663, 0.0];
const GOLD_DARK = [0.55, 0.38, 0.0];
const WHITE = [1, 1, 1];

// Letter widths of the standard PDF fonts, so text can be centred exactly
const WIDTHS = {
  F1: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278,
    278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
    584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556,
    833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222,
    500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
    500, 334, 260, 334, 584,
  ],
  F2: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278,
    278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584,
    584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611,
    833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
    278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278,
    556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556,
    500, 389, 280, 389, 584,
  ],
  F6: [
    250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250,
    278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570,
    570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667,
    944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333,
    278, 333, 581, 500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333,
    556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500,
    444, 394, 220, 394, 520,
  ],
};
const FONT_NAMES = {
  F1: "Helvetica",
  F2: "Helvetica-Bold",
  F6: "Times-Bold",
};

const welcome = document.getElementById("welcome");
const dashMessage = document.getElementById("dash-message");
const dishBox = document.getElementById("dish-list");
const previewSection = document.getElementById("preview-section");
const previewFrame = document.getElementById("preview-frame");

let pdfBytes = null; // the A5 cards PDF made from the current list
let pdfUrl = null; // the web address the preview uses

function say(text) {
  dashMessage.textContent = text || "";
}

/* ---------- Text helpers ---------- */

// Keeps plain letters and symbols; turns accents into plain letters
function clean(text) {
  return String(text === undefined || text === null ? "" : text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function escapePdf(text) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function textWidth(text, font, size, spacing) {
  const str = clean(text);
  const table = WIDTHS[font];
  let total = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    total += code >= 32 && code <= 126 ? table[code - 32] : table[111 - 32];
  }
  return (total * size) / 1000 + (spacing || 0) * Math.max(0, str.length - 1);
}

// Splits text into lines that fit inside maxWidth
function wrap(text, font, size, maxWidth) {
  const words = clean(text).split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const test = line ? line + " " + word : word;
    if (line && textWidth(test, font, size) > maxWidth) {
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

/* ---------- Drawing (each function adds PDF instructions to a list) ---------- */

function num(value) {
  return Math.abs(value) < 0.005 ? "0" : value.toFixed(2);
}

function colour(c) {
  return num(c[0]) + " " + num(c[1]) + " " + num(c[2]);
}

function rectOp(ops, x, y, w, h, c) {
  ops.push(
    colour(c) +
      " rg " +
      num(x) +
      " " +
      num(y) +
      " " +
      num(w) +
      " " +
      num(h) +
      " re f",
  );
}

function lineOp(ops, x1, y1, x2, y2, c, width) {
  ops.push(
    colour(c) +
      " RG " +
      num(width) +
      " w " +
      num(x1) +
      " " +
      num(y1) +
      " m " +
      num(x2) +
      " " +
      num(y2) +
      " l S",
  );
}

function frameOp(ops, x, y, w, h, c, width) {
  ops.push(
    colour(c) +
      " RG " +
      num(width) +
      " w " +
      num(x) +
      " " +
      num(y) +
      " " +
      num(w) +
      " " +
      num(h) +
      " re S",
  );
}

function textOp(ops, x, y, str, font, size, c, spacing) {
  ops.push(
    colour(c) +
      " rg BT /" +
      font +
      " " +
      num(size) +
      " Tf " +
      num(spacing || 0) +
      " Tc " +
      num(x) +
      " " +
      num(y) +
      " Td (" +
      escapePdf(clean(str)) +
      ") Tj ET",
  );
}

function centredOp(ops, y, str, font, size, c, centreX, spacing) {
  const width = textWidth(str, font, size, spacing);
  textOp(ops, centreX - width / 2, y, str, font, size, c, spacing);
}

function diamondOp(ops, x, y, r, c) {
  ops.push(
    colour(c) +
      " rg " +
      num(x) +
      " " +
      num(y + r) +
      " m " +
      num(x + r) +
      " " +
      num(y) +
      " l " +
      num(x) +
      " " +
      num(y - r) +
      " l " +
      num(x - r) +
      " " +
      num(y) +
      " l h f",
  );
}

// The QR code: one small square for each dark module
function qrOp(ops, url, x, y, size) {
  if (typeof A1Qr === "undefined") {
    return false;
  }
  const qr = A1Qr.make(url, "M");
  const quiet = 4;
  const cell = (size - quiet * 2) / qr.size;
  let path = "";
  for (let row = 0; row < qr.size; row += 1) {
    for (let col = 0; col < qr.size; col += 1) {
      if (qr.isDark(col, row)) {
        path +=
          num(x + quiet + col * cell) +
          " " +
          num(y + size - quiet - (row + 1) * cell) +
          " " +
          num(cell + 0.02) +
          " " +
          num(cell + 0.02) +
          " re ";
      }
    }
  }
  ops.push(colour(NAVY) + " rg " + path + "f");
  return true;
}

/* ---------- One A5 card ---------- */

// Makes the dish name as large as possible and still fit the middle area
function fitName(dish) {
  const maxWidth = 300;
  for (let size = 56; size >= 18; size -= 2) {
    const lines = wrap(dish, "F6", size, maxWidth);
    if (lines.length * size * 1.12 <= 150) {
      return { size: size, lines: lines };
    }
  }
  return { size: 18, lines: wrap(dish, "F6", 18, maxWidth) };
}

function cardContent(dish, logo) {
  const ops = [];
  const centreX = PAGE_W / 2;

  // Header: navy band with the logo
  rectOp(ops, 0, PAGE_H - 118, PAGE_W, 118, NAVY);
  rectOp(ops, 0, PAGE_H - 122, PAGE_W, 4, GOLD);
  if (logo) {
    const logoWidth = 210;
    const logoHeight = logoWidth / logo.ratio;
    ops.push(
      "q " +
        num(logoWidth) +
        " 0 0 " +
        num(logoHeight) +
        " " +
        num(centreX - logoWidth / 2) +
        " " +
        num(PAGE_H - 118 + (118 - logoHeight) / 2) +
        " cm /Im1 Do Q",
    );
  } else {
    centredOp(ops, PAGE_H - 72, "A1 KITCHEN", "F6", 24, WHITE, centreX, 2);
  }

  // The dish
  centredOp(ops, PAGE_H - 165, "NOW SERVING", "F6", 11, GOLD_DARK, centreX, 3);
  const fit = fitName(dish);
  const blockHeight = fit.lines.length * fit.size * 1.12;
  const middle = (PAGE_H - 190 + 190) / 2;
  let y = middle + blockHeight / 2 - fit.size * 0.8;
  fit.lines.forEach((line) => {
    centredOp(ops, y, line, "F6", fit.size, NAVY, centreX, 0.4);
    y -= fit.size * 1.12;
  });
  const dividerY = middle - blockHeight / 2 - 20;
  lineOp(ops, centreX - 70, dividerY, centreX - 10, dividerY, GOLD, 1);
  lineOp(ops, centreX + 10, dividerY, centreX + 70, dividerY, GOLD, 1);
  diamondOp(ops, centreX, dividerY, 3.5, GOLD);

  // Footer: navy band with the head chef, contact details and QR code
  rectOp(ops, 0, 0, PAGE_W, 175, NAVY);
  rectOp(ops, 0, 175, PAGE_W, 4, GOLD);
  const left = 34;
  textOp(ops, left, 140, "HEAD CHEF", "F2", 8, GOLD, 2.5);
  textOp(ops, left, 114, CHEF_NAME, "F6", 22, WHITE);
  lineOp(ops, left, 100, left + 150, 100, GOLD, 1);
  textOp(ops, left, 82, PHONE_LINE, "F1", 9, WHITE);
  textOp(ops, left, 68, WHATSAPP_LINE, "F1", 9, WHITE);
  wrap(ADDRESS, "F1", 9, 230)
    .slice(0, 2)
    .forEach((line, index) =>
      textOp(ops, left, 54 - index * 13, line, "F1", 9, WHITE),
    );
  textOp(ops, left, 18, WEBSITE_SHOW, "F2", 9, GOLD);

  const qrSize = 100;
  const qrX = PAGE_W - 34 - qrSize;
  const qrY = 44;
  rectOp(ops, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, WHITE);
  qrOp(ops, WEBSITE_URL, qrX, qrY, qrSize);
  centredOp(
    ops,
    24,
    "SCAN FOR OUR WEBSITE",
    "F2",
    6.5,
    GOLD,
    qrX + qrSize / 2,
    1,
  );

  // Gold frame around the whole card
  frameOp(ops, 10, 10, PAGE_W - 20, PAGE_H - 20, GOLD, 1.2);

  return ops.join("\n");
}

/* ---------- The PDF file ---------- */

function toBytes(text) {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function buildPdf(pages, logo, pageW, pageH) {
  const chunks = [];
  const offsets = [];
  let length = 0;
  function push(data) {
    const bytes = typeof data === "string" ? toBytes(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  }
  function object(number, body) {
    offsets[number] = length;
    push(number + " 0 obj\n" + body + "\nendobj\n");
  }

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const first = logo ? 7 : 6;
  const kids = pages.map((_, index) => first + index * 2 + " 0 R").join(" ");
  object(
    2,
    "<< /Type /Pages /Kids [" + kids + "] /Count " + pages.length + " >>",
  );
  object(
    3,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );
  object(
    4,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  );
  object(
    5,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>",
  );

  let pictures = "";
  if (logo) {
    offsets[6] = length;
    push(
      "6 0 obj\n<< /Type /XObject /Subtype /Image /Width " +
        logo.width +
        " /Height " +
        logo.height +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        logo.bytes.length +
        " >>\nstream\n",
    );
    push(logo.bytes);
    push("\nendstream\nendobj\n");
    pictures = " /XObject << /Im1 6 0 R >>";
  }

  pages.forEach((content, index) => {
    const pageNumber = first + index * 2;
    const contentNumber = pageNumber + 1;
    object(
      pageNumber,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
        pageW +
        " " +
        pageH +
        "] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F6 5 0 R >>" +
        pictures +
        " >> /Contents " +
        contentNumber +
        " 0 R >>",
    );
    const bytes = toBytes(content);
    offsets[contentNumber] = length;
    push(
      contentNumber + " 0 obj\n<< /Length " + bytes.length + " >>\nstream\n",
    );
    push(bytes);
    push("\nendstream\nendobj\n");
  });

  const last = first + pages.length * 2 - 1;
  const xrefStart = length;
  let xref = "xref\n0 " + (last + 1) + "\n0000000000 65535 f \n";
  for (let number = 1; number <= last; number += 1) {
    xref += String(offsets[number]).padStart(10, "0") + " 00000 n \n";
  }
  push(xref);
  push(
    "trailer\n<< /Size " +
      (last + 1) +
      " /Root 1 0 R >>\nstartxref\n" +
      xrefStart +
      "\n%%EOF\n",
  );

  const result = new Uint8Array(length);
  let position = 0;
  chunks.forEach((chunk) => {
    result.set(chunk, position);
    position += chunk.length;
  });
  return result;
}

// The logo as a picture for the PDF, on the same navy colour as the band
function loadLogo() {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = function () {
      try {
        // First find the visible part of the logo, so empty edges are cut away
        const fullWidth = image.naturalWidth;
        const fullHeight = image.naturalHeight;
        const probe = document.createElement("canvas");
        probe.width = fullWidth;
        probe.height = fullHeight;
        const probeContext = probe.getContext("2d");
        probeContext.drawImage(image, 0, 0);
        const pixels = probeContext.getImageData(
          0,
          0,
          fullWidth,
          fullHeight,
        ).data;
        const bgR = pixels[0];
        const bgG = pixels[1];
        const bgB = pixels[2];
        let left = fullWidth;
        let right = -1;
        let top = fullHeight;
        let bottom = -1;
        for (let y = 0; y < fullHeight; y += 1) {
          for (let x = 0; x < fullWidth; x += 1) {
            const i = (y * fullWidth + x) * 4;
            const diff =
              Math.abs(pixels[i] - bgR) +
              Math.abs(pixels[i + 1] - bgG) +
              Math.abs(pixels[i + 2] - bgB);
            if (diff > 60) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
        if (right < 0) {
          left = 0;
          top = 0;
          right = fullWidth - 1;
          bottom = fullHeight - 1;
        }
        const pad = Math.round((right - left) * 0.04) + 2;
        left = Math.max(0, left - pad);
        top = Math.max(0, top - pad);
        right = Math.min(fullWidth - 1, right + pad);
        bottom = Math.min(fullHeight - 1, bottom + pad);
        const cropWidth = right - left + 1;
        const cropHeight = bottom - top + 1;

        const width = 900;
        const height = Math.round(width * (cropHeight / cropWidth));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.fillStyle = "#0c2340";
        context.fillRect(0, 0, width, height);
        context.drawImage(
          image,
          left,
          top,
          cropWidth,
          cropHeight,
          0,
          0,
          width,
          height,
        );
        const text = atob(canvas.toDataURL("image/jpeg", 0.95).split(",")[1]);
        const bytes = new Uint8Array(text.length);
        for (let i = 0; i < text.length; i += 1) {
          bytes[i] = text.charCodeAt(i);
        }
        resolve({
          bytes: bytes,
          width: width,
          height: height,
          ratio: width / height,
        });
      } catch (error) {
        resolve(null);
      }
    };
    image.onerror = function () {
      resolve(null);
    };
    image.src = "images/logo-wide.webp";
  });
}

async function makePdf(dishes) {
  const logo = await loadLogo();
  const pages = dishes.map((dish) => cardContent(dish, logo));
  return buildPdf(pages, logo, PAGE_W, PAGE_H);
}

/* ---------- One A4 page with every dish name ---------- */

const A4_W = 595.28;
const A4_H = 841.89;
const MENU_FILE_NAME = "A1-Dish-List-A4.pdf";
let menuBytes = null; // the A4 dish list PDF
let menuUrl = null; // the web address the preview uses for it

// Picks the biggest text size that lets every dish name fit on the page
function fitMenu(dishes) {
  const columns = dishes.length <= 6 ? 1 : dishes.length <= 16 ? 2 : 3;
  const rows = Math.ceil(dishes.length / columns);
  const columnWidth = (A4_W - 120) / columns;
  const availableHeight = 300; // the space between the title and the footer
  for (let size = 26; size >= 9; size -= 1) {
    const rowHeight = size * 2.0;
    const fitsHeight = rows * rowHeight <= availableHeight;
    const fitsWidth = dishes.every(
      (dish) => textWidth(dish, "F6", size, 0) + 30 <= columnWidth,
    );
    if (fitsHeight && fitsWidth) {
      return {
        columns: columns,
        rows: rows,
        size: size,
        rowHeight: rowHeight,
        columnWidth: columnWidth,
      };
    }
  }
  return {
    columns: columns,
    rows: rows,
    size: 9,
    rowHeight: 9 * 2.0,
    columnWidth: columnWidth,
  };
}

function menuContent(dishes, logo) {
  const ops = [];
  const centreX = A4_W / 2;

  // Header: navy band with the logo and the full business name
  rectOp(ops, 0, A4_H - 200, A4_W, 200, NAVY);
  rectOp(ops, 0, A4_H - 204, A4_W, 4, GOLD);
  if (logo) {
    const logoWidth = 260;
    const logoHeight = logoWidth / logo.ratio;
    ops.push(
      "q " +
        num(logoWidth) +
        " 0 0 " +
        num(logoHeight) +
        " " +
        num(centreX - logoWidth / 2) +
        " " +
        num(A4_H - 40 - logoHeight) +
        " cm /Im1 Do Q",
    );
  } else {
    centredOp(ops, A4_H - 80, "A1 KITCHEN", "F6", 30, WHITE, centreX, 2);
  }
  centredOp(
    ops,
    A4_H - 140,
    "AWAN KITCHEN AND CATERING SERVICES",
    "F2",
    12,
    GOLD,
    centreX,
    2,
  );

  // Title
  centredOp(ops, A4_H - 250, "OUR DISHES", "F6", 16, GOLD_DARK, centreX, 4);
  lineOp(ops, centreX - 60, A4_H - 262, centreX + 60, A4_H - 262, GOLD, 1);

  // Every dish name, in reading order
  const fit = fitMenu(dishes);
  dishes.forEach((dish, index) => {
    const column = Math.floor(index / fit.rows);
    const row = index % fit.rows;
    const colCentre =
      fit.columns === 1
        ? centreX
        : 60 + fit.columnWidth * column + fit.columnWidth / 2;
    const y = A4_H - 290 - row * fit.rowHeight - fit.size;
    const width = textWidth(dish, "F6", fit.size, 0);
    textOp(ops, colCentre - width / 2, y, dish, "F6", fit.size, NAVY);
    diamondOp(ops, colCentre - width / 2 - 12, y + fit.size * 0.33, 2.8, GOLD);
  });

  // Footer: navy band with contact details, website and QR code
  rectOp(ops, 0, 0, A4_W, 200, NAVY);
  rectOp(ops, 0, 200, A4_W, 4, GOLD);
  const left = 50;
  textOp(ops, left, 165, "CONTACT US", "F2", 9, GOLD, 2.5);
  lineOp(ops, left, 152, left + 120, 152, GOLD, 1);
  textOp(ops, left, 134, PHONE_LINE, "F1", 11, WHITE);
  textOp(ops, left, 117, WHATSAPP_LINE, "F1", 11, WHITE);
  wrap(ADDRESS, "F1", 11, 300)
    .slice(0, 2)
    .forEach((line, index) =>
      textOp(ops, left, 100 - index * 15, line, "F1", 11, WHITE),
    );
  textOp(ops, left, 52, WEBSITE_SHOW, "F2", 12, GOLD);

  const qrSize = 110;
  const qrX = A4_W - 50 - qrSize;
  const qrY = 52;
  rectOp(ops, qrX - 7, qrY - 7, qrSize + 14, qrSize + 14, WHITE);
  qrOp(ops, WEBSITE_URL, qrX, qrY, qrSize);
  centredOp(
    ops,
    30,
    "SCAN FOR OUR WEBSITE",
    "F2",
    7,
    GOLD,
    qrX + qrSize / 2,
    1,
  );

  // Gold frame around the page
  frameOp(ops, 12, 12, A4_W - 24, A4_H - 24, GOLD, 1.2);

  return ops.join("\n");
}

async function makeMenuPdf(dishes) {
  const logo = await loadLogo();
  return buildPdf([menuContent(dishes, logo)], logo, A4_W, A4_H);
}

// Makes the A4 list once for the current dish names, and reuses it until they change
async function ensureMenu() {
  if (menuBytes) {
    return true;
  }
  const dishes = checkDishes();
  if (!dishes) {
    return false;
  }
  say("Making the A4 dish list. Please wait...");
  menuBytes = await makeMenuPdf(dishes);
  if (menuUrl) {
    URL.revokeObjectURL(menuUrl);
  }
  menuUrl = URL.createObjectURL(
    new Blob([menuBytes], { type: "application/pdf" }),
  );
  previewFrame.src = menuUrl;
  previewSection.hidden = false;
  say(
    "A4 dish list ready with " +
      dishes.length +
      " dish(es). Check the preview below, then press Download or Print.",
  );
  return true;
}

document.getElementById("menu-button").addEventListener("click", async () => {
  menuBytes = null;
  await ensureMenu();
});

document
  .getElementById("menu-download-button")
  .addEventListener("click", async () => {
    if (!(await ensureMenu())) {
      return;
    }
    const link = document.createElement("a");
    link.href = menuUrl;
    link.download = MENU_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

document.getElementById("menu-print-button").addEventListener("click", () => {
  // Opens straight away so the browser does not block it as a pop-up
  if (!menuBytes) {
    say("Press Make A4 dish list first, then Print.");
    return;
  }
  window.open(menuUrl, "_blank");
});

/* ---------- Two A5 cards on one A4 sheet (landscape), for cutting ---------- */

const A4_LAND_W = 841.89;
const A4_LAND_H = 595.28;
const SHEET_FILE_NAME = "A1-Dish-Name-Cards-Cut-Sheet-A4.pdf";

// Places one card on the sheet, moved sideways by dx points
function cardOpsAt(dish, logo, dx) {
  return "q 1 0 0 1 " + num(dx) + " 0 cm\n" + cardContent(dish, logo) + "\nQ";
}

async function makeCutSheetPdf(dishes) {
  const logo = await loadLogo();
  const sideGap = (A4_LAND_W - PAGE_W * 2) / 2;
  const cutX = A4_LAND_W / 2;
  const pages = [];
  for (let i = 0; i < dishes.length; i += 2) {
    const ops = [cardOpsAt(dishes[i], logo, sideGap)];
    if (dishes[i + 1]) {
      ops.push(cardOpsAt(dishes[i + 1], logo, sideGap + PAGE_W));
    }
    // Dotted grey cut line down the middle of the sheet
    ops.push(
      "0.55 0.55 0.55 RG 0.6 w [4 3] 0 d " +
        num(cutX) +
        " 0 m " +
        num(cutX) +
        " " +
        num(A4_LAND_H) +
        " l S [] 0 d",
    );
    pages.push(ops.join("\n"));
  }
  return buildPdf(pages, logo, A4_LAND_W, A4_LAND_H);
}

document
  .getElementById("sheet-download-button")
  .addEventListener("click", async () => {
    const dishes = checkDishes();
    if (!dishes) {
      return;
    }
    say("Making the cut sheets. Please wait...");
    const bytes = await makeCutSheetPdf(dishes);
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = SHEET_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    say(
      Math.ceil(dishes.length / 2) +
        " A4 sheet(s) downloaded. Print at 100% on A4 landscape, then cut along the dotted line.",
    );
  });

/* ---------- Four smaller (A6-size) cards on one A4 sheet, for cutting ---------- */

// The card is shrunk so that its height is 419.5 points (A6 size), which fits four across the A4 page
const CARD4_SCALE = 419.5 / PAGE_H;
const CARD4_FILE_NAME = "A1-Dish-Name-Cards-4-per-A4.pdf";

// Places one card on the sheet: scaled down, with its bottom-left corner at (dx, dy)
function card4OpsAt(dish, logo, dx, dy) {
  return (
    "q " +
    CARD4_SCALE.toFixed(4) +
    " 0 0 " +
    CARD4_SCALE.toFixed(4) +
    " " +
    num(dx) +
    " " +
    num(dy) +
    " cm\n" +
    cardContent(dish, logo) +
    "\nQ"
  );
}

async function makeCard4SheetPdf(dishes) {
  const logo = await loadLogo();
  const cardW = PAGE_W * CARD4_SCALE;
  const cardH = PAGE_H * CARD4_SCALE;
  const left = (A4_W - cardW * 2) / 2;
  const bottom = (A4_H - cardH * 2) / 2;
  const cutX = left + cardW;
  const cutY = bottom + cardH;
  const pages = [];
  for (let i = 0; i < dishes.length; i += 4) {
    const ops = [];
    for (let k = 0; k < 4 && i + k < dishes.length; k += 1) {
      const col = k % 2;
      const row = Math.floor(k / 2);
      ops.push(
        card4OpsAt(
          dishes[i + k],
          logo,
          left + col * cardW,
          bottom + (1 - row) * cardH,
        ),
      );
    }
    // Dotted grey cut lines across the middle of the sheet
    ops.push(
      "0.55 0.55 0.55 RG 0.6 w [4 3] 0 d " +
        num(cutX) +
        " 0 m " +
        num(cutX) +
        " " +
        num(A4_H) +
        " l S 0 " +
        num(cutY) +
        " m " +
        num(A4_W) +
        " " +
        num(cutY) +
        " l S [] 0 d",
    );
    pages.push(ops.join("\n"));
  }
  return buildPdf(pages, logo, A4_W, A4_H);
}

document
  .getElementById("sheet4-download-button")
  .addEventListener("click", async () => {
    const dishes = checkDishes();
    if (!dishes) {
      return;
    }
    say("Making the 4-per-A4 sheets. Please wait...");
    const bytes = await makeCard4SheetPdf(dishes);
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = CARD4_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    say(
      Math.ceil(dishes.length / 4) +
        " A4 sheet(s) downloaded. Print at 100% on A4 portrait, then cut along the dotted lines.",
    );
  });

/* ---------- Buttons ---------- */

// One dish per line; blank lines are ignored
function dishNames() {
  return dishBox.value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

// Checks the list. Returns the dishes, or null when something needs fixing.
function checkDishes() {
  const dishes = dishNames();
  if (dishes.length === 0) {
    say("Type at least one dish name first.");
    return null;
  }
  if (dishes.length > MAX_DISHES) {
    say("Please keep it to " + MAX_DISHES + " dishes at a time.");
    return null;
  }
  if (dishes.some((dish) => dish.length > MAX_LETTERS)) {
    say(
      "Some dish names are too long. Keep each name under " +
        MAX_LETTERS +
        " letters.",
    );
    return null;
  }
  return dishes;
}

function showPreview() {
  if (pdfUrl) {
    URL.revokeObjectURL(pdfUrl);
  }
  pdfUrl = URL.createObjectURL(
    new Blob([pdfBytes], { type: "application/pdf" }),
  );
  previewFrame.src = pdfUrl;
  previewSection.hidden = false;
}

// Makes the PDF once for the current list, and reuses it until the list changes
async function ensurePdf() {
  if (pdfBytes) {
    return true;
  }
  const dishes = checkDishes();
  if (!dishes) {
    return false;
  }
  say("Making the cards. Please wait...");
  pdfBytes = await makePdf(dishes);
  showPreview();
  say(
    dishes.length +
      " card(s) ready. Check the preview below, then press Download PDF or Print cards.",
  );
  return true;
}

document.getElementById("make-button").addEventListener("click", async () => {
  pdfBytes = null;
  await ensurePdf();
});

document
  .getElementById("download-button")
  .addEventListener("click", async () => {
    if (!(await ensurePdf())) {
      return;
    }
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
  });

document.getElementById("print-button").addEventListener("click", () => {
  // Opens straight away so the browser does not block it as a pop-up
  if (!pdfBytes) {
    say("Press Make cards first, then Print cards.");
    return;
  }
  window.open(pdfUrl, "_blank");
});

dishBox.addEventListener("input", () => {
  pdfBytes = null;
  menuBytes = null;
});

document.getElementById("clear-button").addEventListener("click", () => {
  dishBox.value = "";
  pdfBytes = null;
  menuBytes = null;
  previewFrame.removeAttribute("src");
  previewSection.hidden = true;
  say("Cleared.");
});

document
  .getElementById("signout-button")
  .addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "staff-login.html";
  });

async function start() {
  const { data: session } = await supabaseClient.auth.getSession();
  if (!session || !session.session) {
    window.location.href = "staff-login.html";
    return;
  }
  const { data: info, error } = await supabaseClient.rpc("my_staff_info");
  if (error || !info) {
    await supabaseClient.auth.signOut();
    window.location.href = "staff-login.html";
    return;
  }
  welcome.textContent =
    "Signed in as " +
    info.full_name +
    ". Cards show the head chef: " +
    CHEF_NAME +
    ".";
}

start();
