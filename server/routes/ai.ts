import { Router } from "express";
import { ai } from "../lib/ai";
import { fetchPublicText, UnsafeUrlError } from "../lib/security";
import { Type } from "@google/genai";

import { validateBody, schemas } from "../lib/validate";

const router = Router();

// --- Dictionary API ---
router.get("/api/dictionary/lookup", async (req, res) => {
  const { word, language } = req.query;
  if (!word || typeof word !== "string") {
    return res.status(400).json({ error: "Missing word parameter" });
  }

  try {
    const prompt = `Define the ${language === "japanese" ? "Japanese" : "English"} word: "${word}".
Provide a Cambridge/Oxford-level definition, but translated naturally and elegantly into Vietnamese. Avoid robotic translations. Include a highly practical example sentence in ${language} and its natural Vietnamese translation.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            pronunciation: { type: Type.STRING },
            definition: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            example: { type: Type.STRING },
            exampleTranslation: { type: Type.STRING }
          },
          required: ["word", "pronunciation", "definition", "partOfSpeech", "example", "exampleTranslation"]
        }
      }
    });

    let text = response.text || "{}";
    const parsedData = JSON.parse(text);
    return res.json(parsedData);
    
  } catch (error: any) {
    console.error("Dictionary lookup error:", error);
    res.status(500).json({ error: "Failed to look up word via Advanced Dictionary" });
  }
});

// API endpoint to generate a customized vocabulary deck
router.post("/api/ai/generate-deck", async (req, res) => {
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

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No text response from Gemini");
    }

    const wordsData = JSON.parse(textResponse);
    res.json(wordsData);
  } catch (error: any) {
    console.error("AI Generation Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate sentence examples and grammar explanation
router.post("/api/ai/explain-word", async (req, res) => {
  try {
    const { word, language, level } = req.body;

    if (!word || !language) {
      res.status(400).json({ error: "Missing required fields: word, language" });
      return;
    }

    const languageLabel = language.toLowerCase() === "japanese" ? "Japanese" : "English";
    
    const systemPrompt = `You are an expert ${languageLabel} language teacher who speaks fluent Vietnamese.
The student is at ${level || "basic"} level and is struggling with the word "${word}".
Provide exactly 3 sample sentences using this word contextually suited for their level.
Then provide a brief, clear explanation of the grammar, nuances, or usage context of this word in Vietnamese.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Explain the word "${word}" in ${languageLabel}.`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sentence: { type: Type.STRING },
                  translation: { type: Type.STRING }
                }
              }
            },
            explanation: { type: Type.STRING }
          }
        }
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No text response from Gemini");
    }

    const data = JSON.parse(textResponse);
    res.json(data);
  } catch (error: any) {
    console.error("AI Explain Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate AI insight based on user stats
router.post("/api/ai/insight", async (req, res) => {
  try {
    const { streak, mastered, totalReviewed, dailyGoal } = req.body;
    
    const systemPrompt = `You are a motivational AI language coach speaking Vietnamese. 
You are analyzing a student's progress data:
- Current Streak: ${streak} days
- Words Mastered: ${mastered}
- Total Reviews Today: ${totalReviewed}
- Daily Goal: ${dailyGoal} words

Provide a highly encouraging, 2-sentence insight. 
Praise their consistency or effort, and make a realistic, inspiring prediction about their future fluency (e.g. "Keep this up and you'll easily pass N4 in 3 months!").
Use a friendly and professional tone.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Analyze my progress and give me a motivational insight.",
      config: {
        systemInstruction: systemPrompt
      }
    });

    const text = response.text;
    res.json({ insight: text });
  } catch (error: any) {
    console.error("AI Insight Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to generate synonyms and antonyms for a given word
router.post("/api/ai/synonyms", async (req, res) => {
  try {
    const { word, language } = req.body;
    if (!word) {
      res.status(400).json({ error: "Missing word" });
      return;
    }

    const languageLabel = language?.toLowerCase() === "japanese" ? "Japanese" : "English";
    
    const systemPrompt = `You are a helpful language assistant.
For the ${languageLabel} word "${word}", provide exactly 3 synonyms and 3 antonyms in ${languageLabel}.
Output strictly in JSON format. Do not use markdown blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Provide synonyms and antonyms for "${word}".`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            synonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            antonyms: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const textResponse = response.text;
    if (!textResponse) throw new Error("No response from Gemini");

    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("AI Synonyms Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to get a detailed explanation of a single word/phrase
router.post("/api/ai/explain", async (req, res) => {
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
router.post("/api/ai/chat", async (req, res) => {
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

router.post("/api/ai/smart-import/url", validateBody(schemas.smartImportUrl), async (req, res) => {
  try {
    const { url } = req.body;
    let html: string;
    try {
      html = await fetchPublicText(url);
    } catch (err: any) {
      const status = err instanceof UnsafeUrlError ? 400 : 502;
      return res.status(status).json({ error: err.message || "Không tải được trang" });
    }
    // Send readable text rather than markup, so the 25k-char budget holds actual content.
    const htmlText = html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const prompt = `Extract 5 to 10 important, advanced vocabulary words or phrases from the following webpage content.
For each word, provide:
- The word itself
- Part of speech
- A detailed definition TRANSLATED into Vietnamese.
- A practical context/example sentence from the text (or generate one) TRANSLATED into Vietnamese.

Return strictly in JSON format matching the schema. Ignore HTML tags.
Page text:
${htmlText.substring(0, 25000)}
`;

    const aiRes = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  context: { type: Type.STRING },
                  language: { type: Type.STRING }
                },
                required: ["word", "partOfSpeech", "definition", "context", "language"]
              }
            }
          },
          required: ["words"]
        }
      }
    });

    const textResponse = aiRes.text;
    if (!textResponse) throw new Error("No response from Gemini");
    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("Smart Import URL Error:", error);
    if (error.message && error.message.includes("429")) {
      return res.status(429).json({ error: "Đã vượt quá giới hạn AI miễn phí của Google (20 lần/phút). Vui lòng đợi khoảng 30 giây rồi thử lại!" });
    }
    res.status(500).json({ error: "Lỗi trích xuất: " + error.message });
  }
});

router.post("/api/ai/smart-import/file", validateBody(schemas.smartImportFile), async (req, res) => {
  try {
    const { mimeType, data } = req.body;
    if (!mimeType || !data) {
      res.status(400).json({ error: "Missing mimeType or data" });
      return;
    }

    const prompt = `Analyze this document/image. Extract 5 to 10 important, advanced vocabulary words or phrases from it.
For each word, provide:
- The word itself
- Part of speech
- A detailed definition TRANSLATED into Vietnamese.
- A practical context/example sentence from the document (or generate one) TRANSLATED into Vietnamese.

Return strictly in JSON format matching the schema.`;

    const aiRes = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { inlineData: { mimeType, data } },
        { text: prompt }
      ],
      config: { 
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            words: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                  definition: { type: Type.STRING },
                  context: { type: Type.STRING },
                  language: { type: Type.STRING }
                },
                required: ["word", "partOfSpeech", "definition", "context", "language"]
              }
            }
          },
          required: ["words"]
        }
      }
    });

    const textResponse = aiRes.text;
    if (!textResponse) throw new Error("No response from Gemini");
    res.json(JSON.parse(textResponse));
  } catch (error: any) {
    console.error("Smart Import File Error:", error);
    if (error.message && error.message.includes("429")) {
      return res.status(429).json({ error: "Đã vượt quá giới hạn AI miễn phí của Google (20 lần/phút). Vui lòng đợi khoảng 30 giây rồi thử lại!" });
    }
    res.status(500).json({ error: "Lỗi xử lý file: " + error.message });
  }
});

export default router;
