import React, { useState, useEffect } from "react";
import { Bell, Settings, Search, Menu } from "lucide-react";

import { UserSettings } from "../types";
import { useTranslation, Language } from "../translations";

interface HeaderProps {
  activeView: string;
  setActiveView: (view: any) => void;
  studyProgress?: { current: number; total: number };
  settings?: UserSettings;
  onToggleSidebar?: () => void;
}

export default function Header({ activeView, setActiveView, studyProgress, settings, onToggleSidebar }: HeaderProps) {
  const [hasUnread, setHasUnread] = useState(false);
  const { t } = useTranslation((settings?.uiLanguage || 'vi') as Language);

  useEffect(() => {
    const fetchUnreadStatus = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (res.ok) {
          const data = await res.json();
          setHasUnread(data.some((n: any) => !n.isRead));
        }
      } catch (err) {
        console.error(err);
      }
    };
    
    fetchUnreadStatus();
    // Poll every 30 seconds
    const interval = setInterval(fetchUnreadStatus, 30000);
    return () => clearInterval(interval);
  }, [activeView]); // Re-fetch when view changes (e.g., leaving notifications)

  const renderCenterContent = () => {
    if (activeView === "study-session" && studyProgress) {
      const percentage = (studyProgress.current / studyProgress.total) * 100;
      return (
        <div className="flex items-center space-x-6 flex-1 max-w-lg mx-auto w-full px-4">
          <span className="text-xs font-bold text-slate-500 whitespace-nowrap">{t('nav.sessionProgress')}</span>
          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${percentage}%` }} />
          </div>
          <span className="text-xs font-bold text-indigo-600 whitespace-nowrap">
            {studyProgress.current} / {studyProgress.total}
          </span>
        </div>
      );
    }
    
    if (activeView === "library") {
      return (
        <div className="flex-1 max-w-lg mx-auto relative w-full px-4">
          <Search className="absolute left-7 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input 
            type="text"
            placeholder={t('nav.searchLibrary')}
            className="w-full bg-slate-100 border-none rounded-full py-2.5 pl-10 pr-4 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700"
          />
        </div>
      );
    }

    // Default center nav (for Dashboard, Progress)
    return (
      <div className="flex-1 flex justify-center space-x-8 px-4 hidden md:flex">
        {["dashboard", "planner", "library", "progress"].map((item) => (
          <button
            key={item}
            onClick={() => setActiveView(item)}
            className={`text-sm font-bold transition-colors ${
              activeView === item ? "text-indigo-600 border-b-2 border-indigo-600 pb-1" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t(`nav.${item}`)}
          </button>
        ))}
      </div>
    );
  };

  return (
    <header className="h-20 bg-white border-b border-slate-200 fixed top-0 left-0 right-0 z-50 flex items-center px-6 justify-between">
      <div className="flex items-center w-64 shrink-0">
        <button onClick={onToggleSidebar} className="mr-4 text-slate-500 hover:text-slate-800 cursor-pointer">
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="text-2xl font-black text-indigo-700 tracking-tight cursor-pointer" onClick={() => setActiveView("dashboard")}>
          LexisFlow
        </h1>
      </div>

      <div className="flex-1 flex justify-center">
        {renderCenterContent()}
      </div>

      <div className="flex items-center space-x-4 shrink-0 justify-end w-48">
        <button onClick={() => setActiveView("notifications")} className={`transition-colors cursor-pointer relative ${activeView === 'notifications' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-700'}`}>
          <Bell className="h-5 w-5" />
          {hasUnread && activeView !== 'notifications' && <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white animate-pulse"></div>}
        </button>
        <button onClick={() => setActiveView("settings")} className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer">
          <Settings className="h-5 w-5" />
        </button>
        <div className="h-9 w-9 rounded-full bg-indigo-100 border-2 border-white shadow-sm overflow-hidden cursor-pointer" onClick={() => setActiveView("settings")}>
          <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${settings?.displayName || 'Alex'}`} alt="Avatar" className="w-full h-full object-cover" />
        </div>
      </div>
    </header>
  );
}
