import React, { useState, useEffect } from "react";
import { Flame, AlertTriangle, Sparkles, X } from "lucide-react";
import { LearningStats, Word, StudyLog } from "../types";

interface ProgressProps {
  stats: LearningStats;
  words: Word[];
  studyLogs: StudyLog[];
}

export default function Progress({ stats, words, studyLogs }: ProgressProps) {
  const [weakWords, setWeakWords] = useState<any[]>([]);
  const [aiInsight, setAiInsight] = useState<string>("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dailyDetails, setDailyDetails] = useState<any[]>([]);
  const [isDetailsLoading, setIsDetailsLoading] = useState(false);

  // Core Stats
  const masteredCount = words.filter(w => w.status === "mastered").length;
  const reviewCount = words.filter(w => w.status === "familiar").length;
  const learningCount = words.filter(w => w.status === "learning").length;
  const newCount = words.filter(w => w.status === "new").length;
  const totalWords = words.length || 1;
  
  // Calculate Streak
  let calculatedStreak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let currentCheckDate = new Date(today);
  const studiedToday = studyLogs.some(l => l.date === today.toISOString().split('T')[0] && l.totalReviews > 0);
  
  if (!studiedToday) currentCheckDate.setDate(currentCheckDate.getDate() - 1);

  while (true) {
    const dateStr = currentCheckDate.toISOString().split('T')[0];
    if (studyLogs.some(l => l.date === dateStr && l.totalReviews > 0)) {
      calculatedStreak++;
      currentCheckDate.setDate(currentCheckDate.getDate() - 1);
    } else {
      break;
    }
  }

  // Calculate Accuracy
  const totalReviewsOverall = studyLogs.reduce((acc, log) => acc + log.totalReviews, 0);
  const correctReviewsOverall = studyLogs.reduce((acc, log) => acc + log.correctReviews, 0);
  const accuracy = totalReviewsOverall > 0 ? Math.round((correctReviewsOverall / totalReviewsOverall) * 100) : 0;

  // Fetch Data
  useEffect(() => {
    fetch("/api/stats/weak-words").then(r => r.json()).then(data => setWeakWords(data)).catch(console.error);
    
    setIsAiLoading(true);
    fetch("/api/ai/insight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        streak: calculatedStreak,
        mastered: masteredCount,
        totalReviewed: studyLogs[studyLogs.length - 1]?.totalReviews || 0,
        dailyGoal: 30
      })
    }).then(r => r.json()).then(data => {
      setAiInsight(data.insight);
      setIsAiLoading(false);
    }).catch(console.error);
  }, []);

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

  // Retention (Last 7 days)
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split("T")[0];
  });
  
  const retentionData = last7Days.map(date => {
    const log = studyLogs.find(l => l.date === date);
    const total = log?.totalReviews || 0;
    const correct = log?.correctReviews || 0;
    const rate = total > 0 ? (correct / total) * 100 : 0;
    const dayName = new Date(date).toLocaleDateString("en-US", { weekday: "short" });
    return { day: dayName, rate, total };
  });

  // Heatmap Data (52 weeks for full year view)
  const weeks = 52;
  const days = 7;
  const heatmap = Array.from({ length: weeks }, (_, wIdx) => 
    Array.from({ length: days }, (_, dIdx) => {
      const daysAgo = (weeks - 1 - wIdx) * 7 + (6 - dIdx);
      const d = new Date();
      d.setDate(d.getDate() - daysAgo);
      const dateStr = d.toISOString().split("T")[0];
      const log = studyLogs.find(l => l.date === dateStr);
      
      let level = 0;
      if (log && log.totalReviews > 0) {
        if (log.totalReviews < 10) level = 1;
        else if (log.totalReviews < 30) level = 2;
        else if (log.totalReviews < 60) level = 3;
        else level = 4;
      }
      return { date: dateStr, level, reviews: log?.totalReviews || 0 };
    })
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 mt-4 relative font-sans">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">Learning Progress</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">Review your linguistic growth and study habits.</p>
        </div>
        <div className="flex gap-2">
          <div className="bg-slate-100 dark:bg-[#191c1e] text-slate-700 dark:text-slate-200 px-4 py-2 rounded-xl flex items-center gap-2 shadow-sm border border-slate-200 dark:border-slate-800 shrink-0">
            <Flame className={`h-5 w-5 ${calculatedStreak > 0 ? "text-orange-500 fill-orange-500" : "text-slate-400"}`} />
            <span className="font-bold text-sm">{calculatedStreak} Day Streak</span>
          </div>
        </div>
      </div>

      {/* Bento Grid Section 1: Overview & Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Chart: Vocabulary Retention */}
        <section className="bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-100 dark:border-slate-800 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] lg:col-span-4 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Retention</h2>
            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">Weekly View</span>
          </div>
          <div className="h-48 flex items-end justify-between gap-2 px-2 relative flex-1">
            <div className="absolute inset-x-0 bottom-0 flex justify-between h-full pointer-events-none opacity-10">
              <div className="border-l border-slate-400 w-full"></div>
              <div className="border-l border-slate-400 w-full"></div>
              <div className="border-l border-slate-400 w-full"></div>
              <div className="border-l border-slate-400 w-full"></div>
            </div>
            {retentionData.map((data, i) => (
              <div key={i} className="flex flex-col items-center gap-2 w-full group relative z-10" title={`${data.rate.toFixed(0)}% retention`}>
                <div 
                  className="w-full bg-indigo-200 dark:bg-indigo-900/40 rounded-t-lg transition-all duration-500 group-hover:bg-indigo-600 dark:group-hover:bg-indigo-500" 
                  style={{ height: `${Math.max(5, data.rate)}%` }}
                ></div>
                <span className="text-[10px] font-bold text-slate-500">{data.day}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Time Spent (Line Chart Simulation) */}
        <section className="lg:col-span-4 bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-100 dark:border-slate-800 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Time Spent</h2>
            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">Daily Avg</span>
          </div>
          <div className="h-48 flex items-end justify-between gap-1 px-4 relative flex-1">
            <svg className="absolute inset-0 w-full h-full p-4" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M0 80 Q 25 70, 50 50 T 100 20" fill="none" stroke="#10b981" strokeWidth="3" className="opacity-80"></path>
              <path d="M0 90 Q 25 85, 50 75 T 100 60" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4" className="opacity-40"></path>
            </svg>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">M</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">T</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">W</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">T</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">F</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">S</span></div>
            <div className="flex flex-col items-center w-full mt-auto z-10"><span className="text-[10px] font-bold text-slate-400">S</span></div>
          </div>
        </section>

        {/* Mastery Distribution */}
        <section className="lg:col-span-4 bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-100 dark:border-slate-800 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] flex flex-col">
          <h2 className="text-lg font-black text-slate-900 dark:text-white mb-6">Mastery Distribution</h2>
          <div className="flex-1 flex flex-col justify-center gap-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-500">Mastered</span>
                <span className="text-emerald-600">{masteredCount}</span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${(masteredCount / totalWords) * 100}%` }}></div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-500">Review</span>
                <span className="text-indigo-600">{reviewCount}</span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 transition-all duration-1000" style={{ width: `${(reviewCount / totalWords) * 100}%` }}></div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-500">Learning</span>
                <span className="text-amber-500">{learningCount}</span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500 transition-all duration-1000" style={{ width: `${(learningCount / totalWords) * 100}%` }}></div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-bold">
                <span className="text-slate-500">New</span>
                <span className="text-slate-400">{newCount}</span>
              </div>
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-slate-400 transition-all duration-1000" style={{ width: `${(newCount / totalWords) * 100}%` }}></div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bento Grid Section 2: AI Insight & Weak Words */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* AI Insight */}
        <section className="lg:col-span-8 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-2xl p-6 text-white shadow-[0_4px_20px_rgba(0,0,0,0.1)] relative overflow-hidden flex flex-col justify-center">
          <div className="absolute -right-4 -top-4 opacity-10"><Sparkles className="w-48 h-48" /></div>
          <div className="flex items-center gap-2 mb-4 relative z-10">
            <Sparkles className="w-5 h-5 text-indigo-200" />
            <h3 className="font-black tracking-tight text-lg">AI Coach Insight</h3>
          </div>
          {isAiLoading ? (
            <div className="animate-pulse space-y-2 relative z-10">
              <div className="h-4 bg-white/20 rounded w-3/4"></div>
              <div className="h-4 bg-white/20 rounded w-full"></div>
            </div>
          ) : (
            <p className="text-sm md:text-base font-medium leading-relaxed text-indigo-50 relative z-10">
              {aiInsight || "Keep studying to generate personalized AI insights!"}
            </p>
          )}
        </section>

        {/* Weak Words */}
        <section className="lg:col-span-4 bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-rose-100 dark:border-rose-900/30 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-black">Weak Words</h3>
            </div>
            <button className="text-[10px] font-black bg-rose-50 dark:bg-rose-900/20 text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-100 uppercase tracking-wider transition-colors">
              Review All
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 space-y-2 no-scrollbar">
            {weakWords.length === 0 ? (
              <p className="text-xs font-medium text-slate-500 text-center py-4">Great job! No weak words found right now.</p>
            ) : (
              weakWords.map((word, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#101415] rounded-xl border border-slate-100 dark:border-slate-800">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">{word.word}</h4>
                    <p className="text-[10px] text-slate-500">{word.definition}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase text-rose-500 bg-rose-50 dark:bg-rose-900/20 px-2 py-1 rounded">EF: {word.efactor?.toFixed(1) || '2.5'}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Heatmap Section */}
      <section className="bg-white dark:bg-[#191c1e] p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-slate-100 dark:border-slate-800 overflow-hidden relative">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Activity Heatmap</h2>
            <p className="text-xs font-medium text-slate-500 mt-1">Study consistency over the last year</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400">Less</span>
            <div className="flex gap-1">
              <div className="w-3 h-3 rounded-[2px] bg-slate-100 dark:bg-slate-800"></div>
              <div className="w-3 h-3 rounded-[2px] bg-indigo-200 dark:bg-indigo-900/40"></div>
              <div className="w-3 h-3 rounded-[2px] bg-indigo-400 dark:bg-indigo-600/60"></div>
              <div className="w-3 h-3 rounded-[2px] bg-indigo-600 dark:bg-indigo-500"></div>
            </div>
            <span className="text-[10px] font-bold text-slate-400">More</span>
          </div>
        </div>
        
        <div className="overflow-x-auto pb-4 no-scrollbar">
          <div className="flex gap-1 min-w-max">
            <div className="flex flex-col gap-1 text-[10px] font-bold text-slate-400 justify-around py-1 pr-2 shrink-0">
              <span className="h-3.5 flex items-center">M</span>
              <span className="h-3.5 flex items-center">W</span>
              <span className="h-3.5 flex items-center">F</span>
            </div>
            {heatmap.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1 shrink-0">
                {week.map((day, di) => {
                  let bg = "bg-slate-100 dark:bg-slate-800";
                  if (day.level === 1) bg = "bg-indigo-200 dark:bg-indigo-900/40";
                  if (day.level === 2) bg = "bg-indigo-300 dark:bg-indigo-600/60";
                  if (day.level === 3) bg = "bg-indigo-500 dark:bg-indigo-500";
                  if (day.level === 4) bg = "bg-indigo-600 dark:bg-indigo-400";
                  return (
                    <div 
                      key={`${wi}-${di}`} 
                      onClick={() => handleHeatmapClick(day.date, day.reviews)}
                      className={`w-3.5 h-3.5 rounded-[2px] ${bg} transition-colors duration-300 ${day.reviews > 0 ? 'cursor-pointer hover:ring-2 hover:ring-indigo-400 hover:scale-125 hover:z-10 relative' : ''}`} 
                      title={`${day.date}: ${day.reviews} reviews`} 
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Daily Details Popover */}
        {selectedDate && (
          <div className="absolute inset-0 bg-white/95 dark:bg-[#191c1e]/95 backdrop-blur-sm z-20 rounded-2xl p-6 flex flex-col border border-indigo-100 dark:border-indigo-900/30 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">Review Details</h3>
                <p className="text-sm text-indigo-600 font-bold mt-1">{new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              <button onClick={() => setSelectedDate(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer">
                <X className="w-6 h-6 text-slate-400" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto pr-4 space-y-3 custom-scrollbar">
              {isDetailsLoading ? (
                <div className="flex justify-center items-center h-full"><Sparkles className="w-8 h-8 animate-spin text-indigo-400" /></div>
              ) : dailyDetails.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-full"><Clock className="w-8 h-8 text-slate-300" /></div>
                  <p className="text-base font-medium text-slate-500">No specific word data found for this date.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dailyDetails.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center p-4 bg-slate-50 dark:bg-[#101415] rounded-xl border border-slate-100 dark:border-slate-800 hover:border-indigo-200 transition-colors">
                      <div>
                        <p className="font-bold text-base text-slate-900 dark:text-white">{item.word}</p>
                        <p className="text-xs font-medium text-slate-500 mt-1">{item.translation}</p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black uppercase text-slate-400">Reps</span>
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{item.reviewCount}</span>
                        </div>
                        <span className={`text-[10px] font-black uppercase px-2 py-1.5 rounded-lg ${item.lastRating === 'easy' ? 'bg-emerald-100 text-emerald-700' : item.lastRating === 'good' ? 'bg-indigo-100 text-indigo-700' : item.lastRating === 'hard' ? 'bg-orange-100 text-orange-700' : 'bg-rose-100 text-rose-700'}`}>
                          {item.lastRating || 'studied'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

    </div>
  );
}
