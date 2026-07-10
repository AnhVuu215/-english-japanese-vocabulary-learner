import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables from .env
dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini SDK with named parameters and aistudio-build user-agent telemetry
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API endpoint to generate a customized vocabulary deck
app.post("/api/ai/generate-deck", async (req, res) => {
  try {
    const { topic, language, level } = req.body;

    if (!topic || !language || !level) {
       res.status(400).json({ error: "Missing required fields: topic, language, level" });
       return;
    }

    const isJapanese = language.toLowerCase() === "japanese";
    const languageLabel = isJapanese ? "Japanese" : "English";

    const systemPrompt = `You are an expert ${languageLabel} language teacher who speaks fluent Vietnamese.
Your task is to generate a vocabulary list of exactly 10 useful words or phrases for a student learning ${languageLabel}.
The topic is "${topic}" and the level is "${level}".
You must return a JSON array containing objects with the following exact keys:
- "word": The word or phrase in ${languageLabel}. For Japanese, write in standard Kanji/Kana form (e.g., "図書館", "食べる").
- "pronunciation": For English, provide the IPA pronunciation (e.g., "/laɪˈbreri/"). For Japanese, provide Furigana in hiragana and optionally Romaji in parentheses (e.g., "としょかん (toshokan)").
- "definition": The meaning of the word/phrase translated into Vietnamese.
- "partOfSpeech": The part of speech in Vietnamese or standard abbreviations (e.g., "Danh từ", "Động từ", "Tính từ", "Noun", "Verb", "Adj").
- "sampleSentence": A clear, natural sample sentence in ${languageLabel} using this word. For Japanese, use standard polite form (e.g., 〜ます, 〜です).
- "sampleSentenceTranslation": The Vietnamese translation of the sample sentence.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Generate a list of 10 ${languageLabel} words for topic: ${topic}, level: ${level}.`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              pronunciation: { type: Type.STRING },
              definition: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              sampleSentence: { type: Type.STRING },
              sampleSentenceTranslation: { type: Type.STRING }
            },
            required: ["word", "pronunciation", "definition", "partOfSpeech", "sampleSentence", "sampleSentenceTranslation"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Empty response from AI");
    }

    const words = JSON.parse(text);
    res.json({ words });
  } catch (error: any) {
    console.error("Error generating deck:", error);
    res.status(500).json({ error: error.message || "Failed to generate vocabulary deck" });
  }
});

// API endpoint to get a detailed explanation of a single word/phrase
app.post("/api/ai/explain", async (req, res) => {
  try {
    const { word, language, definition } = req.body;

    if (!word) {
       res.status(400).json({ error: "Missing required field: word" });
       return;
    }

    const languageLabel = language ? language : "English/Japanese";
    const prompt = `Hãy giải thích chi tiết từ vựng "${word}" (${languageLabel}, nghĩa là "${definition || 'chưa rõ'}").
Cung cấp giải thích bằng tiếng Việt bao gồm:
1. Sắc thái nghĩa, cách dùng (khi nào nên dùng, trang trọng hay suồng sã).
2. Các từ đồng nghĩa (synonyms) hoặc trái nghĩa (antonyms).
3. Thêm 2 ví dụ thực tế khác kèm bản dịch tiếng Việt.
4. Mẹo nhớ từ này nhanh.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Bạn là một trợ lý học ngôn ngữ thân thiện, giải thích mọi thứ cực kỳ chi tiết, dễ hiểu bằng tiếng Việt và có định dạng Markdown đẹp mắt."
      }
    });

    res.json({ explanation: response.text });
  } catch (error: any) {
    console.error("Error explaining word:", error);
    res.status(500).json({ error: error.message || "Failed to explain word" });
  }
});

// API endpoint for AI helper chat inside flashcards
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { messages, currentWord, language } = req.body;

    if (!messages || !Array.isArray(messages)) {
       res.status(400).json({ error: "Missing or invalid messages array" });
       return;
    }

    const systemInstruction = `Bạn là một trợ lý AI đồng hành học từ vựng tiếng Anh và tiếng Nhật. Bạn nói tiếng Việt.
Người dùng đang học từ vựng. Từ vựng hiện tại họ đang xem là: "${currentWord || 'Chưa chọn'}".
Hãy trả lời các câu hỏi của người dùng một cách thân thiện, ngắn gọn và hữu ích. Giúp họ hiểu rõ cấu trúc ngữ pháp, cách phát âm hoặc cách ghép từ liên quan đến từ này.`;

    // Map historical messages to the format expected by the model or construct a unified prompt.
    // For simplicity with standard generateContent, we pass the conversation log.
    const promptLog = messages.map(m => `${m.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${m.content}`).join("\n");
    const prompt = `${promptLog}\nTrợ lý:`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction
      }
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("Error in AI chat:", error);
    res.status(500).json({ error: error.message || "AI Chat support error" });
  }
});

// Integrate Vite middleware for development or static serving for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
