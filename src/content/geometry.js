const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const px = (n) => Math.round(n * 100) / 100;
const sizeOf = (r) => `${px(r.width)} × ${px(r.height)}`;
const mid = (a, b) => (a + b) / 2;

function containsRect(a, b) {
  return (
    a.left <= b.left &&
    a.right >= b.right &&
    a.top <= b.top &&
    a.bottom >= b.bottom
  );
}

// Coordinates stay in CSS pixels. Negative distances represent intersection depths.
function measure(a, b) {
  const segments = [];
  function add(axis, start, end, cross, sign = 1) {
    segments.push({
      axis,
      start,
      end,
      cross,
      value: px(Math.abs(end - start) * sign),
    });
  }
  if (containsRect(a, b) || containsRect(b, a)) {
    const [outer, inner] = containsRect(a, b) ? [a, b] : [b, a];
    const x = mid(inner.left, inner.right),
      y = mid(inner.top, inner.bottom);
    add("x", outer.left, inner.left, y);
    add("x", inner.right, outer.right, y);
    add("y", outer.top, inner.top, x);
    add("y", inner.bottom, outer.bottom, x);
  } else {
    const left = Math.max(a.left, b.left),
      right = Math.min(a.right, b.right);
    const top = Math.max(a.top, b.top),
      bottom = Math.min(a.bottom, b.bottom);
    if (left >= right)
      add("x", right, left, top > bottom ? bottom : mid(top, bottom));
    const lower = a.top > b.top ? a : b;
    const corner = lower.left === left ? left : right;
    if (top >= bottom)
      add("y", bottom, top, left > right ? corner : mid(left, right));
    if (left < right && top < bottom) {
      add("x", left, right, mid(top, bottom), -1);
      add("y", top, bottom, mid(left, right), -1);
    }
  }
  return segments;
}

function parentOf(el) {
  return (
    el.parentElement ||
    el.getRootNode().host ||
    el.ownerDocument.defaultView?.frameElement
  );
}

function frameScale(frame) {
  const r = frame.getBoundingClientRect();
  const x = r.width / frame.offsetWidth || 1,
    y = r.height / frame.offsetHeight || 1;
  return {
    x,
    y,
    left: r.left + frame.clientLeft * x,
    top: r.top + frame.clientTop * y,
  };
}

function rectOf(el) {
  let { left, top, width, height } = el.getBoundingClientRect();
  for (
    let win = el.ownerDocument.defaultView;
    win?.frameElement;
    win = win.parent
  ) {
    const f = frameScale(win.frameElement);
    left = f.left + left * f.x;
    top = f.top + top * f.y;
    width *= f.x;
    height *= f.y;
  }
  return new DOMRect(left, top, width, height);
}

function* layers(x, y, root = document) {
  for (const el of root.elementsFromPoint(x, y)) {
    if (el === host || el.getRootNode() !== root) continue;
    if (el.shadowRoot) yield* layers(x, y, el.shadowRoot);
    if (el.localName === "iframe" && el.contentDocument) {
      const f = frameScale(el);
      yield* layers((x - f.left) / f.x, (y - f.top) / f.y, el.contentDocument);
    }
    yield el;
  }
}

function hit(x, y) {
  return layers(x, y).next().value;
}

function selector(el) {
  if (el.id) return "#" + CSS.escape(el.id);
  return (
    el.localName +
    [...el.classList]
      .slice(0, 2)
      .map((c) => "." + CSS.escape(c))
      .join("")
  );
}

function outline(el, kind, showName = true) {
  const r = rectOf(el);
  const box = node("div", "outline " + kind);
  Object.assign(box.style, {
    left: r.left + "px",
    top: r.top + "px",
    width: r.width + "px",
    height: r.height + "px",
  });
  if (kind === "selected") {
    for (let i = 0; i < 4; i++) box.append(node("i"));
  }
  overlay.append(box);
  if (
    !showName ||
    r.bottom <= 0 ||
    r.top > innerHeight ||
    r.right <= 0 ||
    r.left > innerWidth
  )
    return;
  const label = node(
    "div",
    "tag " + kind,
    node("b", "", selector(el)),
    node("span", "", sizeOf(r)),
  );
  overlay.append(label);
  const y = r.top >= 30 ? r.top - 28 : r.bottom + 5;
  place(label, r.left - 1, y, 3);
}

function drawMeasures(a, b) {
  const first = rectOf(a),
    second = rectOf(b);
  for (const { axis, start, end, cross, value } of measure(first, second)) {
    const horizontal = axis === "x";
    const line = node("div", "measure " + axis);
    const length = end - start;
    const c = clamp(cross, 4, (horizontal ? innerHeight : innerWidth) - 4);
    Object.assign(
      line.style,
      horizontal
        ? { left: start + "px", width: length + "px", top: c + "px" }
        : { top: start + "px", height: length + "px", left: c + "px" },
    );
    overlay.append(line);
    const label = node("div", "distance", value + " px");
    overlay.append(label);
    const center = mid(start, end);
    const w = label.offsetWidth,
      h = label.offsetHeight;
    const offset = value < 0 || length < (horizontal ? w : h) + 10;
    const x = horizontal ? center - w / 2 : offset ? c + 9 : c - w / 2;
    const y = horizontal ? (offset ? c - h - 8 : c - h / 2) : center - h / 2;
    place(label, x, y, 2);
  }
}
