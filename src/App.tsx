import React, { useState, useEffect, useCallback } from "react";
import { Deck, Word, LearningStats, StudyLog, UserSettings, Resource, DashboardData } from "./types";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import Library from "./components/Library";
import Flashcards from "./components/Flashcards";
import Progress from "./components/Progress";
import CreateDeck from "./components/CreateDeck";
import FlashcardSession from "./components/FlashcardSession";
import Settings from "./components/Settings";
import SmartImport from "./components/SmartImport";
import Planner from "./components/Planner";
import Notifications from "./components/Notifications";

export default function App() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [initialSessionState, setInitialSessionState] = useState<{ currentIndex: number, sessionResults: any[] } | null>(null);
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

  const [activeView, setActiveView] = useState<"dashboard" | "planner" | "library" | "flashcards" | "progress" | "create-deck" | "study-session" | "settings" | "smart-import" | "notifications">("dashboard");
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [sessionWords, setSessionWords] = useState<Word[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  
  // For the header progress bar
  const [studyProgress, setStudyProgress] = useState<{ current: number; total: number } | undefined>();

  const fetchStudyLogs = useCallback(async () => {
    try {
      const res = await fetch("/api/study-logs");
      if (res.ok) setStudyLogs(await res.json());
    } catch (error) {
      console.error("Error fetching study logs:", error);
    }
  }, []);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        await fetch("/api/notifications/seed", { method: "POST" });
        const [decksRes, wordsRes, settingsRes, resourcesRes, dashboardRes] = await Promise.all([
          fetch("/api/decks"),
          fetch("/api/words"),
          fetch("/api/settings"),
          fetch("/api/resources"),
          fetch("/api/dashboard")
        ]);
        if (decksRes.ok && wordsRes.ok && settingsRes.ok && resourcesRes.ok && dashboardRes.ok) {
          const decksData = await decksRes.json();
          const wordsData = await wordsRes.json();
          const settingsData = await settingsRes.json();
          const resourcesData = await resourcesRes.json();
          const dashData = await dashboardRes.json();
          
          setDecks(decksData.map((d: any) => ({ ...d, id: d._id })));
          setWords(wordsData.map((w: any) => ({ ...w, id: w._id })));
          setResources(resourcesData.map((r: any) => ({ ...r, id: r._id })));
          setDashboardData(dashData);
          setSettings(settingsData);
        }
      } catch (error) {
        console.error("Error fetching data from DB:", error);
      }
    };
    fetchInitialData();
    fetchStudyLogs();

    const storedStats = localStorage.getItem("lexisflow_stats");
    if (storedStats) {
      setStats(JSON.parse(storedStats));
    } else {
      const defaultStats: LearningStats = { streak: 0, lastActiveDate: null, totalReviewsCount: 0, totalCorrectCount: 0, history: [] };
      setStats(defaultStats);
      localStorage.setItem("lexisflow_stats", JSON.stringify(defaultStats));
    }
  }, []);
  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [settings.darkMode]);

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
      setActiveView("flashcards");
      return newDeck;
    } catch (error) {
      console.error("Failed to create deck", error);
    }
  };

  const handleStartStudy = async (deckId: string) => {
    if (!deckId && decks.length > 0) deckId = decks[0].id;
    if (!deckId) return;
    
    const savedJSON = localStorage.getItem(`study_session_${deckId}`);
    if (savedJSON) {
      if (window.confirm("Bạn có một phiên học đang dang dở. Bạn có muốn tiếp tục học tiếp không? (Chọn OK để học tiếp, Cancel để bắt đầu mẻ mới)")) {
        try {
          const savedSession = JSON.parse(savedJSON);
          setSessionWords(savedSession.wordsToStudy);
          setInitialSessionState({ currentIndex: savedSession.currentIndex, sessionResults: savedSession.sessionResults });
          setSelectedDeckId(deckId);
          setActiveView("study-session");
          return;
        } catch (e) {
          localStorage.removeItem(`study_session_${deckId}`);
        }
      } else {
        localStorage.removeItem(`study_session_${deckId}`);
      }
    }

    try {
      const res = await fetch(`/api/study/session?deckId=${deckId}`);
      if (res.ok) {
        const batch = await res.json();
        setSessionWords(batch.map((w: any) => ({ ...w, id: w._id })));
        setSelectedDeckId(deckId);
        setActiveView("study-session");
      } else {
        const text = await res.text();
        alert(`API Error: ${res.status} - ${text}`);
      }
    } catch (error: any) {
      alert(`Fetch Error: ${error.message}`);
      console.error("Failed to fetch study session", error);
    }
  };

  const handleUpdateStudyProgress = useCallback((current: number, total: number) => {
    setStudyProgress(prev => (prev?.current === current && prev?.total === total) ? prev : { current, total });
  }, []);

  const handleFinishStudySession = async (results: { wordId: string; rating: "again" | "hard" | "good" | "easy"; timeTakenMs?: number }[]) => {
    setStudyProgress(undefined);
    setSessionWords([]);
    setInitialSessionState(null);
    if (selectedDeckId) {
      localStorage.removeItem(`study_session_${selectedDeckId}`);
    }

    // Send API requests to update SRS on backend
    try {
      const res = await fetch("/api/study-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results })
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        alert("Error saving study results: " + errorText);
      }
      
      // Refresh words and dashboard from DB to reflect updated SRS stats
      const [wordsRes, dashboardRes] = await Promise.all([
        fetch("/api/words"),
        fetch("/api/dashboard")
      ]);
      if (wordsRes.ok && dashboardRes.ok) {
        const wordsData = await wordsRes.json();
        setWords(wordsData.map((w: any) => ({ ...w, id: w._id })));
        const dashData = await dashboardRes.json();
        setDashboardData(dashData);
      }
      fetchStudyLogs();
    } catch (err: any) {
      alert("Failed to sync study results: " + err.message);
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
        return <Dashboard decks={decks} dashboardData={dashboardData} settings={settings} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
      case "planner":
        return <Planner onStartSession={() => handleStartStudy("")} />;
      case "notifications":
        return <Notifications onStartSession={() => handleStartStudy("")} />;
      case "library":
        return <Library resources={resources} onUploadClick={() => setActiveView("smart-import")} />;
      case "flashcards":
        return <Flashcards decks={decks} words={words} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
      case "progress":
        return <Progress stats={stats} words={words} studyLogs={studyLogs} />;
      case "settings":
        return <Settings settings={settings} onSaveSettings={handleSaveSettings} />;
      case "smart-import":
        return <SmartImport onCreateDeckWithWords={async (name, words, source) => {
          const newDeck = await handleCreateDeck(name, "Generated via Smart Import", "english", words);
          if (newDeck && source) {
             const res = await fetch('/api/resources', {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                 title: source.title,
                 type: source.type,
                 sourceUrl: source.sourceUrl,
                 wordCount: words.length,
                 linkedDeckId: newDeck._id
               })
             });
             if (res.ok) {
               const newRes = await res.json();
               setResources(prev => [ ...prev, { ...newRes, id: newRes._id } ]);
             }
          }
          setActiveView("library");
        }} />;
      case "create-deck":
        return <CreateDeck onCreateDeck={handleCreateDeck} onCancel={() => setActiveView("flashcards")} />;
      case "study-session":
        return <FlashcardSession deckId={selectedDeckId} initialState={initialSessionState} wordsToStudy={sessionWords} onFinishSession={handleFinishStudySession} onUpdateProgress={handleUpdateStudyProgress} />;
      default:
        return <Dashboard decks={decks} dashboardData={dashboardData} settings={settings} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleStartStudy} onStartStudy={handleStartStudy} />;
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
