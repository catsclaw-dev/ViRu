const demo = document.currentScript?.hasAttribute("data-viru-demo") === true;
const session = "__viruInspector";
if (globalThis[session]) {
  globalThis[session].toggle();
  return;
}

const host = node("div");
host.setAttribute("data-viru", "");
host.lang = msg("interfaceLanguage");
host.dir = "ltr";
host.style.cssText =
  "all:initial!important;position:fixed!important;inset:0!important;display:block!important;pointer-events:none!important;z-index:2147483647!important;isolation:isolate!important";
const shadow = host.attachShadow({ mode: demo ? "open" : "closed" });
const sheet = new CSSStyleSheet();
sheet.replaceSync(uiCSS);
shadow.adoptedStyleSheets = [sheet];
const surface = node("div", "surface");
const overlay = node("div", "overlay");
const bar = node("div", "floating bar");
const hint = node("div", "hint");
const tip = node("div", "tip");
const panel = node("aside", "floating panel");
const help = node("div", "floating help");
const app = node(
  "div",
  "app",
  photo,
  surface,
  overlay,
  transformFrame,
  magnifier,
  panel,
  bar,
  help,
  palette,
  hint,
  tip,
);
shadow.append(app);
bar.setAttribute("role", "toolbar");
bar.ariaLabel = "Viru";
hint.setAttribute("role", "status");
let dragging = false,
  mode,
  hover,
  anchor,
  pinned,
  controller,
  tick;
let pointer = { x: 0, y: 0 },
  tracking = false,
  lastBounds;
panel.hidden = help.hidden = tip.hidden = hint.hidden = true;

function fit(el) {
  if (el.hidden || !el.style.left) return;
  const r = el.getBoundingClientRect();
  place(el, r.left, r.top);
}

function paint() {
  overlay.replaceChildren();
  paintTransform();
  if (writing || mode === "picker" || mode === "hand") return;
  if (mode === "inspect" && selected) {
    outline(selected, "selected");
    dimensions.textContent = sizeOf(rectOf(selected));
  }
  if (mode === "ruler") {
    const other = pinned || hover;
    if (anchor) outline(anchor, "selected", !other || other === anchor);
    if (other && other !== anchor) {
      outline(other, "hovered", !anchor);
      if (anchor) drawMeasures(anchor, other);
    }
  } else if (hover && (hover !== selected || mode === "text")) {
    outline(hover, "hovered");
  }
}

function updateHover() {
  if (!tracking || writing || pinned || mode === "hand" || mode === "picker")
    return;
  const next = hit(pointer.x, pointer.y);
  if (hover !== next) {
    hover = next;
    paint();
  }
}

function watch() {
  if (!controller) return;
  if (!host.isConnected) return close();
  if (selected && !selected.isConnected) {
    finishTransform(true);
    select(null);
  }
  if (anchor && !anchor.isConnected) anchor = pinned = null;
  if (pinned && !pinned.isConnected) pinned = null;
  if (hover && !hover.isConnected) hover = null;
  if (mode !== "picker" && mode !== "hand" && !writing) {
    const bounds = [selected, anchor, pinned, hover]
      .map((el) => {
        if (!el) return "";
        const r = rectOf(el);
        return [r.x, r.y, r.width, r.height].join();
      })
      .join("/");
    if (bounds !== lastBounds) {
      lastBounds = bounds;
      paint();
    }
  }
  tick = requestAnimationFrame(watch);
}

function setMode(next, explain = true) {
  finishTransform(true);
  finishText();
  finishStyle();
  clearPicker();
  hideTip();
  mode = next;
  hover = anchor = pinned = null;
  tracking = false;
  surface.hidden = mode === "hand";
  app.dataset.mode = mode;
  help.hidden = hint.hidden = true;
  for (const btn of bar.querySelectorAll("[data-mode]"))
    btn.ariaPressed = btn.dataset.mode === mode;
  refreshPanel();
  paint();
  if (mode === "picker") startPicker();
  else if (explain && mode === "transform" && canTransform(selected))
    notify(msg("transformSelected"));
  else if (explain && !(mode === "inspect" && selected))
    notify(modes[mode][2], mode === "ruler");
}

function clickPage(event) {
  if (!event.isTrusted) return;
  event.preventDefault();
  event.stopPropagation();
  if (mode === "transform") return;
  const { clientX: x, clientY: y } = event;
  finishStyle();
  help.hidden = palette.hidden = true;
  if (mode === "picker") {
    sampleAt(x, y);
    if (sample) choose(sample);
    return;
  }
  const el = hover || hit(x, y);
  if (!el) return;
  if (mode === "ruler") {
    if (!anchor || pinned) {
      anchor = pinned ? hit(x, y) : el;
      pinned = null;
      hover = anchor;
      notify(msg("rulerHoverSecond"), true);
    } else if (el !== anchor) {
      pinned = el;
      notify(msg("rulerPinned"));
    }
    paint();
  } else if (mode === "text") beginText(el, x, y);
  else select(el);
}

