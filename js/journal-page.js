import {
    dayKey, parseDay,
    getEntries, addEntry, deleteEntry, getBook, bookSuggestions,
    getStreak, getGoalProgress, setGoal,
    getPagesPerDay, getBooksPerMonth, getYearGrid, getSummary,
    exportData
} from "./journal-store.js";

import { barChart, yearHeatmap, prettyDate, MONTHS } from "./charts.js";

/* ==================================================================
   Reading Journal page
================================================================== */

const $ = id => document.getElementById(id);

function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ------------------------------------------------------------------
   Hearth streak
------------------------------------------------------------------ */

const STREAK_MESSAGES = {
    cold: () => "Light the fire with your first reading session.",
    blazing: () => "The fire is roaring. You've read today.",
    glowing: () => "The fire is still warm. Log tonight's pages to keep it burning.",
    embers: last => `The fire has burned low since ${prettyDate(last)}. One reading session rekindles it.`
};

function renderHearth() {
    const streak = getStreak();

    $("hearth").dataset.state = streak.state;

    // one log on the fire per streak day, up to seven
    const logCount = streak.state === "cold" ? 0 : Math.max(1, Math.min(streak.current, 7));
    const logs = $("hearthLogs");
    logs.replaceChildren();
    for (let i = 0; i < logCount; i++) logs.append(el("span", "log"));

    $("streakCount").textContent = streak.current
        ? `${streak.current}-day streak`
        : (streak.state === "cold" ? "No streak yet" : "Fire burned low");

    $("streakMessage").textContent = STREAK_MESSAGES[streak.state](streak.lastDay);

    $("streakBest").textContent = streak.longest
        ? `Longest streak: ${plural(streak.longest, "day")}`
        : "";
}

/* ------------------------------------------------------------------
   Log form
------------------------------------------------------------------ */

const form = $("logForm");
const titleInput = $("bookTitle");
const authorInput = $("bookAuthor");
const dateInput = $("date");
let suggestions = [];

function refreshSuggestions() {
    suggestions = bookSuggestions();
    const list = $("bookList");
    list.replaceChildren(...suggestions.map(book => {
        const option = document.createElement("option");
        option.value = book.title;
        if (book.author) option.label = book.author;
        return option;
    }));
}

// picking a known title fills in its author
titleInput.addEventListener("change", () => {
    const match = suggestions.find(b => b.title.toLowerCase() === titleInput.value.trim().toLowerCase());
    if (match && match.author && !authorInput.value.trim()) {
        authorInput.value = match.author;
    }
});

function resetDate() {
    const today = dayKey();
    dateInput.value = today;
    dateInput.max = today;
}

form.addEventListener("submit", event => {
    event.preventDefault();

    const title = titleInput.value.trim();
    const pages = Number($("pages").value);
    const date = dateInput.value;
    const error = $("formError");

    let message = "";
    if (!title) message = "Which book were you reading?";
    else if (!Number.isInteger(pages) || pages < 1 || pages > 2000) message = "Pages read should be a whole number from 1 to 2000.";
    else if (!date || date > dayKey()) message = "Choose today or an earlier date.";

    if (message) {
        error.textContent = message;
        return;
    }

    error.textContent = "";

    addEntry({
        title,
        author: authorInput.value,
        date,
        pages,
        note: $("note").value,
        finished: $("finished").checked
    });

    form.reset();
    resetDate();
    renderAll();

    const button = form.querySelector(".primary-btn");
    button.textContent = "Added ✓";
    setTimeout(() => { button.textContent = "Add to journal"; }, 1600);
});

/* ------------------------------------------------------------------
   Winter goal
------------------------------------------------------------------ */

const goalForm = $("goalForm");
const editGoalBtn = $("editGoalBtn");

function shortDate(key) {
    const date = parseDay(key);
    return `${date.getDate()} ${["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"][date.getMonth()]}`;
}

function renderGoal() {
    const goal = getGoalProgress();
    const percent = Math.min(100, Math.round((goal.done / goal.target) * 100));

    $("goalTitle").textContent = `Read ${plural(goal.target, "book")} by ${shortDate(goal.deadline)}`;

    const ribbon = $("goalRibbon");
    ribbon.setAttribute("aria-valuemax", goal.target);
    ribbon.setAttribute("aria-valuenow", Math.min(goal.done, goal.target));
    ribbon.setAttribute("aria-label", `${goal.done} of ${goal.target} books read`);

    requestAnimationFrame(() => {
        $("goalFill").style.width = `${percent}%`;
    });

    let meta = `${goal.done} of ${plural(goal.target, "book")} finished since ${shortDate(goal.start)}`;
    if (goal.done >= goal.target) meta += " · Goal reached. Well read!";
    else if (goal.daysLeft > 0) meta += ` · ${plural(goal.daysLeft, "day")} left`;
    else meta += " · The goal date has passed";

    $("goalMeta").textContent = meta;

    $("goalTarget").value = goal.target;
    $("goalDeadline").value = goal.deadline;
    $("goalDeadline").min = goal.start;
}

editGoalBtn.addEventListener("click", () => {
    goalForm.hidden = !goalForm.hidden;
    editGoalBtn.setAttribute("aria-expanded", String(!goalForm.hidden));
    if (!goalForm.hidden) $("goalTarget").focus();
});

