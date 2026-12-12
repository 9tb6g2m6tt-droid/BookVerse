import { load, save } from "./storage.js";

/* ==================================================================
   Mood Reader page

   - Mood tiles show books with author and a one-line reason.
   - The AI Finder shows archive cards with a match bar.
   - Every card can be added to TBR or Favourites. Both are saved in the
     browser for now and become the shelves in Phase 3.
================================================================== */

const moodBooks = {

    dark: [
        { title: "If We Were Villains", author: "M. L. Rio", why: "Shakespearean actors at an elite conservatory, and a friendship that turns dark after a death." },
        { title: "The Secret History", author: "Donna Tartt", why: "The classic: classics students, a close-knit circle and a crime they cannot undo." },
        { title: "Babel", author: "R. F. Kuang", why: "Oxford translators, magic powered by language, and a hard look at empire." },
        { title: "Ninth House", author: "Leigh Bardugo", why: "Yale's secret societies practise real magic, and one student is sent to watch them." },
        { title: "The Atlas Six", author: "Olivie Blake", why: "Six gifted magicians compete for a place in a secret society and its vast library." }
    ],

    romance: [
        { title: "The Song of Achilles", author: "Madeline Miller", why: "Achilles and Patroclus, told with a tenderness that makes the ending hurt." },
        { title: "Divine Rivals", author: "Rebecca Ross", why: "Rival reporters fall for each other through letters while a war closes in." },
        { title: "Once Upon a Broken Heart", author: "Stephanie Garber", why: "A bargain with a fae prince turns a heartbroken girl's wish into a dangerous game." },
        { title: "A Thousand Boy Kisses", author: "Tillie Cole", why: "A love story across years that is sweet, sad and hard to put down." }
    ],

    enemies: [
        { title: "Fourth Wing", author: "Rebecca Yarros", why: "A war college where dragons choose riders, with a rival who is far too dangerous." },
        { title: "The Cruel Prince", author: "Holly Black", why: "A mortal girl in the faerie court and a prince who is her sharpest enemy." },
        { title: "Powerless", author: "Lauren Roberts", why: "A girl without powers survives among those who have them, and a prince keeps crossing her path." },
        { title: "Shatter Me", author: "Tahereh Mafi", why: "A girl whose touch hurts, a regime that wants to use her, and a boy who is not afraid of her." }
    ],

    gothic: [
        { title: "Belladonna", author: "Adalyn Grace", why: "A manor full of death, a girl who cannot be killed, and a mystery to solve." },
        { title: "One Dark Window", author: "Rachel Gillig", why: "A cursed kingdom, a voice in her head, and a deal with a dangerous stranger." },
        { title: "Mexican Gothic", author: "Silvia Moreno-Garcia", why: "A crumbling house in the mountains, and secrets that creep under the wallpaper." },
        { title: "House of Salt and Sorrows", author: "Erin A. Craig", why: "Sisters in a seaside manor, a curse, and nights spent dancing." }
    ],

    sad: [
        { title: "They Both Die at the End", author: "Adam Silvera", why: "Two boys are told they have one day left, and spend it living." },
        { title: "The Book Thief", author: "Markus Zusak", why: "A girl steals books in wartime Germany, narrated by Death itself." },
        { title: "All the Bright Places", author: "Jennifer Niven", why: "Two teenagers meet on a ledge and find a fragile, aching connection." }
    ],

    secret: [
        { title: "The Atlas Six", author: "Olivie Blake", why: "Six gifted magicians compete for a place in a secret society and its vast library." },
        { title: "Babel", author: "R. F. Kuang", why: "A hidden order of translators holds the power behind an empire." },
        { title: "Ninth House", author: "Leigh Bardugo", why: "Yale's secret societies practise real magic, and one student is sent to watch them." },
        { title: "The Secret History", author: "Donna Tartt", why: "A closed circle of students with a shared secret, and the cost of keeping it." }
    ]
};

const moodNames = {
    dark: "Dark Academia",
    romance: "Tragic Romance",
    enemies: "Enemies to Lovers",
    gothic: "Gothic Fantasy",
    sad: "Melancholic",
    secret: "Secret Societies"
};

const moodButtons = document.querySelectorAll(".mood");
const results = document.getElementById("results");
const generateBtn = document.getElementById("generateBtn");
const promptInput = document.getElementById("prompt");
const charCount = document.getElementById("charCount");
const chips = document.querySelectorAll(".chip");

/* ------------------------------------------------------------------
   Saved lists (TBR and Favourites)
   Stored as { id: book } objects, so adding twice does nothing.
------------------------------------------------------------------ */
const lists = {
    tbr: load("tbr", {}),
    favourites: load("favourites", {})
};

function bookId(book) {
    return `${book.title}|${book.author}`.toLowerCase().replace(/\s+/g, " ").trim();
}

