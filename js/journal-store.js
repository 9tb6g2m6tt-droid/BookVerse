import { load, save } from "./storage.js";

/* ==================================================================
   Reading Journal data

   Everything is kept in the browser (localStorage) for now:
     journal.entries  [{ id, date, bookId, pages, note, finished, createdAt }]
     journal.books    { bookId: { title, author } }
     journal.goal     { target, start, deadline }

   Dates are local calendar days written as "YYYY-MM-DD", so a session
   logged at 23:30 counts for that evening, not for the next day in UTC.
================================================================== */

const KEYS = {
    entries: "journal.entries",
    books: "journal.books",
    goal: "journal.goal"
};

let entries = load(KEYS.entries, []);
let books = load(KEYS.books, {});

if (!Array.isArray(entries)) entries = [];
if (!books || typeof books !== "object") books = {};

/* ---------- Dates ---------- */

export function dayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function parseDay(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
}

export function addDays(key, amount) {
    const date = parseDay(key);
    date.setDate(date.getDate() + amount);
    return dayKey(date);
}

export function daysBetween(fromKey, toKey) {
    const ms = parseDay(toKey) - parseDay(fromKey);
    return Math.round(ms / 86400000);
}

/* ---------- Books ---------- */

// Same id format as the Mood Reader's TBR and Favourites, so lists line up.
export function makeBookId(title, author = "") {
    return `${title}|${author}`.toLowerCase().replace(/\s+/g, " ").trim();
}

export function getBook(bookId) {
    return books[bookId] || { title: "Unknown book", author: "" };
}

// Titles the reader might be logging: journal books first, then TBR and favourites.
export function bookSuggestions() {
    const found = new Map();

    const add = (title, author) => {
        if (!title) return;
        const key = title.toLowerCase();
        if (!found.has(key)) found.set(key, { title, author: author || "" });
    };

    [...entries]
        .sort((a, b) => b.date.localeCompare(a.date))
        .forEach(entry => {
            const book = books[entry.bookId];
            if (book) add(book.title, book.author);
        });

    Object.values(load("tbr", {})).forEach(book => add(book.title, book.author));
    Object.values(load("favourites", {})).forEach(book => add(book.title, book.author));

    return [...found.values()];
}

/* ---------- Entries ---------- */

export function getEntries() {
    return [...entries].sort((a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );
}

export function addEntry({ title, author, date, pages, note, finished }) {
    const cleanTitle = String(title || "").trim();
    const cleanAuthor = String(author || "").trim();
    const bookId = makeBookId(cleanTitle, cleanAuthor);

    books[bookId] = { title: cleanTitle, author: cleanAuthor };

    const entry = {
        id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now() + Math.random()),
        date,
        bookId,
        pages: Math.max(0, Math.round(Number(pages) || 0)),
        note: String(note || "").trim(),
        finished: Boolean(finished),
        createdAt: new Date().toISOString()
    };

    entries.push(entry);
    persist();
    return entry;
}

export function deleteEntry(id) {
    entries = entries.filter(entry => entry.id !== id);
    persist();
}

function persist() {
    save(KEYS.entries, entries);
    save(KEYS.books, books);
}

/* ---------- Streaks ---------- */

function readingDays() {
    return new Set(entries.filter(e => e.pages > 0).map(e => e.date));
}

/*
   state:
     "blazing"  read today
     "glowing"  read yesterday, today not logged yet
     "embers"   the fire burned low: last reading was 2+ days ago
     "cold"     nothing logged yet
*/
export function getStreak(today = dayKey()) {
    const days = readingDays();

    if (days.size === 0) {
        return { current: 0, longest: 0, state: "cold", lastDay: null };
    }

    const yesterday = addDays(today, -1);
    let start = null;
    let state = "embers";

    if (days.has(today)) {
        start = today;
        state = "blazing";
    } else if (days.has(yesterday)) {
        start = yesterday;
        state = "glowing";
    }

    let current = 0;
    if (start) {
        let cursor = start;
        while (days.has(cursor)) {
            current += 1;
            cursor = addDays(cursor, -1);
        }
    }

    const sorted = [...days].sort();
    let longest = 0;
    let run = 0;
    let previous = null;

    sorted.forEach(day => {
        run = previous && daysBetween(previous, day) === 1 ? run + 1 : 1;
        longest = Math.max(longest, run);
        previous = day;
    });

    return { current, longest, state, lastDay: sorted[sorted.length - 1] };
}

