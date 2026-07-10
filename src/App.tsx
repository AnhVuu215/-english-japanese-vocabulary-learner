import React, { useState, useEffect } from "react";
import { Deck, Word, LearningStats } from "./types";
import { initialDecks, initialWords } from "./initialData";
import { calculateSrs } from "./srs";
import Dashboard from "./components/Dashboard";
import DeckView from "./components/DeckView";
import FlashcardSession from "./components/FlashcardSession";
import { Brain, Sparkles } from "lucide-react";

export default function App() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [stats, setStats] = useState<LearningStats>({
    streak: 0,
    lastActiveDate: null,
    totalReviewsCount: 0,
    totalCorrectCount: 0,
    history: []
  });

  const [activeView, setActiveView] = useState<"dashboard" | "deck-detail" | "study-session">("dashboard");
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [studyWords, setStudyWords] = useState<Word[]>([]);
  const [isGeneratingDeck, setIsGeneratingDeck] = useState(false);
  const [isGeneratingMore, setIsGeneratingMore] = useState(false);

  // Load and seed initial data from localStorage on mount
  useEffect(() => {
    const storedDecks = localStorage.getItem("kotobaflow_decks");
    const storedWords = localStorage.getItem("kotobaflow_words");
    const storedStats = localStorage.getItem("kotobaflow_stats");

    if (storedDecks) {
      setDecks(JSON.parse(storedDecks));
    } else {
      setDecks(initialDecks);
      localStorage.setItem("kotobaflow_decks", JSON.stringify(initialDecks));
    }

    if (storedWords) {
      setWords(JSON.parse(storedWords));
    } else {
      setWords(initialWords);
      localStorage.setItem("kotobaflow_words", JSON.stringify(initialWords));
    }

    if (storedStats) {
      setStats(JSON.parse(storedStats));
    } else {
      const defaultStats: LearningStats = {
        streak: 0,
        lastActiveDate: null,
        totalReviewsCount: 0,
        totalCorrectCount: 0,
        history: []
      };
      setStats(defaultStats);
      localStorage.setItem("kotobaflow_stats", JSON.stringify(defaultStats));
    }
  }, []);

  // Save changes helper
  const saveDecks = (newDecks: Deck[]) => {
    setDecks(newDecks);
    localStorage.setItem("kotobaflow_decks", JSON.stringify(newDecks));
  };

  const saveWords = (newWords: Word[]) => {
    setWords(newWords);
    localStorage.setItem("kotobaflow_words", JSON.stringify(newWords));
  };

  const saveStats = (newStats: LearningStats) => {
    setStats(newStats);
    localStorage.setItem("kotobaflow_stats", JSON.stringify(newStats));
  };

  // Create a manual deck
  const handleCreateDeck = (name: string, description: string, language: "english" | "japanese") => {
    const newDeck: Deck = {
      id: `deck-${Date.now()}`,
      name,
      description,
      language,
      isCustom: true,
      createdAt: new Date().toISOString()
    };
    saveDecks([...decks, newDeck]);
  };

  // Delete a deck and all its words
  const handleDeleteDeck = (id: string) => {
    const updatedDecks = decks.filter(d => d.id !== id);
    const updatedWords = words.filter(w => w.deckId !== id);
    saveDecks(updatedDecks);
    saveWords(updatedWords);
    if (selectedDeckId === id) {
      setActiveView("dashboard");
      setSelectedDeckId(null);
    }
  };

  // Select a deck to view words
  const handleSelectDeck = (id: string) => {
    setSelectedDeckId(id);
    setActiveView("deck-detail");
  };

  // Add word manually to the selected deck
  const handleAddWord = (wordData: Omit<Word, "id" | "deckId" | "createdAt" | "interval" | "easeFactor" | "repetitions" | "nextReviewDate" | "status" | "language">) => {
    if (!selectedDeckId) return;
    const currentDeck = decks.find(d => d.id === selectedDeckId);
    if (!currentDeck) return;

    const newWord: Word = {
      ...wordData,
      id: `word-${Date.now()}`,
      deckId: selectedDeckId,
      language: currentDeck.language,
      createdAt: new Date().toISOString(),
      interval: 0,
      easeFactor: 2.5,
      repetitions: 0,
      nextReviewDate: new Date().toISOString().split("T")[0],
      status: "new"
    };

    saveWords([...words, newWord]);
  };

  // Delete a single word
  const handleDeleteWord = (wordId: string) => {
    saveWords(words.filter(w => w.id !== wordId));
  };

  // Start study session for the current deck (or all cards)
  const handleStartStudySession = () => {
    if (!selectedDeckId) return;
    const deckWords = words.filter(w => w.deckId === selectedDeckId);
    
    // Sort words: prioritize due cards, then new cards
    const todayStr = new Date().toISOString().split("T")[0];
    const dueWords = deckWords.filter(w => w.nextReviewDate <= todayStr);
    
    // If no due words, study all of them to let them practice
    const wordsToStudy = dueWords.length > 0 ? dueWords : deckWords;
    
    setStudyWords(wordsToStudy);
    setActiveView("study-session");
  };

  // Start studying all due cards across all decks
  const handleStartAllDueSession = () => {
    const todayStr = new Date().toISOString().split("T")[0];
    const dueWords = words.filter(w => w.nextReviewDate <= todayStr);
    
    if (dueWords.length === 0) {
      alert("Hôm nay bạn không có thẻ từ nào cần ôn tập cả! Hãy tiếp tục học các sổ từ khác.");
      return;
    }

    setStudyWords(dueWords);
    setSelectedDeckId(null); // Study all due session indicator
    setActiveView("study-session");
  };

  // Process results of a completed learning session
  const handleFinishSession = (results: { wordId: string; rating: "fail" | "hard" | "easy" }[]) => {
    const todayStr = new Date().toISOString().split("T")[0];
    
    // Calculate yesterday for streak tracking
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];

    const updatedWords = [...words];
    let correctCountInSession = 0;

    results.forEach(({ wordId, rating }) => {
      const idx = updatedWords.findIndex(w => w.id === wordId);
      if (idx !== -1) {
        const word = updatedWords[idx];
        const srsResult = calculateSrs(rating, word.repetitions, word.easeFactor, word.interval);
        
        updatedWords[idx] = {
          ...word,
          ...srsResult
        };

        if (rating !== "fail") {
          correctCountInSession++;
        }
      }
    });

    saveWords(updatedWords);

    // Update streak and learning stats
    let newStreak = stats.streak;
    if (stats.lastActiveDate === yesterdayStr) {
      newStreak += 1;
    } else if (stats.lastActiveDate !== todayStr) {
      newStreak = 1;
    }

    const nextStats: LearningStats = {
      ...stats,
      streak: newStreak,
      lastActiveDate: todayStr,
      totalReviewsCount: stats.totalReviewsCount + results.length,
      totalCorrectCount: stats.totalCorrectCount + correctCountInSession,
      history: [...stats.history]
    };

    // Update or add daily history logs
    const historyIdx = nextStats.history.findIndex(h => h.date === todayStr);
    if (historyIdx !== -1) {
      nextStats.history[historyIdx] = {
        date: todayStr,
        reviewsCount: nextStats.history[historyIdx].reviewsCount + results.length,
        correctCount: nextStats.history[historyIdx].correctCount + correctCountInSession
      };
    } else {
      nextStats.history.push({
        date: todayStr,
        reviewsCount: results.length,
        correctCount: correctCountInSession
      });
    }

    saveStats(nextStats);
    setActiveView(selectedDeckId ? "deck-detail" : "dashboard");
  };

  // AI-Powered: Generate a complete new deck
  const handleGenerateAiDeck = async (topic: string, language: "english" | "japanese", level: string) => {
    setIsGeneratingDeck(true);
    try {
      const res = await fetch("/api/ai/generate-deck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, language, level })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to generate deck");
      }

      const data = await res.json();
      const newDeckId = `deck-ai-${Date.now()}`;
      
      const newDeck: Deck = {
        id: newDeckId,
        name: `AI: ${topic}`,
        description: `Bộ từ vựng cấp độ ${level} được biên soạn tự động bởi AI dành cho học tập chuyên biệt về chủ đề "${topic}".`,
        language,
        isCustom: true,
        createdAt: new Date().toISOString()
      };

      const newWordsList: Word[] = data.words.map((w: any, index: number) => ({
        ...w,
        id: `word-ai-${Date.now()}-${index}`,
        deckId: newDeckId,
        language,
        createdAt: new Date().toISOString(),
        interval: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewDate: new Date().toISOString().split("T")[0],
        status: "new"
      }));

      saveDecks([...decks, newDeck]);
      saveWords([...words, ...newWordsList]);
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setIsGeneratingDeck(false);
    }
  };

  // AI-Powered: Add 10 more words to an existing deck based on a subtopic
  const handleGenerateMoreAiWords = async (subtopic: string) => {
    if (!selectedDeckId) return;
    const currentDeck = decks.find(d => d.id === selectedDeckId);
    if (!currentDeck) return;

    setIsGeneratingMore(true);
    try {
      const res = await fetch("/api/ai/generate-deck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          topic: `${currentDeck.name} - ${subtopic}`, 
          language: currentDeck.language, 
          level: "Intermediate" 
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to generate more words");
      }

      const data = await res.json();
      
      const additionalWords: Word[] = data.words.map((w: any, index: number) => ({
        ...w,
        id: `word-ai-more-${Date.now()}-${index}`,
        deckId: selectedDeckId,
        language: currentDeck.language,
        createdAt: new Date().toISOString(),
        interval: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewDate: new Date().toISOString().split("T")[0],
        status: "new"
      }));

      saveWords([...words, ...additionalWords]);
    } catch (error) {
      console.error(error);
      throw error;
    } finally {
      setIsGeneratingMore(false);
    }
  };

  const currentDeck = decks.find(d => d.id === selectedDeckId);

  return (
    <div id="kotobaflow-app" className="min-h-screen bg-[#F0F4FF] flex flex-col text-slate-800 font-sans">
      
      {/* Brand Navigation Bar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-indigo-100/40 sticky top-0 z-50 py-4 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div 
            onClick={() => {
              if (activeView !== "study-session") {
                setActiveView("dashboard");
                setSelectedDeckId(null);
              }
            }}
            className="flex items-center space-x-3 cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-100 group-hover:bg-indigo-700 transition-colors">
              <Brain className="h-5.5 w-5.5" />
            </div>
            <div>
              <span className="font-black text-xl text-slate-900 tracking-tight block">KotobaFlow</span>
              <span className="text-[10px] text-indigo-500 font-black block -mt-1 tracking-widest uppercase">SỔ TỪ VỰNG ANH - NHẬT</span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-white p-1 rounded-full shadow-sm border border-slate-100/80">
            <button 
              onClick={() => {
                if (activeView !== "study-session") {
                  setActiveView("dashboard");
                  setSelectedDeckId(null);
                }
              }}
              className={`px-4.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                activeView === "dashboard" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              BẢNG ĐIỀU KHIỂN
            </button>
            
            {selectedDeckId && (
              <button 
                onClick={() => {
                  if (activeView !== "study-session") {
                    setActiveView("deck-detail");
                  }
                }}
                className={`px-4.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                  activeView === "deck-detail" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                SỔ TỪ ĐANG CHỌN
              </button>
            )}

            <div className="hidden sm:flex items-center space-x-1 text-[10px] font-black text-indigo-600 bg-indigo-50/50 px-3 py-1.5 rounded-full uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-indigo-500 fill-indigo-300" />
              <span>AI COPILOT</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Dynamic View Injection */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeView === "dashboard" && (
          <Dashboard
            decks={decks}
            words={words}
            stats={stats}
            onCreateDeck={handleCreateDeck}
            onGenerateAiDeck={handleGenerateAiDeck}
            onDeleteDeck={handleDeleteDeck}
            onSelectDeck={handleSelectDeck}
            onStartAllDueSession={handleStartAllDueSession}
            isGeneratingDeck={isGeneratingDeck}
          />
        )}

        {activeView === "deck-detail" && currentDeck && (
          <DeckView
            deck={currentDeck}
            words={words}
            onBack={() => {
              setActiveView("dashboard");
              setSelectedDeckId(null);
            }}
            onAddWord={handleAddWord}
            onDeleteWord={handleDeleteWord}
            onStartStudySession={handleStartStudySession}
            onGenerateMoreAiWords={handleGenerateMoreAiWords}
            isGeneratingMore={isGeneratingMore}
          />
        )}

        {activeView === "study-session" && (
          <FlashcardSession
            wordsToStudy={studyWords}
            deckName={currentDeck ? currentDeck.name : "Tất cả các thẻ cần ôn tập gấp"}
            onFinishSession={handleFinishSession}
            onClose={() => {
              setActiveView(selectedDeckId ? "deck-detail" : "dashboard");
            }}
          />
        )}
      </main>

      {/* Decorative footer */}
      <footer className="bg-white/40 backdrop-blur-sm border-t border-indigo-100/30 py-8 text-center text-xs text-slate-500 font-bold uppercase tracking-wider">
        <p>© 2026 KotobaFlow • HỆ THỐNG SPACED REPETITION THÔNG MINH HỖ TRỢ BỞI GEMINI AI</p>
      </footer>

    </div>
  );
}
