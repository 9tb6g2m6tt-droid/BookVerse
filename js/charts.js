/* ==================================================================
   Small SVG charts for the journal: a bar chart and a year heatmap.

   - Colours come from the theme's CSS variables, so charts change with
     the theme picker.
   - Every bar and cell has a hover tooltip and an aria-label.
   - Charts redraw themselves when their box changes width.
================================================================== */

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
}

// 0 → 4, 7 → 10, 23 → 25, 130 → 200 ...
function niceMax(value) {
    if (value <= 4) return 4;
    const power = 10 ** Math.floor(Math.log10(value));
    const steps = [1, 2, 2.5, 5, 10];
    const step = steps.find(s => s * power >= value);
    return step * power;
}

// A bar with 4px rounded top corners, square at the baseline.
function barPath(x, y, width, height) {
    const r = Math.min(4, width / 2, height);
    return [
        `M${x},${y + height}`,
        `V${y + r}`,
        `Q${x},${y} ${x + r},${y}`,
        `H${x + width - r}`,
        `Q${x + width},${y} ${x + width},${y + r}`,
        `V${y + height}`,
        "Z"
    ].join("");
}

/* ---------- Tooltip ---------- */

function makeTooltip(container) {
    const tip = document.createElement("div");
    tip.className = "chart-tip";
    tip.hidden = true;
    container.append(tip);

    return {
        show(text, x, y) {
            tip.textContent = text;
            tip.hidden = false;

            const box = container.getBoundingClientRect();
            const width = tip.offsetWidth;
            const left = Math.min(Math.max(x - width / 2, 0), box.width - width);

            tip.style.left = `${left + container.scrollLeft}px`;
            tip.style.top = `${Math.max(y - tip.offsetHeight - 10, 0)}px`;
        },
        hide() {
            tip.hidden = true;
        }
    };
}

function showEmpty(container, message) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = message;
    container.replaceChildren(empty);
}

/* ---------- Bar chart ---------- */

/*
   data: [{ value, tick, tip, label }]
     tick  - text under the bar, or "" for none
     tip   - tooltip text
     label - accessible description of the bar
*/
function drawBars(container, data, options) {
    const { height = 190, emptyText = "Nothing logged yet." } = options;
    const values = data.map(d => d.value);
    const highest = Math.max(0, ...values);

    if (highest === 0) {
        showEmpty(container, emptyText);
        return;
    }

    container.replaceChildren();

    const width = Math.max(container.clientWidth, 240);
    const margin = { top: 12, right: 6, bottom: 26, left: 34 };
    const plotW = width - margin.left - margin.right;
    const plotH = height - margin.top - margin.bottom;
    const max = niceMax(highest);

    const svg = svgEl("svg", {
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        class: "chart-svg",
        role: "img",
        "aria-label": options.label || "Bar chart"
    });

    // gridlines and value labels: 0, half, max
    [0, max / 2, max].forEach(value => {
        const y = margin.top + plotH - (value / max) * plotH;

        svg.append(svgEl("line", {
            x1: margin.left, x2: width - margin.right, y1: y, y2: y,
            class: value === 0 ? "axis-line" : "grid-line"
        }));

        const text = svgEl("text", { x: margin.left - 8, y: y + 4, class: "axis-text", "text-anchor": "end" });
        text.textContent = Number.isInteger(value) ? value : value.toFixed(1);
        svg.append(text);
    });

    const band = plotW / data.length;
    const gap = Math.max(2, band * 0.28);
    const barW = Math.max(2, band - gap);
    const tooltip = makeTooltip(container);

    data.forEach((d, i) => {
        const x = margin.left + i * band + gap / 2;
        const barH = (d.value / max) * plotH;
        const y = margin.top + plotH - barH;

        if (d.value > 0) {
            svg.append(svgEl("path", { d: barPath(x, y, barW, barH), class: "bar" }));
        }

        if (d.tick) {
            const tick = svgEl("text", {
                x: x + barW / 2,
                y: height - 8,
                class: "axis-text",
                "text-anchor": "middle"
            });
            tick.textContent = d.tick;
            svg.append(tick);
        }

        // a hit area the full height of the band, so thin bars are easy to hover
        const hit = svgEl("rect", {
            x: margin.left + i * band,
            y: margin.top,
            width: band,
            height: plotH,
            class: "hit",
            tabindex: "0",
            "aria-label": d.label || d.tip
        });

        const show = () => tooltip.show(d.tip, x + barW / 2, y);
        hit.addEventListener("pointerenter", show);
        hit.addEventListener("focus", show);
        hit.addEventListener("pointerleave", tooltip.hide);
        hit.addEventListener("blur", tooltip.hide);

        svg.append(hit);
    });

    container.prepend(svg);
}

