const books = {

    dark: [
        "If We Were Villains",
        "The Secret History",
        "Babel",
        "Ninth House",
        "The Atlas Six"
    ],

    romance: [
        "The Song of Achilles",
        "Divine Rivals",
        "Once Upon a Broken Heart",
        "A Thousand Boy Kisses"
    ],

    enemies: [
        "Fourth Wing",
        "The Cruel Prince",
        "Powerless",
        "Shatter Me"
    ],

    gothic: [
        "Belladonna",
        "One Dark Window",
        "Mexican Gothic",
        "House of Salt and Sorrows"
    ],

    sad: [
        "They Both Die at the End",
        "The Book Thief",
        "All the Bright Places"
    ],

    secret: [
        "The Atlas Six",
        "Babel",
        "Ninth House",
        "The Secret History"
    ]
};

const buttons = document.querySelectorAll(".mood");
const results = document.getElementById("results");

buttons.forEach(button => {

    button.addEventListener("click", () => {

        const mood = button.dataset.mood;

        let html = `
            <h2>📚 Recommendations</h2>
        `;

        books[mood].forEach(book => {

            html += `
                <div class="book">
                    📖 ${book}
                </div>
            `;

        });

        results.innerHTML = html;

    });

});

const generateBtn =
document.getElementById("generateBtn");

generateBtn.addEventListener(
"click",
async () => {

    const prompt =
    document.getElementById("prompt")
    .value
    .trim();

    if (!prompt) {

        results.innerHTML = `

            <div class="book">
                🕯️ Please describe your perfect book.
            </div>

        `;

        return;
    }

    results.innerHTML = `

        <div class="book">
            🔮 The librarians are searching the archives...
        </div>

    `;

    try {

        const response = await fetch(
            "http://localhost:3000/api/book-ai",
            {
                method: "POST",

                headers: {
                    "Content-Type":
                    "application/json"
                },

                body: JSON.stringify({
                    prompt
                })
            }
        );

        const data =
        await response.json();

        const recommendation =
        data.choices?.[0]?.message?.content ||
        "No recommendations found.";

        results.innerHTML = `

            <h2>
                ✨ AI Recommendations
            </h2>

            <div class="book">
                ${recommendation}
            </div>

        `;

    }

    catch(error){

        console.error(error);

        results.innerHTML = `

            <div class="book">
                ❌ BookVerse AI could not be reached.
            </div>

        `;
    }

});