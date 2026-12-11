import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.post("/api/book-ai", async (req, res) => {

    try {

        const prompt = req.body.prompt;

        const response = await fetch(
            "https://integrate.api.nvidia.com/v1/chat/completions",
            {
                method: "POST",

                headers: {
                    "Authorization":
                    `Bearer ${process.env.NVIDIA_API_KEY}`,

                    "Content-Type":
                    "application/json"
                },

                body: JSON.stringify({
                    model: "thinkingmachines/inkling-2-small",

                    messages: [
                        {
                            role: "system",

                            content: `
You are BookVerse AI.

You are an expert librarian and BookTok creator.

The user will describe their perfect book.

Analyze:
- Mood
- Tropes
- Atmosphere
- Relationship Dynamics
- Genre

Recommend 10 books.

For every recommendation include:

📚 Title

✍️ Author

⭐ Match Percentage

🕯️ Why This Fits

Format using simple HTML.
`
                        },

                        {
                            role: "user",
                            content: prompt
                        }
                    ],

                    max_tokens: 1500,
                    temperature: 1,
                    top_p: 1
                })
            }
        );

        const data = await response.json();

        res.json(data);

    } catch (error) {

        console.error(error);

        res.status(500).json({
            error: "BookVerse AI Error"
        });

    }

});

app.listen(3000, () => {

    console.log(
        "📚 BookVerse running on http://localhost:3000"
    );

});