/* ---------- Year heatmap ---------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function prettyDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function drawYear(container, weeks) {
    const allPages = weeks.flat().map(d => d.pages).filter(p => p > 0).sort((a, b) => a - b);

    container.replaceChildren();

    // levels split the reading days into quarters: light → full gold
    const quantile = q => allPages.length ? allPages[Math.floor((allPages.length - 1) * q)] : 0;
    const cuts = [quantile(.25), quantile(.5), quantile(.75)];
    const level = pages => {
        if (pages <= 0) return 0;
        if (pages <= cuts[0]) return 1;
        if (pages <= cuts[1]) return 2;
        if (pages <= cuts[2]) return 3;
        return 4;
    };

    const available = Math.max(container.clientWidth, 640);
    const left = 30;
    const top = 18;
    const gap = 3;
    const cell = Math.min(14, Math.floor((available - left - 4) / weeks.length) - gap);
    const step = cell + gap;
    const width = left + weeks.length * step + 4; // as wide as the grid, so the legend lines up with it
    const height = top + step * 7 + 34;

    const svg = svgEl("svg", {
        width,
        height,
        viewBox: `0 0 ${width} ${height}`,
        class: "chart-svg",
        role: "img",
        "aria-label": `Pages read each day over the past year, ${allPages.length} reading days`
    });

    ["Mon", "", "Wed", "", "Fri", "", ""].forEach((name, row) => {
        if (!name) return;
        const text = svgEl("text", { x: 0, y: top + row * step + cell - 2, class: "axis-text" });
        text.textContent = name;
        svg.append(text);
    });

    const tooltip = makeTooltip(container);
    let lastMonth = -1;

    weeks.forEach((week, w) => {
        const x = left + w * step;
        const month = Number(week[0].date.slice(5, 7)) - 1;

        if (month !== lastMonth && w < weeks.length - 2) {
            const label = svgEl("text", { x, y: top - 6, class: "axis-text" });
            label.textContent = MONTHS[month];
            svg.append(label);
            lastMonth = month;
        }

        week.forEach((day, row) => {
            if (day.future) return;

            const y = top + row * step;
            const tip = day.pages
                ? `${prettyDate(day.date)}: ${day.pages} pages`
                : `${prettyDate(day.date)}: no reading`;

            const rect = svgEl("rect", {
                x, y, width: cell, height: cell, rx: 2,
                class: `cell level-${level(day.pages)}`,
                "aria-label": tip
            });

            rect.addEventListener("pointerenter", () => tooltip.show(tip, x + cell / 2 - container.scrollLeft, y));
            rect.addEventListener("pointerleave", tooltip.hide);

            svg.append(rect);
        });
    });

    // legend: Less □□□□□ More
    const legendY = top + step * 7 + 14;
    const legendX = width - (5 * (cell + gap)) - 42;

    const less = svgEl("text", { x: legendX - 6, y: legendY + cell - 2, class: "axis-text", "text-anchor": "end" });
    less.textContent = "Less";
    svg.append(less);

    for (let i = 0; i <= 4; i++) {
        svg.append(svgEl("rect", {
            x: legendX + i * (cell + gap), y: legendY, width: cell, height: cell, rx: 2,
            class: `cell level-${i}`
        }));
    }

    const more = svgEl("text", { x: legendX + 5 * (cell + gap) + 4, y: legendY + cell - 2, class: "axis-text" });
    more.textContent = "More";
    svg.append(more);

    container.prepend(svg);

    // on narrow screens the grid scrolls: start at the most recent weeks
    container.scrollLeft = container.scrollWidth;
}

/* ---------- Redraw on resize ---------- */

const drawers = new Map();

const widths = new Map();

// redraw only when the width really changes (drawing can change the height)
const observer = new ResizeObserver(observed => {
    observed.forEach(item => {
        const width = Math.round(item.contentRect.width);
        if (widths.get(item.target) === width) return;
        widths.set(item.target, width);

        const draw = drawers.get(item.target);
        if (draw) draw();
    });
});

function register(container, draw) {
    drawers.set(container, draw);
    widths.set(container, Math.round(container.clientWidth));
    observer.observe(container);
    draw();
}

export function barChart(container, data, options = {}) {
    register(container, () => drawBars(container, data, options));
}

export function yearHeatmap(container, weeks) {
    register(container, () => drawYear(container, weeks));
}

export { prettyDate, MONTHS };
