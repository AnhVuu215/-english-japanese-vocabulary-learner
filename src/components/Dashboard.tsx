import React, { useState } from "react";
import { Deck, Word, LearningStats } from "../types";
import { 
  GraduationCap, 
  Sparkles, 
  Plus, 
  Search, 
  Brain, 
  Flame, 
  CheckCircle, 
  Calendar, 
  Trash2, 
  ChevronRight, 
  BookMarked,
  Award,
  BookOpen
} from "lucide-react";
import { motion } from "motion/react";

interface DashboardProps {
  decks: Deck[];
  words: Word[];
  stats: LearningStats;
  onCreateDeck: (name: string, description: string, language: "english" | "japanese") => void;
  onGenerateAiDeck: (topic: string, language: "english" | "japanese", level: string) => Promise<void>;
  onDeleteDeck: (id: string) => void;
  onSelectDeck: (id: string) => void;
  onStartAllDueSession: () => void;
  isGeneratingDeck: boolean;
}

export default function Dashboard({
  decks,
  words,
  stats,
  onCreateDeck,
  onGenerateAiDeck,
  onDeleteDeck,
  onSelectDeck,
  onStartAllDueSession,
  isGeneratingDeck
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<"decks" | "ai-gen" | "stats">("decks");
  const [langFilter, setLangFilter] = useState<"all" | "english" | "japanese">("all");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Custom manual deck states
  const [newDeckName, setNewDeckName] = useState("");
  const [newDeckDesc, setNewDeckDesc] = useState("");
  const [newDeckLang, setNewDeckLang] = useState<"english" | "japanese">("english");
  const [isCreatingManual, setIsCreatingManual] = useState(false);

  // AI deck generator states
  const [aiTopic, setAiTopic] = useState("");
  const [aiLang, setAiLang] = useState<"english" | "japanese">("english");
  const [aiLevel, setAiLevel] = useState("Beginner");
  const [aiError, setAiError] = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

  // Helper stats calculations
  const dueWords = words.filter(w => w.nextReviewDate <= todayStr);
  const masteredCount = words.filter(w => w.status === "mastered").length;
  const learningCount = words.filter(w => w.status === "learning").length;
  const familiarCount = words.filter(w => w.status === "familiar").length;
  const newCount = words.filter(w => w.status === "new").length;

  const filteredDecks = decks.filter(deck => {
    const matchesLang = langFilter === "all" || deck.language === langFilter;
    const matchesSearch = deck.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          deck.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesLang && matchesSearch;
  });

  const handleCreateManualDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckName.trim()) return;
    onCreateDeck(newDeckName, newDeckDesc, newDeckLang);
    setNewDeckName("");
    setNewDeckDesc("");
    setIsCreatingManual(false);
  };

  const handleGenerateAiDeckSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    setAiError("");
    try {
      await onGenerateAiDeck(aiTopic, aiLang, aiLevel);
      setAiTopic("");
      setActiveTab("decks");
    } catch (err: any) {
      setAiError(err.message || "Không thể tạo bộ từ. Vui lòng kiểm tra lại kết nối mạng hoặc thử lại.");
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* Upper Quick Stats & Hero */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Streak & Active Status */}
        <div id="stat-streak-card" className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">Chuỗi Học Tập</span>
            <div className="flex items-baseline space-x-1.5">
              <span className="text-4xl font-black text-slate-900">{stats.streak}</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ngày Liên Tiếp</span>
            </div>
            <p className="text-xs text-indigo-600 font-black">Học mỗi ngày để tích luỹ kiến thức!</p>
          </div>
          <div className="h-14 w-14 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500">
            <Flame className="h-8 w-8 fill-orange-400" />
          </div>
        </div>

        {/* Due cards card */}
        <div id="stat-due-card" className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">Cần Ôn Tập</span>
            <div className="flex items-baseline space-x-1.5">
              <span className="text-4xl font-black text-slate-900">{dueWords.length}</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Thẻ Từ</span>
            </div>
            {dueWords.length > 0 ? (
              <button 
                onClick={onStartAllDueSession}
                className="text-xs text-indigo-600 hover:text-indigo-700 font-black uppercase tracking-wider flex items-center gap-0.5 cursor-pointer transition-colors"
              >
                Ôn Ngay Bây Giờ <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <p className="text-xs text-emerald-600 font-black uppercase tracking-wider">Đã hoàn thành xuất sắc!</p>
            )}
          </div>
          <div className={`h-14 w-14 rounded-2xl border flex items-center justify-center transition-colors ${dueWords.length > 0 ? 'bg-indigo-50 border-indigo-100 text-indigo-500' : 'bg-emerald-50 border-emerald-100 text-emerald-500'}`}>
            <Brain className="h-8 w-8" />
          </div>
        </div>

        {/* Word count status */}
        <div id="stat-words-card" className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">Tổng Từ Vựng</span>
            <div className="flex items-baseline space-x-1.5">
              <span className="text-4xl font-black text-slate-900">{words.length}</span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Từ Đã Lưu</span>
            </div>
            <p className="text-xs text-slate-500 font-bold">
              Thuộc: <span className="text-emerald-500 font-black">{masteredCount}</span> | Đang học: <span className="text-indigo-500 font-black">{learningCount + familiarCount}</span>
            </p>
          </div>
          <div className="h-14 w-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500">
            <GraduationCap className="h-8 w-8" />
          </div>
        </div>

      </div>

      {/* Spaced Repetition Lobby Quick Action */}
      {dueWords.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-indigo-600 rounded-[32px] p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl shadow-indigo-100"
        >
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-2xl font-black tracking-tight flex items-center justify-center md:justify-start gap-2">
              <Sparkles className="h-6 w-6 text-amber-300 fill-amber-300 animate-spin-slow" />
              Đã đến lịch ôn tập định kỳ!
            </h3>
            <p className="text-indigo-100 text-sm max-w-xl font-medium">
              Bạn có <span className="font-black text-white bg-indigo-500/60 px-2 py-1 rounded-lg text-base">{dueWords.length}</span> từ vựng cần được lặp lại ngắt quãng hôm nay để chuyển vào trí nhớ dài hạn.
            </p>
          </div>
          <button 
            onClick={onStartAllDueSession}
            className="w-full md:w-auto px-8 py-4 bg-white text-indigo-600 font-black uppercase tracking-wider rounded-2xl shadow-lg shadow-indigo-800/20 hover:bg-indigo-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Brain className="h-5 w-5" />
            ÔN TẬP NGAY ({dueWords.length})
          </button>
        </motion.div>
      )}

      {/* Tabs Navigation */}
      <div className="flex bg-white/70 p-1 rounded-full shadow-xs border border-indigo-100/20 max-w-xl">
        <button
          onClick={() => setActiveTab("decks")}
          className={`flex-1 py-3 px-4 font-black text-xs uppercase tracking-wider rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "decks"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <BookMarked className="h-4 w-4" />
          Sổ từ ({decks.length})
        </button>
        <button
          onClick={() => setActiveTab("ai-gen")}
          className={`flex-1 py-3 px-4 font-black text-xs uppercase tracking-wider rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "ai-gen"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Sparkles className="h-4 w-4 text-amber-400 fill-amber-400" />
          Tạo bằng AI
        </button>
        <button
          onClick={() => setActiveTab("stats")}
          className={`flex-1 py-3 px-4 font-black text-xs uppercase tracking-wider rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === "stats"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Award className="h-4 w-4" />
          Lịch ôn tập
        </button>
      </div>

      {/* MAIN TAB CONTENT */}
      {activeTab === "decks" && (
        <div className="space-y-6">
          
          {/* Filters and Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            
            {/* Search and Language Filter */}
            <div className="flex flex-wrap items-center gap-3 flex-1 max-w-2xl">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm kiếm sổ từ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-indigo-100 bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 rounded-full text-sm shadow-2xs"
                />
              </div>
              <div className="flex bg-white p-1 rounded-full border border-indigo-100 shadow-2xs">
                <button
                  onClick={() => setLangFilter("all")}
                  className={`px-4 py-1.5 text-xs font-black uppercase tracking-wider rounded-full transition-colors cursor-pointer ${
                    langFilter === "all" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Tất cả
                </button>
                <button
                  onClick={() => setLangFilter("english")}
                  className={`px-4 py-1.5 text-xs font-black uppercase tracking-wider rounded-full transition-colors cursor-pointer ${
                    langFilter === "english" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Tiếng Anh
                </button>
                <button
                  onClick={() => setLangFilter("japanese")}
                  className={`px-4 py-1.5 text-xs font-black uppercase tracking-wider rounded-full transition-colors cursor-pointer ${
                    langFilter === "japanese" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Tiếng Nhật
                </button>
              </div>
            </div>

            {/* Create manual deck trigger */}
            <button
              onClick={() => setIsCreatingManual(!isCreatingManual)}
              className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Sổ từ mới (Thủ công)
            </button>
          </div>

          {/* Manual creation form container */}
          {isCreatingManual && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="bg-white rounded-[32px] p-8 shadow-md border border-indigo-50 space-y-4 max-w-xl"
            >
              <h4 className="font-black text-slate-800 flex items-center gap-2 text-base uppercase tracking-wider">
                <BookOpen className="h-5 w-5 text-indigo-600" />
                Tạo sổ từ mới thủ công
              </h4>
              <form onSubmit={handleCreateManualDeck} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Tên sổ từ *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ví dụ: Từ vựng Du lịch"
                      value={newDeckName}
                      onChange={(e) => setNewDeckName(e.target.value)}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Ngôn ngữ học *</label>
                    <select
                      value={newDeckLang}
                      onChange={(e) => setNewDeckLang(e.target.value as "english" | "japanese")}
                      className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    >
                      <option value="english">🇺🇸 Tiếng Anh (English)</option>
                      <option value="japanese">🇯🇵 Tiếng Nhật (Japanese)</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-500 uppercase tracking-wider">Mô tả chi tiết</label>
                  <textarea
                    placeholder="Ghi chú về mục đích học của sổ từ này..."
                    value={newDeckDesc}
                    onChange={(e) => setNewDeckDesc(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm h-16 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreatingManual(false)}
                    className="px-4 py-2 border border-slate-200 rounded-full text-xs font-black text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer uppercase tracking-wider"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 transition-colors cursor-pointer uppercase tracking-wider shadow-sm"
                  >
                    Tạo Sổ từ
                  </button>
                </div>
              </form>
            </motion.div>
          )}

          {/* Decks Grid */}
          {filteredDecks.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-[32px] p-8 border border-dashed border-indigo-150 max-w-xl mx-auto space-y-4">
              <BookMarked className="h-12 w-12 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h4 className="font-black text-slate-800 uppercase tracking-wider">Chưa tìm thấy sổ từ nào</h4>
                <p className="text-xs text-slate-400 px-6">Hãy thử thay đổi bộ lọc tìm kiếm hoặc tạo ngay sổ từ mới thủ công hoặc tự động bằng trí tuệ nhân tạo AI!</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDecks.map((deck) => {
                const deckWords = words.filter(w => w.deckId === deck.id);
                const deckDue = deckWords.filter(w => w.nextReviewDate <= todayStr);
                const isJp = deck.language === "japanese";

                return (
                  <motion.div
                    key={deck.id}
                    whileHover={{ y: -6, boxShadow: "0 20px 25px -5px rgba(79, 70, 229, 0.08)" }}
                    className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 flex flex-col justify-between group cursor-pointer relative"
                    onClick={() => onSelectDeck(deck.id)}
                  >
                    <div>
                      {/* Language indicator & Delete */}
                      <div className="flex items-center justify-between mb-4">
                        <span className={`px-3 py-1 rounded-xl text-[10px] font-black tracking-widest uppercase ${
                          isJp ? "bg-rose-50 text-rose-500 border border-rose-100" : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                        }`}>
                          {isJp ? "🇯🇵 JP - TIẾNG NHẬT" : "🇺🇸 EN - TIẾNG ANH"}
                        </span>
                        
                        {deck.isCustom && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Bạn chắc chắn muốn xóa sổ từ "${deck.name}" cùng tất cả từ vựng bên trong?`)) {
                                onDeleteDeck(deck.id);
                              }
                            }}
                            className="text-slate-300 hover:text-rose-500 p-1.5 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Xóa sổ từ"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {/* Info */}
                      <div className="space-y-1.5">
                        <h4 className="text-lg font-black text-slate-800 group-hover:text-indigo-600 transition-colors leading-snug">
                          {deck.name}
                        </h4>
                        <p className="text-xs text-slate-400 font-medium line-clamp-2 min-h-8 leading-relaxed">
                          {deck.description || "Chưa có mô tả chi tiết."}
                        </p>
                      </div>
                    </div>

                    {/* Word counts & play */}
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <div className="text-[11px] text-slate-500 space-y-1">
                        <p className="font-bold text-slate-600">Số từ vựng: <span className="font-black text-indigo-600">{deckWords.length} từ</span></p>
                        {deckDue.length > 0 ? (
                          <p className="text-orange-500 font-black uppercase tracking-wider flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse"></span>
                            Chờ ôn: {deckDue.length}
                          </p>
                        ) : (
                          <p className="text-emerald-500 font-black uppercase tracking-wider flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Đã hoàn thành
                          </p>
                        )}
                      </div>
                      
                      <div className="h-10 w-10 rounded-2xl bg-slate-900 group-hover:bg-indigo-600 text-white flex items-center justify-center transition-all shadow-md group-hover:shadow-indigo-200">
                        <ChevronRight className="h-5 w-5" />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* AI DECK GENERATOR TAB */}
      {activeTab === "ai-gen" && (
        <div className="bg-white rounded-[32px] border border-slate-100 shadow-xl p-8 sm:p-10 max-w-2xl mx-auto space-y-6">
          <div className="text-center max-w-md mx-auto space-y-3">
            <div className="h-14 w-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-sm">
              <Sparkles className="h-7 w-7 fill-indigo-200" />
            </div>
            <h3 className="text-2xl font-black text-slate-800 tracking-tight">Tạo Sổ Từ Thông Minh Bằng AI</h3>
            <p className="text-xs text-slate-400 leading-relaxed uppercase tracking-wider font-bold">Powered by Gemini 3.5</p>
            <p className="text-xs text-slate-500 leading-relaxed">Nhập bất kỳ chủ đề mong muốn bằng tiếng Việt (ví dụ: du lịch, công sở, đồ ăn, phim ảnh). AI sẽ tự động nghiên cứu và biên soạn 10 thẻ từ chuẩn xác kèm câu ví dụ!</p>
          </div>

          <form onSubmit={handleGenerateAiDeckSubmit} className="space-y-5 pt-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-600 uppercase tracking-widest">Chủ đề mong muốn *</label>
              <input
                type="text"
                required
                disabled={isGeneratingDeck}
                placeholder="Ví dụ: Giao tiếp tại sân bay, Lập trình CNTT, Anime đời thường..."
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-600 uppercase tracking-widest">Ngôn ngữ cần học *</label>
                <select
                  disabled={isGeneratingDeck}
                  value={aiLang}
                  onChange={(e) => setAiLang(e.target.value as "english" | "japanese")}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-slate-800 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="english">🇺🇸 Tiếng Anh (English)</option>
                  <option value="japanese">🇯🇵 Tiếng Nhật (Japanese)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-600 uppercase tracking-widest">Trình độ tương ứng *</label>
                <select
                  disabled={isGeneratingDeck}
                  value={aiLevel}
                  onChange={(e) => setAiLevel(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-slate-800 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Beginner">Cơ bản (Beginner / N5 - N4)</option>
                  <option value="Intermediate">Trung cấp (Intermediate / N3)</option>
                  <option value="Advanced">Cao cấp (Advanced / N2 - N1)</option>
                </select>
              </div>
            </div>

            {aiError && (
              <p className="text-xs text-rose-500 font-bold bg-rose-50 p-3.5 rounded-2xl border border-rose-100">{aiError}</p>
            )}

            <button
              type="submit"
              disabled={isGeneratingDeck || !aiTopic.trim()}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-xs font-black uppercase tracking-widest transition-all shadow-md hover:shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isGeneratingDeck ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>AI Đang biên soạn từ vựng (khoảng 10-15s)...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <Sparkles className="h-4 w-4 fill-white" />
                  <span>Kích hoạt AI tạo sổ từ ngay</span>
                </div>
              )}
            </button>
          </form>
        </div>
      )}

      {/* STATS & SRS PROGRESS TAB */}
      {activeTab === "stats" && (
        <div className="space-y-8">
          
          {/* Card status distributions */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            
            <div className="bg-white border border-slate-100 shadow-2xs rounded-3xl p-5 text-center">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">MỚI (NEW)</span>
              <p className="text-3xl font-black text-slate-800 mt-1">{newCount}</p>
              <div className="h-1.5 w-10 bg-slate-200 rounded-full mx-auto mt-3" />
            </div>

            <div className="bg-white border border-indigo-50 shadow-2xs rounded-3xl p-5 text-center">
              <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block">ĐANG HỌC</span>
              <p className="text-3xl font-black text-indigo-600 mt-1">{learningCount}</p>
              <div className="h-1.5 w-10 bg-indigo-500 rounded-full mx-auto mt-3" />
            </div>

            <div className="bg-white border border-violet-50 shadow-2xs rounded-3xl p-5 text-center">
              <span className="text-[10px] font-black text-violet-400 uppercase tracking-widest block font-sans">QUEN THUỘC</span>
              <p className="text-3xl font-black text-violet-600 mt-1">{familiarCount}</p>
              <div className="h-1.5 w-10 bg-violet-500 rounded-full mx-auto mt-3" />
            </div>

            <div className="bg-white border border-emerald-50 shadow-2xs rounded-3xl p-5 text-center">
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">ĐÃ THUỘC</span>
              <p className="text-3xl font-black text-emerald-500 mt-1">{masteredCount}</p>
              <div className="h-1.5 w-10 bg-emerald-500 rounded-full mx-auto mt-3" />
            </div>

          </div>

          {/* Visual Progress Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Master percentage */}
            <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60 flex flex-col justify-between">
              <div>
                <h4 className="font-black text-slate-800 text-sm mb-1 uppercase tracking-wider">Tỷ lệ thành thạo từ vựng</h4>
                <p className="text-xs text-slate-400">Được đo lường qua số lượng từ đạt cấp độ Mastered trong lịch ôn tập định kỳ.</p>
              </div>

              <div className="py-8 flex items-center justify-center gap-8">
                {/* Circular chart */}
                <div className="relative h-28 w-28 flex items-center justify-center">
                  <svg className="absolute inset-0 transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-slate-100"
                      strokeWidth="3.5"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-indigo-600"
                      strokeDasharray={`${words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0}, 100`}
                      strokeWidth="4"
                      strokeLinecap="round"
                      stroke="currentColor"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                  <span className="text-2xl font-black text-slate-800">
                    {words.length > 0 ? Math.round((masteredCount / words.length) * 100) : 0}%
                  </span>
                </div>

                <div className="space-y-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <div className="flex items-center space-x-2">
                    <div className="h-3 w-3 rounded-full bg-indigo-600" />
                    <span>Đã Mastered ({masteredCount} từ)</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="h-3 w-3 rounded-full bg-slate-200" />
                    <span>Chưa thuộc ({words.length - masteredCount} từ)</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#F0F4FF] rounded-2xl p-4 text-center text-xs text-indigo-700 font-bold">
                Lặp lại đúng thời gian Spaced Repetition đề xuất sẽ giúp chuyển từ "Đang học" sang "Đã thuộc" nhanh hơn 80%!
              </div>
            </div>

            {/* Daily stats history list */}
            <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60 flex flex-col justify-between">
              <div>
                <h4 className="font-black text-slate-800 text-sm mb-1 uppercase tracking-wider">Lịch sử ôn tập gần đây</h4>
                <p className="text-xs text-slate-400">Ghi nhận số lượng thẻ từ đã được kích hoạt và trả lời chuẩn xác.</p>
              </div>

              {stats.history.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 space-y-2">
                  <Calendar className="h-8 w-8 mx-auto text-slate-300" />
                  <p>Chưa ghi nhận phiên ôn tập nào. Hãy bắt đầu học thẻ ngay nhé!</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto pr-1 my-3">
                  {stats.history.slice(-5).reverse().map((day, i) => (
                    <div key={i} className="py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                      <div className="text-slate-600 flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {day.date}
                      </div>
                      <div className="flex items-center space-x-4 text-slate-500 font-mono">
                        <span>Đã ôn: <strong className="text-slate-800">{day.reviewsCount}</strong></span>
                        <span className="text-emerald-500 font-black">Đúng: {day.correctCount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-emerald-50 rounded-2xl p-4 text-center text-xs text-emerald-700 font-bold">
                Tổng số lượt đánh giá ôn tập: <strong>{stats.totalReviewsCount} lượt</strong>
              </div>
            </div>

          </div>

          {/* Spaced Repetition Calendar Grid */}
          <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100/60">
            <h4 className="font-black text-slate-800 text-sm mb-1 uppercase tracking-wider">Phân bổ ôn tập tiếp theo</h4>
            <p className="text-xs text-slate-400 mb-5">Hệ thống Spaced Repetition phân phối thông minh dựa trên đánh giá của bạn.</p>
            
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {[0, 1, 2, 3, 4].map((offset) => {
                const targetDate = new Date();
                targetDate.setDate(targetDate.getDate() + offset);
                const targetDateStr = targetDate.toISOString().split("T")[0];
                const dueWordsOnDay = words.filter(w => w.nextReviewDate === targetDateStr);
                
                return (
                  <div key={offset} className={`p-5 rounded-[24px] border text-center space-y-2 transition-all ${offset === 0 ? 'bg-indigo-50/50 border-indigo-100' : 'bg-slate-50/50 border-slate-100'}`}>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      {offset === 0 ? 'Hôm nay' : offset === 1 ? 'Ngày mai' : `+${offset} ngày`}
                    </p>
                    <p className="text-xs font-bold text-slate-500">
                      {targetDate.toLocaleDateString('vi-VN', { month: 'numeric', day: 'numeric' })}
                    </p>
                    <p className={`text-2xl font-black ${dueWordsOnDay.length > 0 ? 'text-indigo-600' : 'text-slate-400'}`}>
                      {dueWordsOnDay.length} từ
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
