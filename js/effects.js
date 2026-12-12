import { THEMES, getTheme } from "./themes.js";

/* ==================================================================
   Atmosphere: falling snow or leaves, and a candle glow that drifts
   gently after the cursor.

   - The effect follows the active theme (see themes.js).
   - Everything stops when the tab is hidden, and nothing moves at all
     if the visitor has "reduce motion" turned on.
================================================================== */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const LEAF_COLORS = ["#B5651D", "#C9743A", "#8C3B1E", "#A67C2E", "#7A4A21"];

/* ---------- Elements ---------- */

const canvas = document.createElement("canvas");
canvas.className = "fx-canvas";
canvas.setAttribute("aria-hidden", "true");
const ctx = canvas.getContext("2d");

const glow = document.createElement("div");
glow.className = "candle-glow";
glow.setAttribute("aria-hidden", "true");

document.body.prepend(canvas, glow);

/* ---------- State ---------- */

let width = 0;
let height = 0;
let effect = "none";
let particles = [];
let frameId = 0;
let lastTime = 0;

const rest = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.3 };
const pointer = { x: rest.x, y: rest.y };
const glowPos = { x: rest.x, y: rest.y };

/* ---------- Particles ---------- */

function makeParticle(startAnywhere) {
    const isSnow = effect === "snow";

    return {
        x: Math.random() * width,
        y: startAnywhere ? Math.random() * height : -20,
        size: isSnow ? 1 + Math.random() * 2.6 : 5 + Math.random() * 5,
        speed: isSnow ? 20 + Math.random() * 35 : 25 + Math.random() * 40,
        sway: 8 + Math.random() * 22,
        swaySpeed: 0.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.6,
        alpha: 0.35 + Math.random() * 0.5,
        color: LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)]
    };
}

function buildParticles() {
    if (effect === "none") {
        particles = [];
        ctx.clearRect(0, 0, width, height);
        return;
    }

    const small = width < 700;
    const total = effect === "snow" ? (small ? 40 : 80) : (small ? 22 : 40);

    particles = Array.from({ length: total }, () => makeParticle(true));
}

function update(dt) {
    for (const p of particles) {
        p.y += p.speed * dt;
        p.phase += dt * p.swaySpeed;
        p.x += Math.sin(p.phase) * p.sway * dt;
        p.rot += p.spin * dt;

        if (p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * width;
        }

        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;
    }
}

function draw() {
    ctx.clearRect(0, 0, width, height);

    for (const p of particles) {
        ctx.globalAlpha = p.alpha;

        if (effect === "snow") {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    ctx.globalAlpha = 1;
}

/* ---------- Candle glow ---------- */

function placeGlow() {
    glow.style.transform = `translate3d(${glowPos.x}px, ${glowPos.y}px, 0)`;
}

function moveGlow() {
    glowPos.x += (pointer.x - glowPos.x) * 0.05;
    glowPos.y += (pointer.y - glowPos.y) * 0.05;
    placeGlow();
}

/* ---------- Loop ---------- */

function frame(time) {
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    update(dt);
    draw();
    moveGlow();

    frameId = requestAnimationFrame(frame);
}

function start() {
    if (frameId || reduceMotion.matches || document.hidden) return;

    lastTime = performance.now();
    frameId = requestAnimationFrame(frame);
}

function stop() {
    cancelAnimationFrame(frameId);
    frameId = 0;
}

/* ---------- Setup and events ---------- */

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    rest.x = width * 0.5;
    rest.y = height * 0.3;

    if (reduceMotion.matches) {
        pointer.x = glowPos.x = rest.x;
        pointer.y = glowPos.y = rest.y;
        placeGlow();
    }

    buildParticles();
}

function applyTheme() {
    effect = THEMES[getTheme()]?.effect || "none";
    buildParticles();
}

function applyMotionPreference() {
    if (reduceMotion.matches) {
        stop();
        ctx.clearRect(0, 0, width, height);
        pointer.x = glowPos.x = rest.x;
        pointer.y = glowPos.y = rest.y;
        placeGlow();
    } else {
        start();
    }
}

window.addEventListener("resize", resize);

window.addEventListener("mousemove", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
}, { passive: true });

window.addEventListener("bookverse:themechange", applyTheme);

document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else start();
});

reduceMotion.addEventListener("change", applyMotionPreference);

resize();
applyTheme();
placeGlow();
applyMotionPreference();
