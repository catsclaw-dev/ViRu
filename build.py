"""Build both MV3 packages without external tools or a network connection."""

from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
CONTENT = SRC / "content"
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
LOCALES = {
    path.stem: json.loads(path.read_text(encoding="utf-8"))
    for path in sorted((SRC / "locales").glob("*.json"))
}
ICONS = {str(size): f"icon{size}.png" for size in (16, 32, 48, 128)}
COMMON = {
    "manifest_version": 3,
    "name": "Viru",
    "version": VERSION,
    "default_locale": "en",
    "description": "__MSG_extensionDescription__",
    "action": {"default_icon": ICONS, "default_title": "__MSG_toggleViru__"},
    "icons": ICONS,
    "permissions": ["activeTab", "scripting"],
    "commands": {"_execute_action": {"suggested_key": {"default": "Alt+Shift+V"}}},
}
TARGETS = {
    "chrome": {
        "minimum_chrome_version": "111",
        "background": {"service_worker": "background.js"},
    },
    "firefox": {
        "browser_specific_settings": {
            "gecko": {
                "id": "viru@viru.local",
                "strict_min_version": "126.0",
                "data_collection_permissions": {"required": ["none"]},
            }
        },
        "background": {"scripts": ["background.js"]},
    },
}


def bundle():
    css = (CONTENT / "ui/ui.css").read_text(encoding="utf-8")
    parts = [
        "(() => {",
        '"use strict";',
        f"const uiCSS = {json.dumps(css)};",
        f"const standaloneLocales = {json.dumps(LOCALES)};",
    ]
    for module in (
        "i18n.js",
        "geometry.js",
        "ui/ui.js",
        "tools/inspect.js",
        "tools/picker.js",
        "tools/editor.js",
        "tools/transform.js",
        "main.js",
    ):
        parts.append((CONTENT / module).read_text(encoding="utf-8"))
    return "\n".join([*parts, "})();\n"]).encode("utf-8")


files = {"viru.js": bundle(), "background.js": (SRC / "background.js").read_bytes()}
for icon in ICONS.values():
    files[icon] = (SRC / "icons" / icon).read_bytes()
for locale, strings in LOCALES.items():
    messages = {key: {"message": value} for key, value in strings.items()}
    files[f"_locales/{locale}/messages.json"] = json.dumps(
        messages, ensure_ascii=False, indent=2
    ).encode("utf-8")

for name, target in TARGETS.items():
    folder = ROOT / "dist" / name
    folder.mkdir(exist_ok=True, parents=True)
    manifest = json.dumps({**COMMON, **target}, ensure_ascii=False, indent=2)
    with ZipFile(folder.with_name(f"viru-{name}.zip"), "w", ZIP_DEFLATED) as archive:
        for path, data in {**files, "manifest.json": manifest.encode("utf-8")}.items():
            output = folder / path
            output.parent.mkdir(exist_ok=True, parents=True)
            output.write_bytes(data)
            archive.writestr(path, data)
    print(f"Built {name} {VERSION}")
