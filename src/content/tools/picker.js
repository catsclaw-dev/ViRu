const photo = node("canvas", "photo");
const zoom = node("canvas");
zoom.width = zoom.height = 11;
const magnifier = node("div", "magnifier", zoom, node("i"), node("strong"));
const colorStatus = node("span");
const palette = node("div", "floating palette");
const recent = [];
let frame,
  sample,
  captureId = 0,
  nativePicker;

function clearPicker() {
  captureId++;
  nativePicker?.abort();
  nativePicker = null;
  frame = sample = null;
  photo.width = photo.height = 0;
  photo.hidden = magnifier.hidden = palette.hidden = true;
  surface.hidden = false;
  app.style.opacity = "";
}

async function startPicker() {
  const request = ++captureId;
  // Keep the click shield active while the browser is making the snapshot.
  app.style.opacity = "0";
  try {
    if (demo) {
      if (!window.EyeDropper) throw new Error("EyeDropper not available");
      nativePicker = new AbortController();
      const { sRGBHex } = await new EyeDropper().open({
        signal: nativePicker.signal,
      });
      if (request === captureId) choose(sRGBHex.toUpperCase());
      return;
    }
    // Wait until the tools are absent from the composited tab.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    if (request !== captureId) return;
    const { png } = await (globalThis.browser ?? chrome).runtime.sendMessage(
      "viru:capture",
    );
    if (!png) throw new Error("No image returned");
    const bytes = Uint8Array.from(atob(png.split(",")[1]), (c) =>
      c.charCodeAt(0),
    );
    const bitmap = await createImageBitmap(
      new Blob([bytes], { type: "image/png" }),
    );
    if (request !== captureId) {
      bitmap.close();
      return;
    }
    photo.width = bitmap.width;
    photo.height = bitmap.height;
    frame = photo.getContext("2d", { willReadFrequently: true });
    frame.drawImage(bitmap, 0, 0);
    bitmap.close();
    photo.hidden = false;
    app.style.opacity = "";
    // The full-size frozen frame keeps the sampled pixel aligned even on video.
    notify(modes.picker[2]);
    sampleAt(pointer.x, pointer.y);
  } catch (error) {
    if (request !== captureId) return;
    setMode("inspect", false);
    if (error.name === "AbortError") return;
    console.warn("Viru picker unavailable", error);
    notify(demo ? msg("pickerNeedsExtension") : msg("captureFailed"));
  }
}

function sampleAt(x, y) {
  if (!frame) return;
  const u = clamp(
    Math.floor((x * photo.width) / innerWidth),
    0,
    photo.width - 1,
  );
  const v = clamp(
    Math.floor((y * photo.height) / innerHeight),
    0,
    photo.height - 1,
  );
  const pixels = frame.getImageData(u - 5, v - 5, 11, 11);
  const center = 4 * (5 * 11 + 5);
  sample = hex(pixels.data.slice(center, center + 3));
  zoom.getContext("2d").putImageData(pixels, 0, 0);
  magnifier.lastChild.textContent = sample;
  magnifier.hidden = false;
  place(
    magnifier,
    x + (x + 148 < innerWidth ? 18 : -144),
    y + (y + 176 < innerHeight ? 18 : -170),
  );
}

function choose(value) {
  setMode("inspect", false);
  if (!recent.includes(value)) {
    recent.unshift(value);
    recent.length = Math.min(recent.length, 6);
  }
  showColor(value);
  copy(value, msg("hexCopied"));
}

function showColor(value) {
  const rgb = value
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16));
  const swatch = node("i", "chip");
  swatch.style.backgroundColor = value;
  const info = node("div", "", node("strong", "", value), colorStatus);
  const again = button(
    "picker",
    msg("pickAgain"),
    () => setMode("picker"),
    modes.picker[0],
  );
  const dismiss = button("close", msg("closeColor"), () => {
    palette.hidden = true;
  });
  palette.replaceChildren(node("header", "", swatch, info, again, dismiss));
  const actions = node("div", "actions");
  function add(label, callback) {
    const btn = node("button", "", label);
    btn.onclick = callback;
    actions.append(btn);
  }
  add("HEX", () => copy(value, msg("hexCopied")));
  add("RGB", () => copy(`rgb(${rgb.join(", ")})`, msg("rgbCopied")));
  if (selected) {
    add(msg("textColor"), () => applyProperty("color", value));
    add(msg("backgroundColor"), () => applyProperty("background-color", value));
  }
  colorStatus.textContent = msg("pixelColor");
  palette.append(actions);
  if (recent.length > 1) {
    const colors = node("div", "recent");
    for (const color of recent) {
      const btn = node("button", "chip");
      btn.style.backgroundColor = color;
      btn.ariaLabel = btn.title = color;
      btn.onclick = () => showColor(color);
      colors.append(btn);
    }
    palette.append(colors);
  }
  palette.hidden = false;
  alignInfo();
}
