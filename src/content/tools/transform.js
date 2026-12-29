const transformFrame = node("div", "transform-frame");
const transformSize = node("div", "tag");
const resizeHandles = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0],
};
const moveDirections = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
let transformGesture;

transformFrame.hidden = true;
transformFrame.setAttribute("aria-hidden", "true");
for (const [handle, [x, y]] of Object.entries(resizeHandles)) {
  const grip = node(
    "span",
    x && y ? "resize-grip resize-corner" : "resize-grip",
  );
  grip.dataset.resize = handle;
  grip.style.left = (x + 1) * 50 + "%";
  grip.style.top = (y + 1) * 50 + "%";
  transformFrame.append(grip);
}
transformFrame.append(transformSize);

function canTransform(el) {
  if (!el || el.namespaceURI !== "http://www.w3.org/1999/xhtml") return false;
  const doc = el.ownerDocument;
  return (
    el !== doc.body &&
    el !== doc.documentElement &&
    el.getClientRects().length > 0
  );
}

function containsPoint(rect, x, y) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function paintTransform() {
  const active = mode === "transform" && canTransform(selected);
  transformFrame.hidden = !active;
  const rect = active && rectOf(selected);
  surface.classList.toggle(
    "can-move",
    !!rect && tracking && containsPoint(rect, pointer.x, pointer.y),
  );
  if (!rect) return;
  Object.assign(transformFrame.style, {
    left: rect.left + "px",
    top: rect.top + "px",
    width: rect.width + "px",
    height: rect.height + "px",
  });
  transformSize.textContent = sizeOf(rect);
  transformSize.classList.toggle("below", rect.top < 30);
}

function selectTransform(el) {
  const available = canTransform(el);
  select(available ? el : null);
  notify(msg(available ? "transformSelected" : "transformUnavailable"));
}

function startTransform(event) {
  if (
    mode !== "transform" ||
    !event.isTrusted ||
    !event.isPrimary ||
    event.button !== 0
  )
    return;
  event.preventDefault();
  help.hidden = palette.hidden = true;
  const { clientX: x, clientY: y, pointerId } = event;
  const grip = event.target.dataset.resize;
  const el = selected;
  if (!canTransform(el) || (!grip && !containsPoint(rectOf(el), x, y))) {
    selectTransform(hit(x, y));
    return;
  }
  const target = event.currentTarget;
  target.setPointerCapture(pointerId);
  transformGesture = { el, x, y, grip, pointerId, target };
}

function boxScale(el, rect) {
  return [
    el.offsetWidth ? rect.width / el.offsetWidth || 1 : 1,
    el.offsetHeight ? rect.height / el.offsetHeight || 1 : 1,
  ];
}

function moveScale(el, style) {
  let parent = parentOf(el);
  while (parent && (!parent.offsetWidth || !parent.offsetHeight))
    parent = parentOf(parent);
  const zoom = Number(style.zoom) || 1;
  return (parent ? boxScale(parent, rectOf(parent)) : [1, 1]).map(
    (axis) => axis * zoom,
  );
}

