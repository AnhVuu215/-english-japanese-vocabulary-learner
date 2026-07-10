import React, { useState } from "react";
import { Word } from "../types";
import { Volume2, RotateCcw, Check, RefreshCw, Mic, Sparkles, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { calculateSrs } from "../srs";

interface FlashcardSessionProps {
  wordsToStudy: Word[];
  onFinishSession: (results: { wordId: string; rating: "again" | "hard" | "good" | "easy" }[]) => void;
  onUpdateProgress: (current: number, total: number) => void;
}

export default function FlashcardSession({ wordsToStudy, onFinishSession, onUpdateProgress }: FlashcardSessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<{ wordId: string; rating: "again" | "hard" | "good" | "easy" }[]>([]);

  const [aiExplanation, setAiExplanation] = useState<any>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [pronunciationScore, setPronunciationScore] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const totalCards = wordsToStudy.length;
  const activeWord = wordsToStudy[currentIndex];

  // Update layout header progress
  React.useEffect(() => {
    onUpdateProgress(currentIndex, totalCards);
  }, [currentIndex, totalCards, onUpdateProgress]);

  // Reset states when moving to next word
  React.useEffect(() => {
    setAiExplanation(null);
    setPronunciationScore(null);
    setIsRecording(false);
  }, [currentIndex]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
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
  }, [isFlipped, activeWord]);

  const handleSpeak = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!activeWord) return;
    const utterance = new SpeechSynthesisUtterance(activeWord.word);
    utterance.lang = activeWord.language === "japanese" ? "ja-JP" : "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const handleRating = (rating: "again" | "hard" | "good" | "easy") => {
    setSessionResults(prev => [...prev, { wordId: activeWord.id, rating }]);
    
    if (currentIndex < totalCards - 1) {
      setCurrentIndex(prev => prev + 1);
      setIsFlipped(false);
    } else {
      // Last card, complete session immediately or show small summary
      onUpdateProgress(totalCards, totalCards);
      onFinishSession([...sessionResults, { wordId: activeWord.id, rating }]);
    }
  };

  const handlePronunciationPractice = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Trình duyệt không hỗ trợ Web Speech API. Vui lòng dùng Chrome hoặc Edge.");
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
    return <div className="text-center py-20">No words to study.</div>;
  }

  const formatInterval = (days: number) => {
    if (days < 1) return "< 10m";
    if (days === 1) return "1d";
    if (days < 30) return `${days}d`;
    if (days < 365) return `${Math.floor(days / 30)}mo`;
    return `${Math.floor(days / 365)}y`;
  };

  const getPredictedInterval = (rating: "again" | "hard" | "good" | "easy") => {
    // Just a dry run calculation
    // calculateSrs(rating, currentReps, currentEf, currentInterval)
    // Note: srs logic returns an updated object in standard implementations, but my calculateSrs actually modifies variables and I can't easily dry-run it if it only calculates inside.
    // Wait, let's look at calculateSrs. It doesn't return anything? Oh wait, it modifies things in `App.tsx` or does it return them?
    return "0d"; // We will fix this in a moment
  };

  // Dummy visual context & synonyms for UI representation
  const synonyms = ["Fortitude", "Adaptability", "Toughness"];
  const seed = encodeURIComponent(activeWord.word);
  const visualContextImg = activeWord.imageUrl || `https://source.unsplash.com/400x300/?nature,texture&sig=${seed}`;

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] animate-in fade-in duration-500 py-8 relative">
      
      {/* Session Progress Bar */}
      <div className="w-full max-w-4xl mb-8">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Session Progress</span>
          <span className="text-sm font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">{currentIndex + 1} / {totalCards}</span>
        </div>
        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-600 rounded-full transition-all duration-500" style={{ width: `${((currentIndex + 1) / totalCards) * 100}%` }} />
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-stretch gap-6 w-full max-w-4xl justify-center">
        
        {/* Main Card */}
        <div className="w-full max-w-md h-[500px] relative shrink-0">
          <div 
            className="w-full h-full cursor-pointer"
            onClick={() => setIsFlipped(!isFlipped)}
            style={{ perspective: "1000px" }}
          >
            <motion.div 
              className="w-full h-full relative"
              style={{ transformStyle: "preserve-3d" }}
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
            >
              {/* FRONT SIDE */}
              <div 
                className="absolute inset-0 bg-white rounded-3xl p-8 flex flex-col justify-between shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 backface-hidden"
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className="flex justify-between items-center w-full">
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={handlePronunciationPractice}
                      className={`p-3 rounded-full transition-colors flex items-center justify-center gap-2 ${isRecording ? 'bg-rose-100 text-rose-600 animate-pulse' : pronunciationScore !== null ? (pronunciationScore >= 80 ? 'bg-emerald-100 text-emerald-600' : 'bg-orange-100 text-orange-600') : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-indigo-600'}`}
                    >
                      <Mic className="w-5 h-5" />
                    </button>
                    {pronunciationScore !== null && (
                      <span className={`text-xs font-bold px-2 py-1 rounded-md ${pronunciationScore >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                        {pronunciationScore}% Match
                      </span>
                    )}
                  </div>
                  <button 
                    onClick={handleSpeak}
                    className="p-3 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-full transition-colors"
                  >
                    <Volume2 className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="text-center flex-1 flex flex-col items-center justify-center space-y-4">
                  <span className="px-4 py-1.5 bg-[#E2E8F0] text-slate-600 font-bold text-xs rounded-full inline-block">
                    {activeWord.partOfSpeech || "Noun"}
                  </span>
                  <h1 className="text-5xl font-black text-slate-900 tracking-tight select-none">
                    {activeWord.word}
                  </h1>
                  <p className="text-lg text-slate-400 font-medium font-sans">
                    {activeWord.pronunciation || "/ri'zil.jəns/"}
                  </p>
                </div>

                <div className="text-center text-slate-400">
                  <p className="text-xs font-bold flex flex-col items-center gap-2">
                    <span className="px-2 py-1 bg-slate-100 rounded text-slate-500 font-mono text-[10px] shadow-sm">Space</span>
                    Tap or press Space to flip
                  </p>
                </div>
              </div>

              {/* BACK SIDE */}
              <div 
                className="absolute inset-0 bg-white rounded-3xl p-8 flex flex-col justify-between shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 backface-hidden [transform:rotateY(180deg)]"
                style={{ backfaceVisibility: "hidden" }}
              >
                <div className="text-center flex-1 flex flex-col items-center justify-start space-y-4 pt-6 overflow-y-auto w-full no-scrollbar">
                  <h2 className="text-3xl font-black text-emerald-600 tracking-tight">
                    {activeWord.definition}
                  </h2>
                  {activeWord.sampleSentence && !aiExplanation && (
                    <div className="space-y-2 mt-2 bg-slate-50 p-4 rounded-2xl border border-slate-100 w-full">
                      <p className="text-sm font-bold text-slate-700 italic">"{activeWord.sampleSentence}"</p>
                      <p className="text-xs text-slate-500 font-medium">{activeWord.sampleSentenceTranslation}</p>
                    </div>
                  )}

                  {/* AI Explanation Area */}
                  {aiExplanation && (
                    <div className="w-full mt-4 text-left space-y-4">
                      <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100/50">
                        <h4 className="text-xs font-black text-indigo-600 uppercase mb-2">Grammar & Nuance</h4>
                        <p className="text-sm text-slate-700 font-medium leading-relaxed">
                          {aiExplanation.explanation}
                        </p>
                      </div>
                      <div className="space-y-3">
                        <h4 className="text-xs font-black text-slate-500 uppercase">AI Examples</h4>
                        {aiExplanation.examples?.map((ex: any, idx: number) => (
                          <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                            <p className="text-sm font-bold text-slate-800">"{ex.sentence}"</p>
                            <p className="text-xs text-slate-500 mt-1">{ex.translation}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between w-full mt-4 pt-4 border-t border-slate-100">
                  <button
                    onClick={handleGetAiExplanation}
                    disabled={isAiLoading || !!aiExplanation}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors ${aiExplanation ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-500" />}
                    {aiExplanation ? "AI Explained" : "AI Assist"}
                  </button>
                  <p className="text-xs font-bold text-slate-400">Tap to flip back</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Right Sidebar Info (Synonyms & Visual) - Show always to match screenshot, or fade in on flip */}
        <div className="w-full md:w-64 flex flex-col gap-4">
          <div className="bg-slate-50/80 rounded-2xl p-5 border border-slate-100/60">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-600 mb-3">Synonyms</h4>
            <div className="flex flex-wrap gap-2">
              {synonyms.map(syn => (
                <span key={syn} className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-lg shadow-sm">
                  {syn}
                </span>
              ))}
            </div>
          </div>
          <div className="flex-1 min-h-[160px] rounded-2xl overflow-hidden relative shadow-sm border border-slate-100 group">
            <img src={visualContextImg} alt="Visual Context" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1517842645767-c639042777db?w=400&q=80&grayscale" }} />
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent">
              <span className="text-[10px] font-black text-white">Visual Context</span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-12 h-16 w-full max-w-md mx-auto flex items-center justify-center relative">
        <AnimatePresence mode="wait">
          {!isFlipped ? (
            <motion.div
              key="pre-flip"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="text-slate-400 font-bold text-sm"
            >
              Flip to view translation and assessment
            </motion.div>
          ) : (
            <motion.div
              key="assessment"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-4"
            >
              <button 
                onClick={() => handleRating("again")}
                className="flex-1 py-3 bg-white border border-rose-200 text-rose-500 hover:bg-rose-50 font-bold rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer dark:bg-[#191c1e] dark:border-rose-900/50 dark:hover:bg-rose-900/20 group relative"
              >
                <span className="absolute top-1 left-1.5 text-[9px] font-mono opacity-40 group-hover:opacity-100">[1]</span>
                <span className="text-xs font-medium opacity-80">&lt; 1m</span>
                <span className="text-sm">Again</span>
              </button>

              <button 
                onClick={() => handleRating("hard")}
                className="flex-1 py-3 bg-white border border-orange-200 text-orange-500 hover:bg-orange-50 font-bold rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer dark:bg-[#191c1e] dark:border-orange-900/50 dark:hover:bg-orange-900/20 group relative"
              >
                <span className="absolute top-1 left-1.5 text-[9px] font-mono opacity-40 group-hover:opacity-100">[2]</span>
                <span className="text-xs font-medium opacity-80">{formatInterval(Math.max(1, Math.round((activeWord.interval || 1) * 1.2)))}</span>
                <span className="text-sm">Hard</span>
              </button>

              <button 
                onClick={() => handleRating("good")}
                className="flex-1 py-3 bg-white border border-indigo-200 text-indigo-500 hover:bg-indigo-50 font-bold rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer dark:bg-[#191c1e] dark:border-indigo-900/50 dark:hover:bg-indigo-900/20 group relative"
              >
                <span className="absolute top-1 left-1.5 text-[9px] font-mono opacity-40 group-hover:opacity-100">[3]</span>
                <span className="text-xs font-medium opacity-80">{formatInterval(activeWord.repetition === 0 ? 1 : activeWord.repetition === 1 ? 6 : Math.round((activeWord.interval || 1) * (activeWord.efactor || 2.5)))}</span>
                <span className="text-sm">Good</span>
              </button>

              <button 
                onClick={() => handleRating("easy")}
                className="flex-1 py-3 bg-white border border-emerald-200 text-emerald-500 hover:bg-emerald-50 font-bold rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer dark:bg-[#191c1e] dark:border-emerald-900/50 dark:hover:bg-emerald-900/20 group relative"
              >
                <span className="absolute top-1 left-1.5 text-[9px] font-mono opacity-40 group-hover:opacity-100">[4]</span>
                <span className="text-xs font-medium opacity-80">{formatInterval(Math.round((activeWord.repetition === 0 ? 1 : activeWord.repetition === 1 ? 6 : Math.round((activeWord.interval || 1) * (activeWord.efactor || 2.5))) * 1.3))}</span>
                <span className="text-sm">Easy</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
    </div>
  );
}