goalForm.addEventListener("submit", event => {
    event.preventDefault();
    setGoal({ target: $("goalTarget").value, deadline: $("goalDeadline").value });
    goalForm.hidden = true;
    editGoalBtn.setAttribute("aria-expanded", "false");
    renderGoal();
});

/* ------------------------------------------------------------------
   Statistics
------------------------------------------------------------------ */

function renderStats() {
    const summary = getSummary();
    $("statWeek").textContent = summary.pagesWeek.toLocaleString();
    $("statMonth").textContent = summary.pagesMonth.toLocaleString();
    $("statBooks").textContent = summary.booksThisYear;
    $("statAverage").textContent = summary.averagePerDay;

    // pages per day, last 30 days: a date under every 7th bar, counting back from today
    const days = getPagesPerDay(30);
    barChart($("pagesChart"), days.map((d, i) => {
        const label = prettyDate(d.date).replace(/, \d{4}$/, "");
        return {
            value: d.pages,
            tick: (days.length - 1 - i) % 7 === 0 ? label : "",
            tip: `${label}: ${plural(d.pages, "page")}`,
            label: `${label}, ${plural(d.pages, "page")}`
        };
    }), {
        label: "Pages read per day over the last 30 days",
        emptyText: "Log a reading session to see your nightly pages here."
    });

    // books finished per month this year
    const year = new Date().getFullYear();
    $("booksChartSub").textContent = `By month, ${year}`;

    barChart($("booksChart"), getBooksPerMonth(year).map(m => ({
        value: m.books,
        tick: MONTHS[m.month].charAt(0),
        tip: `${MONTHS[m.month]}: ${plural(m.books, "book")} finished`,
        label: `${MONTHS[m.month]}, ${plural(m.books, "book")} finished`
    })), {
        label: `Books finished per month in ${year}`,
        emptyText: "Tick \"I finished this book\" when you finish one, and it appears here."
    });

    yearHeatmap($("yearChart"), getYearGrid());
}

/* ------------------------------------------------------------------
   Diary
------------------------------------------------------------------ */

function monthHeading(key) {
    const date = parseDay(key);
    return `${["January", "February", "March", "April", "May", "June", "July", "August",
        "September", "October", "November", "December"][date.getMonth()]} ${date.getFullYear()}`;
}

const DIARY_PAGE = 15;
let diaryShown = DIARY_PAGE;

function renderDiary() {
    const list = $("diaryList");
    const allEntries = getEntries();
    const entries = allEntries.slice(0, diaryShown);

    if (entries.length === 0) {
        list.replaceChildren(el("p", "diary-empty",
            "Your diary is empty. Every reading session you log lands here, newest first."));
        return;
    }

    const fragment = document.createDocumentFragment();
    let currentMonth = "";

    entries.forEach(entry => {
        const month = monthHeading(entry.date);
        if (month !== currentMonth) {
            fragment.append(el("h3", "diary-month", month));
            currentMonth = month;
        }

        const book = getBook(entry.bookId);
        const card = el("article", "entry");

        const head = el("div", "entry-head");
        head.append(
            el("span", "entry-date", prettyDate(entry.date).replace(/, \d{4}$/, "")),
            el("span", "entry-pages", plural(entry.pages, "page"))
        );
        if (entry.finished) head.append(el("span", "entry-finished", "Finished"));

        const title = el("h4", "entry-title", book.title);
        card.append(head, title);

        if (book.author) card.append(el("p", "entry-author", `by ${book.author}`));
        if (entry.note) card.append(el("p", "entry-note", entry.note));

        // two-step delete, so one stray click never loses an entry
        const remove = el("button", "entry-delete", "Delete");
        remove.type = "button";
        remove.setAttribute("aria-label", `Delete entry for ${book.title} on ${prettyDate(entry.date)}`);
        let armed = false;
        let disarmTimer = 0;

        remove.addEventListener("click", () => {
            if (!armed) {
                armed = true;
                remove.textContent = "Confirm delete";
                remove.classList.add("armed");
                disarmTimer = setTimeout(() => {
                    armed = false;
                    remove.textContent = "Delete";
                    remove.classList.remove("armed");
                }, 3000);
                return;
            }

            clearTimeout(disarmTimer);
            deleteEntry(entry.id);
            renderAll();
        });

        card.append(remove);
        fragment.append(card);
    });

    const remaining = allEntries.length - entries.length;
    if (remaining > 0) {
        const more = el("button", "ghost-btn diary-more", `Show ${Math.min(remaining, DIARY_PAGE)} more`);
        more.type = "button";
        more.addEventListener("click", () => {
            diaryShown += DIARY_PAGE;
            renderDiary();
        });
        fragment.append(more);
    }

    list.replaceChildren(fragment);
}

/* ------------------------------------------------------------------
   Export
------------------------------------------------------------------ */

$("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bookverse-journal-${dayKey()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

/* ------------------------------------------------------------------
   Start
------------------------------------------------------------------ */

function renderAll() {
    renderHearth();
    renderGoal();
    renderStats();
    renderDiary();
    refreshSuggestions();
}

resetDate();
renderAll();
