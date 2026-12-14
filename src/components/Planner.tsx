import { useI18n } from "../i18n";
import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Clock, MoreVertical, Plus, ChevronLeft, ChevronRight, Copy, Bell, CheckCircle2, CopyPlus, Play } from 'lucide-react';
import { StudyPlan } from '../types';
import { toDateKey, fromDateKey } from '../../shared/date';

interface PlannerProps {
  onStartSession: () => void;
}

const EVENT_COLORS = [
  '#4F46E5', '#D50000', '#E67C73', '#F4511E', '#F6BF26', '#33B679', '#0B8043', 
  '#039BE5', '#3F51B5', '#7986CB', '#8E24AA', '#616161', '#D81B60', '#F06292', 
  '#BA68C8', '#9575CD', '#64B5F6', '#4FC3F7', '#4DD0E1', '#4DB6AC', '#81C784', 
  '#AED581', '#DCE775', '#FFF176', '#FFD54F', '#FFB74D', '#FF8A65', '#A1887F', '#90A4AE'
];

export default function Planner({ onStartSession }: PlannerProps) {
  const { t, locale } = useI18n();
  const weekdayShort = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + i).toLocaleDateString(locale, { weekday: "short" }));
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isAdding, setIsAdding] = useState(false);
  const [editingPlan, setEditingPlan] = useState<StudyPlan | null>(null);
  
  // Form State
  const [title, setTitle] = useState('');
  const [planDate, setPlanDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMins, setDurationMins] = useState(60);
  const [goal, setGoal] = useState('');
  const [hasReminder, setHasReminder] = useState(true);
  const [planType, setPlanType] = useState<'event' | 'task'>('event');
  const [color, setColor] = useState('#4F46E5');
  const [recurrence, setRecurrence] = useState<'none' | 'daily' | 'weekly'>('none');

  // Drag and Drop
  const [draggedPlan, setDraggedPlan] = useState<StudyPlan | null>(null);
  const [isAltPressed, setIsAltPressed] = useState(false);

  // Custom Picker States
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);

  const fetchPlans = async () => {
    try {
      const res = await fetch("/api/study-plans");
      if (res.ok) {
        const data = await res.json();
        setPlans(data.map((d: any) => ({ ...d, id: d._id })));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPlans();
    
    // Track Alt key globally for drag and drop duplication
    const handleKeyDown = (e: KeyboardEvent) => { if (e.altKey) setIsAltPressed(true); };
    const handleKeyUp = (e: KeyboardEvent) => { if (!e.altKey) setIsAltPressed(false); };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // --- Date Math ---
  const getStartOfWeek = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay(); // 0 is Sunday
    const diff = date.getDate() - day;
    return new Date(date.setDate(diff));
  };

  const startOfWeek = getStartOfWeek(currentDate);
  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(d.getDate() + i);
    return d;
  });

  const timeSlots = Array.from({ length: 24 }).map((_, i) => `${i.toString().padStart(2, '0')}:00`);

  // --- Current Time Indicator Component ---
  const CurrentTimeIndicator = () => {
    const [time, setTime] = useState(new Date());
    useEffect(() => {
      const timer = setInterval(() => setTime(new Date()), 60000); // update every minute
      return () => clearInterval(timer);
    }, []);
    const topPx = (time.getHours() + time.getMinutes() / 60) * 48;
    return (
      <div className="absolute left-0 right-0 z-20 pointer-events-none flex items-center" style={{ top: `${topPx}px` }}>
        <div className="w-2 h-2 rounded-full bg-rose-500 -ml-1"></div>
        <div className="flex-1 h-0.5 bg-rose-500 opacity-60"></div>
      </div>
    );
  };

  // --- Handlers ---
  const handleSavePlan = async () => {
    if (!title || !planDate || !startTime) return;
    
    const payload = { title, date: planDate, startTime, durationMins, goal, hasReminder, type: planType, color, recurrence, seriesId: editingPlan?.seriesId };

    try {
      if (editingPlan) {
        let updateAll = 'false';
        if (editingPlan.seriesId) {
          const confirmUpdate = window.confirm(t("planner.confirmUpdateSeries"));
          updateAll = confirmUpdate ? 'true' : 'false';
        }

        await fetch(`/api/study-plans/${editingPlan.id}?updateAll=${updateAll}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      } else {
        await fetch("/api/study-plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }
      setIsAdding(false);
      setEditingPlan(null);
      fetchPlans();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (plan: StudyPlan) => {
    try {
      let deleteAll = 'false';
      if (plan.seriesId) {
        const confirmDel = window.confirm(t("planner.confirmDeleteSeries"));
        deleteAll = confirmDel ? 'true' : 'false';
      }
      
      await fetch(`/api/study-plans/${plan.id}?deleteAll=${deleteAll}`, { method: "DELETE" });
      setEditingPlan(null);
      setIsAdding(false);
      fetchPlans();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDuplicate = async (plan: StudyPlan) => {
    const payload = { ...plan, recurrence: 'none' };
    delete payload._id;
    delete payload.id;
    delete payload.seriesId; // duplication breaks the series link
    try {
      await fetch("/api/study-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      fetchPlans();
      setEditingPlan(null);
      setIsAdding(false);
    } catch (err) {
      console.error(err);
    }
  };
  
  const handleToggleComplete = async (plan: StudyPlan) => {
    try {
      await fetch(`/api/study-plans/${plan.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...plan, isCompleted: !plan.isCompleted })
      });
      fetchPlans();
    } catch (err) {
      console.error(err);
    }
  };

  const openAddModal = (dateStr?: string, timeStr?: string) => {
    setTitle('');
    setPlanDate(dateStr || toDateKey(new Date()));
    setStartTime(timeStr || '09:00');
    setDurationMins(60);
    setGoal('');
    setHasReminder(true);
    setPlanType('event');
    setColor('#4F46E5');
    setRecurrence('none');
    setEditingPlan(null);
    setIsDatePickerOpen(false);
    setIsTimePickerOpen(false);
    setIsAdding(true);
  };

  const openEditModal = (plan: StudyPlan) => {
    setTitle(plan.title);
    setPlanDate(plan.date);
    setStartTime(plan.startTime);
    setDurationMins(plan.durationMins);
    setGoal(plan.goal);
    setHasReminder(plan.hasReminder);
    setPlanType(plan.type || 'event');
    setColor(plan.color || '#4F46E5');
    setRecurrence(plan.recurrence || 'none');
    setEditingPlan(plan);
    setIsDatePickerOpen(false);
    setIsTimePickerOpen(false);
    setIsAdding(true);
  };

  // --- Drag and Drop ---
  const handleDragStart = (e: React.DragEvent, plan: StudyPlan) => {
    setDraggedPlan(plan);
    e.dataTransfer.effectAllowed = isAltPressed ? "copy" : "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = isAltPressed ? "copy" : "move";
  };

  const handleDrop = async (e: React.DragEvent, targetDateStr: string) => {
    e.preventDefault();
    if (!draggedPlan) return;

    const isDuplicate = e.altKey || isAltPressed;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const y = e.clientY - rect.top;
    
    const hourFloat = y / 48;
    let hour = Math.floor(hourFloat);
    let minute = Math.floor((hourFloat - hour) * 60);
    
    minute = Math.round(minute / 15) * 15;
    if (minute === 60) {
      hour += 1;
      minute = 0;
    }
    
    if (hour < 0) hour = 0;
    if (hour > 23) hour = 23;
    
    const newTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

    try {
      const payload = { ...draggedPlan, date: targetDateStr, startTime: newTime };
      if (isDuplicate) {
        delete payload._id;
        delete payload.id;
        delete payload.seriesId;
        payload.recurrence = 'none';
        await fetch("/api/study-plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      } else {
        await fetch(`/api/study-plans/${draggedPlan.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
      }
      fetchPlans();
    } catch (err) {
      console.error(err);
    }
    
    setDraggedPlan(null);
  };
  
  // --- Resize Duration Handle ---
  const handleResizeStart = (e: React.MouseEvent, plan: StudyPlan) => {
    const startY = e.clientY;
    const startDuration = plan.durationMins;
    
    const handleMouseUp = (upEvent: MouseEvent) => {
      const deltaY = upEvent.clientY - startY;
      const deltaMins = Math.round(deltaY / 48 * 60 / 15) * 15;
      let newDuration = startDuration + deltaMins;
      if (newDuration < 15) newDuration = 15;
      
      if (newDuration !== startDuration) {
         fetch(`/api/study-plans/${plan.id}`, {
           method: 'PUT', headers: {'Content-Type': 'application/json'},
           body: JSON.stringify({...plan, durationMins: newDuration})
         }).then(() => fetchPlans());
      }
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mouseup', handleMouseUp);
  };

  // --- Custom Picker Components ---
  const renderCustomDatePicker = () => {
    const dDate = fromDateKey(planDate);
    const year = dDate.getFullYear();
    const month = dDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startOffset = firstDay.getDay(); 
    
    const days = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);

    return (
      <div className="absolute top-full left-0 mt-2 w-64 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">{new Date(year, month, 1).toLocaleDateString(locale, { month: "long", year: "numeric" })}</h3>
          <div className="flex gap-1">
            <button type="button" onClick={() => {
              const nd = new Date(year, month - 1, dDate.getDate());
              setPlanDate(toDateKey(nd));
            }} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
              <ChevronLeft className="w-4 h-4 text-slate-500" />
            </button>
            <button type="button" onClick={() => {
              const nd = new Date(year, month + 1, dDate.getDate());
              setPlanDate(toDateKey(nd));
            }} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg">
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {weekdayShort.map(d => (
            <div key={d} className="text-[10px] font-bold text-slate-400">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {days.map((d, i) => {
            if (!d) return <div key={i} className="h-6"></div>;
            const isSelected = d === dDate.getDate();
            const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();
            
            return (
              <button 
                key={i} 
                type="button"
                onClick={() => {
                  const nd = new Date(year, month, d);
                  setPlanDate(toDateKey(nd));
                  setIsDatePickerOpen(false);
                }}
                className={`h-6 w-full rounded-full text-xs flex items-center justify-center transition-colors
                  ${isSelected ? 'bg-indigo-600 text-white font-bold shadow-md' : 
                    isToday ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-bold' : 
                    'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCustomTimePicker = () => {
    // Generate 15-min intervals
    const times = [];
    for (let h = 0; h < 24; h++) {
      for (let m = 0; m < 60; m += 15) {
        times.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
      }
    }

    // Auto-scroll to selected time on mount could be added, but simple list is fine for now
    return (
      <div className="absolute top-full left-0 mt-2 w-40 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 flex flex-col h-64">
        <div className="p-2 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">{t("planner.pickTime")}</div>
        </div>
        <div className="overflow-y-auto flex-1 custom-scrollbar p-1">
          {times.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setStartTime(t);
                setIsTimePickerOpen(false);
              }}
              className={`w-full text-left px-4 py-2 rounded-xl text-sm font-bold transition-colors ${startTime === t ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
    );
  };

  // --- Mini Calendar Render ---
  const renderMiniCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    const daysInMonth = lastDay.getDate();
    const startOffset = firstDay.getDay(); // 0-6 (Sun-Sat)
    
    const days = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);


    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">{new Date(year, month, 1).toLocaleDateString(locale, { month: "long", year: "numeric" })}</h3>
          <div className="flex gap-1">
            <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
              <ChevronLeft className="w-4 h-4 text-slate-500" />
            </button>
            <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center mb-2">
          {weekdayShort.map(d => (
            <div key={d} className="text-[10px] font-bold text-slate-400">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {days.map((d, i) => {
            if (!d) return <div key={i} className="h-6"></div>;
            const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();
            const isSelected = currentDate.toDateString() === new Date(year, month, d).toDateString();
            
            const dateStr = `${year}-${(month+1).toString().padStart(2,'0')}-${d.toString().padStart(2,'0')}`;
            const hasPlan = plans.some(p => p.date === dateStr);
            
            return (
              <div key={i} className="relative flex justify-center h-6">
                <button 
                  onClick={() => setCurrentDate(new Date(year, month, d))}
                  className={`h-6 w-full rounded-full text-xs flex items-center justify-center transition-colors
                    ${isToday ? 'bg-indigo-600 text-white font-bold' : 
                      isSelected ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-bold' : 
                      'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                >
                  {d}
                </button>
                {hasPlan && (
                  <div className="absolute -bottom-0.5 w-1 h-1 bg-rose-500 rounded-full shadow-sm"></div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] font-sans animate-in fade-in duration-300">
      <div className="flex justify-between items-center mb-6 px-2">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{t("planner.title")}</h1>
          <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-1 shadow-sm">
            <button onClick={() => setCurrentDate(new Date(currentDate.getTime() - 7 * 86400000))} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
              <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            </button>
            <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 font-bold text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
              {t("planner.today")}
            </button>
            <button onClick={() => setCurrentDate(new Date(currentDate.getTime() + 7 * 86400000))} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
              <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            </button>
          </div>
          <span className="font-bold text-slate-500 dark:text-slate-400">
            {weekDays[0].toLocaleDateString(locale, { month: 'long', year: 'numeric' })}
          </span>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden gap-6">
        {/* Left Sidebar */}
        <div className="w-64 flex-shrink-0 hidden lg:flex flex-col gap-6">
          <button 
            onClick={() => openAddModal()}
            className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 text-white rounded-2xl font-bold shadow-md hover:bg-indigo-700 transition-colors hover:-translate-y-0.5 active:translate-y-0"
          >
            <Plus className="w-5 h-5" />
            {t("planner.createPlan")}
          </button>
          {renderMiniCalendar()}
        </div>

        {/* Main Calendar Grid */}
        <div className="flex-1 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          
          {/* Header Row */}
          <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            <div className="w-16 flex-shrink-0"></div> {/* Time column spacer */}
            {weekDays.map((d, i) => {
              const isToday = new Date().toDateString() === d.toDateString();
              return (
                <div key={i} className="flex-1 text-center py-3 border-l border-slate-100 dark:border-slate-800">
                  <div className={`text-[11px] font-bold uppercase tracking-wider mb-1 ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}>
                    {d.toLocaleDateString(locale, { weekday: "short" })}
                  </div>
                  <div className={`text-xl font-black w-10 h-10 mx-auto flex items-center justify-center rounded-full ${isToday ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-800 dark:text-slate-200'}`}>
                    {d.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scrollable Time Grid */}
          <div className="flex-1 overflow-y-auto relative custom-scrollbar">
            <div className="flex min-h-[1152px]"> {/* 24h * 48px */}
              
              {/* Time Column */}
              <div className="w-16 flex-shrink-0 relative bg-slate-50/30 dark:bg-slate-900/30">
                {timeSlots.map((time, i) => (
                  <div key={i} className="h-12 border-b border-slate-100 dark:border-slate-800 relative">
                    <span className="absolute -top-3 right-3 text-[10px] font-bold text-slate-400 bg-slate-50 dark:bg-slate-900 px-1">{time}</span>
                  </div>
                ))}
              </div>

              {/* Day Columns */}
              {weekDays.map((d, colIdx) => {
                const isToday = new Date().toDateString() === d.toDateString();
                const dateStr = `${d.getFullYear()}-${(d.getMonth()+1).toString().padStart(2,'0')}-${d.getDate().toString().padStart(2,'0')}`;
                const dayPlans = plans.filter(p => p.date === dateStr);
                
                return (
                  <div 
                    key={colIdx} 
                    className="flex-1 border-l border-slate-100 dark:border-slate-800 relative"
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, dateStr)}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) {
                        const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top;
                        const hour = Math.floor(y / 48);
                        openAddModal(dateStr, `${hour.toString().padStart(2,'0')}:00`);
                      }
                    }}
                  >
                    {/* Current Time Line */}
                    {isToday && <CurrentTimeIndicator />}

                    {/* Grid Lines */}
                    {timeSlots.map((_, i) => (
                      <div key={i} className="h-12 border-b border-slate-100 dark:border-slate-800 pointer-events-none"></div>
                    ))}

                    {/* Events */}
                    {dayPlans.map(plan => {
                      const [hours, mins] = plan.startTime.split(':').map(Number);
                      const topPx = (hours + mins / 60) * 48;
                      const heightPx = (plan.durationMins / 60) * 48;
                      const eventColor = plan.color || '#4F46E5';
                      
                      // Check if event is happening now
                      const now = new Date();
                      const eventStart = new Date(now.toDateString() + ' ' + plan.startTime);
                      const eventEnd = new Date(eventStart.getTime() + plan.durationMins * 60000);
                      const startWindow = new Date(eventStart.getTime() - 15 * 60000);
                      const isHappeningNow = isToday && now >= startWindow && now <= eventEnd;
                      
                      return (
                        <div
                          key={plan.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, plan)}
                          onClick={() => openEditModal(plan)}
                          className={`absolute left-1 right-1 rounded-lg shadow-sm cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow group opacity-95 hover:opacity-100 ${plan.isCompleted ? 'opacity-50 grayscale' : ''}`}
                          style={{ top: `${topPx}px`, height: `${heightPx}px`, zIndex: 10, backgroundColor: eventColor, color: '#ffffff' }}
                        >
                          {/* Inner Content Container */}
                          <div className="p-2 w-full h-full relative overflow-hidden pointer-events-none">
                            {/* Task Checkbox */}
                            {plan.type === 'task' && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); handleToggleComplete(plan); }}
                                className="absolute top-1.5 left-1.5 w-4 h-4 rounded-sm border-2 flex items-center justify-center transition-colors pointer-events-auto"
                                style={{ borderColor: 'rgba(255,255,255,0.7)', backgroundColor: plan.isCompleted ? 'rgba(255,255,255,0.9)' : 'transparent' }}
                              >
                                {plan.isCompleted && <CheckCircle2 className="w-3 h-3 text-slate-900" />}
                              </button>
                            )}

                            <div className={`font-bold text-xs leading-tight line-clamp-1 ${plan.type === 'task' ? 'ml-5' : ''} ${plan.isCompleted ? 'line-through' : ''}`}>
                              {plan.title}
                            </div>
                            
                            {heightPx > 40 && (
                              <div className={`text-[10px] font-medium opacity-90 mt-0.5 ${plan.type === 'task' ? 'ml-5' : ''}`}>
                                {t("planner.durationShort", { start: plan.startTime, minutes: plan.durationMins })}
                              </div>
                            )}
                            
                            {/* Icons */}
                            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                              {plan.recurrence && plan.recurrence !== 'none' && <Copy className="w-3 h-3 text-white/80" />}
                              {plan.hasReminder && <Bell className="w-3 h-3 text-white/80" />}
                            </div>

                            {/* Start Session Button */}
                            {isHappeningNow && plan.type !== 'task' && heightPx > 40 && !plan.isCompleted && (
                              <button 
                                onClick={(e) => { e.stopPropagation(); onStartSession(); }}
                                className="absolute bottom-1.5 right-1.5 bg-white text-slate-900 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm hover:scale-105 transition-transform flex items-center gap-1 pointer-events-auto animate-pulse"
                              >
                                <Play className="w-2 h-2" fill="currentColor" /> {t("planner.studyNow")}
                              </button>
                            )}
                          </div>
                          
                          {/* Drag to Resize Handle */}
                          <div 
                            className="absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize hover:bg-white/40 rounded-b-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                            onMouseDown={(e) => { e.stopPropagation(); handleResizeStart(e, plan); }}
                          >
                            <div className="w-4 h-0.5 bg-white/60 rounded-full"></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 animate-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
              <h3 className="font-black text-lg text-slate-800 dark:text-white">
                {editingPlan ? t("planner.editPlan") : t("planner.createPlan")}
              </h3>
              <div className="flex gap-2">
                {editingPlan && (
                  <button onClick={() => handleDuplicate(editingPlan)} className="text-slate-400 hover:text-indigo-600 transition-colors flex items-center gap-1 text-sm font-bold bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700">
                    <CopyPlus className="w-4 h-4" /> {t("planner.duplicate")}
                  </button>
                )}
              </div>
            </div>
            
            {/* Body */}
            <div className="p-6 space-y-5">
              
              {/* Type Switcher */}
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                <button onClick={() => setPlanType('event')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${planType === 'event' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}>{t("planner.event")}</button>
                <button onClick={() => setPlanType('task')} className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-colors ${planType === 'task' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}>{t("planner.task")}</button>
              </div>

              {/* Title */}
              <div>
                <input 
                  type="text" 
                  value={title} 
                  onChange={e => setTitle(e.target.value)} 
                  placeholder={t("planner.titlePlaceholder")} 
                  className="w-full text-xl font-black bg-transparent border-none focus:ring-0 placeholder:text-slate-300 dark:placeholder:text-slate-700 px-0"
                  autoFocus
                />
              </div>
              
              {/* Date & Time */}
              <div className="flex gap-4 relative">
                <div className="flex-1 relative">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{t("planner.date")}</label>
                  <button 
                    type="button"
                    onClick={() => { setIsDatePickerOpen(!isDatePickerOpen); setIsTimePickerOpen(false); }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-500 py-2.5 px-3 text-left text-slate-800 dark:text-slate-200 flex justify-between items-center"
                  >
                    {fromDateKey(planDate).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}
                    <CalendarIcon className="w-4 h-4 text-slate-400" />
                  </button>
                  {isDatePickerOpen && renderCustomDatePicker()}
                </div>
                <div className="w-1/3 relative">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{t("planner.time")}</label>
                  <button 
                    type="button"
                    onClick={() => { setIsTimePickerOpen(!isTimePickerOpen); setIsDatePickerOpen(false); }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-500 py-2.5 px-3 text-left text-slate-800 dark:text-slate-200 flex justify-between items-center"
                  >
                    {startTime}
                    <Clock className="w-4 h-4 text-slate-400" />
                  </button>
                  {isTimePickerOpen && renderCustomTimePicker()}
                </div>
              </div>
              
              {/* Duration & Recurrence */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{t("planner.duration")}</label>
                  <select 
                    value={durationMins} 
                    onChange={e => setDurationMins(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={15}>{t("planner.minutes", { count: 15 })}</option>
                    <option value={30}>{t("planner.minutes", { count: 30 })}</option>
                    <option value={45}>{t("planner.minutes", { count: 45 })}</option>
                    <option value={60}>{t("planner.hours", { count: 1 })}</option>
                    <option value={90}>{t("planner.hours", { count: 1.5 })}</option>
                    <option value={120}>{t("planner.hours", { count: 2 })}</option>
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{t("planner.repeat")}</label>
                  <select 
                    value={recurrence} 
                    onChange={e => setRecurrence(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="none">{t("planner.repeatNone")}</option>
                    <option value="daily">{t("planner.repeatDaily")}</option>
                    <option value="weekly">{t("planner.repeatWeekly")}</option>
                  </select>
                </div>
              </div>

              {/* Color Picker Grid */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{t("planner.color")}</label>
                <div className="flex flex-wrap gap-2">
                  {EVENT_COLORS.map(c => (
                    <button 
                      key={c}
                      onClick={() => setColor(c)}
                      className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: c, borderColor: color === c ? '#1E293B' : 'transparent' }}
                      title={c}
                    >
                      {color === c && <div className="w-2 h-2 bg-white rounded-full"></div>}
                    </button>
                  ))}
                </div>
              </div>
              
              {/* Goal */}
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{t("planner.notes")}</label>
                <textarea 
                  value={goal} 
                  onChange={e => setGoal(e.target.value)} 
                  placeholder={t("planner.notesPlaceholder")} 
                  className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 resize-none"
                  rows={2}
                ></textarea>
              </div>

              {/* Reminder Switch */}
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-slate-500" />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{t("planner.reminder")}</span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className={`w-10 h-6 rounded-full transition-colors relative ${hasReminder ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-600'}`}>
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm ${hasReminder ? 'left-5' : 'left-1'}`}></div>
                  </div>
                  <input type="checkbox" className="hidden" checked={hasReminder} onChange={e => setHasReminder(e.target.checked)} />
                </label>
              </div>
            </div>
            
            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50/50 dark:bg-slate-900/50">
              {editingPlan && (
                <button onClick={() => handleDelete(editingPlan)} className="px-5 py-2.5 text-rose-600 font-bold text-sm hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-colors mr-auto">
                  {t("planner.delete")}
                </button>
              )}
              <button onClick={() => { setIsAdding(false); setEditingPlan(null); }} className="px-5 py-2.5 text-slate-600 dark:text-slate-300 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
                {t("planner.cancel")}
              </button>
              <button onClick={handleSavePlan} className="px-6 py-2.5 bg-indigo-600 text-white font-bold text-sm rounded-xl shadow-sm hover:bg-indigo-700 hover:shadow-md transition-all active:scale-95 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {t("planner.save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
