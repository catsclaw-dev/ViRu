const sections = [
  [
    "typography",
    [
      ["font-family", "fontFamily", "", true],
      ["font-size", "fontSize", "T"],
      ["font-weight", "fontWeight", "W"],
      ["line-height", "lineHeight", "line"],
      ["letter-spacing", "letterSpacing", "spacing"],
    ],
  ],
  [
    "appearance",
    [
      ["color", "textColor"],
      ["background-color", "backgroundColor"],
      ["border-radius", "borderRadius", "radius"],
      ["opacity", "opacity", "opacity"],
    ],
  ],
  [
    "sizeAndSpacing",
    [
      ["width", "width", "W"],
      ["height", "height", "H"],
      ["padding", "padding", "padding"],
      ["margin", "margin", "margin"],
      ["gap", "gap", "gap"],
      ["display", "display", ""],
      ["border", "border", "", true],
    ],
  ],
];
const effects = [
  [
    "shadows",
    [
      ["box-shadow", "boxShadow", "", true],
      ["text-shadow", "textShadow", "", true],
    ],
  ],
  [
    "blendingAndFilters",
    [
      ["filter", "filter", "", true],
      ["backdrop-filter", "backdropFilter", "", true],
      ["mix-blend-mode", "mixBlendMode", "", true],
      ["background-image", "backgroundImage", "", true],
    ],
  ],
  [
    "motion",
    [
      ["transform", "transform", "", true],
      ["transition", "transition", "", true],
      ["animation", "animation", "", true],
    ],
  ],
];
const presets = {
  "box-shadow": "0 6px 24px rgba(0,0,0,.2)",
  "text-shadow": "0 2px 6px rgba(0,0,0,.35)",
  filter: "blur(4px)",
  "backdrop-filter": "blur(12px)",
  transform: "rotate(5deg)",
};
const basics = [...sections, ...effects].flatMap(([, fields]) =>
  fields.map(([name]) => name),
);
const title = node("strong", "selector");
const dimensions = node("span", "dimensions");
const tabs = node("div", "tabs");
const content = node("div", "content");
const up = button(
  "parent",
  msg("selectParent"),
  () => selectRelative(true),
  "↑",
);
const down = button(
  "child",
  msg("selectChild"),
  () => selectRelative(false),
  "↓",
);
const copyCSS = node("button", "primary", icon("copy", 16), msg("copyCss"));
let tab = 0,
  selected,
  editing;
const modified = new WeakMap();

function buildPanel() {
  const logo = node("div", "mark", node("i"), node("i"), node("i"));
  const head = node(
    "header",
    "",
    logo,
    node("strong", "brand", "Viru"),
    node("div", "grip"),
    button("side", msg("movePanel"), () => {
      const r = panel.getBoundingClientRect();
      place(
        panel,
        r.left > innerWidth / 3 ? 18 : innerWidth - r.width - 18,
        r.top,
      );
    }),
    button("close", msg("clearSelection"), () => select(null), "Esc"),
  );
  draggable(panel, head);
  const target = node(
    "div",
    "target",
    icon("code", 17),
    title,
    button("copy", msg("copySelector"), () => copy(selector(selected))),
    up,
    down,
  );
  for (const [i, label] of ["stylesTab", "effectsTab", "allCssTab"].entries()) {
    const btn = node("button", "", msg(label));
    btn.onclick = () => {
      tab = i;
      refreshPanel();
    };
    tabs.append(btn);
  }
  copyCSS.onclick = () => {
    const style = getComputedStyle(selected);
    const changed = modified.get(selected);
    const names = changed?.size ? [...changed] : [...basics, "text-align"];
    const rules = names
      .map((name) => {
        const value = changed?.size
          ? selected.style.getPropertyValue(name)
          : style.getPropertyValue(name);
        return value ? `  ${name}: ${value};` : "";
      })
      .filter(Boolean);
    copy(`${selector(selected)} {\n${rules.join("\n")}\n}`, msg("cssCopied"));
  };
  panel.append(
    head,
    target,
    tabs,
    content,
    node("footer", "", dimensions, copyCSS),
  );
}

function visibleChild(el) {
  const root = el.shadowRoot || el;
  return [...root.children].find(
    (child) => child !== host && child.getClientRects().length,
  );
}

function selectRelative(parent) {
  const el = mode === "ruler" ? pinned || hover || anchor : selected;
  if (!el) return;
  const next = parent ? parentOf(el) : visibleChild(el);
  if (!next) return;
  if (mode === "ruler") {
    if (pinned) pinned = next;
    else if (hover) hover = next;
    else anchor = next;
    paint();
  } else select(next);
}

