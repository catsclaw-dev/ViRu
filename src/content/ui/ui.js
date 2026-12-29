const paths = {
  inspect: "M5 3l15 10-7.5 1L9 21z",
  ruler: "M2 15L15 2l7 7L9 22z M6 11l3 3m0-6 2 2m1-5 3 3",
  picker:
    "M10 7l7 7m-6-6 5-5a3.54 3.54 0 0 1 5 5l-5 5 M10 9l-7 7v3l-1 3 3-1h3l7-7",
  text: "M4 8V5h16v3 M12 5v15 M8 20h8",
  transform:
    "M3 3h4v4H3z M17 3h4v4h-4z M3 17h4v4H3z M17 17h4v4h-4z M7 5h10M5 7v10M19 7v10M7 19h10",
  hand: "M7 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.65 1.65 0 0 1 3.3 0v8-6a1.65 1.65 0 0 1 3.3 0v7-4a1.6 1.6 0 1 1 3.2 0v7a7 7 0 0 1-7 7h-1c-4 0-5-3-9-9-1.6-2.5.7-4 2.4-2.2L7 13z",
  undo: "M9 5l-6 6 6 6 M4 11h10a6 6 0 0 1 6 6v2",
  redo: "M15 5l6 6-6 6 M20 11H10a6 6 0 0 0-6 6v2",
  close: "M6 6l12 12M6 18L18 6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.1 9a3 3 0 1 1 4.5 2.6C12.4 12.3 12 13 12 14m0 3v.2",
  side: "M4 4h16v16H4z M14.5 4v16 M8 10l-2 2 2 2m-2-2h5",
  copy: "M9 9h11v12H9z M15 6V3H4v12h2",
  parent: "M12 20V4m-6 6 6-6 6 6",
  child: "M12 4v16m6-6-6 6-6-6",
  code: "M7 7l-5 5 5 5m10-10 5 5-5 5m-3-14-4 18",
  plus: "M4 12h16M12 4v16",
  left: "M4 5h16M4 10h10M4 15h16M4 20h10",
  center: "M4 5h16M7 10h10M4 15h16M7 20h10",
  right: "M4 5h16M10 10h10M4 15h16M10 20h10",
  justify: "M4 5h16M4 10h16M4 15h16M4 20h16",
  radius: "M5 19v-7a7 7 0 0 1 7-7h7",
  opacity:
    "M12 2c2 4 7 8 7 13a7 7 0 0 1-14 0c0-5 5-9 7-13zm0 7v10a4 4 0 0 0 4-4c0-2-2-4-4-6z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
  line: "M5 3v18m-3-15 3-3 3 3m-6 12 3 3 3-3M11 6h11M11 12h8M11 18h11",
  spacing: "M3 5v14M21 5v14M7 12h10M10 9l-3 3 3 3m4-6 3 3-3 3",
  padding: "M3 3h18v18H3z M7 7h10v10H7z",
  margin: "M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 8h8v8H8z",
};
const modes = {
  inspect: [
    "Z",
    msg("inspectTool"),
    msg("inspectHint"),
    msg("inspectShortcut"),
  ],
  ruler: ["X", msg("rulerTool"), msg("rulerHint"), msg("rulerShortcut")],
  picker: ["C", msg("pickerTool"), msg("pickerHint"), msg("pickerShortcut")],
  text: ["V", msg("textTool"), msg("textHint")],
  transform: [
    "B",
    msg("transformTool"),
    msg("transformHint"),
    msg("transformShortcut"),
  ],
  hand: ["N", msg("handTool"), msg("handHint"), msg("handShortcut")],
};

function node(tag, className = "", ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children);
  return el;
}

function icon(name, size = 18) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}

