import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(cors());
app.use(express.json({ limit: "10kb" }));

/* ------------------------------------------------------------------
   Serve the website.
   Only the public folders are exposed, never the project root,
   because the root contains your .env file with the API key.
------------------------------------------------------------------ */
app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/pages", express.static(path.join(__dirname, "pages")));
app.use("/assets", express.static(path.join(__dirname, "assets")));

app.get(["/", "/index.html"], (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

/* ------------------------------------------------------------------
   Rate limit: 10 requests per minute per visitor.
   Protects your NVIDIA quota from being drained.
------------------------------------------------------------------ */
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "The librarians need a moment. Please try again in a minute."
    }
});

/* ------------------------------------------------------------------
   Turn the AI's reply into a clean list of books.
   The model is asked for JSON only, but models sometimes add extra
   text, so we cut out the part between the first { and the last }.
------------------------------------------------------------------ */
function extractBooks(text) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (start === -1 || end === -1 || end < start) {
        throw new Error("No JSON found in the AI reply");
    }

    const parsed = JSON.parse(text.slice(start, end + 1));

    if (!Array.isArray(parsed.books)) {
        throw new Error("The AI reply has no books list");
    }

    return parsed.books
        .map(book => ({
            title: String(book.title ?? "").trim(),
            author: String(book.author ?? "").trim(),
            match: Math.max(0, Math.min(100, Math.round(Number(book.match) || 0))),
            why: String(book.why ?? "").trim()
        }))
        .filter(book => book.title);
}

const SYSTEM_PROMPT = `
You are BookVerse AI, an expert librarian and BookTok creator.

The user will describe their perfect book.

Analyze:
- Mood
- Tropes
- Atmosphere
- Relationship dynamics
- Genre

Recommend exactly 10 real, published books.

Reply with ONLY valid JSON. No markdown, no code fences, no text before or after.
Use exactly this shape:

{"books":[{"title":"Book title","author":"Author name","match":94,"why":"One or two sentences on why this book fits."}]}

Rules:
- "match" is a whole number from 0 to 100.
- "why" is plain text with no HTML.
- Only recommend books that really exist.
`;

/* ------------------------------------------------------------------
   AI endpoint
------------------------------------------------------------------ */
app.post("/api/book-ai", aiLimiter, async (req, res) => {

    try {

        const prompt = String(req.body?.prompt ?? "").trim();

        if (!prompt) {
            return res.status(400).json({ error: "Please describe your perfect book." });
        }

        if (prompt.length > 500) {
            return res.status(400).json({ error: "Please keep your description under 500 characters." });
        }

        const response = await fetch(
            "https://integrate.api.nvidia.com/v1/chat/completions",
            {
                method: "POST",

                headers: {
                    "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    model: "thinkingmachines/inkling-2-small",

                    messages: [
                        { role: "system", content: SYSTEM_PROMPT },
                        { role: "user", content: prompt }
                    ],

                    max_tokens: 2500,
                    temperature: 0.7,
                    top_p: 1
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("NVIDIA API error:", response.status, data);
            return res.status(502).json({ error: "The archive is unavailable right now." });
        }

        const text = data.choices?.[0]?.message?.content || "";

        let books;
        try {
            books = extractBooks(text);
        } catch (parseError) {
            console.error("Could not read AI reply:", parseError.message);
            console.error("Raw reply was:", text);
            return res.status(502).json({ error: "The librarians gave an unreadable answer. Please try again." });
        }

        if (books.length === 0) {
            return res.status(502).json({ error: "No recommendations found. Please try again." });
        }

        res.json({ books });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            error: "BookVerse AI Error"
        });

    }

});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`📚 BookVerse running on http://localhost:${PORT}`);
});
