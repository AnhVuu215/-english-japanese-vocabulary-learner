import { useI18n } from "../i18n";
import React, { useState, useEffect, useRef } from "react";
import { Word } from "../types";
import { Volume2, Mic, Sparkles, Loader2, RefreshCw, X, Timer, Play, CheckCircle, TreePine, Sun, CloudRain, Snowflake, CloudFog } from "lucide-react";
import WeatherBackground, { WeatherType } from "./WeatherBackground";

const AUDIO_SOURCES = {
  sunny: "https://actions.google.com/sounds/v1/nature/birds_in_forest.ogg",
  rainy: "https://actions.google.com/sounds/v1/weather/rain_on_roof.ogg",
  snowy: "https://actions.google.com/sounds/v1/weather/winter_wind.ogg",
  foggy: "https://actions.google.com/sounds/v1/ambiences/barn_ambience.ogg"
};

const MAX_REQUEUES_PER_WORD = 3;

interface FlashcardSessionProps {
  deckId?: string;
  initialState?: { currentIndex: number, sessionResults: any[] } | null;
  wordsToStudy: Word[];
  onFinishSession: (results: { wordId: string; rating: "again" | "hard" | "good" | "easy" }[]) => void;
  onUpdateProgress: (current: number, total: number) => void;
}

export default function FlashcardSession({ deckId, initialState, wordsToStudy, onFinishSession, onUpdateProgress }: FlashcardSessionProps) {
  const { t, locale } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(initialState?.currentIndex || 0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<{ wordId: string; rating: "again" | "hard" | "good" | "easy" }[]>(initialState?.sessionResults || []);

  const [aiExplanation, setAiExplanation] = useState<any>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [pronunciationScore, setPronunciationScore] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // Forest Mode State
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [focusTimeLeft, setFocusTimeLeft] = useState(25 * 60);
  const [selectedDuration, setSelectedDuration] = useState(25 * 60);
  const [correctCount, setCorrectCount] = useState(0);
  const [showTimeSelector, setShowTimeSelector] = useState(false);
  
  // Weather & Audio State
  const [weather, setWeather] = useState<WeatherType>('sunny');
  const [particlesEnabled, setParticlesEnabled] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const startTimeRef = useRef<number>(Date.now());

  // The queue grows when a card is rated "again": it is asked again at the end of the session.
  // Autosave stores the grown queue as `wordsToStudy`, so a resumed session continues where it left off.
  const [queue, setQueue] = useState<Word[]>(wordsToStudy);
  const totalCards = queue.length;
  const activeWord = queue[currentIndex];

  useEffect(() => {
    onUpdateProgress(currentIndex, totalCards);
  }, [currentIndex, totalCards, onUpdateProgress]);

  // Auto-save logic
  useEffect(() => {
    if (deckId && queue.length > 0) {
      localStorage.setItem(`study_session_${deckId}`, JSON.stringify({
        wordsToStudy: queue,
        currentIndex,
        sessionResults
      }));
    }
  }, [deckId, queue, currentIndex, sessionResults]);

  useEffect(() => {
    setAiExplanation(null);
    setPronunciationScore(null);
    setIsRecording(false);
    startTimeRef.current = Date.now();
  }, [currentIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (isFlipped) {
        if (e.key === "1") handleRating("again");
        if (e.key === "2") handleRating("hard");
        if (e.key === "3") handleRating("good");
        if (e.key === "4") handleRating("easy");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFlipped, activeWord, currentIndex, queue]);

  useEffect(() => {
    let interval: any = null;
    if (isFocusMode && focusTimeLeft > 0) {
      interval = setInterval(() => {
        setFocusTimeLeft((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isFocusMode, focusTimeLeft]);

  // Audio Control
  useEffect(() => {
    if (isFocusMode && audioRef.current) {
      audioRef.current.play().catch(e => console.log("Auto-play prevented"));
    } else if (!isFocusMode && audioRef.current) {
      audioRef.current.pause();
    }
  }, [isFocusMode, weather]);

  const treeStages = ['🌱', '🌿', '🪴', '🌲', '🌳', '🌳✨'];
  const getTreeStage = () => {
    const stage = Math.min(Math.floor(correctCount / 3), treeStages.length - 1);
    return treeStages[stage];
  };

  const getTreeGlowClass = () => {
    const stage = Math.min(Math.floor(correctCount / 3), treeStages.length - 1);
    if (stage >= 5) return 'drop-shadow-[0_0_40px_rgba(250,204,21,0.8)] scale-150 transition-all duration-1000';
    if (stage >= 4) return 'drop-shadow-[0_0_25px_rgba(52,211,153,0.8)] scale-125 transition-all duration-1000';
    if (stage >= 3) return 'drop-shadow-[0_0_15px_rgba(52,211,153,0.5)] scale-110 transition-all duration-1000';
    return 'drop-shadow-md scale-100 transition-all duration-1000';
  };

  const handleSpeak = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!activeWord) return;
    const utterance = new SpeechSynthesisUtterance(activeWord.word);
    utterance.lang = activeWord.language === "japanese" ? "ja-JP" : "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const handleRating = (rating: "again" | "hard" | "good" | "easy") => {
    if (rating === "good" || rating === "easy") {
      setCorrectCount(prev => prev + 1);
    }
    
    const timeTakenMs = Date.now() - startTimeRef.current;
    const newResult = { wordId: activeWord.id, rating, timeTakenMs };
    setSessionResults(prev => [...prev, newResult]);

    let nextTotal = totalCards;
    if (rating === "again") {
      const timesQueued = queue.filter(w => w.id === activeWord.id).length;
      if (timesQueued <= MAX_REQUEUES_PER_WORD) {
        setQueue(prev => [...prev, activeWord]);
        nextTotal++;
      }
    }

    if (currentIndex < nextTotal - 1) {
      setCurrentIndex(prev => prev + 1);
      setIsFlipped(false);
    } else {
      onUpdateProgress(totalCards, totalCards);
      onFinishSession([...sessionResults, newResult]);
    }
  };

  const handlePronunciationPractice = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert(t("study.noSpeech"));
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.lang = activeWord.language === "japanese" ? "ja-JP" : "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsRecording(true);
      setPronunciationScore(null);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript.toLowerCase().trim();
      const targetWord = activeWord.word.toLowerCase().trim();
      
      let score = 0;
      if (transcript === targetWord) {
        score = 100;
      } else if (transcript.includes(targetWord) || targetWord.includes(transcript)) {
        score = 80;
      } else {
        score = 40;
      }
      
      setPronunciationScore(score);
      setIsRecording(false);
    };

    recognition.onerror = () => {
      setIsRecording(false);
      setPronunciationScore(0);
    };

    recognition.start();
  };

  const handleGetAiExplanation = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (aiExplanation || isAiLoading) return;
    
    setIsAiLoading(true);
    try {
      const res = await fetch("/api/ai/explain-word", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: activeWord.word, language: activeWord.language })
      });
      if (res.ok) {
        const data = await res.json();
        setAiExplanation(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiLoading(false);
    }
  };

  if (!activeWord) {
    return <div className="text-center py-20 font-bold text-slate-500">{t("study.noWords")}</div>;
  }

  // FOREST MODE RENDER
  if (isFocusMode) {
    const isDarkWeather = weather === 'rainy' || weather === 'snowy';
    const textColor = isDarkWeather ? 'text-white' : 'text-[#006c49]';
    const subtleTextColor = isDarkWeather ? 'text-white/70' : 'text-[#424754]/60';

    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-4 overflow-y-auto font-sans animate-in fade-in duration-500">
        
        {/* Dynamic Weather Background */}
        <WeatherBackground weather={weather} particlesEnabled={particlesEnabled} />
        
        {/* Ambient Audio */}
        <audio ref={audioRef} src={AUDIO_SOURCES[weather]} loop className="hidden" />

        {/* Absolute Exit Button to save vertical space */}
        <button onClick={() => setIsFocusMode(false)} className={`absolute top-4 left-4 md:top-6 md:left-6 bg-white/40 backdrop-blur-md px-4 py-2.5 rounded-full flex items-center gap-2.5 ${textColor} hover:bg-white/60 transition-all active:scale-95 border border-white/30 shadow-sm z-[110]`}>
          <TreePine className="w-4 h-4" />
          <span className="font-bold text-sm hidden md:inline">{t("study.exitForest")}</span>
        </button>

        {/* Weather Selector */}
        <div className="absolute top-4 right-4 md:top-6 md:right-6 flex items-center gap-1.5 z-[110] bg-white/30 backdrop-blur-md p-1.5 rounded-full border border-white/30 shadow-sm">
          <button onClick={() => setWeather('sunny')} className={`p-2 rounded-full transition-colors ${weather === 'sunny' ? 'bg-white text-yellow-500 shadow-md' : 'text-slate-800 hover:bg-white/50'}`}>
             <Sun className="w-4 h-4" />
          </button>
          <button onClick={() => setWeather('rainy')} className={`p-2 rounded-full transition-colors ${weather === 'rainy' ? 'bg-white text-blue-500 shadow-md' : 'text-slate-800 hover:bg-white/50'}`}>
             <CloudRain className="w-4 h-4" />
          </button>
          <button onClick={() => setWeather('snowy')} className={`p-2 rounded-full transition-colors ${weather === 'snowy' ? 'bg-white text-sky-500 shadow-md' : 'text-slate-800 hover:bg-white/50'}`}>
             <Snowflake className="w-4 h-4" />
          </button>
          <button onClick={() => setWeather('foggy')} className={`p-2 rounded-full transition-colors ${weather === 'foggy' ? 'bg-white text-slate-500 shadow-md' : 'text-slate-800 hover:bg-white/50'}`}>
             <CloudFog className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-black/10 dark:bg-white/30 mx-1"></div>
          <button onClick={() => setParticlesEnabled(!particlesEnabled)} className={`p-2 rounded-full transition-colors ${!particlesEnabled ? 'bg-rose-100 text-rose-500 shadow-md' : 'text-emerald-600 hover:bg-white/50'}`} title={t("study.toggleParticles")}>
             <Sparkles className="w-4 h-4" />
          </button>
        </div>

        <div className="w-full max-w-md flex flex-col items-center gap-4 relative z-10 py-8 my-auto">
          
          {/* Timer & Sprout */}
          <div className="flex flex-col items-center transition-all duration-700">
            <div className={`text-5xl ${getTreeGlowClass()}`}>{getTreeStage()}</div>
            <div className={`${textColor} text-5xl font-bold tracking-widest font-mono drop-shadow-sm mt-2 transition-colors duration-1000`}>
              {Math.floor(focusTimeLeft / 60).toString().padStart(2, '0')}:{(focusTimeLeft % 60).toString().padStart(2, '0')}
            </div>
            <p className={`${subtleTextColor} text-[10px] mt-1.5 uppercase tracking-widest font-bold transition-colors duration-1000`}>{t("study.stayFocused")}</p>
          </div>

          {/* Central Flashcard */}
          <div className="group w-full h-[400px] cursor-pointer mt-2" style={{ perspective: "1000px" }} onClick={() => setIsFlipped(!isFlipped)}>
            <div className="relative w-full h-full text-center transition-transform duration-700" style={{ transformStyle: "preserve-3d", transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
              
              {/* Front Face */}
              <div className="absolute inset-0 w-full h-full bg-white/60 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex flex-col items-center justify-center p-8 border border-white/60 hover:-translate-y-1 transition-all duration-300" style={{ backfaceVisibility: "hidden" }}>
                <button onClick={handlePronunciationPractice} className={`absolute top-6 left-6 p-2 rounded-full transition-colors ${isRecording ? 'text-[#ba1a1a] bg-[#ba1a1a]/10 animate-pulse' : 'text-[#c2c6d6] hover:text-[#006c49]'}`}>
                  <Mic className="w-6 h-6" />
                </button>
                <button onClick={handleSpeak} className="absolute top-6 right-6 p-2 rounded-full text-[#c2c6d6] hover:text-[#006c49] transition-colors">
                  <Volume2 className="w-6 h-6" />
                </button>
                
                {pronunciationScore !== null && (
                  <div className="absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold bg-white text-slate-600 border border-slate-100 shadow-sm z-10">
                    {t("study.score")} <span className={pronunciationScore >= 80 ? "text-[#006c49]" : "text-[#ba1a1a]"}>{pronunciationScore}%</span>
                  </div>
                )}

                <div className="bg-[#006c49]/10 text-[#006c49] px-4 py-1.5 rounded-full text-xs font-bold mb-6 uppercase tracking-widest shadow-sm border border-[#006c49]/5">{t("study.vocabulary")}</div>
                <h2 className="text-4xl md:text-5xl font-black text-[#191c1e] mb-3">{activeWord.word}</h2>
                <p className="text-base text-[#424754] font-medium">{activeWord.pronunciation || (activeWord.language === 'japanese' ? '日本語' : 'English')}</p>
                
                <button onClick={handleGetAiExplanation} className="mt-8 px-4 py-2 rounded-xl border border-[#006c49]/20 text-[#006c49] text-xs font-bold hover:bg-[#006c49]/10 transition-colors flex items-center gap-1.5 shadow-sm bg-white/50">
                  {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {t("study.showAiHint")}
                </button>

                <div className="absolute bottom-8 flex flex-col items-center opacity-40 group-hover:opacity-100 transition-opacity">
                  <RefreshCw className="w-5 h-5 animate-bounce text-[#006c49] mb-1" />
                  <p className="text-[10px] uppercase tracking-widest font-bold mt-1 text-[#424754]">{t("study.tapToFlip")}</p>
                </div>
              </div>

              {/* Back Face */}
              <div className="absolute inset-0 w-full h-full bg-white/60 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex flex-col items-center justify-center p-8 border border-[#006c49]/20" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden" }}>
                <div className="w-full text-left max-h-full overflow-y-auto no-scrollbar">
                  <h3 className="text-[10px] font-black text-[#006c49] uppercase tracking-widest mb-3">{t("study.definition")}</h3>
                  <p className="text-xl md:text-2xl text-[#191c1e] mb-8 leading-relaxed font-bold">{activeWord.definition}</p>
                  
                  {!aiExplanation && activeWord.sampleSentence && (
                    <>
                      <h3 className="text-[10px] font-black text-[#006c49]/70 uppercase tracking-widest mt-6 mb-3">{t("study.example")}</h3>
                      <div className="mb-4 pl-3 border-l-2 border-[#006c49]/30">
                        <p lang={activeWord.language === "japanese" ? "ja" : "en"} className="text-base text-[#424754] italic leading-relaxed font-medium mb-1">"{activeWord.sampleSentence}"</p>
                        {activeWord.sampleSentenceTranslation && <p className="text-xs text-[#424754]/80">{activeWord.sampleSentenceTranslation}</p>}
                      </div>
                    </>
                  )}
                  {aiExplanation && (
                    <>
                      <h3 className="text-[10px] font-black text-[#006c49]/70 uppercase tracking-widest mt-6 mb-3">{t("study.example")}</h3>
                      {aiExplanation.examples?.map((ex: any, i: number) => (
                        <div key={i} className="mb-4 pl-3 border-l-2 border-[#006c49]/30">
                          <p className="text-base text-[#424754] italic leading-relaxed font-medium mb-1">"{ex.sentence}"</p>
                          <p className="text-xs text-[#424754]/80">{ex.translation}</p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Interaction Controls */}
          <div className="flex items-center gap-4 w-full max-w-[360px] md:max-w-[400px]">
            <button onClick={(e) => { e.stopPropagation(); handleRating("again"); }} className="flex-1 h-14 rounded-2xl bg-[#ba1a1a]/5 border border-[#ba1a1a]/20 text-[#ba1a1a] text-lg font-bold flex items-center justify-center gap-2 hover:bg-[#ba1a1a] hover:text-white active:scale-95 transition-all shadow-sm">
              <RefreshCw className="w-5 h-5" /> {t("study.again")}
            </button>
            
            <button onClick={(e) => { e.stopPropagation(); setIsFlipped(!isFlipped); }} className="w-14 h-14 shrink-0 rounded-full bg-[#006c49] text-white shadow-[0_8px_30px_rgba(0,0,0,0.08)] shadow-[#006c49]/30 flex items-center justify-center active:scale-90 transition-transform hover:brightness-110 border-2 border-white/20">
              <RefreshCw className="w-6 h-6" />
            </button>
            
            <button onClick={(e) => { e.stopPropagation(); handleRating("good"); }} className="flex-1 h-14 rounded-2xl bg-[#006c49] text-white text-lg font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-md">
              <CheckCircle className="w-5 h-5" /> {t("study.gotIt")}
            </button>
          </div>
          
          {/* Keyboard Shortcuts Hint */}
          <div className="flex justify-center gap-4 text-[10px] uppercase font-bold tracking-widest text-slate-500 opacity-50 mt-2">
             <div className="flex items-center gap-1.5"><kbd className="bg-slate-200/50 px-1.5 py-0.5 rounded border border-slate-300/50 font-sans">Space</kbd> {t("study.flip")}</div>
             <div className="flex items-center gap-1.5"><kbd className="bg-slate-200/50 px-1.5 py-0.5 rounded border border-slate-300/50 font-sans">1</kbd> {t("study.again")}</div>
             <div className="flex items-center gap-1.5"><kbd className="bg-slate-200/50 px-1.5 py-0.5 rounded border border-slate-300/50 font-sans">3</kbd> {t("study.gotIt")}</div>
          </div>

        </div>
      </div>
    );
  }

  // STANDARD MODE RENDER
  return (
    <div className="flex-grow flex flex-col items-center justify-center py-8 w-full font-sans">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
        
        {/* Left Metadata (Desktop Only) */}
        <div className="hidden md:flex md:col-span-3 flex-col gap-4">
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">{t("study.status")}</p>
            <p className="text-xl font-black text-indigo-600 dark:text-indigo-400">{t(`progress.status_${activeWord.status}`)}</p>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-sm">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">{t("study.masteryLevel")}</p>
            <div className="flex gap-1">
              <div className={`h-1.5 flex-1 rounded-full ${activeWord.easeFactor && activeWord.easeFactor >= 1.3 ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}></div>
              <div className={`h-1.5 flex-1 rounded-full ${activeWord.easeFactor && activeWord.easeFactor >= 2.0 ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}></div>
              <div className={`h-1.5 flex-1 rounded-full ${activeWord.easeFactor && activeWord.easeFactor >= 2.5 ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}></div>
            </div>
          </div>
        </div>

        {/* Central Flashcard */}
        <div className="md:col-span-6 flex flex-col items-center gap-6">
          
          {/* Toggle Focus Mode Button */}
          <div className="w-full flex justify-end relative z-20">
            {!showTimeSelector ? (
              <button onClick={() => setShowTimeSelector(true)} className="px-4 py-2 rounded-xl flex items-center gap-2 text-emerald-600 font-bold bg-emerald-50 hover:bg-emerald-100 transition-colors shadow-sm border border-emerald-100 active:scale-95">
                 <Timer className="w-4 h-4" /> {t("study.enterForest")}
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-white p-2 rounded-xl shadow-lg border border-emerald-100 animate-in fade-in slide-in-from-right-4">
                 <select 
                    className="bg-slate-50 border border-slate-200 text-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold focus:ring-emerald-500 focus:border-emerald-500 outline-none cursor-pointer"
                    value={selectedDuration} 
                    onChange={(e) => setSelectedDuration(Number(e.target.value))}
                 >
                    <option value={10 * 60}>{t("study.focusMinutes", { count: 10 })}</option>
                    <option value={15 * 60}>{t("study.focusMinutes", { count: 15 })}</option>
                    <option value={25 * 60}>{t("study.focusMinutes", { count: 25 })}</option>
                    <option value={45 * 60}>{t("study.focusMinutes", { count: 45 })}</option>
                    <option value={60 * 60}>{t("study.focusMinutes", { count: 60 })}</option>
                 </select>
                 <button onClick={() => { setFocusTimeLeft(selectedDuration); setIsFocusMode(true); setShowTimeSelector(false); }} className="p-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm">
                    <Play className="w-4 h-4 fill-current" />
                 </button>
                 <button onClick={() => setShowTimeSelector(false)} className="p-2 text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-lg transition-colors">
                    <X className="w-4 h-4" />
                 </button>
              </div>
            )}
          </div>

          <div className="group w-full aspect-[4/5] md:aspect-[3/4] cursor-pointer" style={{ perspective: "1000px" }} onClick={() => setIsFlipped(!isFlipped)}>
            <div className="relative w-full h-full text-center transition-transform duration-700" style={{ transformStyle: "preserve-3d", transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
              
              {/* Front Face */}
              <div className="absolute inset-0 w-full h-full bg-white dark:bg-[#191c1e] shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-200 dark:border-slate-800 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] rounded-2xl flex flex-col items-center justify-center p-8 transition-all duration-300" style={{ backfaceVisibility: "hidden" }}>
                <button onClick={handlePronunciationPractice} className={`absolute top-4 left-4 p-2.5 rounded-full transition-colors ${isRecording ? 'text-rose-500 bg-rose-50 animate-pulse' : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-50'}`}>
                  <Mic className="w-5 h-5" />
                </button>
                <button onClick={handleSpeak} className="absolute top-4 right-4 p-2.5 rounded-full text-slate-400 hover:text-indigo-600 hover:bg-slate-50 transition-colors z-10">
                  <Volume2 className="w-5 h-5" />
                </button>
                
                {pronunciationScore !== null && (
                  <div className="absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold bg-slate-50 text-slate-600 border border-slate-100 shadow-sm z-10">
                    {t("study.score")} <span className={pronunciationScore >= 80 ? "text-emerald-500" : "text-rose-500"}>{pronunciationScore}%</span>
                  </div>
                )}

                <div className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider mb-6 z-10">{t("study.vocabulary")}</div>
                <h2 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white mb-3 tracking-tight z-10">{activeWord.word}</h2>
                <p className="text-base text-slate-400 font-medium z-10">{activeWord.language === 'japanese' ? '日本語' : 'English'}</p>
                
                <div className="absolute bottom-8 flex flex-col items-center opacity-40 group-hover:opacity-100 transition-opacity z-10">
                  <RefreshCw className="w-5 h-5 mb-2 opacity-50 text-indigo-400" />
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t("study.tapToFlip")}</p>
                </div>
              </div>
              
              {/* Back Face */}
              <div className="absolute inset-0 w-full h-full bg-white dark:bg-[#191c1e] border border-indigo-200 dark:border-indigo-900/30 shadow-[0_4px_20px_rgba(0,0,0,0.05)] rounded-2xl flex flex-col items-start justify-center p-8 transition-all duration-300" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden" }}>
                <div className="w-full text-left overflow-y-auto max-h-full no-scrollbar z-10">
                  <h3 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-3">{t("study.definition")}</h3>
                  <p className="text-xl md:text-2xl text-slate-900 dark:text-white mb-8 leading-relaxed font-bold">{activeWord.definition}</p>
                  
                  {!aiExplanation && activeWord.sampleSentence && (
                    <div>
                      <h3 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-3">{t("study.example")}</h3>
                      <div className="border-l-2 border-emerald-200 dark:border-emerald-900/50 pl-3">
                        <p lang={activeWord.language === "japanese" ? "ja" : "en"} className="text-sm md:text-base font-medium italic mb-1 text-slate-700 dark:text-slate-300">"{activeWord.sampleSentence}"</p>
                        {activeWord.sampleSentenceTranslation && <p className="text-xs text-slate-500">{activeWord.sampleSentenceTranslation}</p>}
                      </div>
                    </div>
                  )}
                  {aiExplanation && (
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <h3 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-3">{t("study.example")}</h3>
                      <div className="space-y-4">
                        {aiExplanation.examples?.map((ex: any, i: number) => (
                          <div key={i} className="border-l-2 border-emerald-200 dark:border-emerald-900/50 pl-3">
                            <p className="text-sm md:text-base font-medium italic mb-1 text-slate-700 dark:text-slate-300">"{ex.sentence}"</p>
                            <p className="text-xs text-slate-500">{ex.translation}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Interaction Controls - 4 SM2 Buttons */}
          <div className="w-full">
            {isFlipped ? (
              <div className="flex w-full gap-2 mt-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <button onClick={(e) => { e.stopPropagation(); handleRating("again"); }} className="flex-1 h-14 rounded-xl flex flex-col items-center justify-center transition-all shadow-sm hover:scale-[1.02] active:scale-95 bg-rose-50 dark:bg-rose-900/20 text-rose-600 hover:bg-rose-100 border border-rose-200 dark:border-rose-900/50">
                  <span className="font-black text-sm">{t("study.again")}</span>
                  <span className="text-[9px] opacity-70 font-bold uppercase tracking-widest">{t("study.key", { n: 1 })}</span>
                </button>
                <button onClick={(e) => { e.stopPropagation(); handleRating("hard"); }} className="flex-1 h-14 rounded-xl flex flex-col items-center justify-center transition-all shadow-sm hover:scale-[1.02] active:scale-95 bg-orange-50 dark:bg-orange-900/20 text-orange-600 hover:bg-orange-100 border border-orange-200 dark:border-orange-900/50">
                  <span className="font-black text-sm">{t("study.hard")}</span>
                  <span className="text-[9px] opacity-70 font-bold uppercase tracking-widest">{t("study.key", { n: 2 })}</span>
                </button>
                <button onClick={(e) => { e.stopPropagation(); handleRating("good"); }} className="flex-1 h-14 rounded-xl flex flex-col items-center justify-center transition-all shadow-sm hover:scale-[1.02] active:scale-95 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-900/50">
                  <span className="font-black text-sm">{t("study.good")}</span>
                  <span className="text-[9px] opacity-70 font-bold uppercase tracking-widest">{t("study.key", { n: 3 })}</span>
                </button>
                <button onClick={(e) => { e.stopPropagation(); handleRating("easy"); }} className="flex-1 h-14 rounded-xl flex flex-col items-center justify-center transition-all shadow-sm hover:scale-[1.02] active:scale-95 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-900/50">
                  <span className="font-black text-sm">{t("study.easy")}</span>
                  <span className="text-[9px] opacity-70 font-bold uppercase tracking-widest">{t("study.key", { n: 4 })}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-4 w-full justify-center h-14 mt-2 opacity-50">
                <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                  <kbd className="px-2 py-1 rounded border shadow-sm font-sans bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">Space</kbd> {t("study.toFlip")}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Metadata / Context (Desktop Only) */}
        <div className="hidden md:flex md:col-span-3 flex-col gap-4">
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/50 shadow-sm relative overflow-hidden">
            <div className="flex justify-between items-center mb-3">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{t("study.aiAssistant")}</p>
              <button onClick={handleGetAiExplanation} className="text-indigo-600 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 p-1.5 rounded-lg transition-colors z-10 bg-indigo-50 dark:bg-indigo-900/20">
                {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </button>
            </div>
            
            {aiExplanation ? (
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 mt-2 font-medium leading-relaxed">
                <p>{aiExplanation.explanation}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400 mt-2 font-medium">{t("study.aiPrompt")}</p>
            )}
            {!aiExplanation && <div className="absolute -right-4 -bottom-4 opacity-5"><Sparkles className="w-24 h-24 text-indigo-600" /></div>}
          </div>

          <div className="h-40 rounded-xl overflow-hidden relative border border-slate-200 dark:border-slate-700/50 shadow-sm">
            <img src={`https://image.pollinations.ai/prompt/abstract%20visual%20representation%20of%20${encodeURIComponent(activeWord.word)}?width=400&height=300&nologo=true`} className="w-full h-full object-cover" alt={t("study.visualAlt")} onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${encodeURIComponent(activeWord.word)}/400/300`; }} />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent"></div>
            <p className="absolute bottom-3 left-3 text-white text-[10px] font-black uppercase tracking-widest">{t("study.visualContext")}</p>
          </div>
        </div>

      </div>
    </div>
  );
}
