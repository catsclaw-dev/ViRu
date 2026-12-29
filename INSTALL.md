# Install Viru

## Build from source

With Python 3.9 or later, run this command from the repository root.

```sh
python3 build.py
```

The build creates unpacked extensions in `dist/chrome/` and `dist/firefox/` and ZIP archives at `dist/viru-chrome.zip` and `dist/viru-firefox.zip`. You can build offline with the Python standard library.

## Chrome 111 or later

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select `dist/chrome/`. If you have the Chrome ZIP, extract it first and select the folder containing `manifest.json`.

[Chrome guide to loading an unpacked extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)

## Firefox 126 or later

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select `dist/viru-firefox.zip` or `dist/firefox/manifest.json`.

The temporary add-on stays installed until you restart Firefox. A permanent installation in standard Firefox requires Mozilla signing. [Mozilla guide to temporary installation](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)

## Quick start

Open a regular web page and click the Viru icon in the browser's extensions menu. Click it again to close Viru.

Viru uses Russian when the browser interface is set to Russian and English for all other locales.

| Key | Action |
| --- | --- |
| `Z` | Select an element and edit its CSS. |
| `X` | Click the first element and point at the second. Click the second element to pin the measurement. |
| `C` | Click a pixel to copy its color as HEX. |
| `V` | Click text to edit it. Press Enter to apply the edit or Esc to cancel. |
| `B` | Select an element. Drag it to move it, or drag an edge or corner of the outline to resize it. |
| `N` | Interact with the web page. |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo or redo an edit. On macOS, use Command (⌘) in place of Ctrl. |
| `?` | Show keyboard shortcuts. |
| `Esc` | Close Viru. If an edit is in progress, Esc cancels it first. |

In `B` mode, hold Shift while dragging a corner to keep the element's proportions. The arrow keys move the element by 1 CSS pixel, or 10 with Shift.

Reloading the page resets your edits. Use **Copy CSS** to save any style changes before reloading.
