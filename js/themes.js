import { load, save } from "./storage.js";

/* ==================================================================
   Theme list.

   To add a theme (for example Christmas or Coquette):
   1. Add an entry below.
   2. Add a  [data-theme="your-id"] { ... }  block to css/base.css that
      overrides the colour variables.
   Nothing else needs to change; the picker lists it automatically.

   effect: "snow" | "leaves" | "none"
   lights: true shows the string of fairy lights under the navbar
================================================================== */

export const THEMES = {
    "snowfall": {
        name: "Snowfall",
        blurb: "Candlelit library in winter",
        effect: "snow",
        swatch: ["#0E1218", "#161C25", "#B59A6A"]
    },
    "christmas": {
        name: "Christmas",
        blurb: "Cosy fireside holiday",
        effect: "snow",
        lights: true,
        swatch: ["#12261F", "#8C1D2B", "#D4B06A"]
    },
    "dark-academia": {
        name: "Dark Academia",
        blurb: "The original autumn study",
        effect: "leaves",
        swatch: ["#181512", "#241f1b", "#B59A6A"]
    }
};

export const DEFAULT_THEME = "snowfall";

const STORAGE_KEY = "theme";

export function getTheme() {
    const current = document.documentElement.getAttribute("data-theme")
        || load(STORAGE_KEY, DEFAULT_THEME);

    return THEMES[current] ? current : DEFAULT_THEME;
}

export function setTheme(id) {
    if (!THEMES[id]) return;

    document.documentElement.setAttribute("data-theme", id);
    save(STORAGE_KEY, id);

    window.dispatchEvent(new CustomEvent("bookverse:themechange", { detail: { id } }));
}

// If a saved theme no longer exists, fall back quietly to the default.
if (!THEMES[document.documentElement.getAttribute("data-theme")]) {
    document.documentElement.setAttribute("data-theme", DEFAULT_THEME);
}