function keydown(event) {
  if (!event.isTrusted || event.isComposing || writing) return;
  const focus = shadow.activeElement;
  if (focus?.matches("input,textarea")) {
    if (focus.type === "search" && event.key === "Escape") focus.blur();
    return;
  }
  const command = event.metaKey || event.ctrlKey;
  if (
    mode === "hand" &&
    (command ||
      event.target.closest?.("input,textarea,select,[contenteditable]"))
  )
    return;
  if (event.altKey) return;
  if (event.key === "Escape") {
    if (transformGesture) finishTransform(true);
    else if (!help.hidden || !palette.hidden)
      help.hidden = palette.hidden = true;
    else close();
  } else if (command && ["KeyZ", "KeyY"].includes(event.code)) {
    stepHistory(event.shiftKey || event.code === "KeyY");
  } else if (
    !command &&
    mode === "transform" &&
    canTransform(selected) &&
    Object.hasOwn(moveDirections, event.key)
  ) {
    if (!transformGesture) nudgeTransform(event.key, event.shiftKey ? 10 : 1);
  } else if (!command && event.key === "?") toggleHelp();
  else if (
    !command &&
    tracking &&
    !pinned &&
    ["inspect", "ruler"].includes(mode) &&
    ["BracketLeft", "BracketRight"].includes(event.code)
  ) {
    const stack = [...layers(pointer.x, pointer.y)];
    const delta = event.code === "BracketLeft" ? -1 : 1;
    hover = stack[(stack.indexOf(hover) + delta + stack.length) % stack.length];
    paint();
  } else if (
    !command &&
    ["ArrowUp", "ArrowDown"].includes(event.key) &&
    ((mode === "inspect" && selected) ||
      (mode === "ruler" && (anchor || hover)))
  ) {
    selectRelative(event.key === "ArrowUp");
  } else {
    const match = Object.keys(modes).find(
      (name) => "Key" + modes[name][0] === event.code,
    );
    if (command || event.shiftKey || !match) return;
    if (!event.repeat) setMode(match);
  }
  event.preventDefault();
  event.stopImmediatePropagation();
}

// The transparent picking surface catches clicks. Forward wheel input to the
// nearest scrollable ancestor, retaining native page scrolling everywhere else.
function scrollSurface(event) {
  if (event.ctrlKey) return;
  if (mode === "picker" || transformGesture) {
    event.preventDefault();
    return;
  }
  const { deltaX, deltaY } = event;
  for (let el = hit(event.clientX, event.clientY); el; el = parentOf(el)) {
    if (el === document.scrollingElement) return;
    const style = getComputedStyle(el);
    const canScroll = (axis, pos, max, delta) =>
      /auto|scroll/.test(axis) &&
      (delta < 0 ? pos > 0 : delta > 0 && pos < max - 0.5);
    if (
      canScroll(
        style.overflowY,
        el.scrollTop,
        el.scrollHeight - el.clientHeight,
        deltaY,
      ) ||
      canScroll(
        style.overflowX,
        el.scrollLeft,
        el.scrollWidth - el.clientWidth,
        deltaX,
      )
    ) {
      event.preventDefault();
      const unit = [1, 16, el.clientHeight][event.deltaMode];
      el.scrollBy(deltaX * unit, deltaY * unit);
      return;
    }
  }
}

function open(initial) {
  document.documentElement.append(host);
  if (host.showPopover) {
    host.popover = "manual";
    host.showPopover();
  }
  controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  window.addEventListener("keydown", keydown, options);
  window.addEventListener("scroll", updateHover, options);
  window.addEventListener(
    "resize",
    () => {
      if (mode === "picker") setMode("inspect", false);
      if (!editing) syncFields();
      fit(bar);
      fit(panel);
      alignInfo();
      paint();
    },
    options,
  );
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (writing && !event.composedPath().includes(writing.span)) {
        finishText();
        if (!event.composedPath().includes(host)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }
    },
    options,
  );
  window.addEventListener("pagehide", close, options);
  window.addEventListener("blur", () => finishTransform(true), {
    signal: controller.signal,
  });
  selected = initial?.nodeType === 1 ? initial : null;
  setMode("inspect");
  watch();
}

function close() {
  finishTransform(true);
  finishText();
  finishStyle();
  clearPicker();
  clearTimeout(messageTimer);
  controller?.abort();
  controller = null;
  cancelAnimationFrame(tick);
  host.remove();
  selected = anchor = hover = pinned = null;
}

surface.onpointermove = (event) => {
  if (transformGesture) return;
  pointer = { x: event.clientX, y: event.clientY };
  tracking = true;
  if (mode === "picker") sampleAt(pointer.x, pointer.y);
  else {
    updateHover();
    if (mode === "transform") paintTransform();
  }
};
surface.onpointerleave = () => {
  if (transformGesture) return;
  tracking = false;
  hover = null;
  magnifier.hidden = true;
  paint();
};
surface.onclick = clickPage;
surface.onpointerdown = transformFrame.onpointerdown = startTransform;
surface.addEventListener("wheel", scrollSurface, { passive: false });
transformFrame.addEventListener("wheel", scrollSurface, { passive: false });
app.onpointermove = updateTransform;
app.onpointerup = endTransform;
app.onpointercancel = app.onlostpointercapture = (event) => {
  if (event.pointerId === transformGesture?.pointerId) finishTransform(true);
};
for (const type of [
  "click",
  "pointerdown",
  "pointerup",
  "mousedown",
  "mouseup",
  "dblclick",
  "input",
  "keydown",
  "keyup",
]) {
  app.addEventListener(type, (event) => event.stopPropagation());
}
buildUI();
globalThis[session] = { toggle: () => (host.isConnected ? close() : open()) };
open(demo ? document.querySelector(".hero-title") : null);