function button(name, label, action, key = "") {
  const el = node("button", "btn", icon(name));
  el.type = "button";
  el.ariaLabel = label;
  el.onclick = action;
  el.onpointerenter = () => {
    if (dragging) return;
    const r = el.getBoundingClientRect();
    tip.replaceChildren(label);
    if (key) tip.append(node("kbd", "", key));
    tip.hidden = false;
    place(
      tip,
      r.left + (r.width - tip.offsetWidth) / 2,
      r.top > 50 ? r.top - tip.offsetHeight - 8 : r.bottom + 8,
    );
  };
  el.onpointerleave = el.onpointerdown = hideTip;
  return el;
}

function place(el, x, y, margin = 8) {
  el.style.left = clamp(x, margin, innerWidth - el.offsetWidth - margin) + "px";
  el.style.top =
    clamp(y, margin, innerHeight - el.offsetHeight - margin) + "px";
  el.style.right = el.style.bottom = "auto";
  el.style.transform = "none";
}

function draggable(el, grip) {
  grip.onpointerdown = (event) => {
    if (event.button || event.target.closest("button")) return;
    hideTip();
    const r = el.getBoundingClientRect();
    const dx = event.clientX - r.left,
      dy = event.clientY - r.top;
    dragging = true;
    grip.setPointerCapture(event.pointerId);
    grip.onpointermove = (move) => {
      place(el, move.clientX - dx, move.clientY - dy);
      if (el === bar) alignInfo();
    };
    grip.onlostpointercapture = () => {
      grip.onpointermove = null;
      dragging = false;
    };
  };
}

function alignInfo() {
  const r = bar.getBoundingClientRect();
  for (const el of [hint, help, palette]) {
    if (el.hidden) continue;
    const h = el.offsetHeight;
    place(
      el,
      r.left + (r.width - el.offsetWidth) / 2,
      r.top > h + 18 ? r.top - h - 10 : r.bottom + 10,
    );
  }
}

function hideTip() {
  tip.hidden = true;
}

let messageTimer;
function notify(message, persistent = false) {
  clearTimeout(messageTimer);
  hint.textContent = message;
  hint.hidden = !message || !help.hidden || !palette.hidden;
  alignInfo();
  if (!persistent)
    messageTimer = setTimeout(() => {
      hint.hidden = true;
    }, 2500);
}

async function copy(value, message = msg("copied")) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = node("textarea", "clipboard");
    field.value = value;
    shadow.append(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    if (!ok) return notify(msg("clipboardUnavailable"));
  }
  if (palette.hidden) notify(message);
  else colorStatus.textContent = message;
}

function buildUI() {
  const grip = node("div", "grip");
  grip.title = msg("dragToolbar");
  bar.append(grip);
  draggable(bar, grip);
  for (const [mode, [key, label]] of Object.entries(modes)) {
    const btn = button(mode, label, () => setMode(mode), key);
    btn.dataset.mode = mode;
    bar.append(btn);
  }
  bar.append(
    node("i"),
    undoButton,
    redoButton,
    node("i"),
    button("help", msg("helpButton"), toggleHelp, "?"),
    button("close", msg("closeViru"), close, "Esc"),
  );
  help.append(
    node(
      "header",
      "",
      node("strong", "", msg("shortcutsTitle")),
      button("close", msg("closeHelp"), toggleHelp),
    ),
  );
  for (const [keys, label] of [
    ...Object.values(modes).map(([key, label, , description = label]) => [
      key,
      description,
    ]),
    ["↑ ↓", msg("relativeShortcut")],
    ["[ ]", msg("layersShortcut")],
    ["↑ ↓", msg("numericShortcut")],
    ["Ctrl+Z / Ctrl+Shift+Z", msg("historyShortcut")],
    ["Esc", msg("escapeShortcut")],
  ])
    help.append(node("div", "shortcut", label, node("kbd", "", keys)));
  help.append(node("p", "", msg("helpNote")));
  buildPanel();
  syncHistory();
}

function toggleHelp() {
  help.hidden = !help.hidden;
  palette.hidden = hint.hidden = true;
  alignInfo();
}
