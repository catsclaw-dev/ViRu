const api = globalThis.browser ?? chrome;

api.action.onClicked.addListener(async (tab) => {
  const tabId = tab.id;
  try {
    await api.scripting.executeScript({
      target: { tabId },
      files: ["viru.js"],
    });
    await api.action.setBadgeText({ tabId, text: "" });
    await api.action.setTitle({ tabId, title: api.i18n.getMessage("toggleViru") });
  } catch (error) {
    console.warn("Viru could not open this page", error);
    await api.action.setBadgeText({ tabId, text: "!" });
    await api.action.setTitle({
      tabId,
      title: api.i18n.getMessage("pageUnavailable"),
    });
  }
});

// captureVisibleTab targets a window, so check the requesting tab on both sides.
async function capture({ windowId, id }) {
  async function checkTab() {
    const [active] = await api.tabs.query({ windowId, active: true });
    if (active?.id !== id) throw new Error("The active tab changed");
  }
  await checkTab();
  const png = await api.tabs.captureVisibleTab(windowId, { format: "png" });
  await checkTab();
  return { png };
}

api.runtime.onMessage.addListener((message, sender, reply) => {
  if (
    message !== "viru:capture" ||
    sender.id !== api.runtime.id ||
    !sender.tab ||
    sender.frameId !== 0
  )
    return false;
  capture(sender.tab).then(reply, (error) => {
    console.warn("Viru capture failed", error);
    reply({ error: true });
  });
  return true;
});
