# Viru

Viru (Visual Ruler) is a desktop browser extension for inspecting and temporarily editing web pages. It supports Chrome 111+ and Firefox 126+. The interface follows the browser locale language, with Russian and English available and English as the default.

## Some examples of extension in work
### Inspctor
![Описание](docs/assets/001.png)
 

#### Modes
Styles:
![Описание](docs/assets/002.png)

Copied CSS:
```css
#mp-afi {
  font-family: sans-serif;
  font-size: 16px;
  font-weight: 400;
  line-height: 26px;
  letter-spacing: normal;
  color: rgb(32, 33, 34);
  background-color: rgba(0, 0, 0, 0);
  border-radius: 0px;
  opacity: 1;
  width: 637.2px;
  height: 392.8px;
  padding: 0px;
  margin: 0px;
  gap: normal;
  display: block;
  border: 0px rgb(32, 33, 34);
  box-shadow: none;
  text-shadow: none;
  filter: none;
  backdrop-filter: none;
  mix-blend-mode: normal;
  background-image: none;
  transform: none;
  transition: all;
  animation: none;
  text-align: start;
}
```

Effects:
![Описание](docs/assets/003.png)

All css:
![Описание](docs/assets/004.png)



### Ruler
![Описание](docs/assets/005.png)

### Eyedropper
![Описание](docs/assets/006.png)

![Описание](docs/assets/007.png)

### Edit Text
![Описание](docs/assets/008.png)

### Move and resize
![Описание](docs/assets/009.png)

### Help
![Описание](docs/assets/010.png)

## Sinopsis
With this extension you can:
- inspect and edit CSS and copy the changed properties;
- measure distances between elements in CSS pixels;
- pick a color from the visible page and copy it as HEX or RGB;
- edit page text in place and undo changes;
- move and resize elements directly on the page.

Edits are local to the current page and reset on reload. Viru processes screenshots for the color picker locally.

## Build

Run `python3 build.py` (on linux) or `python build.py` (on Windows/MacOs) from the repository root. 
The build uses only the Python standard library and writes both browser packages to `dist/`.

## Project layout

- `src/background.js` handles the browser action and tab capture.
- `src/content/` contains the injected script, with tools in `tools/` and interface code and styles in `ui/`.
- `src/icons/` and `src/locales/` contain icons and translations.