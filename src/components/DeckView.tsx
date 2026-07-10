import React, { useState } from "react";
import { Deck, Word } from "../types";
import { 
  ArrowLeft, 
  Play, 
  Plus, 
  Search, 
  Trash2, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  HelpCircle,
  Volume2,
  BookOpen,
  Info
} from "lucide-react";
import { motion } from "motion/react";

interface DeckViewProps {
  deck: Deck;
  words: Word[];
  onBack: () => void;
  onAddWord: (wordData: Omit<Word, "id" | "deckId" | "createdAt" | "interval" | "easeFactor" | "repetitions" | "nextReviewDate" | "status" | "language">) => void;
  onDeleteWord: (wordId: string) => void;
  onStartStudySession: () => void;
  onGenerateMoreAiWords: (subtopic: string) => Promise<void>;
  isGeneratingMore: boolean;
}

export default function DeckView({
  deck,
  words,
  onBack,
  onAddWord,
  onDeleteWord,
  onStartStudySession,
  onGenerateMoreAiWords,
  isGeneratingMore
}: DeckViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);
  
  // Manual word form states
  const [isAddingManual, setIsAddingManual] = useState(false);
  const [manualWord, setManualWord] = useState("");
  const [manualPron, setManualPron] = useState("");
  const [manualDef, setManualDef] = useState("");
  const [manualPos, setManualPos] = useState("");
  const [manualExample, setManualExample] = useState("");
  const [manualExampleTrans, setManualExampleTrans] = useState("");

  // AI generation states specific to this deck
  const [isAddingAi, setIsAddingAi] = useState(false);
  const [aiSubtopic, setAiSubtopic] = useState("");
  const [aiError, setAiError] = useState("");

  // Detailed AI explanation states
  const [explainingWordId, setExplainingWordId] = useState<string | null>(null);
  const [wordExplanation, setWordExplanation] = useState<{ [id: string]: string }>({});

  const todayStr = new Date().toISOString().split("T")[0];

  // Specific deck calculations
  const deckWords = words.filter(w => w.deckId === deck.id);
  const dueWords = deckWords.filter(w => w.nextReviewDate <= todayStr);
  const masteredWords = deckWords.filter(w => w.status === "mastered");

  const filteredWords = deckWords.filter(w => 
    w.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.definition.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualWord.trim() || !manualDef.trim()) return;
    
    onAddWord({
      word: manualWord,
      pronunciation: manualPron,
      definition: manualDef,
      partOfSpeech: manualPos || "Từ vựng",
      sampleSentence: manualExample,
      sampleSentenceTranslation: manualExampleTrans
    });

    // Reset manual form
    setManualWord("");
    setManualPron("");
    setManualDef("");
    setManualPos("");
    setManualExample("");
    setManualExampleTrans("");
    setIsAddingManual(false);
  };

  const handleAiGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiSubtopic.trim()) return;
    setAiError("");
    try {
      await onGenerateMoreAiWords(aiSubtopic);
      setAiSubtopic("");
      setIsAddingAi(false);
    } catch (err: any) {
      setAiError(err.message || "Không thể tạo từ vựng. Vui lòng thử lại sau.");
    }
  };

  const handleSpeak = (text: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = deck.language === "japanese" ? "ja-JP" : "en-US";
      window.speechSynthesis.speak(utterance);
    } else {
      alert("Trình duyệt không hỗ trợ tổng hợp giọng nói!");
    }
  };

  // Fetch detailed AI explanation for a word
  const handleExplainWord = async (wordObj: Word) => {
    if (wordExplanation[wordObj.id]) {
      return; // Already loaded
    }

    setExplainingWordId(wordObj.id);
    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: wordObj.word,
          language: deck.language,
          definition: wordObj.definition
        })
      });

      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      
      setWordExplanation(prev => ({
        ...prev,
        [wordObj.id]: data.explanation
      }));
    } catch (err) {
      console.error(err);
      setWordExplanation(prev => ({
        ...prev,
        [wordObj.id]: "Không thể tải giải thích của AI lúc này. Hãy thử lại."
      }));
    } finally {
      setExplainingWordId(null);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      
      {/* Back button & Action buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <button
          onClick={onBack}
          className="text-slate-500 hover:text-slate-800 font-black text-xs uppercase tracking-widest flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-indigo-500" />
          Quay lại bảng điều khiển
        </button>

        {deckWords.length > 0 && (
          <button
            onClick={onStartStudySession}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest rounded-full text-xs shadow-md hover:shadow-indigo-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white text-white" />
            HỌC & ÔN TẬP ({deckWords.length})
          </button>
        )}
      </div>

      {/* Deck Header Card */}
      <div className="bg-white rounded-[32px] p-8 shadow-sm border border-slate-100/60 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-3 py-1 rounded-xl text-[10px] font-black tracking-widest uppercase ${
              deck.language === "japanese" ? "bg-rose-50 text-rose-500 border border-rose-100" : "bg-indigo-50 text-indigo-600 border border-indigo-100"
            }`}>
              {deck.language === "japanese" ? "🇯🇵 JP - Tiếng Nhật" : "🇺🇸 EN - Tiếng Anh"}
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Được tạo ngày: {new Date(deck.createdAt).toLocaleDateString('vi-VN')}</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-tight">{deck.name}</h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">{deck.description || "Chưa có mô tả cho sổ từ này."}</p>
        </div>

        {/* Quick info badges */}
        <div className="grid grid-cols-3 gap-4 w-full lg:w-auto">
          <div className="bg-slate-50/70 border border-slate-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Từ vựng</span>
            <span className="text-xl font-black text-slate-800">{deckWords.length}</span>
          </div>
          <div className="bg-orange-50/50 border border-orange-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-orange-500 uppercase tracking-wider block mb-1">Cần ôn</span>
            <span className="text-xl font-black text-orange-600">{dueWords.length}</span>
          </div>
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-wider block mb-1">Đã thuộc</span>
            <span className="text-xl font-black text-emerald-600">{masteredWords.length}</span>
          </div>
        </div>
      </div>

      {/* Adding Options Panel */}
      <div className="flex flex-wrap gap-2.5">
        <button
          onClick={() => {
            setIsAddingManual(!isAddingManual);
            setIsAddingAi(false);
          }}
          className={`px-5 py-2.5 border rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            isAddingManual ? "bg-slate-900 border-slate-900 text-white shadow-xs" : "bg-white border-indigo-100/60 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Plus className="h-4 w-4 text-indigo-500" />
          Thêm từ thủ công
        </button>

        <button
          onClick={() => {
            setIsAddingAi(!isAddingAi);
            setIsAddingManual(false);
          }}
          className={`px-5 py-2.5 border rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            isAddingAi ? "bg-indigo-600 border-indigo-600 text-white shadow-xs" : "bg-white border-indigo-100/60 text-indigo-600 hover:bg-indigo-50"
          }`}
        >
          <Sparkles className="h-4 w-4 text-amber-500 fill-amber-300" />
          Bổ sung từ theo chủ đề (AI)
        </button>
      </div>

      {/* Manual Word Add Form */}
      {isAddingManual && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="bg-white rounded-[32px] p-8 border border-indigo-50 shadow-md"
        >
          <h3 className="font-black text-slate-800 text-sm mb-6 flex items-center gap-1.5 uppercase tracking-wider">
            <BookOpen className="h-4.5 w-4.5 text-indigo-600" /> Thêm thẻ từ thủ công mới
          </h3>
          <form onSubmit={handleAddManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Từ vựng/Cụm từ *</label>
                <input
                  type="text"
                  required
                  placeholder={deck.language === "japanese" ? "Ví dụ: 食べる" : "Ví dụ: Eloquent"}
                  value={manualWord}
                  onChange={(e) => setManualWord(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Phát âm/Phiên âm</label>
                <input
                  type="text"
                  placeholder={deck.language === "japanese" ? "Ví dụ: たべる (taberu)" : "Ví dụ: /ˈel.ə.kwənt/"}
                  value={manualPron}
                  onChange={(e) => setManualPron(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Từ loại</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Động từ, Danh từ, Adj..."
                  value={manualPos}
                  onChange={(e) => setManualPos(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Ý nghĩa/Định nghĩa bằng tiếng Việt *</label>
              <input
                type="text"
                required
                placeholder="Ví dụ: Ăn / Hùng biện, có sức thuyết phục"
                value={manualDef}
                onChange={(e) => setManualDef(e.target.value)}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Câu ví dụ thực tế</label>
                <input
                  type="text"
                  placeholder="Nhập câu ví dụ bằng tiếng Anh/Nhật..."
                  value={manualExample}
                  onChange={(e) => setManualExample(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Bản dịch câu ví dụ</label>
                <input
                  type="text"
                  placeholder="Nhập nghĩa tiếng Việt của câu ví dụ..."
                  value={manualExampleTrans}
                  onChange={(e) => setManualExampleTrans(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingManual(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-black text-slate-500 hover:bg-slate-100 cursor-pointer uppercase tracking-wider"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 transition-colors cursor-pointer uppercase tracking-wider shadow-xs"
              >
                Thêm vào sổ từ
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* AI Subtopic Generation Form */}
      {isAddingAi && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="bg-white rounded-[32px] p-8 border border-indigo-100 shadow-md"
        >
          <h3 className="font-black text-slate-800 text-sm mb-2 flex items-center gap-1.5 uppercase tracking-wider">
            <Sparkles className="h-4.5 w-4.5 text-amber-500 fill-amber-300 animate-bounce" />
            AI sinh thêm 10 từ vựng chuyên sâu
          </h3>
          <p className="text-xs text-slate-400 font-medium mb-4">
            AI sẽ tự động nghiên cứu 10 từ vựng hay nhất thuộc chủ đề con bạn chỉ định (ví dụ: đối với bộ Du lịch, bạn có thể nhập "Nhà hàng", "Mua sắm", hay "Sự cố giao thông") và lưu trực tiếp vào sổ từ này.
          </p>
          <form onSubmit={handleAiGenerateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Chủ đề con / Lĩnh vực chi tiết *</label>
              <input
                type="text"
                required
                disabled={isGeneratingMore}
                placeholder="Ví dụ: Phỏng vấn công việc, Đi chợ mua rau, Các loài động vật hoang dã..."
                value={aiSubtopic}
                onChange={(e) => setAiSubtopic(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            {aiError && (
              <p className="text-xs text-rose-500 font-bold bg-rose-50 p-3.5 rounded-2xl border border-rose-100">{aiError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isGeneratingMore}
                onClick={() => setIsAddingAi(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-black text-slate-500 hover:bg-slate-100 cursor-pointer uppercase tracking-wider"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isGeneratingMore || !aiSubtopic.trim()}
                className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50 uppercase tracking-wider shadow-xs"
              >
                {isGeneratingMore ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    AI đang biên dịch...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 fill-white text-white" />
                    Bổ sung từ vựng
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* Words list container */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h3 className="font-black text-slate-800 flex items-center gap-2 uppercase tracking-wider text-sm">
            <BookOpen className="h-5 w-5 text-indigo-500" />
            Danh sách từ vựng ({deckWords.length})
          </h3>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm kiếm từ vựng hoặc nghĩa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-indigo-100 bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 rounded-full text-xs shadow-2xs"
            />
          </div>
        </div>

        {/* Word Grid / List */}
        {filteredWords.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-[32px] border border-dashed border-indigo-150 max-w-xl mx-auto space-y-4">
            <HelpCircle className="h-12 w-12 text-slate-300 mx-auto" />
            <div className="space-y-1">
              <h4 className="font-black text-slate-800 uppercase tracking-wider">Chưa có từ vựng phù hợp</h4>
              <p className="text-xs text-slate-400 px-6">Hãy thử nhập từ mới bằng nút thủ công hoặc kích hoạt trợ lý AI để sinh thêm các cụm từ thú vị!</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredWords.map((word) => {
              const isExpanded = expandedWordId === word.id;
              const hasExplanation = !!wordExplanation[word.id];

              return (
                <div
                  key={word.id}
                  className="bg-white rounded-3xl border border-slate-100 shadow-2xs overflow-hidden transition-all duration-200 hover:border-indigo-100/60"
                >
                  {/* Summary row */}
                  <div
                    onClick={() => setExpandedWordId(isExpanded ? null : word.id)}
                    className="p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/20 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSpeak(word.word);
                        }}
                        className="p-2.5 bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 rounded-xl transition-all cursor-pointer shadow-2xs"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      <div className="space-y-0.5">
                        <div className="flex items-baseline space-x-2">
                          <h4 className="font-black text-slate-800 text-base">{word.word}</h4>
                          <span className="text-[9px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                            {word.partOfSpeech}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 font-bold font-mono">{word.pronunciation}</p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-4">
                      {/* Vietnamese Definition */}
                      <span className="text-sm font-bold text-slate-600 text-right hidden sm:block">
                        {word.definition}
                      </span>

                      {/* Mastery badge */}
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        word.status === "mastered" ? "bg-emerald-50 text-emerald-600 border border-emerald-100/50" :
                        word.status === "familiar" ? "bg-violet-50 text-violet-600 border border-violet-100/50" :
                        "bg-indigo-50 text-indigo-600 border border-indigo-100/50"
                      }`}>
                        {word.status === "mastered" ? "Đã thuộc" :
                         word.status === "familiar" ? "Hiểu rõ" : "Mới học"}
                      </span>

                      {isExpanded ? (
                        <ChevronUp className="h-5 w-5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {/* Expanded detail panel */}
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="border-t border-slate-100 bg-[#FBFBFF] p-6 space-y-4 text-xs sm:text-sm text-slate-600"
                    >
                      {/* Basic details */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1 bg-white p-4 rounded-2xl border border-slate-100">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Ý nghĩa tiếng Việt</span>
                          <p className="font-black text-slate-700">{word.definition}</p>
                        </div>

                        <div className="space-y-1 bg-white p-4 rounded-2xl border border-slate-100">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Lịch ôn kế tiếp (SRS)</span>
                          <p className="font-bold text-slate-600">
                            {word.nextReviewDate <= todayStr ? (
                              <span className="text-indigo-600 font-black">Cần ôn tập ngay hôm nay</span>
                            ) : (
                              `Ôn tập sau ${Math.ceil((new Date(word.nextReviewDate).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24))} ngày (${word.nextReviewDate})`
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Sample Sentence */}
                      {word.sampleSentence && (
                        <div className="space-y-1.5 bg-white p-5 rounded-2xl border border-slate-100">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Mẫu câu ví dụ</span>
                          <blockquote className="border-l-2 border-indigo-500 pl-3.5 font-bold text-slate-800 text-sm italic leading-relaxed">
                            "{word.sampleSentence}"
                          </blockquote>
                          <p className="text-xs text-slate-500 font-medium pl-3.5 mt-1">{word.sampleSentenceTranslation}</p>
                        </div>
                      )}

                      {/* AI Explain Block */}
                      <div className="space-y-2">
                        {!hasExplanation ? (
                          <button
                            onClick={() => handleExplainWord(word)}
                            disabled={explainingWordId === word.id}
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                          >
                            {explainingWordId === word.id ? (
                              <>
                                <div className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                AI đang biên soạn giải thích...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5 fill-white text-white" />
                                Giải thích sâu từ vựng bằng AI
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="bg-white border border-indigo-100 rounded-2xl p-5 text-xs sm:text-sm text-slate-700 space-y-3 shadow-2xs">
                            <h5 className="font-black text-indigo-700 flex items-center gap-1.5 uppercase tracking-wider text-xs">
                              <Sparkles className="h-4 w-4 fill-indigo-300 text-indigo-500" />
                              Giải thích chi tiết từ Trợ lý AI:
                            </h5>
                            <div className="whitespace-pre-wrap leading-relaxed font-medium text-slate-600">
                              {wordExplanation[word.id]}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action items */}
                      <div className="pt-2 flex justify-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Bạn chắc chắn muốn xóa từ "${word.word}"?`)) {
                              onDeleteWord(word.id);
                            }
                          }}
                          className="px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Xóa từ này
                        </button>
                      </div>

                    </motion.div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