function select(el) {
  finishStyle();
  selected = el;
  hover = null;
  hint.hidden = true;
  refreshPanel();
  paint();
}

function refreshPanel(preserveScroll = false) {
  panel.hidden = !selected || mode !== "inspect";
  if (panel.hidden) return;
  const scroll = content.scrollTop;
  title.textContent = title.title = selector(selected);
  dimensions.textContent = sizeOf(rectOf(selected));
  up.disabled = !parentOf(selected);
  down.disabled = !visibleChild(selected);
  const changed = modified.get(selected);
  copyCSS.title = changed?.size
    ? msg("copyChangedStyles")
    : msg("copyComputedStyles");
  [...tabs.children].forEach((btn, i) => {
    btn.ariaPressed = i === tab;
  });
  content.replaceChildren();
  const style = getComputedStyle(selected);
  if (tab === 2) {
    allProperties(style);
  } else {
    for (const [heading, fields] of tab ? effects : sections) {
      const group = node("section", "", node("h3", "", msg(heading)));
      for (const [name, label, prefix, wide] of fields)
        group.append(propertyField(style, name, msg(label), prefix, wide));
      if (heading === "typography") group.append(alignButtons(style));
      content.append(group);
    }
  }
  content.scrollTop = preserveScroll ? scroll : 0;
  fit(panel);
}

function alignButtons(style) {
  const group = node("div", "align full");
  const values = ["left", "center", "right", "justify"];
  for (const [i, label] of [
    msg("alignLeft"),
    msg("alignCenter"),
    msg("alignRight"),
    msg("alignJustify"),
  ].entries()) {
    const btn = button(values[i], label, () =>
      applyProperty("text-align", values[i]),
    );
    const direction = style.direction === "rtl" ? "right" : "left";
    btn.ariaPressed =
      style.textAlign === values[i] ||
      (style.textAlign === "start" && direction === values[i]);
    group.append(btn);
  }
  return group;
}

function allProperties(style) {
  const search = node("input");
  search.placeholder = msg("searchCss");
  search.type = "search";
  search.ariaLabel = search.placeholder;
  const list = node("div", "list");
  const names = [...new Set([...style, ...basics])].sort();
  const filter = () => {
    const query = search.value.toLowerCase().trim();
    const found = names.filter((name) => name.toLowerCase().includes(query));
    if (
      query &&
      !found.includes(query) &&
      (query.startsWith("--") || CSS.supports(query, "initial"))
    ) {
      found.unshift(query);
    }
    list.replaceChildren(
      ...found.map((name) => propertyField(style, name, name, "", true)),
    );
    if (!found.length) list.append(node("p", "", msg("cssNotFound")));
    content.scrollTop = 0;
  };
  search.oninput = filter;
  content.append(node("div", "search", icon("search", 16), search), list);
  filter();
}

