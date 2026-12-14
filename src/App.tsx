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
import DeckView from "./components/DeckView";
import { LanguageProvider } from "./i18n";
import { translate, type TranslateParams } from "./translations";
import { WORDS_CHANGED_EVENT } from "./events";
import { queuePending, flushPending, sendResults, loadPending } from "./pendingResults";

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
    newWordsPerDay: 10,
    autoPlayAudio: false,
    strictMode: true,
    aiLevel: "basic",
    reminderTime: "20:00",
    streakWarning: true,
    darkMode: false,
    reduceMotion: false
  });

  const [activeView, setActiveView] = useState<"dashboard" | "planner" | "library" | "flashcards" | "progress" | "create-deck" | "study-session" | "settings" | "smart-import" | "notifications" | "deck-view">("dashboard");
  const [viewingDeckId, setViewingDeckId] = useState<string | null>(null);
  const [isGeneratingMore, setIsGeneratingMore] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [sessionWords, setSessionWords] = useState<Word[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  
  // For the header progress bar
  const [studyProgress, setStudyProgress] = useState<{ current: number; total: number } | undefined>();

  // App renders the LanguageProvider, so it translates directly from settings.
  const tr = (key: string, params?: TranslateParams) => translate(settings.uiLanguage === "en" ? "en" : "vi", key, params);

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
  // Online/offline banner, and delivery of study results saved while offline.
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const sync = async () => {
      const sent = await flushPending();
      if (sent > 0) {
        setNotice(tr("app.pendingSynced", { count: sent }));
        window.dispatchEvent(new Event(WORDS_CHANGED_EVENT));
        fetchStudyLogs();
      }
    };
    const goOnline = () => { setIsOnline(true); sync(); };
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    sync();
    // If only the server was down, the browser never fires "online": retry queued results every minute.
    const retry = setInterval(() => { if (loadPending().length) sync(); }, 60_000);
    return () => {
      clearInterval(retry);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Other components (e.g. the floating dictionary) announce word changes this way.
  useEffect(() => {
    const refresh = async () => {
      const [wordsRes, dashboardRes] = await Promise.all([fetch("/api/words"), fetch("/api/dashboard")]);
      if (wordsRes.ok) setWords((await wordsRes.json()).map((w: any) => ({ ...w, id: w._id })));
      if (dashboardRes.ok) setDashboardData(await dashboardRes.json());
    };
    window.addEventListener(WORDS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(WORDS_CHANGED_EVENT, refresh);
  }, []);

  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [settings.darkMode]);

  useEffect(() => {
    document.documentElement.lang = settings.uiLanguage === "en" ? "en" : "vi";
  }, [settings.uiLanguage]);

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

  // Same selection rule as GET /api/study/session, applied to the words already in memory.
  // Offline it cannot know how many new words were introduced today, so it uses the full daily quota.
  const buildOfflineBatch = (deckId: string): Word[] => {
    const now = Date.now();
    const pool = deckId ? words.filter(w => w.deckId === deckId) : words;
    const due = pool
      .filter(w => w.status !== "new" && new Date(w.nextReviewDate).getTime() <= now)
      .sort((a, b) => new Date(a.nextReviewDate).getTime() - new Date(b.nextReviewDate).getTime())
      .slice(0, 50);
    const fresh = pool
      .filter(w => w.status === "new")
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(0, settings.newWordsPerDay ?? 10);
    return [...due, ...fresh];
  };

  // deckId "" = study across all decks. The session key also names the autosave slot.
  const handleStartStudy = async (deckId: string) => {
    const sessionKey = deckId || "all";

    const savedJSON = localStorage.getItem(`study_session_${sessionKey}`);
    if (savedJSON) {
      if (window.confirm(tr("app.resumeSession"))) {
        try {
          const savedSession = JSON.parse(savedJSON);
          setSessionWords(savedSession.wordsToStudy);
          setInitialSessionState({ currentIndex: savedSession.currentIndex, sessionResults: savedSession.sessionResults });
          setSelectedDeckId(sessionKey);
          setActiveView("study-session");
          return;
        } catch (e) {
          localStorage.removeItem(`study_session_${sessionKey}`);
        }
      } else {
        localStorage.removeItem(`study_session_${sessionKey}`);
      }
    }

    try {
      const query = deckId ? `?deckId=${encodeURIComponent(deckId)}` : "";
      const res = await fetch(`/api/study/session${query}`);
      if (res.ok) {
        const batch = await res.json();
        if (batch.length === 0) {
          alert(tr("app.nothingToStudy"));
          return;
        }
        setInitialSessionState(null);
        setSessionWords(batch.map((w: any) => ({ ...w, id: w._id })));
        setSelectedDeckId(sessionKey);
        setActiveView("study-session");
      } else {
        const text = await res.text();
        alert(tr("app.loadSessionFailed", { error: `${res.status} ${text}` }));
      }
    } catch (error: any) {
      // Server unreachable: build the batch from the words already loaded (possibly from the offline cache).
      const batch = buildOfflineBatch(deckId);
      if (batch.length === 0) {
        alert(tr("app.loadSessionFailed", { error: error.message }));
        return;
      }
      setInitialSessionState(null);
      setSessionWords(batch);
      setSelectedDeckId(sessionKey);
      setActiveView("study-session");
    }
  };

  // --- Deck detail (word management) ---
  const refreshDashboard = async () => {
    const res = await fetch("/api/dashboard");
    if (res.ok) setDashboardData(await res.json());
  };

  const handleOpenDeck = (deckId: string) => {
    setViewingDeckId(deckId);
    setActiveView("deck-view");
  };

  const handleAddWord = async (wordData: Partial<Word>) => {
    if (!viewingDeckId) return;
    const res = await fetch("/api/words", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...wordData, deckId: viewingDeckId })
    });
    if (!res.ok) {
      alert(tr("app.addWordFailed", { error: await res.text() }));
      return;
    }
    const saved = await res.json();
    setWords(prev => [{ ...saved, id: saved._id }, ...prev]);
    refreshDashboard();
  };

  const handleUpdateWord = async (wordId: string, updatedData: Partial<Word>) => {
    const res = await fetch(`/api/words/${wordId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedData)
    });
    if (!res.ok) {
      alert(tr("app.updateWordFailed", { error: await res.text() }));
      return;
    }
    const saved = await res.json();
    setWords(prev => prev.map(w => (w.id === wordId ? { ...saved, id: saved._id } : w)));
  };

  const handleDeleteWord = async (wordId: string) => {
    const res = await fetch(`/api/words/${wordId}`, { method: "DELETE" });
    if (!res.ok) {
      alert(tr("app.deleteWordFailed", { error: await res.text() }));
      return;
    }
    setWords(prev => prev.filter(w => w.id !== wordId));
    refreshDashboard();
  };

  const handleGenerateMoreAiWords = async (subtopic: string) => {
    const deck = decks.find(d => d.id === viewingDeckId);
    if (!deck) return;
    setIsGeneratingMore(true);
    try {
      const genRes = await fetch("/api/ai/generate-deck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: `${deck.name}: ${subtopic}`, language: deck.language, level: settings.aiLevel })
      });
      const generated = await genRes.json();
      if (!genRes.ok) throw new Error(generated.error || "AI không phản hồi");

      const addRes = await fetch(`/api/decks/${deck.id}/words`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: generated })
      });
      const inserted = await addRes.json();
      if (!addRes.ok) throw new Error(inserted.error || "Không lưu được từ");
      setWords(prev => [...inserted.map((w: any) => ({ ...w, id: w._id })), ...prev]);
      refreshDashboard();
    } finally {
      setIsGeneratingMore(false);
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

    // Send results; if the server is unreachable, keep them and retry later instead of losing them.
    try {
      const outcome = await sendResults(results);
      if (outcome === "retry") {
        queuePending(results);
        alert(tr("app.resultsQueued"));
      } else if (outcome === "rejected") {
        alert(tr("app.resultsRejected", { error: "400" }));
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
      alert(tr("app.saveResultsFailed", { error: err.message }));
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
        return <Flashcards decks={decks} words={words} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleOpenDeck} onStartStudy={handleStartStudy} />;
      case "deck-view": {
        const deck = decks.find(d => d.id === viewingDeckId);
        if (!deck) return <Flashcards decks={decks} words={words} onCreateDeck={() => setActiveView("create-deck")} onSelectDeck={handleOpenDeck} onStartStudy={handleStartStudy} />;
        return (
          <DeckView
            deck={deck}
            words={words}
            onBack={() => setActiveView("flashcards")}
            onAddWord={handleAddWord}
            onUpdateWord={handleUpdateWord}
            onDeleteWord={handleDeleteWord}
            onStartStudySession={() => handleStartStudy(deck.id)}
            onGenerateMoreAiWords={handleGenerateMoreAiWords}
            isGeneratingMore={isGeneratingMore}
          />
        );
      }
      case "progress":
        return <Progress stats={stats} words={words} studyLogs={studyLogs} timeSpentData={dashboardData?.timeSpentData} onReviewWeakWords={() => handleStartStudy("")} />;
      case "settings":
        return <Settings settings={settings} onSaveSettings={handleSaveSettings} />;
      case "smart-import":
        return <SmartImport onCreateDeckWithWords={async (name, words, language, source) => {
          const newDeck = await handleCreateDeck(name, "Generated via Smart Import", language, words);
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
    <LanguageProvider lang={settings.uiLanguage}>
    <Layout 
      activeView={activeView} 
      setActiveView={setActiveView} 
      onStartSession={() => handleStartStudy("")}
      studyProgress={activeView === "study-session" ? studyProgress : undefined}
      settings={settings}
    >
      {!isOnline && (
        <div role="status" className="mb-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-bold">
          {tr("app.offline")}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold">
          {notice}
        </div>
      )}
      {renderContent()}
    </Layout>
    </LanguageProvider>
  );
}
