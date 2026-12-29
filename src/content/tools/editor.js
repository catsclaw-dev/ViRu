const historyBack = [];
const historyForward = [];
const undoButton = button(
  "undo",
  msg("undo"),
  () => stepHistory(false),
  "Ctrl+Z",
);
const redoButton = button(
  "redo",
  msg("redo"),
  () => stepHistory(true),
  "Ctrl+Shift+Z",
);

function syncHistory() {
  undoButton.disabled = !historyBack.length;
  redoButton.disabled = !historyForward.length;
}

function record(change) {
  historyBack.push(change);
  if (historyBack.length > 100) historyBack.shift();
  historyForward.length = 0;
  syncHistory();
}

function stepHistory(redo) {
  finishTransform(true);
  finishText();
  finishStyle();
  const from = redo ? historyForward : historyBack;
  const change = from.pop();
  if (!change) return;
  if (redo) change.redo();
  else change.undo();
  (redo ? historyBack : historyForward).push(change);
  syncHistory();
  refreshPanel(true);
  paint();
}

let writing;

// Locate one text node. Editing it must not replace descendants or their listeners.
function textAt(el, x, y) {
  const doc = el.ownerDocument;
  const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  let first;
  const r = rectOf(el);
  const local = el.getBoundingClientRect();
  const localX = local.left + ((x - r.left) * local.width) / r.width;
  const localY = local.top + ((y - r.top) * local.height) / r.height;
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (
      !text.data.trim() ||
      text.parentElement.closest("script,style,textarea,select,option,noscript")
    )
      continue;
    range.selectNodeContents(text);
    const rects = [...range.getClientRects()];
    if (text.parentElement === el && rects.length) first ??= text;
    if (
      rects.some(
        (box) =>
          box.left <= localX &&
          box.right >= localX &&
          box.top <= localY &&
          box.bottom >= localY,
      )
    )
      return text;
  }
  return first;
}

function beginText(el, x, y) {
  const text = textAt(el, x, y);
  if (
    !text ||
    text.parentElement.namespaceURI !== "http://www.w3.org/1999/xhtml"
  ) {
    notify(msg("textNotFound"));
    return;
  }
  const doc = text.ownerDocument;
  const span = doc.createElement("span");
  span.setAttribute("contenteditable", "plaintext-only");
  if (!span.isContentEditable && span.contentEditable !== "plaintext-only")
    span.contentEditable = "true";
  span.style.cssText =
    "all:unset!important;white-space:pre-wrap!important;cursor:text!important;outline:2px solid #7952ff!important;outline-offset:3px!important";
  const before = text.data;
  writing = { span, text, before, el: text.parentElement };
  text.replaceWith(span);
  span.append(text);
  span.onblur = () => finishText();
  span.onkeydown = (event) => {
    event.stopPropagation();
    if (event.isComposing) return;
    if (event.key === "Escape" || (event.key === "Enter" && !event.shiftKey)) {
      event.preventDefault();
      finishText(event.key === "Escape");
    }
  };
  span.onpaste = (event) => {
    event.preventDefault();
    doc.execCommand(
      "insertText",
      false,
      event.clipboardData.getData("text/plain"),
    );
  };
  span.ondrop = (event) => event.preventDefault();
  surface.hidden = true;
  overlay.replaceChildren();
  span.focus({ preventScroll: true });
  doc.getSelection().selectAllChildren(span);
  notify(msg("textEditing"), true);
}

function finishText(cancel = false) {
  if (!writing) return;
  const { span, text, before, el } = writing;
  writing = null;
  span.onblur = null;
  const after = cancel ? before : span.innerText;
  text.data = after;
  span.replaceWith(text);
  if (after !== before) {
    record({
      el,
      undo: () => {
        text.data = before;
      },
      redo: () => {
        text.data = after;
      },
    });
  }
  surface.hidden = mode === "hand";
  hint.hidden = true;
  hover = null;
  paint();
}
