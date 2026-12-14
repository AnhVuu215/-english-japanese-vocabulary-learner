import { useI18n } from "../i18n";
import React, { useState } from "react";
import { Plus, X } from "lucide-react";

interface CreateDeckProps {
  onCreateDeck: (name: string, description: string, language: "english" | "japanese", cards?: any[]) => Promise<void>;
  onCancel: () => void;
}

export default function CreateDeck({ onCreateDeck, onCancel }: CreateDeckProps) {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [language, setLanguage] = useState<"english" | "japanese">("english");
  
  const [cards, setCards] = useState([{ id: 1, term: "", definition: "" }]);

  const handleCardChange = (id: number, field: "term" | "definition", value: string) => {
    setCards(cards.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const addCard = () => {
    setCards([...cards, { id: Date.now(), term: "", definition: "" }]);
  };

  const removeCard = (id: number) => {
    if (cards.length > 1) {
      setCards(cards.filter(c => c.id !== id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateDeck(name, description, language, cards);
    onCancel();
  };

  const filledCards = cards.filter(c => c.term.trim() && c.definition.trim()).length;
  const completion = Math.round(((name.trim() ? 1 : 0) + filledCards) / (1 + cards.length) * 100);

  return (
    <div className="max-w-3xl space-y-8 animate-in fade-in duration-500 pb-20 mt-4">
      
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">{t("createDeck.title")}</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">{t("createDeck.subtitle")}</p>
        </div>
        <div className="text-right">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">{t("createDeck.completion")}</span>
          <span className="text-xl font-black text-indigo-600">{completion}%</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        
        {/* Main Details Card */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">{t("createDeck.name")}</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t("createDeck.namePlaceholder")}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 font-medium"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700">{t("createDeck.language")}</label>
              <div className="relative">
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value as "english" | "japanese")}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none appearance-none font-medium text-slate-900"
                >
                  <option value="english">{t("createDeck.english")}</option>
                  <option value="japanese">{t("createDeck.japanese")}</option>
                </select>
                <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none">
                  <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">{t("createDeck.description")}</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder={t("createDeck.descriptionPlaceholder")}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-h-[100px] resize-none font-medium text-slate-900"
            />
          </div>
        </div>

        {/* Flashcards List */}
        <div className="space-y-4">
          <h2 className="text-lg font-black text-slate-900">{t("createDeck.cards")}</h2>
          
          {cards.map((card, index) => (
            <div key={card.id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 relative">
              {cards.length > 1 && (
                <button type="button" onClick={() => removeCard(card.id)} className="absolute top-4 right-4 text-slate-300 hover:text-rose-500 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500">{t("createDeck.term")}</label>
                  <input
                    type="text"
                    value={card.term}
                    onChange={e => handleCardChange(card.id, "term", e.target.value)}
                    placeholder={t("createDeck.termPlaceholder")}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none font-medium"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-500">{t("createDeck.definition")}</label>
                  <input
                    type="text"
                    value={card.definition}
                    onChange={e => handleCardChange(card.id, "definition", e.target.value)}
                    placeholder={t("createDeck.definitionPlaceholder")}
                    className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none font-medium"
                  />
                </div>
              </div>
            </div>
          ))}

          <button type="button" onClick={addCard} className="w-full py-4 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 font-bold hover:border-indigo-300 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2">
            <Plus className="w-4 h-4" /> {t("createDeck.addCard")}
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between items-center pt-6">
          <button type="button" onClick={onCancel} className="px-6 py-3 rounded-xl border border-dashed border-slate-300 text-slate-500 font-bold hover:bg-slate-50 transition-colors">
            {t("createDeck.cancel")}
          </button>
          <button type="submit" className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black shadow-md transition-all">
            {t("createDeck.create")}
          </button>
        </div>

      </form>
    </div>
  );
}
