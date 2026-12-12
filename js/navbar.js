import { THEMES, getTheme, setTheme } from "./themes.js";

/* ==================================================================
   Shared navbar with the theme picker.

   Built here once so every page gets the same bar. Links are worked out
   from this file's own location, so they work from the landing page
   and from pages/ alike.
================================================================== */

const siteRoot = new URL("../", import.meta.url).href;
const currentPath = window.location.pathname;

const LINKS = [
    {
        label: "Library",
        href: siteRoot + "index.html",
        isCurrent: () => currentPath === "/" || currentPath.endsWith("/index.html")
    },
    {
        label: "Mood Reader",
        href: siteRoot + "pages/mood-reader.html",
        isCurrent: () => currentPath.endsWith("/mood-reader.html")
    },
    {
        label: "AI Finder",
        href: siteRoot + "pages/mood-reader.html#ai-finder",
        isCurrent: () => false
    },
    {
        label: "Journal",
        href: siteRoot + "pages/journal.html",
        isCurrent: () => currentPath.endsWith("/journal.html")
    },
    { label: "Shelves", soon: true }
];

const PALETTE_ICON = `
<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
     stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/>
    <circle cx="7.5" cy="11" r="1" fill="currentColor"/>
    <circle cx="10.5" cy="7" r="1" fill="currentColor"/>
    <circle cx="15" cy="7.5" r="1" fill="currentColor"/>
</svg>`;

function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

/* ---------- Links ---------- */

function buildLinks() {
    const nav = el("nav", "nav-links");
    nav.setAttribute("aria-label", "Main");

    LINKS.forEach(link => {
        if (link.soon) {
            const item = el("span", "nav-link is-soon", link.label);
            item.setAttribute("aria-disabled", "true");
            item.append(el("em", "", "soon"));
            nav.append(item);
            return;
        }

        const anchor = el("a", "nav-link", link.label);
        anchor.href = link.href;

        if (link.isCurrent()) {
            anchor.setAttribute("aria-current", "page");
        }

        nav.append(anchor);
    });

    return nav;
}

/* ---------- Theme picker ---------- */

function buildThemePicker() {
    const wrapper = el("div", "theme-picker");

    const toggle = el("button", "theme-toggle");
    toggle.type = "button";
    toggle.setAttribute("aria-label", "Change theme");
    toggle.setAttribute("aria-haspopup", "true");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "theme-menu");
    toggle.innerHTML = PALETTE_ICON;

    const menu = el("div", "theme-menu");
    menu.id = "theme-menu";
    menu.hidden = true;
    menu.append(el("p", "theme-menu-title", "Theme"));

    const options = [];

    Object.entries(THEMES).forEach(([id, theme]) => {
        const option = el("button", "theme-option");
        option.type = "button";
        option.dataset.theme = id;

        const swatch = el("span", "theme-swatch");
        theme.swatch.forEach(color => {
            const dot = el("span");
            dot.style.background = color;
            swatch.append(dot);
        });

        const text = el("span", "theme-text");
        text.append(el("strong", "", theme.name), el("small", "", theme.blurb));

        option.append(swatch, text);
        option.addEventListener("click", () => setTheme(id));

        options.push(option);
        menu.append(option);
    });

    function refreshOptions() {
        const active = getTheme();
        options.forEach(option => {
            option.setAttribute("aria-pressed", String(option.dataset.theme === active));
        });
    }

    function setOpen(open) {
        menu.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
    }

    toggle.addEventListener("click", () => setOpen(menu.hidden));

    document.addEventListener("click", (event) => {
        if (!wrapper.contains(event.target)) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !menu.hidden) {
            setOpen(false);
            toggle.focus();
        }
    });

    window.addEventListener("bookverse:themechange", refreshOptions);
    refreshOptions();

    wrapper.append(toggle, menu);
    return wrapper;
}

/* ---------- Assemble ---------- */

const header = el("header", "navbar");
const inner = el("div", "navbar-inner");

const brand = el("a", "nav-brand", "BOOKVERSE");
brand.href = siteRoot + "index.html";

inner.append(brand, buildLinks(), buildThemePicker());
header.append(inner);

/* ---------- Fairy lights (shown by themes with lights: true) ---------- */

const lights = el("div", "string-lights");
lights.setAttribute("aria-hidden", "true");
for (let i = 0; i < 32; i++) {
    lights.append(el("span", "bulb"));
}
header.append(lights);

function refreshLights() {
    const on = Boolean(THEMES[getTheme()]?.lights);
    document.documentElement.setAttribute("data-lights", on ? "on" : "off");
}

window.addEventListener("bookverse:themechange", refreshLights);
refreshLights();

document.body.prepend(header);
