import React from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import FloatingDictionary from "./FloatingDictionary";

import { UserSettings } from "../types";

interface LayoutProps {
  children: React.ReactNode;
  activeView: string;
  setActiveView: (view: any) => void;
  onStartSession: () => void;
  studyProgress?: { current: number; total: number };
  settings?: UserSettings;
}

export default function Layout({ children, activeView, setActiveView, onStartSession, studyProgress, settings }: LayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);

  React.useEffect(() => {
    // Auto-collapse sidebar during study session
    if (activeView === "study-session") {
      setIsSidebarOpen(false);
    } else {
      setIsSidebarOpen(true);
    }
  }, [activeView]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-slate-900 dark:bg-[#101415] dark:text-slate-200 transition-colors">
      <Header activeView={activeView} setActiveView={setActiveView} studyProgress={studyProgress} settings={settings} onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
      
      {isSidebarOpen && (
        <Sidebar activeView={activeView} setActiveView={setActiveView} onStartSession={onStartSession} settings={settings} onClose={() => setIsSidebarOpen(false)} />
      )}
      
      {/* Main Content Area */}
      <main className={`pt-20 min-h-screen transition-all duration-300 ${isSidebarOpen ? 'md:pl-64' : 'pl-0'}`}>
        <div className="p-6 md:p-10 max-w-7xl mx-auto h-full w-full">
          {children}
        </div>
      </main>

      {/* Global Floating Dictionary */}
      <FloatingDictionary />
    </div>
  );
}