function toggleInList(listName, book) {
    const list = lists[listName];
    const id = bookId(book);

    if (list[id]) {
        delete list[id];
    } else {
        list[id] = {
            title: book.title,
            author: book.author,
            why: book.why,
            addedAt: new Date().toISOString()
        };
    }

    save(listName, list);
    return Boolean(list[id]);
}

/* ------------------------------------------------------------------
   DOM helpers
   Everything is built with textContent, so text from the AI is always
   treated as plain text and can never run as code.
------------------------------------------------------------------ */
function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function showHeading(text) {
    results.replaceChildren(el("h2", "", text));
}

function showNotice(text) {
    results.replaceChildren(el("div", "notice", text));
}

function showWaiting() {
    const candle = el("div", "candle small");
    candle.setAttribute("aria-hidden", "true");
    candle.append(el("div", "flame"), el("div", "wick"), el("div", "wax"));

    const box = el("div", "waiting");
    box.append(candle, el("p", "", "The librarians are searching the archives..."));

    results.replaceChildren(box);
}

function makeActionButton(label, activeLabel, listName, book) {
    const button = el("button", "card-action", label);
    button.type = "button";

    function refresh() {
        const active = Boolean(lists[listName][bookId(book)]);
        button.setAttribute("aria-pressed", String(active));
        button.textContent = active ? activeLabel : label;
    }

    button.addEventListener("click", () => {
        toggleInList(listName, book);
        refresh();
    });

    refresh();
    return button;
}

function createBookCard(book, index, showMatch) {
    const card = el("article", "book");

    card.append(el("span", "book-number", `No. ${String(index + 1).padStart(3, "0")}`));
    card.append(el("h3", "", book.title));

    if (book.author) {
        card.append(el("p", "book-author", `by ${book.author}`));
    }

    if (showMatch) {
        card.append(el("div", "match", `${book.match}% match`));

        const bar = el("div", "match-bar");
        bar.setAttribute("role", "img");
        bar.setAttribute("aria-label", `${book.match} percent match`);

        const fill = el("div", "match-fill");
        bar.append(fill);
        card.append(bar);

        // set the width on the next frame so the bar animates in
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                fill.style.width = `${book.match}%`;
            });
        });
    }

    if (book.why) {
        card.append(el("p", "book-why", book.why));
    }

    const actions = el("div", "card-actions");
    actions.append(
        makeActionButton("Add to TBR", "On your TBR", "tbr", book),
        makeActionButton("Favourite", "Favourited", "favourites", book)
    );
    card.append(actions);

    card.style.animationDelay = `${Math.min(index, 10) * 60}ms`;
    return card;
}

/* ------------------------------------------------------------------
   Mood tiles
------------------------------------------------------------------ */
moodButtons.forEach(button => {

    button.addEventListener("click", () => {

        const mood = button.dataset.mood;
        const list = moodBooks[mood] || [];

        moodButtons.forEach(other => {
            other.setAttribute("aria-pressed", String(other === button));
        });

        showHeading(`${moodNames[mood] || "Recommendations"}`);

        list.forEach((book, index) => {
            results.append(createBookCard(book, index, false));
        });

        results.scrollIntoView({ behavior: "smooth", block: "start" });

    });

});

/* ------------------------------------------------------------------
   Prompt helpers: example chips and the character counter
------------------------------------------------------------------ */
function updateCount() {
    charCount.textContent = `${promptInput.value.length} / 500`;
}

promptInput.addEventListener("input", updateCount);

chips.forEach(chip => {
    chip.addEventListener("click", () => {
        promptInput.value = chip.textContent.trim();
        updateCount();
        promptInput.focus();
    });
});

updateCount();

/* ------------------------------------------------------------------
   AI Book Finder
------------------------------------------------------------------ */
generateBtn.addEventListener("click", async () => {

    const prompt = promptInput.value.trim();

    if (!prompt) {
        showNotice("Please describe your perfect book.");
        return;
    }

    showWaiting();
    generateBtn.disabled = true;

    try {

        const response = await fetch("/api/book-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt })
        });

        let data = {};
        try {
            data = await response.json();
        } catch {
            /* the server sent something that is not JSON; handled below */
        }

        if (!response.ok) {
            showNotice(data.error || "BookVerse AI could not be reached.");
            return;
        }

        if (!Array.isArray(data.books) || data.books.length === 0) {
            showNotice("No recommendations found. Try describing the mood in a different way.");
            return;
        }

        showHeading("AI Recommendations");

        data.books.forEach((book, index) => {
            results.append(createBookCard(book, index, true));
        });

    } catch (error) {

        console.error(error);
        showNotice("BookVerse AI could not be reached.");

    } finally {

        generateBtn.disabled = false;

    }

});
