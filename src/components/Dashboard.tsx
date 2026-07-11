import React from "react";
import { ArrowRight, Trophy, Plus } from "lucide-react";
import { Deck, Word, LearningStats, UserSettings, DashboardData } from "../types";

interface DashboardProps {
  decks: Deck[];
  dashboardData: DashboardData | null;
  settings: UserSettings;
  onCreateDeck: () => void;
  onSelectDeck: (deckId: string) => void;
  onStartStudy: (deckId: string) => void;
}

export default function Dashboard({ decks, dashboardData, settings, onCreateDeck, onSelectDeck, onStartStudy }: DashboardProps) {
  const dailyGoal = settings.dailyGoal;
  
  if (!dashboardData) {
    return <div className="flex justify-center items-center h-64 text-slate-400 font-medium">Loading Dashboard...</div>;
  }

  const { streak, todayReviews, dueWordsCount, newWordsCount, deckStats, weakWords } = dashboardData;
  const dailyProgress = todayReviews;

  const getStreakDays = () => {
    const days = [];
    const daysOfWeek = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const studiedToday = dailyProgress > 0;
    
    for (let i = 4; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const isToday = i === 0;
      
      let isStudied = false;
      if (studiedToday) {
         isStudied = i < streak;
      } else {
         if (i > 0) {
            isStudied = i <= streak;
         }
      }
      
      days.push({
        label: isToday ? 'T' : (i === 1 ? 'Y' : daysOfWeek[d.getDay()]),
        isStudied,
        isToday
      });
    }
    return days;
  };

  const renderDeckCard = (deck: Deck) => {
    const dStat = deckStats.find(s => s.deckId === deck.id);
    const mastered = dStat?.mastered || 0;
    const total = dStat?.total || 0;
    const percent = total === 0 ? 0 : Math.round((mastered / total) * 100);
    
    const seed = encodeURIComponent(deck.name);
    const imageUrl = `https://picsum.photos/seed/${seed}/400/300`;

    return (
      <div 
        key={deck.id} 
        onClick={() => onSelectDeck(deck.id)}
        className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden cursor-pointer hover:shadow-md transition-all flex flex-col group"
      >
        <div className="h-32 w-full bg-slate-200 relative overflow-hidden">
          <img src={`https://image.pollinations.ai/prompt/abstract%20texture%20${seed}?width=400&height=300&nologo=true`} alt={deck.name} className="w-full h-full object-cover grayscale opacity-90 group-hover:scale-105 transition-transform duration-500" onError={(e) => { e.currentTarget.src = imageUrl; }} />
          <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/40 backdrop-blur-md rounded text-[10px] font-bold text-white uppercase tracking-wider">
            {deck.language === "english" ? "English" : "Japanese"}
          </div>
        </div>
        <div className="p-5 flex-1 flex flex-col">
          <h3 className="text-base font-bold text-slate-900 mb-1 leading-tight">{deck.name}</h3>
          <p className="text-xs text-slate-500 font-medium mb-4 flex-1">
            {mastered} / {total} words mastered <span className="text-emerald-600 font-bold ml-1">{percent}%</span>
          </p>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">Welcome back, {settings.displayName}! 👋</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">Ready to expand your vocabulary today?</p>
        </div>
        <div className="bg-emerald-300 text-emerald-950 px-5 py-2.5 rounded-full flex items-center gap-2 shadow-sm shrink-0">
          <Trophy className="h-4 w-4" />
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider leading-none">Global Rank:</span>
            <span className="text-sm font-black leading-none mt-0.5">#422</span>
          </div>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Daily Progress */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col items-center justify-center text-center">
          <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-6">Daily Progress</h3>
          <div className="relative w-32 h-32 flex items-center justify-center mb-6">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" className="stroke-slate-100" strokeWidth="12" fill="none" />
              <circle 
                cx="50" cy="50" r="40" 
                className="stroke-indigo-600" 
                strokeWidth="12" 
                fill="none" 
                strokeDasharray="251.2" 
                strokeDashoffset={251.2 - (251.2 * dailyProgress) / dailyGoal}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-indigo-600">{dailyProgress}</span>
              <span className="text-[10px] font-bold text-slate-400">/ {dailyGoal} words</span>
            </div>
          </div>
          <p className="text-xs font-bold text-slate-600">
            {dailyGoal > dailyProgress ? `${dailyGoal - dailyProgress} more to hit your goal!` : "Goal achieved! Great job!"}
          </p>
        </div>

        {/* Daily Streak */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -bottom-8 -right-8 opacity-5">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-48 h-48"><path d="M17.66 11.2C17.66 17.4 13.06 21 8 21C2.94 21 0.44 16.5 0.44 13.2C0.44 9 5.34 5.9 8 0C7.2 4.1 11.76 6 12.66 9.7C13.26 12 11.66 14.1 9.76 15C10.76 15.3 12.16 15.1 13.06 14.2C14.06 13.2 14.16 11.8 14.16 11.8C15.86 13.2 17.66 15.9 17.66 11.2Z" /></svg>
          </div>
          
          <div className="text-center mt-2">
            <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-6">Daily Streak</h3>
            <div className="flex items-baseline justify-center gap-1 mb-10">
              <span className="text-5xl font-black text-slate-800 tracking-tighter">{streak}</span>
              <span className="text-base font-bold text-slate-500">days</span>
            </div>
          </div>
          
          <div className="flex justify-center gap-2 z-10">
            {getStreakDays().map((day, i) => (
              day.isStudied ? (
                <div key={i} className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white shadow-sm">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
              ) : (
                <div key={i} className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${day.isToday ? 'bg-emerald-300 text-emerald-900 shadow-sm' : 'bg-slate-100 text-slate-400 border border-slate-200'}`}>
                  {day.label}
                </div>
              )
            ))}
          </div>
        </div>

        {/* Ready to Focus */}
        <div className="bg-indigo-600 rounded-3xl p-8 shadow-md flex flex-col justify-between text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <svg className="w-32 h-32" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
          </div>
          <div className="z-10">
            <h3 className="text-xl font-black mb-3">Ready to Focus?</h3>
            <p className="text-indigo-100 text-sm font-medium leading-relaxed max-w-[90%]">
              Your personalized study session is waiting with {dueWordsCount} reviews and {newWordsCount} new words.
            </p>
          </div>
          <button 
            onClick={() => onStartStudy(decks[0]?.id || "")}
            className="w-full mt-6 bg-white hover:bg-slate-50 text-indigo-600 py-3.5 rounded-xl font-black flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm z-10"
          >
            Start Daily Session
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </div>

      {/* Recently Studied */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-800">Recently Studied</h2>
          <button className="text-sm font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
            View All Decks <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {decks.slice(0, 3).map(renderDeckCard)}
          
          <div 
            onClick={onCreateDeck}
            className="border-2 border-dashed border-slate-200 hover:border-indigo-300 rounded-2xl flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 transition-all cursor-pointer min-h-[220px]"
          >
            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Plus className="w-6 h-6 text-slate-400" />
            </div>
            <span className="text-sm font-bold">Create New Deck</span>
          </div>
        </div>
      </div>

    </div>
  );
}
