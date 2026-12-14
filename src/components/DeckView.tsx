import { useI18n } from "../i18n";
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
  Info,
  Star,
  Edit2,
  Save,
  X,
  Download,
  Upload,
  Filter,
  ArrowUpDown,
  LayoutList,
  TableProperties,
  Loader2
} from "lucide-react";
import { useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { startOfDay } from "../../shared/date";

interface DeckViewProps {
  deck: Deck;
  words: Word[];
  onBack: () => void;
  onAddWord: (wordData: Omit<Word, "id" | "deckId" | "createdAt" | "interval" | "easeFactor" | "repetitions" | "nextReviewDate" | "status" | "language">) => void;
  onUpdateWord: (wordId: string, updatedData: Partial<Word>) => void;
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
  onUpdateWord,
  onDeleteWord,
  onStartStudySession,
  onGenerateMoreAiWords,
  isGeneratingMore
}: DeckViewProps) {
  const { t, locale } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "favorites" | "due">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "mastery">("newest");
  const [expandedWordId, setExpandedWordId] = useState<string | null>(null);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editWordForm, setEditWordForm] = useState<Partial<Word>>({});
  const [viewMode, setViewMode] = useState<"list" | "table">("table"); // Default to new table view
  const [isGeneratingSynonyms, setIsGeneratingSynonyms] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Manual word form states
  const [isAddingManual, setIsAddingManual] = useState(false);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [manualWord, setManualWord] = useState("");
  const [manualPron, setManualPron] = useState("");
  const [manualDef, setManualDef] = useState("");
  const [manualPos, setManualPos] = useState("");
  const [manualExample, setManualExample] = useState("");
  const [manualExampleTrans, setManualExampleTrans] = useState("");
  const [manualImageUrl, setManualImageUrl] = useState("");

  // AI generation states specific to this deck
  const [isAddingAi, setIsAddingAi] = useState(false);
  const [aiSubtopic, setAiSubtopic] = useState("");
  const [aiError, setAiError] = useState("");

  // Detailed AI explanation states
  const [explainingWordId, setExplainingWordId] = useState<string | null>(null);
  const [wordExplanation, setWordExplanation] = useState<{ [id: string]: string }>({});

  // Same rule as the server: a word is due once its review time has passed (new words are not "due").
  const now = Date.now();
  const isDue = (w: Word) => w.status !== "new" && new Date(w.nextReviewDate).getTime() <= now;
  const daysUntil = (w: Word) => Math.ceil((startOfDay(new Date(w.nextReviewDate)).getTime() - startOfDay().getTime()) / 86400000);

  // Specific deck calculations
  const deckWords = words.filter(w => w.deckId === deck.id);
  const dueWords = deckWords.filter(isDue);
  const masteredWords = deckWords.filter(w => w.status === "mastered");

  let filteredWords = deckWords.filter(w => 
    w.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.definition.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  if (filterType === "favorites") filteredWords = filteredWords.filter(w => w.isFavorite);
  if (filterType === "due") filteredWords = filteredWords.filter(isDue);
  
  filteredWords.sort((a, b) => {
    if (sortBy === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sortBy === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (sortBy === "mastery") {
      const order = { "mastered": 4, "familiar": 3, "learning": 2, "new": 1 };
      return order[b.status] - order[a.status];
    }
    return 0;
  });

  const handleAddManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualWord.trim() || !manualDef.trim()) return;
    
    onAddWord({
      word: manualWord,
      pronunciation: manualPron,
      definition: manualDef,
      partOfSpeech: manualPos || "Từ vựng",
      sampleSentence: manualExample,
      sampleSentenceTranslation: manualExampleTrans,
      imageUrl: manualImageUrl
    });

    // Reset manual form
    setManualWord("");
    setManualPron("");
    setManualDef("");
    setManualPos("");
    setManualExample("");
    setManualExampleTrans("");
    setManualImageUrl("");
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
      setAiError(err.message || t("deck.aiGenerateFailed"));
    }
  };

  const handleDictionaryLookup = async () => {
    if (!manualWord.trim()) return;
    setIsLookingUp(true);
    try {
      const res = await fetch(`/api/dictionary/lookup?word=${encodeURIComponent(manualWord)}&language=${deck.language}`);
      if (!res.ok) throw new Error(t("deck.notFound"));
      const data = await res.json();
      
      if (data.pronunciation) setManualPron(data.pronunciation);
      if (data.definition) setManualDef(data.definition);
      if (data.partOfSpeech) setManualPos(data.partOfSpeech);
      if (data.example) setManualExample(data.example);
      
    } catch (error) {
      alert(t("deck.noDictResult"));
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSpeak = (text: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = deck.language === "japanese" ? "ja-JP" : "en-US";
      window.speechSynthesis.speak(utterance);
    } else {
      alert(t("deck.noTts"));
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
        [wordObj.id]: t("deck.explainFailed")
      }));
    } finally {
      setExplainingWordId(null);
    }
  };

  const handleGenerateSynonyms = async (wordObj: Word) => {
    setIsGeneratingSynonyms(wordObj.id);
    try {
      const res = await fetch("/api/ai/synonyms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: wordObj.word, language: deck.language })
      });
      if (res.ok) {
        const data = await res.json();
        onUpdateWord(wordObj.id, { 
          synonyms: data.synonyms, 
          antonyms: data.antonyms 
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsGeneratingSynonyms(null);
    }
  };

  const handleSaveEdit = (wordId: string) => {
    onUpdateWord(wordId, editWordForm);
    setEditingWordId(null);
  };

  const handleExportCSV = () => {
    const headers = ["Từ vựng", "Phiên âm", "Từ loại", "Nghĩa tiếng Việt", "Câu ví dụ", "Dịch ví dụ"];
    const csvRows = [headers.join(",")];
    
    deckWords.forEach(w => {
      const row = [
        `"${w.word.replace(/"/g, '""')}"`,
        `"${(w.pronunciation || '').replace(/"/g, '""')}"`,
        `"${(w.partOfSpeech || '').replace(/"/g, '""')}"`,
        `"${w.definition.replace(/"/g, '""')}"`,
        `"${(w.sampleSentence || '').replace(/"/g, '""')}"`,
        `"${(w.sampleSentenceTranslation || '').replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(","));
    });
    
    const csvString = csvRows.join("\n");
    const blob = new Blob(["\uFEFF" + csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `KotobaFlow_${deck.name}.csv`;
    link.click();
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim().length > 0);
      
      for (let i = 1; i < lines.length; i++) {
        const rowStr = lines[i];
        let cells = [];
        let inQuotes = false;
        let currCell = '';
        for (let c = 0; c < rowStr.length; c++) {
           if (rowStr[c] === '"' && rowStr[c+1] === '"') { currCell += '"'; c++; }
           else if (rowStr[c] === '"') { inQuotes = !inQuotes; }
           else if (rowStr[c] === ',' && !inQuotes) { cells.push(currCell); currCell = ''; }
           else { currCell += rowStr[c]; }
        }
        cells.push(currCell);
        
        if (cells[0] && cells[3]) {
          onAddWord({
            word: cells[0].trim(),
            pronunciation: cells[1]?.trim() || "",
            partOfSpeech: cells[2]?.trim() || "Từ vựng",
            definition: cells[3].trim(),
            sampleSentence: cells[4]?.trim() || "",
            sampleSentenceTranslation: cells[5]?.trim() || ""
          });
        }
      }
      if (fileInputRef.current) fileInputRef.current.value = "";
      alert(t("deck.csvImported"));
    };
    reader.readAsText(file);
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
          {t("deck.back")}
        </button>

        {deckWords.length > 0 && (
          <button
            onClick={onStartStudySession}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest rounded-full text-xs shadow-md hover:shadow-indigo-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-white text-white" />
            {t("deck.study", { count: deckWords.length })}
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
              {deck.language === "japanese" ? t("deck.langJapanese") : t("deck.langEnglish")}
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{t("deck.createdOn", { date: new Date(deck.createdAt).toLocaleDateString(locale) })}</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-tight">{deck.name}</h2>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">{deck.description || t("deck.noDescription")}</p>
        </div>

        {/* Quick info badges */}
        <div className="grid grid-cols-3 gap-4 w-full lg:w-auto">
          <div className="bg-slate-50/70 border border-slate-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">{t("deck.statWords")}</span>
            <span className="text-xl font-black text-slate-800">{deckWords.length}</span>
          </div>
          <div className="bg-orange-50/50 border border-orange-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-orange-500 uppercase tracking-wider block mb-1">{t("deck.statDue")}</span>
            <span className="text-xl font-black text-orange-600">{dueWords.length}</span>
          </div>
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-[20px] p-4 text-center min-w-[100px]">
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-wider block mb-1">{t("deck.statMastered")}</span>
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
          {t("deck.addManual")}
        </button>

        {/* AI Features Temporarily Disabled */}
        {/* <button
          onClick={() => {
            setIsAddingAi(!isAddingAi);
            setIsAddingManual(false);
          }}
          className={`px-5 py-2.5 border rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            isAddingAi ? "bg-indigo-600 border-indigo-600 text-white shadow-xs" : "bg-white border-indigo-100/60 text-indigo-600 hover:bg-indigo-50"
          }`}
        >
          <Sparkles className="h-4 w-4 text-amber-500 fill-amber-300" />
          {t("deck.addAi")}
        </button> */}

        <div className="flex-1"></div>
        <input 
          type="file" 
          accept=".csv" 
          ref={fileInputRef} 
          onChange={handleImportCSV} 
          className="hidden" 
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-600 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
          title={t("deck.importCsvTitle")}
        >
          <Upload className="h-4 w-4" /> {t("deck.importCsv")}
        </button>
        <button
          onClick={handleExportCSV}
          className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-600 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
          title={t("deck.exportCsvTitle")}
        >
          <Download className="h-4 w-4" /> {t("deck.exportCsv")}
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
            <BookOpen className="h-4.5 w-4.5 text-indigo-600" /> {t("deck.manualTitle")}
          </h3>
          <form onSubmit={handleAddManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1 relative">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldWord")}</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder={deck.language === "japanese" ? t("deck.wordPlaceholderJa") : t("deck.wordPlaceholderEn")}
                    value={manualWord}
                    onChange={(e) => setManualWord(e.target.value)}
                    className="flex-1 px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={handleDictionaryLookup}
                    disabled={isLookingUp || !manualWord.trim()}
                    className="px-3 py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-xl transition-colors disabled:opacity-50"
                    title={t("deck.lookupTitle")}
                  >
                    {isLookingUp ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldPronunciation")}</label>
                <input
                  type="text"
                  placeholder={deck.language === "japanese" ? t("deck.pronPlaceholderJa") : t("deck.pronPlaceholderEn")}
                  value={manualPron}
                  onChange={(e) => setManualPron(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldPos")}</label>
                <input
                  type="text"
                  placeholder={t("deck.posPlaceholder")}
                  value={manualPos}
                  onChange={(e) => setManualPos(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldMeaning")}</label>
              <input
                type="text"
                required
                placeholder={t("deck.meaningPlaceholder")}
                value={manualDef}
                onChange={(e) => setManualDef(e.target.value)}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldExample")}</label>
                <input
                  type="text"
                  placeholder={t("deck.examplePlaceholder")}
                  value={manualExample}
                  onChange={(e) => setManualExample(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldExampleTrans")}</label>
                <input
                  type="text"
                  placeholder={t("deck.exampleTransPlaceholder")}
                  value={manualExampleTrans}
                  onChange={(e) => setManualExampleTrans(e.target.value)}
                  className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldImage")}</label>
              <input
                type="text"
                placeholder="https://example.com/image.jpg"
                value={manualImageUrl}
                onChange={(e) => setManualImageUrl(e.target.value)}
                className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingManual(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-black text-slate-500 hover:bg-slate-100 cursor-pointer uppercase tracking-wider"
              >
                {t("deck.cancel")}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 transition-colors cursor-pointer uppercase tracking-wider shadow-xs"
              >
                {t("deck.addToDeck")}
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
            {t("deck.aiTitle")}
          </h3>
          <p className="text-xs text-slate-400 font-medium mb-4">
            {t("deck.aiDesc")}
          </p>
          <form onSubmit={handleAiGenerateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.aiSubtopic")}</label>
              <input
                type="text"
                required
                disabled={isGeneratingMore}
                placeholder={t("deck.aiSubtopicPlaceholder")}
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
                {t("deck.cancel")}
              </button>
              <button
                type="submit"
                disabled={isGeneratingMore || !aiSubtopic.trim()}
                className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50 uppercase tracking-wider shadow-xs"
              >
                {isGeneratingMore ? (
                  <>
                    <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    {t("deck.aiWorking")}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 fill-white text-white" />
                    {t("deck.aiSubmit")}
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
            {t("deck.listTitle", { count: deckWords.length })}
          </h3>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={t("deck.search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-indigo-100 bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 rounded-full text-xs shadow-2xs"
              />
            </div>
            
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-full p-1 shadow-2xs">
              <div className="flex items-center text-slate-500 pl-2">
                <Filter className="h-3.5 w-3.5" />
              </div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-slate-700 py-1.5 pr-6 outline-hidden cursor-pointer"
              >
                <option value="all">{t("deck.filterAll")}</option>
                <option value="favorites">{t("deck.filterFavorites")}</option>
                <option value="due">{t("deck.filterDue")}</option>
              </select>
            </div>

            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-full p-1 shadow-2xs">
              <div className="flex items-center text-slate-500 pl-2">
                <ArrowUpDown className="h-3.5 w-3.5" />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-slate-700 py-1.5 pr-6 outline-hidden cursor-pointer"
              >
                <option value="newest">{t("deck.sortNewest")}</option>
                <option value="oldest">{t("deck.sortOldest")}</option>
                <option value="mastery">{t("deck.sortMastery")}</option>
              </select>
            </div>

            {/* View Toggle */}
            <div className="flex bg-slate-100 p-1 rounded-lg ml-2 shadow-inner">
              <button
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md transition-all ${viewMode === "list" ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"}`}
                title={t("deck.viewList")}
              >
                <LayoutList className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`p-1.5 rounded-md transition-all ${viewMode === "table" ? "bg-white shadow-sm text-indigo-600" : "text-slate-400 hover:text-slate-600"}`}
                title={t("deck.viewTable")}
              >
                <TableProperties className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>

        {/* Word Grid / List / Table */}
        {filteredWords.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-[32px] border border-dashed border-indigo-150 max-w-xl mx-auto space-y-4">
            <HelpCircle className="h-12 w-12 text-slate-300 mx-auto" />
            <div className="space-y-1">
              <h4 className="font-black text-slate-800 uppercase tracking-wider">{t("deck.emptyTitle")}</h4>
              <p className="text-xs text-slate-400 px-6">{t("deck.emptyDesc")}</p>
            </div>
          </div>
        ) : viewMode === "table" ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-1/5">{t("deck.colWord")}</th>
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-[10%]">{t("deck.colType")}</th>
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-1/4">{t("deck.colDefinition")}</th>
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-1/5">{t("deck.colSynAnt")}</th>
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-[10%]">{t("deck.colStatus")}</th>
                  <th className="px-4 py-3 text-xs font-black text-slate-500 uppercase tracking-wider w-[10%]">{t("deck.colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredWords.map((word) => (
                  <tr key={word.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleSpeak(word.word)} className="p-1.5 rounded-full bg-slate-100 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors shrink-0">
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <div>
                          <p lang={deck.language === "japanese" ? "ja" : "en"} className="font-bold text-slate-900 text-sm">
                            {word.word}
                            {word.level && <span className="ml-2 align-middle text-[9px] font-black tracking-wider text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">{word.level}</span>}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">{word.pronunciation || "N/A"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-[10px] font-bold">{word.partOfSpeech || "N/A"}</span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-xs font-medium text-slate-700 line-clamp-2" title={word.definition}>{word.definition}</p>
                    </td>
                    <td className="px-4 py-4">
                      {word.synonyms?.length || word.antonyms?.length ? (
                        <div className="text-[10px] space-y-1">
                          {word.synonyms?.length! > 0 && <p><span className="text-emerald-600 font-bold">{t("deck.syn")}</span> <span className="text-slate-600">{word.synonyms?.join(", ")}</span></p>}
                          {word.antonyms?.length! > 0 && <p><span className="text-rose-600 font-bold">{t("deck.ant")}</span> <span className="text-slate-600">{word.antonyms?.join(", ")}</span></p>}
                        </div>
                      ) : null}
                      {/* AI Synonyms Generation Temporarily Disabled */}
                      {/* : (
                        <button 
                          onClick={() => handleGenerateSynonyms(word)}
                          disabled={isGeneratingSynonyms === word.id}
                          className="text-[10px] flex items-center gap-1 font-bold text-indigo-500 bg-indigo-50 px-2 py-1 rounded hover:bg-indigo-100 transition-colors"
                        >
                          {isGeneratingSynonyms === word.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                          {t("deck.aiSynonyms")}
                        </button>
                      )} */}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${
                        word.status === 'mastered' ? 'bg-emerald-100 text-emerald-700' :
                        word.status === 'familiar' ? 'bg-indigo-100 text-indigo-700' :
                        word.status === 'learning' ? 'bg-orange-100 text-orange-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {t(`progress.status_${word.status}`)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => { if (confirm(t("deck.confirmDelete", { word: word.word }))) onDeleteWord(word.id); }} className="p-1.5 rounded bg-rose-50 text-rose-500 hover:bg-rose-100 transition-colors" title={t("deck.delete")}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredWords.map((word) => {
              const isExpanded = expandedWordId === word.id;
              const hasExplanation = !!wordExplanation[word.id];
              const isEditing = editingWordId === word.id;

              if (isEditing) {
                return (
                  <div key={word.id} className="bg-white rounded-3xl border border-indigo-200 shadow-md p-6 space-y-4">
                    <h4 className="font-black text-indigo-600 flex items-center gap-2 uppercase tracking-wider text-sm mb-4">
                      <Edit2 className="h-4.5 w-4.5" /> {t("deck.editTitle")}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editWord")}</label>
                        <input
                          type="text"
                          value={editWordForm.word || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, word: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editMeaning")}</label>
                        <input
                          type="text"
                          value={editWordForm.definition || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, definition: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editPronunciation")}</label>
                        <input
                          type="text"
                          value={editWordForm.pronunciation || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, pronunciation: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.fieldPos")}</label>
                        <input
                          type="text"
                          value={editWordForm.partOfSpeech || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, partOfSpeech: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editExample")}</label>
                        <input
                          type="text"
                          value={editWordForm.sampleSentence || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, sampleSentence: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editExampleTrans")}</label>
                        <input
                          type="text"
                          value={editWordForm.sampleSentenceTranslation || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, sampleSentenceTranslation: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("deck.editImage")}</label>
                        <input
                          type="text"
                          value={editWordForm.imageUrl || ""}
                          onChange={(e) => setEditWordForm({...editWordForm, imageUrl: e.target.value})}
                          className="w-full px-4 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 mt-4">
                      <button
                        onClick={() => setEditingWordId(null)}
                        className="px-4 py-2 border border-slate-200 rounded-full text-xs font-black text-slate-500 hover:bg-slate-100 uppercase tracking-wider"
                      >
                        <X className="h-4 w-4 inline mr-1" /> {t("deck.cancel")}
                      </button>
                      <button
                        onClick={() => handleSaveEdit(word.id)}
                        className="px-5 py-2 bg-indigo-600 text-white rounded-full text-xs font-black hover:bg-indigo-700 uppercase tracking-wider"
                      >
                        <Save className="h-4 w-4 inline mr-1" /> {t("deck.saveChanges")}
                      </button>
                    </div>
                  </div>
                );
              }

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
                      <div className="flex gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSpeak(word.word);
                          }}
                          className="p-2.5 bg-slate-50 hover:bg-indigo-50 text-slate-500 hover:text-indigo-600 rounded-xl transition-all cursor-pointer shadow-2xs"
                          title={t("deck.listen")}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateWord(word.id, { isFavorite: !word.isFavorite });
                          }}
                          className={`p-2.5 rounded-xl transition-all cursor-pointer shadow-2xs ${word.isFavorite ? 'bg-rose-50 text-rose-500 hover:bg-rose-100' : 'bg-slate-50 text-slate-400 hover:text-rose-400 hover:bg-slate-100'}`}
                          title={t("deck.favorite")}
                        >
                          <Star className={`h-4 w-4 ${word.isFavorite ? 'fill-rose-500' : ''}`} />
                        </button>
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-baseline space-x-2">
                          <h4 lang={deck.language === "japanese" ? "ja" : "en"} className="font-black text-slate-800 text-base">{word.word}</h4>
                          {word.level && (
                            <span className="text-[9px] font-black tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">{word.level}</span>
                          )}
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
                        {t(`progress.status_${word.status}`)}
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
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">{t("deck.meaningLabel")}</span>
                          <p className="font-black text-slate-700">{word.definition}</p>
                        </div>

                        <div className="space-y-1 bg-white p-4 rounded-2xl border border-slate-100">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">{t("deck.nextReview")}</span>
                          <p className="font-bold text-slate-600">
                            {word.status === "new" ? (
                              <span className="text-slate-500 font-black">{t("deck.newNotStudied")}</span>
                            ) : isDue(word) ? (
                              <span className="text-indigo-600 font-black">{t("deck.dueToday")}</span>
                            ) : (
                              t("deck.reviewIn", { days: daysUntil(word), date: new Date(word.nextReviewDate).toLocaleDateString(locale) })
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Sample Sentence */}
                      {word.sampleSentence && (
                        <div className="space-y-1.5 bg-white p-5 rounded-2xl border border-slate-100">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">{t("deck.exampleLabel")}</span>
                          <blockquote className="border-l-2 border-indigo-500 pl-3.5 font-bold text-slate-800 text-sm italic leading-relaxed">
                            "{word.sampleSentence}"
                          </blockquote>
                          <p className="text-xs text-slate-500 font-medium pl-3.5 mt-1">{word.sampleSentenceTranslation}</p>
                        </div>
                      )}

                      {/* AI Explain Block (Temporarily Disabled) */}
                      {/* <div className="space-y-2">
                        {!hasExplanation ? (
                          <button
                            onClick={() => handleExplainWord(word)}
                            disabled={explainingWordId === word.id}
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-xs font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                          >
                            {explainingWordId === word.id ? (
                              <>
                                <div className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                {t("deck.explaining")}
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5 fill-white text-white" />
                                {t("deck.explainCta")}
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="bg-white border border-indigo-100 rounded-2xl p-5 text-xs sm:text-sm text-slate-700 space-y-3 shadow-2xs">
                            <h5 className="font-black text-indigo-700 flex items-center gap-1.5 uppercase tracking-wider text-xs">
                              <Sparkles className="h-4 w-4 fill-indigo-300 text-indigo-500" />
                              {t("deck.explainTitle")}
                            </h5>
                            <div className="whitespace-pre-wrap leading-relaxed font-medium text-slate-600">
                              {wordExplanation[word.id]}
                            </div>
                          </div>
                        )}
                      </div> */}

                      {/* Action items */}
                      <div className="pt-2 flex justify-end gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditWordForm(word);
                            setEditingWordId(word.id);
                          }}
                          className="px-4 py-2 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          {t("deck.edit")}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(t("deck.confirmDelete", { word: word.word }))) {
                              onDeleteWord(word.id);
                            }
                          }}
                          className="px-4 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t("deck.deleteWord")}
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