/* ---------- Goal ---------- */

// Default: a winter goal of 6 books, from 1 December to 20 March.
function defaultGoal(today = dayKey()) {
    const date = parseDay(today);
    const winterYear = date.getMonth() <= 2 ? date.getFullYear() - 1 : date.getFullYear();

    return {
        target: 6,
        start: `${winterYear}-12-01`,
        deadline: `${winterYear + 1}-03-20`
    };
}

export function getGoal() {
    const saved = load(KEYS.goal, null);
    if (saved && saved.target > 0 && saved.start && saved.deadline) return saved;
    return defaultGoal();
}

export function setGoal({ target, deadline }) {
    const current = getGoal();
    const goal = {
        target: Math.max(1, Math.round(Number(target) || current.target)),
        start: current.start,
        deadline: deadline || current.deadline
    };
    save(KEYS.goal, goal);
    return goal;
}

export function getGoalProgress(today = dayKey()) {
    const goal = getGoal();

    const finishedIds = new Set(
        entries
            .filter(e => e.finished && e.date >= goal.start && e.date <= goal.deadline)
            .map(e => e.bookId)
    );

    return {
        ...goal,
        done: finishedIds.size,
        daysLeft: Math.max(0, daysBetween(today, goal.deadline))
    };
}

/* ---------- Statistics ---------- */

function pagesByDate() {
    const map = new Map();
    entries.forEach(e => map.set(e.date, (map.get(e.date) || 0) + e.pages));
    return map;
}

export function getPagesPerDay(days = 30, today = dayKey()) {
    const map = pagesByDate();
    const out = [];

    for (let i = days - 1; i >= 0; i--) {
        const date = addDays(today, -i);
        out.push({ date, pages: map.get(date) || 0 });
    }

    return out;
}

export function getBooksPerMonth(year = parseDay(dayKey()).getFullYear()) {
    const counts = Array.from({ length: 12 }, () => new Set());

    entries
        .filter(e => e.finished && e.date.startsWith(`${year}-`))
        .forEach(e => counts[Number(e.date.slice(5, 7)) - 1].add(e.bookId));

    return counts.map((set, month) => ({ month, books: set.size }));
}

// The past 53 weeks, each week starting on Monday, ending with the current week.
export function getYearGrid(today = dayKey()) {
    const map = pagesByDate();
    const weekday = (parseDay(today).getDay() + 6) % 7; // Monday = 0
    const lastMonday = addDays(today, -weekday);
    const firstMonday = addDays(lastMonday, -52 * 7);

    const weeks = [];
    for (let w = 0; w < 53; w++) {
        const week = [];
        for (let d = 0; d < 7; d++) {
            const date = addDays(firstMonday, w * 7 + d);
            week.push({ date, pages: map.get(date) || 0, future: date > today });
        }
        weeks.push(week);
    }

    return weeks;
}

export function getSummary(today = dayKey()) {
    const map = pagesByDate();
    const monthPrefix = today.slice(0, 7);
    const year = today.slice(0, 4);

    let week = 0;
    for (let i = 0; i < 7; i++) week += map.get(addDays(today, -i)) || 0;

    let month = 0;
    map.forEach((pages, date) => {
        if (date.startsWith(monthPrefix)) month += pages;
    });

    const booksThisYear = new Set(
        entries.filter(e => e.finished && e.date.startsWith(`${year}-`)).map(e => e.bookId)
    ).size;

    const readingDayCount = [...map.values()].filter(p => p > 0).length;
    const totalPages = [...map.values()].reduce((sum, p) => sum + p, 0);

    return {
        pagesWeek: week,
        pagesMonth: month,
        booksThisYear,
        averagePerDay: readingDayCount ? Math.round(totalPages / readingDayCount) : 0
    };
}

/* ---------- Export ---------- */

export function exportData() {
    return {
        app: "BookVerse",
        exportedAt: new Date().toISOString(),
        entries,
        books,
        goal: getGoal()
    };
}
