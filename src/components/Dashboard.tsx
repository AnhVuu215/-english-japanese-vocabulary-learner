import { fromDateKey } from "../../shared/date";
import { useI18n } from "../i18n";
import React, { useState, useEffect } from "react";
import { ArrowRight, Trophy, Plus, AlertTriangle, Clock, X, Flame, ChevronDown } from "lucide-react";
import { Deck, DashboardData, UserSettings } from "../types";

interface DashboardProps {
  decks: Deck[];
  dashboardData: DashboardData | null;
  settings: UserSettings;
  onCreateDeck: () => void;
  onSelectDeck: (deckId: string) => void;
  onStartStudy: (deckId: string) => void;
}

export default function Dashboard({ decks, dashboardData, settings, onCreateDeck, onSelectDeck, onStartStudy }: DashboardProps) {
  const { t, locale } = useI18n();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dailyDetails, setDailyDetails] = useState<any[]>([]);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);
  const [tooltip, setTooltip] = useState<{ visible: boolean; x: number; y: number; text: string }>({ visible: false, x: 0, y: 0, text: '' });
  const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [heatmapData, setHeatmapData] = useState<any[]>([]);
  const [isHeatmapLoading, setIsHeatmapLoading] = useState(true);

  useEffect(() => {
    const fetchHeatmap = async () => {
      setIsHeatmapLoading(true);
      try {
        const res = await fetch(`/api/stats/heatmap?year=${selectedYear}`);
        const data = await res.json();
        setHeatmapData(data);
      } catch (e) {
        console.error(e);
      } finally {
        setIsHeatmapLoading(false);
      }
    };
    fetchHeatmap();
  }, [selectedYear]);

  const dailyGoal = settings.dailyGoal;
  
  if (!dashboardData) {
    return (
      <div className="space-y-10 animate-pulse pb-20">
        <div className="flex justify-between gap-6">
          <div className="space-y-3">
            <div className="h-8 w-64 bg-slate-200 rounded-lg"></div>
            <div className="h-4 w-48 bg-slate-100 rounded-lg"></div>
          </div>
          <div className="h-12 w-32 bg-slate-200 rounded-full"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-50 h-64 rounded-3xl border border-slate-100"></div>
          <div className="bg-slate-50 h-64 rounded-3xl border border-slate-100"></div>
          <div className="bg-slate-100 h-64 rounded-3xl border border-slate-100"></div>
        </div>
      </div>
    );
  }

  const { streak, todayReviews, dueWordsCount, newWordsCount, deckStats, weakWords, retentionData, timeSpentData } = dashboardData;
  const dailyProgress = todayReviews;
  
  const totalStudied = deckStats.reduce((acc, stat) => acc + stat.studied, 0);
  const totalMasteredCount = deckStats.reduce((acc, stat) => acc + stat.mastered, 0);
  const totalWords = deckStats.reduce((acc, stat) => acc + stat.total, 0) || 1;
  const counts = dashboardData.statusCounts ?? { new: 0, learning: 0, familiar: 0, mastered: totalMasteredCount };
  const masteredCount = counts.mastered;
  const reviewCount = counts.familiar;
  const learningCount = counts.learning;
  const newCount = counts.new;

  const userLevel = Math.floor(totalStudied / 20) + 1;

  const getStreakDays = () => {
    const days = [];
    const studiedToday = dailyProgress > 0;
    
    for (let i = 4; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const isToday = i === 0;
      
      const daysAgo = i;
      const isStudied = studiedToday ? (daysAgo < streak) : (daysAgo > 0 && daysAgo <= streak);
      
      days.push({
        label: d.toLocaleDateString(locale, { weekday: 'narrow' }),
        isStudied,
        isToday
      });
    }
    return days;
  };

  const renderDeckCard = (deck: Deck) => {
    const dStat = deckStats.find(s => s.deckId === deck.id);
    const studied = dStat?.studied || 0;
    const mastered = dStat?.mastered || 0;
    const total = dStat?.total || 0;
    
    const studiedPercent = total === 0 ? 0 : Math.round((studied / total) * 100);
    const masteredPercent = total === 0 ? 0 : Math.round((mastered / total) * 100);
    const learningPercent = studiedPercent - masteredPercent;
    
    const gradientClass = deck.language === "english" 
      ? "bg-gradient-to-br from-indigo-500 to-blue-600" 
      : "bg-gradient-to-br from-rose-500 to-red-600";

    return (
      <div 
        key={deck.id} 
        onClick={() => onSelectDeck(deck.id)}
        className="bg-white dark:bg-[#191c1e] rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden cursor-pointer hover:shadow-md transition-all flex flex-col group"
      >
        <div className={`h-32 w-full relative overflow-hidden ${gradientClass}`}>
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent mix-blend-overlay group-hover:scale-110 transition-transform duration-700"></div>
          <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/30 backdrop-blur-md rounded text-[10px] font-bold text-white uppercase tracking-wider">
            {deck.language === "english" ? t("dashboard.english") : t("dashboard.japanese")}
          </div>
        </div>
        <div className="p-5 flex-1 flex flex-col">
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2 leading-tight">{deck.name}</h3>
          <div className="flex-1 flex flex-col justify-end">
            <div className="flex justify-between items-end mb-3">
              <div className="text-[11px] text-slate-500 font-medium space-y-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-300"></div>
                  <span>{t("dashboard.studied")} <span className="text-slate-700 dark:text-slate-300 font-bold">{studied}</span></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-600"></div>
                  <span>{t("dashboard.mastered")} <span className="text-slate-700 dark:text-slate-300 font-bold">{mastered}</span></span>
                </div>
              </div>
              <div className="text-[10px] font-bold text-slate-400 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2 py-1 rounded-md">
                {t("dashboard.total", { count: total })}
              </div>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden flex">
              <div className="bg-emerald-600 h-full transition-all duration-500" style={{ width: `${masteredPercent}%` }} title={t("progress.status_mastered")} />
              <div className="bg-emerald-300 h-full transition-all duration-500" style={{ width: `${learningPercent}%` }} title={t("progress.status_learning")} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  const handleHeatmapClick = async (dateStr: string, totalReviews: number) => {
    if (totalReviews === 0) return;
    setSelectedDate(dateStr);
    setIsDetailsLoading(true);
    try {
      const res = await fetch(`/api/stats/daily-details?date=${dateStr}`);
      const data = await res.json();
      setDailyDetails(data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const heatmap = [];
  if (heatmapData) {
    for (let w = 0; w < 52; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const idx = w * 7 + d;
        week.push(heatmapData[idx] || { date: '', level: 0, reviews: 0 });
      }
      heatmap.push(week);
    }
  }

  const maxTimeMs = timeSpentData && timeSpentData.length > 0 ? Math.max(...timeSpentData.map(d => d.timeMs), 60000) : 60000;
  
  const generateLineChartPath = () => {
    if (!timeSpentData || timeSpentData.length === 0) return "M0 80 L100 80";
    let path = `M0 ${100 - (timeSpentData[0].timeMs / maxTimeMs) * 80}`;
    for (let i = 1; i < timeSpentData.length; i++) {
      const x = (i / (timeSpentData.length - 1)) * 100;
      const y = 100 - (timeSpentData[i].timeMs / maxTimeMs) * 80;
      path += ` L${x} ${y}`;
    }
    return path;
  };

  return (
    <div id="dashboard-root" className="space-y-10 animate-in fade-in duration-700 pb-20 relative font-sans">
      
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{t("dashboard.welcome", { name: settings.displayName })}</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">{t("dashboard.tagline")}</p>
        </div>
        <div className="bg-emerald-300 text-emerald-950 px-5 py-2.5 rounded-full flex items-center gap-2 shadow-sm shrink-0">
          <Trophy className="h-4 w-4" />
          <div className="flex flex-col">
            <span className="text-[10px] font-bold uppercase tracking-wider leading-none">{t("dashboard.level")}</span>
            <span className="text-sm font-black leading-none mt-0.5">{userLevel}</span>
          </div>
        </div>
      </div>

      {/* Row 1: KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Daily Progress */}
        <div className="bg-white dark:bg-[#191c1e] rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
          <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-6">{t("dashboard.dailyProgress")}</h3>
          <div className="relative w-32 h-32 flex items-center justify-center mb-6">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="12" fill="none" />
              <circle 
                cx="50" cy="50" r="40" 
                className="stroke-indigo-600" 
                strokeWidth="12" 
                fill="none" 
                strokeDasharray="251.2" 
                strokeDashoffset={251.2 - (251.2 * Math.min(dailyProgress, dailyGoal)) / Math.max(1, dailyGoal)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-indigo-600">{dailyProgress}</span>
              <span className="text-[10px] font-bold text-slate-400">{t("dashboard.ofGoal", { goal: dailyGoal })}</span>
            </div>
          </div>
          <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
            {dailyGoal > dailyProgress ? t("dashboard.moreToGoal", { count: dailyGoal - dailyProgress }) : t("dashboard.goalAchieved")}
          </p>
        </div>

        {/* Daily Streak */}
        <div className="bg-white dark:bg-[#191c1e] rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -bottom-8 -right-8 opacity-5 text-slate-900 dark:text-white">
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-48 h-48"><path d="M17.66 11.2C17.66 17.4 13.06 21 8 21C2.94 21 0.44 16.5 0.44 13.2C0.44 9 5.34 5.9 8 0C7.2 4.1 11.76 6 12.66 9.7C13.26 12 11.66 14.1 9.76 15C10.76 15.3 12.16 15.1 13.06 14.2C14.06 13.2 14.16 11.8 14.16 11.8C15.86 13.2 17.66 15.9 17.66 11.2Z" /></svg>
          </div>
          <div className="text-center mt-2 z-10">
            <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-6">{t("dashboard.dailyStreak")}</h3>
            <div className="flex items-baseline justify-center gap-1 mb-10">
              <span className="text-5xl font-black text-slate-800 dark:text-white tracking-tighter">{streak}</span>
              <span className="text-base font-bold text-slate-500">{t("dashboard.days")}</span>
            </div>
          </div>
          <div className="flex justify-center gap-2 z-10">
            {getStreakDays().map((day, i) => (
              day.isStudied ? (
                <div key={i} className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white shadow-sm">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
              ) : (
                <div key={i} className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-xs ${day.isToday ? 'bg-emerald-300 text-emerald-900 shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200 dark:border-slate-700'}`}>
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
            <h3 className="text-xl font-black mb-3">{t("dashboard.readyToFocus")}</h3>
            <p className="text-indigo-100 text-sm font-medium leading-relaxed max-w-[90%]">
              {t("dashboard.sessionWaiting", { due: dueWordsCount, new: newWordsCount })}
            </p>
          </div>
          <button 
            onClick={() => onStartStudy("")}
            className="w-full mt-6 bg-white hover:bg-slate-50 text-indigo-600 py-3.5 rounded-xl font-black flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm z-10"
          >
            {t("dashboard.startSession")}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Heatmap */}
      <section className="bg-white dark:bg-[#191c1e] p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden relative">
        <div className="flex justify-between items-start md:items-center mb-6">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">{t("dashboard.heatmap")}</h2>
            <p className="text-xs font-medium text-slate-500 mt-1">{t("dashboard.consistencyFor", { year: selectedYear })}</p>
          </div>
          <div className="relative">
            <button 
              onClick={() => setIsYearDropdownOpen(!isYearDropdownOpen)}
              onBlur={() => setTimeout(() => setIsYearDropdownOpen(false), 150)}
              className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 dark:bg-[#121212] dark:hover:bg-[#1a1a1a] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-colors cursor-pointer"
            >
              {selectedYear}
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isYearDropdownOpen ? 'rotate-180' : ''}`} />
            </button>
            
            {isYearDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-24 bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-20 py-1.5 origin-top-right animate-in fade-in zoom-in-95 duration-200">
                {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                  <button
                    key={year}
                    onClick={() => {
                      setSelectedYear(year);
                      setIsYearDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-bold transition-colors ${year === selectedYear ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5'}`}
                  >
                    {year}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        
        <div className="overflow-x-auto pb-4 no-scrollbar">
          <div className="flex gap-2 min-w-max">
            {/* Day Labels (Left) */}
            <div className="flex flex-col gap-1 text-[10px] font-bold text-slate-400 pr-2 shrink-0 pt-6">
              <span className="h-3.5 flex items-center"></span>
              <span className="h-3.5 flex items-center">{new Date(2024, 0, 1).toLocaleDateString(locale, { weekday: "short" })}</span>
              <span className="h-3.5 flex items-center"></span>
              <span className="h-3.5 flex items-center">{new Date(2024, 0, 3).toLocaleDateString(locale, { weekday: "short" })}</span>
              <span className="h-3.5 flex items-center"></span>
              <span className="h-3.5 flex items-center">{new Date(2024, 0, 5).toLocaleDateString(locale, { weekday: "short" })}</span>
              <span className="h-3.5 flex items-center"></span>
            </div>
            
            {isHeatmapLoading ? (
              <div className="flex justify-center items-center py-10 w-full min-w-[600px]">
                <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {/* Month Labels */}
                <div className="flex relative h-5 text-[10px] text-slate-500 font-medium w-full">
                  {(() => {
                    const labels = [];
                    heatmapData.forEach((week, wi) => {
                      // Find the first day of the month in this week
                      const firstDay = week.find((d: any) => d && d.date && d.date.endsWith("-01"));
                      if (firstDay) {
                        const [y, m, d] = firstDay.date.split('-');
                        const dateObj = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
                        labels.push(
                          <span key={`month-${wi}`} className="absolute" style={{ left: `${wi * 1.125}rem` }}>
                            {dateObj.toLocaleString(locale, { month: 'short' })}
                          </span>
                        );
                      }
                    });
                    return labels;
                  })()}
                </div>

                {/* Continuous Grid */}
                <div className="flex gap-1 relative">
                  {heatmapData.map((week: any[], wi: number) => (
                    <div key={wi} className="flex flex-col gap-1 shrink-0">
                      {week.map((day, di) => {
                        if (!day) {
                          return <div key={`empty-${wi}-${di}`} className="w-3.5 h-3.5 bg-transparent pointer-events-none" />;
                        }
                        
                        let bg = "bg-[#ebedf0] dark:bg-[#161b22]";
                        if (day.level === 1) bg = "bg-[#9be9a8] dark:bg-[#0e4429]";
                        else if (day.level === 2) bg = "bg-[#40c463] dark:bg-[#006d32]";
                        else if (day.level === 3) bg = "bg-[#30a14e] dark:bg-[#26a641]";
                        else if (day.level === 4) bg = "bg-[#216e39] dark:bg-[#39d353]";

                        return (
                          <div 
                            key={`${wi}-${di}`} 
                            onClick={() => !day.isFuture && handleHeatmapClick(day.date, day.reviews)}
                            onMouseEnter={(e) => {
                              if (!day.date) return;
                              const rect = e.currentTarget.getBoundingClientRect();
                              
                              const [y, m, d] = day.date.split('-');
                              const dateObj = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
                              const date = dateObj.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
                              const text = day.reviews === 0
                                ? t("dashboard.noContributions", { date })
                                : t("dashboard.contributions", { count: day.reviews, date });
                              
                              setTooltip({ 
                                visible: true, 
                                x: rect.left + rect.width / 2, 
                                y: rect.top, 
                                text 
                              });
                            }}
                            onMouseLeave={() => setTooltip(prev => ({ ...prev, visible: false }))}
                            className={`w-3.5 h-3.5 rounded-[2px] ${bg} transition-colors duration-300 ${!day.isFuture && day.reviews > 0 ? 'cursor-pointer' : ''} hover:ring-2 hover:ring-slate-400 dark:hover:ring-slate-600 hover:scale-125 hover:z-10 relative`} 
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex justify-between items-center mt-2 text-[11px] text-slate-500">
          <span />
          <div className="flex items-center gap-1.5">
            <span>{t("dashboard.less")}</span>
            <div className="flex gap-1">
              <div className="w-3 h-3 rounded-[2px] bg-[#ebedf0] dark:bg-[#161b22]"></div>
              <div className="w-3 h-3 rounded-[2px] bg-[#9be9a8] dark:bg-[#0e4429]"></div>
              <div className="w-3 h-3 rounded-[2px] bg-[#40c463] dark:bg-[#006d32]"></div>
              <div className="w-3 h-3 rounded-[2px] bg-[#30a14e] dark:bg-[#26a641]"></div>
              <div className="w-3 h-3 rounded-[2px] bg-[#216e39] dark:bg-[#39d353]"></div>
            </div>
            <span>{t("dashboard.more")}</span>
          </div>
        </div>
      </section>

      {/* Row 3: Retention & Time Spent Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Retention Chart */}

      </div>

      {/* Row 4: Split Layout - Decks (70%) and Insights (30%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Your Study Decks */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black text-slate-800 dark:text-white">{t("dashboard.yourDecks")}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {decks.map(renderDeckCard)}
            <div 
              onClick={onCreateDeck}
              className="border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-600 bg-slate-50/50 dark:bg-transparent rounded-2xl flex flex-col items-center justify-center text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20 transition-all cursor-pointer min-h-[220px]"
            >
              <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                <Plus className="w-6 h-6 text-slate-400" />
              </div>
              <span className="text-sm font-bold">{t("dashboard.createDeck")}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Mastery & Weak Words */}
        <div className="lg:col-span-4 space-y-6 flex flex-col">
          {/* Mastery Distribution */}
          <section className="bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col">
            <h2 className="text-lg font-black text-slate-900 dark:text-white mb-6">{t("dashboard.masteryOverall")}</h2>
            <div className="flex-1 flex flex-col justify-center gap-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">{t("progress.status_mastered")}</span>
                  <span className="text-emerald-600">{masteredCount}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${(masteredCount / totalWords) * 100}%` }}></div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">{t("progress.status_familiar")}</span>
                  <span className="text-indigo-600">{reviewCount}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${(reviewCount / totalWords) * 100}%` }}></div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">{t("progress.status_learning")}</span>
                  <span className="text-amber-500">{learningCount}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 transition-all duration-1000" style={{ width: `${(learningCount / totalWords) * 100}%` }}></div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span className="text-slate-500">{t("progress.status_new")}</span>
                  <span className="text-slate-400">{newCount}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-slate-400 transition-all duration-1000" style={{ width: `${(newCount / totalWords) * 100}%` }}></div>
                </div>
              </div>
            </div>
          </section>

          {/* Weak Words */}
          <section className="bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-sm border border-rose-100 dark:border-rose-900/30 flex-1 flex flex-col max-h-[300px]">
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-black">{t("progress.weakWords")}</h3>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
              {weakWords.length === 0 ? (
                <p className="text-xs font-medium text-slate-500 text-center py-4">{t("progress.noWeakWords")}</p>
              ) : (
                weakWords.map((word, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#101415] rounded-xl border border-slate-100 dark:border-slate-800">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">{word.word}</h4>
                      <p className="text-[10px] text-slate-500 line-clamp-1">{word.definition}</p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="text-[10px] font-black uppercase text-rose-500 bg-rose-50 dark:bg-rose-900/20 px-2 py-1 rounded">{t("progress.ease", { value: (word.easeFactor ?? 2.5).toFixed(1) })}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Daily Details Popover */}
      {selectedDate && (
        <div className="fixed inset-0 bg-white/95 dark:bg-[#191c1e]/95 backdrop-blur-sm z-50 p-6 flex flex-col items-center justify-center animate-in fade-in zoom-in duration-200">
          <div className="bg-white dark:bg-[#121212] w-full max-w-2xl rounded-3xl p-8 border border-indigo-100 dark:border-indigo-900/30 shadow-2xl flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">{t("progress.reviewDetails")}</h3>
                <p className="text-sm text-indigo-600 font-bold mt-1">{fromDateKey(selectedDate).toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <button onClick={() => setSelectedDate(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-4 space-y-3 custom-scrollbar">
              {isDetailsLoading ? (
                <div className="flex justify-center items-center py-20"><div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div></div>
              ) : dailyDetails.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-full"><Clock className="w-8 h-8 text-slate-300" /></div>
                  <p className="text-base font-medium text-slate-500">{t("progress.noDetails")}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {dailyDetails.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-[#101415] rounded-xl border border-slate-100 dark:border-slate-800 hover:border-indigo-200 transition-colors">
                      <div>
                        <p className="font-bold text-base text-slate-900 dark:text-white">{item.word}</p>
                        <p className="text-xs font-medium text-slate-500 mt-1">{item.translation}</p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black uppercase text-slate-400">{t("progress.reps")}</span>
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{item.reviewCount}</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase px-2 py-1.5 rounded-lg ${item.lastRating === 'easy' ? 'bg-emerald-100 text-emerald-700' : item.lastRating === 'good' ? 'bg-indigo-100 text-indigo-700' : item.lastRating === 'hard' ? 'bg-orange-100 text-orange-700' : 'bg-rose-100 text-rose-700'}`}>
                          {t(`progress.rating_${item.lastRating || "studied"}`)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Heatmap Custom Tooltip */}
      {tooltip.visible && (
        <div 
          className="fixed z-50 px-3 py-2 text-xs font-medium text-white bg-slate-900 dark:bg-black rounded-md shadow-xl whitespace-nowrap pointer-events-none -translate-x-1/2 -translate-y-full"
          style={{ left: tooltip.x, top: tooltip.y - 8 }}
        >
          {tooltip.text}
          <div className="absolute left-1/2 bottom-0 w-2 h-2 bg-slate-900 dark:bg-black rotate-45 -translate-x-1/2 translate-y-1/2"></div>
        </div>
      )}

    </div>
  );
}