function hex(rgb) {
  return (
    "#" +
    Array.from(rgb, (v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function displayValue(style, name) {
  const value = style.getPropertyValue(name);
  if (value === "rgba(0, 0, 0, 0)") return "transparent";
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  return rgb ? hex(rgb.slice(1).map(Number)) : value;
}

function effectButton(name, value) {
  const empty = !value || value === "none";
  return button(
    empty ? "plus" : "reset",
    empty ? msg("applyPreset") : msg("removeEffect"),
    () => applyProperty(name, empty ? presets[name] : "none"),
  );
}

function propertyField(style, name, label, prefix = "", wide = false) {
  const field = node("div", "field" + (wide ? " full" : ""));
  const isColor = name === "color" || name.endsWith("-color");
  if (tab === 1 || tab === 2 || isColor)
    field.append(node("span", "caption", label));
  const box = node("div", "box");
  const value = displayValue(style, name);
  if (prefix)
    box.append(paths[prefix] ? icon(prefix, 16) : node("b", "", prefix));
  if (isColor) {
    const color = node("input");
    color.type = "color";
    color.ariaLabel = msg("colorPalette") + " · " + label;
    if (/^#[0-9A-F]{6}$/.test(value)) color.value = value;
    const swatch = node("span", "swatch", color);
    swatch.style.backgroundColor = value;
    color.oninput = () => {
      input.value = color.value.toUpperCase();
      previewStyle(input, name);
      swatch.style.backgroundColor = input.value;
    };
    color.onchange = () => finishStyle();
    box.append(swatch);
  }
  const input = node("input", "value");
  input.type = "text";
  input.spellcheck = false;
  input.autocomplete = "off";
  input.value = value;
  input.title = label === name ? value : label + " · " + name + "\n" + value;
  input.ariaLabel = label;
  input.dataset.css = name;
  input.onfocus = () => input.select();
  input.oninput = () => previewStyle(input, name);
  input.onblur = () => finishStyle();
  input.onkeydown = (event) => {
    if (event.key === "Escape" || event.key === "Enter") {
      event.preventDefault();
      finishStyle(event.key === "Escape");
      input.blur();
    } else if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      const number = /^(-?(?:\d*\.)?\d+)([a-z%]*)$/i.exec(input.value);
      if (!number) return;
      event.preventDefault();
      const step = event.shiftKey
        ? 10
        : event.altKey || name === "opacity"
          ? 0.1
          : 1;
      input.value =
        px(+number[1] + (event.key === "ArrowUp" ? step : -step)) + number[2];
      previewStyle(input, name);
    }
  };
  box.append(input);
  if (tab === 1 && presets[name]) box.append(effectButton(name, value));
  field.append(box);
  return field;
}

function previewStyle(input, name) {
  if (editing?.input !== input) {
    finishStyle();
    editing = { input, name, el: selected, before: snapshot(selected, name) };
  }
  const value = input.value.trim();
  const css =
    /^-?(?:\d*\.)?\d+$/.test(value) &&
    !CSS.supports(name, value) &&
    CSS.supports(name, value + "px")
      ? value + "px"
      : value;
  const valid = css && CSS.supports(name, css);
  input.setAttribute("aria-invalid", String(!valid));
  if (valid) selected.style.setProperty(name, css, "important");
}

function finishStyle(cancel = false) {
  if (!editing) return;
  const { input, el, name, before } = editing;
  editing = null;
  const invalid = input.getAttribute("aria-invalid") === "true";
  if (cancel || invalid) {
    restoreStyle(el, before);
    if (!cancel) notify(msg("invalidCss"));
  } else rememberStyle(el, name, before);
  input.removeAttribute("aria-invalid");
  syncFields();
}

function syncFields() {
  if (!selected || panel.hidden) return;
  const style = getComputedStyle(selected);
  for (const field of content.querySelectorAll("[data-css]")) {
    const name = field.dataset.css;
    const value = displayValue(style, name);
    const description =
      field.ariaLabel === name
        ? value
        : field.ariaLabel + " · " + name + "\n" + value;
    if (field.value === value && field.title === description) continue;
    field.value = value;
    field.title = description;
    if (tab === 1 && presets[name]) {
      const next = effectButton(name, value);
      if (field.nextElementSibling.ariaLabel !== next.ariaLabel)
        field.nextElementSibling.replaceWith(next);
    }
    const swatch = field.parentElement.querySelector(".swatch");
    if (swatch) {
      swatch.style.backgroundColor = value;
      if (/^#[0-9A-F]{6}$/.test(value)) swatch.firstChild.value = value;
    }
  }
  copyCSS.title = modified.get(selected)?.size
    ? msg("copyChangedStyles")
    : msg("copyComputedStyles");
}

function applyProperty(name, value) {
  finishStyle();
  const before = snapshot(selected, name);
  selected.style.setProperty(name, value, "important");
  rememberStyle(selected, name, before);
  refreshPanel(true);
}

// Expand shorthands to preserve partially specified inline values and priorities.
// Undo must leave other inline properties that the page changed in the meantime.
function snapshot(el, name) {
  const probe = node("div").style;
  probe.setProperty(name, "initial");
  const values = [...probe].map((key) => [
    key,
    el.style.getPropertyValue(key),
    el.style.getPropertyPriority(key),
  ]);
  return { values, hadStyle: el.hasAttribute("style") };
}

function restoreStyle(el, { values, hadStyle }) {
  for (const [key, value, priority] of values)
    el.style.setProperty(key, value, priority);
  if (!hadStyle && !el.style.length) el.removeAttribute("style");
}

function rememberStyle(el, name, before) {
  rememberStyles(el, [[name, before]]);
}

function rememberStyles(el, previous) {
  const names = modified.get(el) || new Set();
  const changes = [];
  for (const [name, before] of previous) {
    const after = snapshot(el, name);
    if (JSON.stringify(before.values) !== JSON.stringify(after.values))
      changes.push({ name, before, after, existing: names.has(name) });
  }
  if (!changes.length) return;
  modified.set(el, names);
  for (const { name } of changes) names.add(name);
  record({
    el,
    undo() {
      for (const { name, before, existing } of changes) {
        restoreStyle(el, before);
        if (!existing) names.delete(name);
      }
    },
    redo() {
      for (const { name, after } of changes) {
        restoreStyle(el, after);
        names.add(name);
      }
    },
  });
}
