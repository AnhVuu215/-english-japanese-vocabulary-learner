import React from "react";
import { LayoutDashboard, Library, BookOpen, TrendingUp, Settings as SettingsIcon, X, Sparkles, Layers, Calendar } from "lucide-react";

import { UserSettings } from "../types";
import { useTranslation, Language } from "../translations";

interface SidebarProps {
  activeView: string;
  setActiveView: (view: any) => void;
  onStartSession: () => void;
  settings?: UserSettings;
  onClose?: () => void;
}

export default function Sidebar({ activeView, setActiveView, onStartSession, settings, onClose }: SidebarProps) {
  const { t } = useTranslation((settings?.uiLanguage || 'vi') as Language);

  const navItems = [
    { id: "dashboard", label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: "planner", label: t('nav.planner'), icon: Calendar },
    { id: "library", label: t('nav.library'), icon: Library },
    { id: "flashcards", label: t('nav.flashcards'), icon: Layers },
    { id: "settings", label: t('nav.settings'), icon: SettingsIcon },
  ];

  return (
    <aside className="w-64 bg-slate-50/50 border-r border-slate-200 flex flex-col h-screen fixed left-0 top-0 pt-20 z-40 transition-transform bg-white dark:bg-[#191c1e] dark:border-slate-800">
      <div className="px-6 py-6 border-b border-slate-200/50 dark:border-slate-800/50 flex justify-between items-start">
        <div>
          <h2 className="text-lg font-black text-indigo-700 dark:text-indigo-400">{t('nav.studySessions')}</h2>
          <p className="text-xs text-slate-500 font-medium mt-1">{t('nav.dailyGoal').replace('{count}', (settings?.dailyGoal || 30).toString())}</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-4 py-6 space-y-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id)}
            className={`w-full flex items-center space-x-3 px-4 py-3.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeView === item.id || (activeView === "study-session" && item.id === "planner") || (activeView === "deck-view" && item.id === "flashcards")
                ? "bg-indigo-600 text-white shadow-md"
                : "text-slate-500 hover:bg-slate-100/80 hover:text-indigo-600"
            }`}
          >
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-6">
        <button
          onClick={onStartSession}
          className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer"
        >
          {t('nav.startSession')}
        </button>
      </div>
    </aside>
  );
}
