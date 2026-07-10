import React, { useState, useEffect, useRef } from "react";
import { Word, Message } from "../types";
import { 
  X, 
  Volume2, 
  HelpCircle, 
  Check, 
  Sparkles, 
  ArrowRight, 
  Send, 
  MessageSquare, 
  Award, 
  Flame, 
  RefreshCw,
  Clock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface FlashcardSessionProps {
  wordsToStudy: Word[];
  deckName: string;
  onFinishSession: (results: { wordId: string; rating: "fail" | "hard" | "easy" }[]) => void;
  onClose: () => void;
}

export default function FlashcardSession({
  wordsToStudy,
  deckName,
  onFinishSession,
  onClose
}: FlashcardSessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionResults, setSessionResults] = useState<{ wordId: string; rating: "fail" | "hard" | "easy" }[]>([]);
  const [showSummary, setShowSummary] = useState(false);

  // AI Assistant States
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(true);

  const activeWord = wordsToStudy[currentIndex];
  const totalCards = wordsToStudy.length;

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Reset state when switching words
  useEffect(() => {
    if (activeWord) {
      setIsFlipped(false);
      // Initialize AI Chat welcome message for this specific word
      setChatMessages([
        {
          id: "welcome-msg",
          role: "assistant",
          content: `Xin chào! Tôi là Trợ lý AI đồng hành học tập. Bạn đang học từ **"${activeWord.word}"**. Tôi có thể đặt thêm câu ví dụ, tìm từ đồng nghĩa, hoặc chỉ cho bạn mẹo ghi nhớ từ này cực nhanh! Hãy hỏi tôi bất cứ điều gì nhé.`,
          createdAt: new Date().toISOString()
        }
      ]);
    }
  }, [currentIndex, activeWord]);

  // Scroll to bottom of chat automatically
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  if (totalCards === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-20 px-6 space-y-6 bg-white rounded-[32px] border border-slate-100/60 shadow-sm mt-8">
        <Clock className="h-14 w-14 text-indigo-300 mx-auto animate-pulse" />
        <div className="space-y-2">
          <h3 className="text-xl font-black text-slate-800 uppercase tracking-wider">Không có thẻ từ cần học</h3>
          <p className="text-xs text-slate-400 font-medium px-4 leading-relaxed">Tuyệt vời! Bạn không còn thẻ từ nào cần học hoặc ôn tập trong bộ này hôm nay.</p>
        </div>
        <button onClick={onClose} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-full text-xs uppercase tracking-widest shadow-xs transition-colors cursor-pointer">
          Quay lại bảng điều khiển
        </button>
      </div>
    );
  }

  const handleSpeak = () => {
    if ("speechSynthesis" in window && activeWord) {
      const utterance = new SpeechSynthesisUtterance(activeWord.word);
      utterance.lang = activeWord.language === "japanese" ? "ja-JP" : "en-US";
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleRating = (rating: "fail" | "hard" | "easy") => {
    setSessionResults(prev => [...prev, { wordId: activeWord.id, rating }]);

    if (currentIndex < totalCards - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setShowSummary(true);
    }
  };

  const handleCompleteSession = () => {
    onFinishSession(sessionResults);
  };

  // Send message to Gemini server API
  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isAiThinking) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      role: "user",
      content: textToSend,
      createdAt: new Date().toISOString()
    };

    const updatedMessages = [...chatMessages, userMsg];
    setChatMessages(updatedMessages);
    setChatInput("");
    setIsAiThinking(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
          currentWord: activeWord.word,
          language: activeWord.language
        })
      });

      if (!res.ok) throw new Error("AI Assistant error");
      const data = await res.json();

      setChatMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: data.reply,
          createdAt: new Date().toISOString()
        }
      ]);
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: "Tôi đang gặp chút sự cố kết nối với hệ thống. Bạn vui lòng gửi lại câu hỏi nhé!",
          createdAt: new Date().toISOString()
        }
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  // Quick Prompt buttons
  const handleQuickPrompt = (promptType: "nuance" | "examples" | "mnemonic") => {
    let promptText = "";
    if (promptType === "nuance") {
      promptText = `Giải thích sắc thái nghĩa và cách kết hợp phổ biến của từ "${activeWord.word}" trong thực tế.`;
    } else if (promptType === "examples") {
      promptText = `Đặt thêm 3 câu ví dụ tiếng ${activeWord.language === "japanese" ? "Nhật" : "Anh"} khác có kèm dịch nghĩa tiếng Việt cho từ "${activeWord.word}".`;
    } else if (promptType === "mnemonic") {
      promptText = `Cung cấp cho tôi một mẹo ghi nhớ (mnemonic) hoặc câu chuyện ngắn để thuộc từ "${activeWord.word}" nhanh nhất!`;
    }

    handleSendMessage(promptText);
  };

  return (
    <div className="min-h-[80vh] flex flex-col justify-between max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-6">
      
      {/* Session Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Đang học sổ từ:</span>
          <h2 className="text-base font-black text-slate-900 tracking-tight leading-tight">{deckName}</h2>
        </div>

        {/* Progress Tracker */}
        <div className="flex items-center space-x-3">
          <span className="text-xs font-black font-mono text-indigo-600 bg-indigo-50/70 px-3 py-1 rounded-full">
            {showSummary ? totalCards : currentIndex + 1} / {totalCards} Thẻ
          </span>
          <button
            onClick={onClose}
            className="p-2 hover:bg-rose-50 hover:text-rose-600 rounded-full text-slate-400 transition-colors cursor-pointer"
            title="Đóng phiên học"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden shadow-2xs">
        <div 
          className="h-full bg-indigo-600 transition-all duration-300 rounded-full shadow-xs"
          style={{ width: `${((showSummary ? totalCards : currentIndex) / totalCards) * 100}%` }}
        />
      </div>

      {/* RENDER SESSION SUMMARY IF DONE */}
      {showSummary ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-[32px] border border-slate-100 shadow-xl p-10 max-w-xl mx-auto text-center space-y-8"
        >
          <div className="h-16 w-16 bg-emerald-50 text-emerald-500 rounded-3xl flex items-center justify-center mx-auto shadow-xs border border-emerald-100/50">
            <Award className="h-9 w-9" />
          </div>

          <div className="space-y-3">
            <h3 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Hoàn thành phiên học!</h3>
            <p className="text-xs text-slate-500 font-medium px-4 leading-relaxed">Tuyệt vời! Bạn đã hoàn thành toàn bộ {totalCards} thẻ từ vựng trong lượt ôn tập này. Tiến trình đã được ghi nhận tự động vào lịch ôn tập Spaced Repetition của bạn.</p>
          </div>

          {/* Mini Stats box */}
          <div className="grid grid-cols-2 gap-4 py-5 border-y border-slate-100">
            <div className="text-center">
              <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Thẻ thuộc tốt</span>
              <span className="text-3xl font-black text-emerald-600">
                {sessionResults.filter(r => r.rating !== "fail").length} Thẻ
              </span>
            </div>
            <div className="text-center">
              <span className="text-[10px] text-slate-400 font-black uppercase tracking-wider block mb-1">Cần củng cố</span>
              <span className="text-3xl font-black text-orange-500">
                {sessionResults.filter(r => r.rating === "fail").length} Thẻ
              </span>
            </div>
          </div>

          <div className="bg-orange-50/50 border border-orange-100/50 rounded-2xl p-4 flex items-center justify-center space-x-3 text-orange-800 max-w-sm mx-auto">
            <Flame className="h-6 w-6 text-orange-500 fill-orange-400 animate-bounce" />
            <span className="text-xs font-black uppercase tracking-wider">Học tập đều đặn mỗi ngày!</span>
          </div>

          <button
            onClick={handleCompleteSession}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest rounded-full text-xs shadow-md hover:shadow-indigo-200 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            Quay lại & Cập nhật Tiến trình
            <ArrowRight className="h-4 w-4" />
          </button>
        </motion.div>
      ) : (
        /* RENDER LIVE FLASHCARD WITH INTEGRATED AI ASSISTANT PANEL */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch flex-1">
          
          {/* Flashcard container (Cols 7/12) */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
            
            {/* 3D Flashcard flip wrapper */}
            <div className="flex-1 flex items-center justify-center min-h-[320px]">
              <div 
                className="w-full max-w-md h-80 relative cursor-pointer group"
                onClick={() => setIsFlipped(!isFlipped)}
                style={{ perspective: "1000px" }}
              >
                {/* Dynamic Flip Inner */}
                <motion.div 
                  className="w-full h-full rounded-[32px] border border-indigo-50/50 relative shadow-sm"
                  style={{ transformStyle: "preserve-3d" }}
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ duration: 0.6, ease: "easeInOut" }}
                >
                  {/* FRONT SIDE */}
                  <div 
                    className="absolute inset-0 bg-white rounded-[32px] p-8 sm:p-10 flex flex-col justify-between backface-hidden border border-slate-50 shadow-xs"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    {/* Badge */}
                    <div className="flex justify-between items-center">
                      <span className={`px-3 py-1 rounded-xl text-[9px] font-black uppercase tracking-widest ${
                        activeWord.language === "japanese" ? "bg-rose-50 text-rose-500 border border-rose-100" : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                      }`}>
                        {activeWord.language === "japanese" ? "🇯🇵 Nhật" : "🇺🇸 Anh"}
                      </span>
                      
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {activeWord.partOfSpeech}
                      </span>
                    </div>
 
                    {/* Core word info */}
                    <div className="text-center space-y-3">
                      <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight select-none">
                        {activeWord.word}
                      </h1>
                      <p className="text-xs font-black text-slate-400 font-mono tracking-widest uppercase">
                        {activeWord.pronunciation}
                      </p>
                    </div>

                    {/* Action tips */}
                    <div className="flex justify-between items-center pt-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeak();
                        }}
                        className="p-3 bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 rounded-2xl transition-all cursor-pointer shadow-2xs"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>

                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider select-none flex items-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5 text-indigo-400" /> Click để xem bản dịch
                      </span>
                    </div>
                  </div>

                  {/* BACK SIDE */}
                  <div 
                    className="absolute inset-0 bg-slate-900 text-white rounded-[32px] p-8 sm:p-10 flex flex-col justify-between backface-hidden [transform:rotateY(180deg)] border border-slate-950 shadow-md"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    {/* Header */}
                    <div className="flex justify-between items-center border-b border-slate-800 pb-4">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest font-mono">BẢN DỊCH VÀ VÍ DỤ</span>
                      <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-900">
                        {activeWord.partOfSpeech}
                      </span>
                    </div>

                    {/* Central Definition and sentence */}
                    <div className="space-y-4">
                      <div className="text-center">
                        <h2 className="text-2xl sm:text-3xl font-black text-emerald-400 select-none tracking-tight">
                          {activeWord.definition}
                        </h2>
                      </div>

                      {activeWord.sampleSentence && (
                        <div className="bg-slate-800/40 rounded-2xl p-4.5 space-y-1.5 text-center max-w-sm mx-auto border border-slate-800">
                          <p className="text-xs sm:text-sm font-bold text-slate-100 italic leading-relaxed select-none">
                            "{activeWord.sampleSentence}"
                          </p>
                          <p className="text-[11px] text-slate-400 leading-normal font-medium">
                            {activeWord.sampleSentenceTranslation}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Speak back button */}
                    <div className="flex justify-between items-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeak();
                        }}
                        className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-2xl transition-all cursor-pointer"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>

                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider select-none">
                        Click để lật lại thẻ
                      </span>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Assessment Buttons (Framer-Motion animation when flipped) */}
            <div className="h-24 flex flex-col justify-center">
              <AnimatePresence mode="wait">
                {!isFlipped ? (
                  <motion.button
                    key="flip-btn"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    onClick={() => setIsFlipped(true)}
                    className="w-full max-w-xs mx-auto py-4 bg-slate-900 text-white font-black uppercase tracking-widest rounded-full text-xs shadow-md hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Xem đáp án (Lật thẻ)
                  </motion.button>
                ) : (
                  <motion.div
                    key="assess-btns"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="grid grid-cols-3 gap-3 w-full max-w-md mx-auto px-2"
                  >
                    <button
                      onClick={() => handleRating("fail")}
                      className="py-3 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-600 font-black rounded-2xl text-[11px] sm:text-xs transition-all cursor-pointer flex flex-col items-center justify-center space-y-1 shadow-2xs uppercase tracking-wider"
                    >
                      <span className="block text-xl">😔</span>
                      <span>Chưa nhớ</span>
                    </button>
                    <button
                      onClick={() => handleRating("hard")}
                      className="py-3 bg-orange-50 hover:bg-orange-100 border border-orange-100 text-orange-600 font-black rounded-2xl text-[11px] sm:text-xs transition-all cursor-pointer flex flex-col items-center justify-center space-y-1 shadow-2xs uppercase tracking-wider"
                    >
                      <span className="block text-xl">😐</span>
                      <span>Hơi khó</span>
                    </button>
                    <button
                      onClick={() => handleRating("easy")}
                      className="py-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-600 font-black rounded-2xl text-[11px] sm:text-xs transition-all cursor-pointer flex flex-col items-center justify-center space-y-1 shadow-2xs uppercase tracking-wider"
                    >
                      <span className="block text-xl">😀</span>
                      <span>Dễ quá</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>

          {/* AI Companion Side Panel (Cols 5/12) */}
          <div className="lg:col-span-5 flex flex-col bg-white border border-indigo-50 shadow-sm rounded-[32px] overflow-hidden min-h-[480px]">
            {/* Panel Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-950">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-4.5 w-4.5 text-amber-400 fill-amber-300 animate-pulse" />
                <span className="font-black text-xs uppercase tracking-widest">Trợ lý học từ vựng AI</span>
              </div>
              <span className="text-[9px] font-black font-mono tracking-widest bg-slate-800 text-slate-300 px-2.5 py-1 rounded-full border border-slate-700">
                GEMINI LIVE
              </span>
            </div>

            {/* Quick action prompts */}
            <div className="bg-slate-50/70 p-3 border-b border-slate-100/80 flex flex-wrap gap-2 justify-center">
              <button
                onClick={() => handleQuickPrompt("nuance")}
                className="px-3 py-1.5 bg-white hover:bg-indigo-50 border border-indigo-100/50 rounded-full text-[10px] font-black text-slate-600 cursor-pointer flex items-center gap-1 transition-all uppercase tracking-wider shadow-2xs"
              >
                <HelpCircle className="h-3.5 w-3.5 text-indigo-500" /> Sắc thái
              </button>
              <button
                onClick={() => handleQuickPrompt("examples")}
                className="px-3 py-1.5 bg-white hover:bg-indigo-50 border border-indigo-100/50 rounded-full text-[10px] font-black text-slate-600 cursor-pointer flex items-center gap-1 transition-all uppercase tracking-wider shadow-2xs"
              >
                <MessageSquare className="h-3.5 w-3.5 text-purple-500" /> +3 Ví dụ
              </button>
              <button
                onClick={() => handleQuickPrompt("mnemonic")}
                className="px-3 py-1.5 bg-white hover:bg-indigo-50 border border-indigo-100/50 rounded-full text-[10px] font-black text-slate-600 cursor-pointer flex items-center gap-1 transition-all uppercase tracking-wider shadow-2xs"
              >
                <Award className="h-3.5 w-3.5 text-amber-500" /> Mẹo nhớ
              </button>
            </div>

            {/* Chat message logs */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[350px] bg-[#FAF9FF]/40">
              {chatMessages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-[20px] p-3.5 text-xs leading-relaxed font-medium ${
                        isUser
                          ? "bg-indigo-600 text-white rounded-br-none shadow-xs"
                          : "bg-white border border-slate-100 text-slate-700 rounded-bl-none shadow-2xs whitespace-pre-wrap"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })}

              {isAiThinking && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-100 text-slate-500 rounded-[20px] p-3.5 rounded-bl-none flex items-center space-x-2.5 text-xs shadow-2xs">
                    <div className="flex space-x-1">
                      <div className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <div className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <div className="h-1.5 w-1.5 bg-indigo-500 rounded-full animate-bounce" />
                    </div>
                    <span className="font-bold text-slate-400">AI đang nghiên cứu ngữ pháp...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input form */}
            <div className="p-4 bg-white border-t border-slate-100 flex items-center space-x-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage(chatInput)}
                placeholder={`Hỏi AI về từ "${activeWord.word}"...`}
                disabled={isAiThinking}
                className="flex-1 px-4 py-2.5 border border-indigo-50 bg-white text-xs text-slate-800 placeholder-slate-400 rounded-full shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={() => handleSendMessage(chatInput)}
                disabled={isAiThinking || !chatInput.trim()}
                className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
              >
                <Send className="h-4 w-4 text-white" />
              </button>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
