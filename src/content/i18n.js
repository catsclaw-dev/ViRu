const extensionI18n = (globalThis.browser ?? globalThis.chrome)?.i18n;
const standaloneLanguage = navigator.language.toLowerCase().split("-")[0];
const standaloneMessages =
  standaloneLocales[standaloneLanguage] ?? standaloneLocales.en;
const msg = (key) =>
  extensionI18n ? extensionI18n.getMessage(key) : standaloneMessages[key];