function translationParts(value) {
  if (value === "none") return [];
  let depth = 0;
  let start = 0;
  const parts = [];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (!depth && value[i] === " ") {
      if (i > start) parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts;
}

function translateElement(el, translation, dx, dy) {
  const [x = "0px", y = "0px", z] = translation;
  const add = (value, delta) => {
    if (!delta) return value;
    if (value.endsWith("px") && Number.isFinite(parseFloat(value)))
      return px(parseFloat(value) + delta) + "px";
    return `calc(${value} + ${px(delta)}px)`;
  };
  el.style.setProperty(
    "translate",
    [add(x, dx), add(y, dy), ...(z ? [z] : [])].join(" "),
    "important",
  );
}

function boxSize(el, style, axis) {
  const value = parseFloat(style[axis]);
  if (Number.isFinite(value)) return value;
  const size = axis === "width" ? el.offsetWidth : el.offsetHeight;
  if (style.boxSizing === "border-box") return size;
  const edges = axis === "width" ? ["Left", "Right"] : ["Top", "Bottom"];
  return edges.reduce(
    (result, edge) =>
      result -
      parseFloat(style["padding" + edge]) -
      parseFloat(style["border" + edge + "Width"]),
    size,
  );
}

function prepareTransform(gesture) {
  const { el, grip } = gesture;
  const style = el.ownerDocument.defaultView.getComputedStyle(el);
  const rect = rectOf(el);
  const [horizontal, vertical] = resizeHandles[grip] || [0, 0];
  const inline =
    !!grip &&
    style.display === "inline" &&
    (style.width === "auto" || style.height === "auto");
  const names = [
    ...(inline ? ["display"] : []),
    ...(horizontal ? ["width"] : []),
    ...(vertical ? ["height"] : []),
    "translate",
  ];
  Object.assign(gesture, {
    before: new Map(names.map((name) => [name, snapshot(el, name)])),
    transition: snapshot(el, "transition-property"),
    translation: translationParts(style.translate),
    moveScale: moveScale(el, style),
    resizeScale: boxScale(el, rect),
    width: boxSize(el, style, "width"),
    height: boxSize(el, style, "height"),
    rect,
    horizontal,
    vertical,
    inline,
  });
  el.style.setProperty("transition-property", "none", "important");
  app.dataset.transforming = grip || "move";
  hint.hidden = true;
  hideTip();
  hover = null;
  paint();
}

function resizeElement(gesture, dx, dy, proportional) {
  const { el, horizontal, vertical, width, height, rect, resizeScale, inline } =
    gesture;
  let deltaWidth = horizontal * dx;
  let deltaHeight = vertical * dy;
  if (proportional && horizontal && vertical && rect.width && rect.height) {
    const x = deltaWidth / rect.width;
    const y = deltaHeight / rect.height;
    const factor = Math.abs(x) > Math.abs(y) ? x : y;
    deltaWidth = rect.width * factor;
    deltaHeight = rect.height * factor;
  }
  if (inline) el.style.setProperty("display", "inline-block", "important");
  if (horizontal)
    el.style.setProperty(
      "width",
      px(Math.max(0, width + deltaWidth / resizeScale[0])) + "px",
      "important",
    );
  if (vertical)
    el.style.setProperty(
      "height",
      px(Math.max(0, height + deltaHeight / resizeScale[1])) + "px",
      "important",
    );

  // The opposite corner stays put even when the layout centers or aligns the resized box.
  restoreStyle(el, gesture.before.get("translate"));
  const resized = rectOf(el);
  const x =
    horizontal < 0 ? rect.right - resized.right : rect.left - resized.left;
  const y =
    vertical < 0 ? rect.bottom - resized.bottom : rect.top - resized.top;
  if (Math.abs(x) >= 0.02 || Math.abs(y) >= 0.02)
    translateElement(
      el,
      gesture.translation,
      x / gesture.moveScale[0],
      y / gesture.moveScale[1],
    );
}

function updateTransform(event) {
  const gesture = transformGesture;
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  if (!gesture.el.isConnected) return finishTransform(true);
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.before) {
    if (Math.hypot(dx, dy) < 3) return;
    prepareTransform(gesture);
  }
  if (
    gesture.grip
      ? !((gesture.horizontal && dx) || (gesture.vertical && dy))
      : !dx && !dy
  ) {
    for (const before of gesture.before.values())
      restoreStyle(gesture.el, before);
  } else if (gesture.grip) {
    resizeElement(gesture, dx, dy, event.shiftKey);
  } else {
    const [x, y] = gesture.moveScale;
    translateElement(gesture.el, gesture.translation, dx / x, dy / y);
  }
  paintTransform();
}

function finishTransform(cancel = false) {
  const gesture = transformGesture;
  if (!gesture) return;
  transformGesture = null;
  const { el, before, transition, target, pointerId } = gesture;
  if (target.hasPointerCapture(pointerId))
    target.releasePointerCapture(pointerId);
  delete app.dataset.transforming;
  if (before) {
    if (cancel) for (const style of before.values()) restoreStyle(el, style);
    restoreStyle(el, transition);
    if (!cancel) rememberStyles(el, before);
  }
  paintTransform();
}

function endTransform(event) {
  const gesture = transformGesture;
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  updateTransform(event);
  finishTransform();
  if (!gesture.before && !gesture.grip)
    selectTransform(hit(event.clientX, event.clientY));
}

function nudgeTransform(key, step) {
  const el = selected;
  const before = snapshot(el, "translate");
  const style = el.ownerDocument.defaultView.getComputedStyle(el);
  const [x, y] = moveDirections[key];
  translateElement(el, translationParts(style.translate), x * step, y * step);
  rememberStyle(el, "translate", before);
  paint();
}
