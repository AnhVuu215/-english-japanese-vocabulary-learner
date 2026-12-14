import { useI18n } from "../i18n";
import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Deck, Word } from "../types";

interface FlashcardsProps {
  decks: Deck[];
  words: Word[];
  onCreateDeck: () => void;
  onSelectDeck: (deckId: string) => void;
  onStartStudy: (deckId: string) => void;
}

export default function Flashcards({ decks, words, onCreateDeck, onSelectDeck, onStartStudy }: FlashcardsProps) {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState<"all" | "english" | "japanese">("all");
  const tabs = [
    { id: "all" as const, label: t("flashcards.all") },
    { id: "english" as const, label: t("flashcards.english") },
    { id: "japanese" as const, label: t("flashcards.japanese") },
  ];
  const visibleDecks = activeTab === "all" ? decks : decks.filter(d => d.language === activeTab);

  const renderDeckCard = (deck: Deck) => {
    const deckWords = words.filter(w => w.deckId === deck.id);
    const mastered = deckWords.filter(w => w.status === "mastered").length;
    const total = deckWords.length;
    const percent = total === 0 ? 0 : Math.round((mastered / total) * 100);

    const colors = [
      { bg: "bg-blue-100/50", badge: "bg-blue-600 text-white", progress: "bg-emerald-600" },
      { bg: "bg-emerald-50", badge: "bg-emerald-700 text-white", progress: "bg-emerald-700" },
      { bg: "bg-orange-50/60", badge: "bg-orange-800 text-white", progress: "bg-emerald-600" },
    ];
    const theme = colors[deck.name.length % colors.length];

    return (
      <div 
        key={deck.id}
        onClick={() => onSelectDeck(deck.id)}
        className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden cursor-pointer hover:shadow-md transition-all flex flex-col group h-[260px]"
      >
        <div className={`h-24 w-full ${theme.bg} p-5 flex flex-col items-start justify-start`}>
          <span className={`px-2.5 py-1 text-[10px] font-black rounded ${theme.badge} uppercase tracking-wider`}>
            {deck.language === "english" ? "EN" : "JP"}
          </span>
        </div>
        <div className="p-6 flex-1 flex flex-col bg-white -mt-4 rounded-t-xl z-10 border-t border-slate-50">
          <h3 className="text-lg font-black text-slate-900 mb-1 leading-tight line-clamp-1">{deck.name}</h3>
          <p className="text-xs text-slate-500 font-medium leading-relaxed mb-4 line-clamp-2">
            {deck.description || t("flashcards.noDescription")}
          </p>
          <div className="mt-auto">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                {t("flashcards.words", { count: total })}
              </span>
              <span className="text-[11px] font-black text-emerald-600">{t("flashcards.mastered", { percent })}</span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
              <div className={`${theme.progress} h-full rounded-full transition-all`} style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 max-w-[1200px] mx-auto">
      
      {/* Tabs */}
      <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-colors ${
              activeTab === tab.id ? "bg-indigo-600 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        
        <div 
          onClick={onCreateDeck}
          className="border-2 border-dashed border-slate-200 hover:border-indigo-300 rounded-2xl flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 transition-all cursor-pointer min-h-[260px] bg-transparent"
        >
          <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-4">
            <Plus className="w-6 h-6 text-slate-400" />
          </div>
          <span className="text-sm font-bold">{t("flashcards.createNew")}</span>
        </div>

        {visibleDecks.map(renderDeckCard)}
        {visibleDecks.length === 0 && activeTab !== "all" && (
          <p className="col-span-full text-sm font-medium text-slate-400">{t("flashcards.emptyFilter")}</p>
        )}
      </div>

    </div>
  );
}
