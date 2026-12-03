/*
  A1 KITCHEN: PHOTO HELPER FOR GIFTS
  Turns a photo from the phone (camera or gallery) into a small square
  JPEG picture, ready for the appreciation certificate. The photo is made
  small on the phone itself, so it uploads quickly on mobile data.
  For an organisation's logo, the whole logo is kept (nothing is cut off)
  and placed in the middle of a white square.
*/
const A1GiftPhoto = (function () {
  const SIZE = 560;
  const MAX_CHARS = 330000;
  const MAX_FILE = 20 * 1024 * 1024;

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("unreadable"));
      };
      image.src = url;
    });
  }

  // Returns a "data:image/jpeg;base64,..." picture, or throws a friendly error.
  // kind is "logo" for an organisation's logo, otherwise a photo of a person.
  async function fromFile(file, kind) {
    const isLogo = kind === "logo";
    if (!file) {
      throw new Error("Please choose a photo.");
    }
    if (!/^image\//.test(file.type || "image/")) {
      throw new Error("Please choose a photo (a picture file).");
    }
    if (file.size > MAX_FILE) {
      throw new Error("This photo is too big. Please choose a smaller one.");
    }
    let image;
    try {
      image = await loadImage(file);
    } catch (error) {
      throw new Error(
        "We could not open this photo. Please take a new photo or choose another one.",
      );
    }
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const smallest = isLogo ? 40 : 120;
    if (width < smallest || height < smallest) {
      throw new Error(
        "This picture is too small. Please choose a clearer one.",
      );
    }
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, SIZE, SIZE);
    context.imageSmoothingQuality = "high";
    if (isLogo) {
      // The whole logo fits inside the round frame, on white
      const room = SIZE * 0.68;
      const scale = Math.min(room / width, room / height);
      const w = width * scale;
      const h = height * scale;
      context.drawImage(image, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
    } else {
      // Square crop from the middle, a little higher than centre (faces sit high)
      const side = Math.min(width, height);
      const sx = (width - side) / 2;
      const sy = Math.max(0, (height - side) * 0.35);
      context.drawImage(image, sx, sy, side, side, 0, 0, SIZE, SIZE);
    }
    let quality = 0.86;
    let data = canvas.toDataURL("image/jpeg", quality);
    while (data.length > MAX_CHARS && quality > 0.4) {
      quality -= 0.08;
      data = canvas.toDataURL("image/jpeg", quality);
    }
    if (
      data.length > MAX_CHARS ||
      data.indexOf("data:image/jpeg;base64,") !== 0
    ) {
      throw new Error(
        "We could not prepare this photo. Please choose another one.",
      );
    }
    return data;
  }

  return { fromFile: fromFile };
})();
