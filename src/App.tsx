import React, { useState, useEffect } from "react";
import { Deck, Word, LearningStats, StudyLog, UserSettings } from "./types";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import Library from "./components/Library";
import Progress from "./components/Progress";
import CreateDeck from "./components/CreateDeck";
import FlashcardSession from "./components/FlashcardSession";
import Settings from "./components/Settings";
import { calculateSrs } from "./srs";

export default function App() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [stats, setStats] = useState<LearningStats>({
    streak: 0,
    lastActiveDate: null,
    totalReviewsCount: 0,
    totalCorrectCount: 0,
    history: []
  });

  const [settings, setSettings] = useState<UserSettings>({
    displayName: "Alex",
    uiLanguage: "vi",
    dailyGoal: 30,
    autoPlayAudio: false,
    strictMode: true,
    aiLevel: "basic",
    reminderTime: "20:00",
    streakWarning: true,
    darkMode: false,
    reduceMotion: false
  });

  const [activeView, setActiveView] = useState<"dashboard" | "library" | "progress" | "create-deck" | "study-session" | "settings">("dashboard");
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  
  // For the header progress bar
  const [studyProgress, setStudyProgress] = useState<{ current: number; total: number } | undefined>();

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [decksRes, wordsRes, logsRes, settingsRes] = await Promise.all([
          fetch("/api/decks"),
          fetch("/api/words"),
          fetch("/api/study-logs"),
          fetch("/api/settings")
        ]);
        if (decksRes.ok && wordsRes.ok && logsRes.ok && settingsRes.ok) {
          const decksData = await decksRes.json();
          const wordsData = await wordsRes.json();
          const logsData = await logsRes.json();
          const settingsData = await settingsRes.json();
          
          setDecks(decksData.map((d: any) => ({ ...d, id: d._id })));
          setWords(wordsData.map((w: any) => ({ ...w, id: w._id })));
          setStudyLogs(logsData.map((l: any) => ({ ...l, id: l._id })));
          setSettings(settingsData);
        }
      } catch (error) {
        console.error("Error fetching data from DB:", error);
      }
    };
    fetchInitialData();

    const storedStats = localStorage.getItem("lexisflow_stats");
    if (storedStats) {
      setStats(JSON.parse(storedStats));
    } else {
      const defaultStats: LearningStats = { streak: 0, lastActiveDate: null, totalReviewsCount: 0, totalCorrectCount: 0, history: [] };
      setStats(defaultStats);
      localStorage.setItem("lexisflow_stats", JSON.stringify(defaultStats));
    }
  }, []);

  const saveStats = (newStats: LearningStats) => {
    setStats(newStats);
    localStorage.setItem("lexisflow_stats", JSON.stringify(newStats));
  };

  const handleCreateDeck = async (name: string, description: string, language: "english" | "japanese", cards?: any[]) => {
    try {
      const res = await fetch("/api/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, language, isCustom: true, cards })
      });
      const newDeck = await res.json();
      
      // Need to fetch words again so the newly inserted cards appear
      const wordsRes = await fetch("/api/words");
      if (wordsRes.ok) {
        const wordsData = await wordsRes.json();
        setWords(wordsData.map((w: any) => ({ ...w, id: w._id })));
      }
      
      setDecks([...decks, { ...newDeck, id: newDeck._id }]);
      setActiveView("library");
    } catch (error) {
      console.error("Failed to create deck", error);
    }
  };

  const handleStartStudy = (deckId: string) => {
    if (!deckId && decks.length > 0) deckId = decks[0].id;
    if (!deckId) return;
    setSelectedDeckId(deckId);
    setActiveView("study-session");
  };

  const handleUpdateStudyProgress = (current: number, total: number) => {
    setStudyProgress({ current, total });
  };

  const handleFinishStudySession = async (results: { wordId: string; rating: "again" | "hard" | "good" | "easy" }[]) => {
    setStudyProgress(undefined);
    
    const apiResults: any[] = [];
    const newWordsState = [...words];

    for (const result of results) {
      const wordIndex = newWordsState.findIndex(w => w.id === result.wordId);
      if (wordIndex !== -1) {
        const w = newWordsState[wordIndex];
        const srsCalc = calculateSrs(result.rating, w.repetition || 0, w.efactor || 2.5, w.interval || 1);
        
        const updatedWord = {
          ...w,
          status: srsCalc.status,
          repetition: srsCalc.nextReps,
          efactor: srsCalc.nextEf,
          interval: srsCalc.nextInterval,
          nextReviewDate: srsCalc.nextReviewDate
        };
        
        newWordsState[wordIndex] = updatedWord;
        
        apiResults.push({
          wordId: result.wordId,
          rating: result.rating,
          status: srsCalc.status,
          repetition: srsCalc.nextReps,
          efactor: srsCalc.nextEf,
          interval: srsCalc.nextInterval,
          nextReviewDate: srsCalc.nextReviewDate
        });
      }
    }

    setWords(newWordsState);

    // Send API requests to update SRS
    try {
      await fetch("/api/study-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results: apiResults })
      });
    } catch (err) {
      console.error("Failed to sync study results", err);
    }
    
    setActiveView("dashboard");
  };

  const handleSaveSettings = async (newSettings: UserSettings) => {
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSettings)
      });
      if (res.ok) {
        const savedSettings = await res.json();
        setSettings(savedSettings);
      }
    } catch (error) {
      console.error("Failed to save settings", error);
    }
  };

  const renderContent = () => {
    switch (activeView) {
      case "dashboard":
        return <Dashboard decks={decks} words={words} stats={stats} settings={settings} studyLogs={studyLogs} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
      case "library":
        return <Library decks={decks} words={words} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
      case "progress":
        return <Progress stats={stats} words={words} studyLogs={studyLogs} />;
      case "settings":
        return <Settings settings={settings} onSaveSettings={handleSaveSettings} />;
      case "create-deck":
        return <CreateDeck onCreateDeck={handleCreateDeck} onCancel={() => setActiveView("library")} />;
      case "study-session":
        const studyWords = selectedDeckId ? words.filter(w => w.deckId === selectedDeckId) : words;
        return <FlashcardSession wordsToStudy={studyWords} onFinishSession={handleFinishStudySession} onUpdateProgress={handleUpdateStudyProgress} />;
      default:
        return <Dashboard decks={decks} words={words} stats={stats} settings={settings} studyLogs={studyLogs} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
    }
  };

  return (
    <Layout 
      activeView={activeView} 
      setActiveView={setActiveView} 
      onStartSession={() => handleStartStudy("")}
      studyProgress={activeView === "study-session" ? studyProgress : undefined}
      settings={settings}
    >
      {renderContent()}
    </Layout>
  );
}
