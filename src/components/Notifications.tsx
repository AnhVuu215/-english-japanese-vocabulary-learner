import { useI18n } from "../i18n";
import React, { useState, useEffect } from 'react';
import { Bell, Trophy, BookOpen, BarChart3, Info, ChevronDown, Filter, Clock, X } from 'lucide-react';
import { Notification } from '../types';

interface NotificationsProps {
  onStartSession: () => void;
}

export default function Notifications({ onStartSession }: NotificationsProps) {
  const { t, locale } = useI18n();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.map((d: any) => ({ ...d, id: d._id })));
        
        // Mark as read after fetching
        await fetch("/api/notifications/mark-read", { method: "PUT" });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleClearAll = async () => {
    try {
      await fetch("/api/notifications", { method: "DELETE" });
      setNotifications([]);
    } catch (err) {
      console.error("Failed to clear notifications", err);
    }
  };

  const handleDeleteSingle = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.error("Failed to delete notification", err);
    }
  };

  // Grouping logic
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 86400000;

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'all') return true;
    if (filter === 'reminders') return n.type === 'reminder';
    if (filter === 'achievements') return n.type === 'achievement';
    if (filter === 'updates') return ['vocab', 'report', 'info'].includes(n.type);
    return true;
  });

  const todayNotifs = filteredNotifications.filter(n => new Date(n.createdAt).getTime() >= today);
  const yesterdayNotifs = filteredNotifications.filter(n => {
    const time = new Date(n.createdAt).getTime();
    return time >= yesterday && time < today;
  });
  const earlierNotifs = filteredNotifications.filter(n => new Date(n.createdAt).getTime() < yesterday);

  const formatTime = (isoString: string) => {
    const d = new Date(isoString);
    const timeFormatter = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    
    if (d.getTime() >= today) {
      const diffHrs = Math.floor((now.getTime() - d.getTime()) / 3600000);
      if (diffHrs === 0) return t("notifications.justNow");
      return t("notifications.hoursAgo", { count: diffHrs });
    } else if (d.getTime() >= yesterday) {
      return t("notifications.yesterdayAt", { time: timeFormatter.format(d) });
    } else {
      return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(d);
    }
  };

  const getStyleForType = (type: string) => {
    switch (type) {
      case 'reminder':
      case 'report':
        return { bg: 'bg-indigo-50 dark:bg-indigo-900/20', text: 'text-indigo-600 dark:text-indigo-400', icon: type === 'reminder' ? Clock : BarChart3 };
      case 'achievement':
        return { bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-500', icon: Trophy };
      case 'vocab':
        return { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600 dark:text-emerald-400', icon: BookOpen };
      case 'info':
      default:
        return { bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-500', icon: Info };
    }
  };

  if (!loading && filteredNotifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-center px-4">
        <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6">
          <Bell className="w-12 h-12 text-slate-300 dark:text-slate-600" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">
          {filter === 'all' ? t('notifications.allCaughtUp') : t('notifications.noResults')}
        </h2>
        <p className="text-slate-500 max-w-md">
          {filter === 'all' ? t('notifications.allCaughtUpDesc') : t('notifications.noResultsDesc')}
        </p>
      </div>
    );
  }

  const renderNotification = (n: Notification) => {
    const style = getStyleForType(n.type);
    const Icon = style.icon;

    return (
      <div key={n.id} className={`bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-5 items-start group hover:-translate-y-1 hover:shadow-md transition-all cursor-pointer relative ${n.type === 'info' ? 'opacity-80 hover:opacity-100' : ''}`}>
        {!n.isRead && <div className="absolute top-4 right-10 w-2 h-2 bg-indigo-600 rounded-full animate-pulse"></div>}
        <button onClick={(e) => handleDeleteSingle(e, n.id!)} className="absolute top-3 right-3 p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-full opacity-0 group-hover:opacity-100 transition-all">
          <X className="w-4 h-4" />
        </button>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${style.bg} ${style.text}`}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1 w-full">
          <div className="flex justify-between items-start mb-1.5">
            <h4 className="text-base md:text-lg text-slate-900 dark:text-white font-black pr-6">{n.metadata?.i18n ? t(n.metadata.i18n.title, n.metadata.i18n.params) : n.title}</h4>
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap">{formatTime(n.createdAt)}</span>
          </div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">{n.metadata?.i18n ? t(n.metadata.i18n.message, n.metadata.i18n.params) : n.message}</p>
          
          {n.type === 'reminder' && (
            <button onClick={(e) => { e.stopPropagation(); onStartSession(); }} className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 shadow-sm transition-colors active:scale-95">
              {t("notifications.startNow")}
            </button>
          )}

          {n.type === 'vocab' && n.metadata?.tags && (
            <div className="flex flex-wrap gap-2">
              {n.metadata.tags.map((tag: string, i: number) => (
                <span key={i} className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] uppercase tracking-widest rounded-lg border border-emerald-100 dark:border-emerald-900/30">{tag}</span>
              ))}
            </div>
          )}

          {n.type === 'report' && n.metadata?.progress && (
            <>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden mb-2">
                <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${n.metadata.progress}%` }}></div>
              </div>
              <p className="font-bold text-[10px] text-slate-400 uppercase tracking-widest">{t(n.type === "report" ? "notifications.accuracy" : "notifications.weeklyGoal", { progress: n.metadata.progress })}</p>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto w-full pb-20 md:pb-12 font-sans animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{t("notifications.title")}</h1>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">{t("notifications.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <button onClick={() => setIsFilterOpen(!isFilterOpen)} className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors">
              <Filter className="w-4 h-4 text-slate-400" />
              {t("notifications.filterLabel", { name: t(`notifications.filter_${filter}`) })}
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isFilterOpen ? 'rotate-180' : ''}`} />
            </button>
            {isFilterOpen && (
              <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                {['all', 'reminders', 'achievements', 'updates'].map(f => (
                  <button key={f} onClick={() => { setFilter(f); setIsFilterOpen(false); }} className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors border-b border-slate-100 dark:border-slate-800 last:border-b-0 ${filter === f ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                    {t(`notifications.filter_${f}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={handleClearAll} className="px-4 py-2 text-indigo-600 dark:text-indigo-400 font-bold text-sm hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl transition-colors active:scale-95">
            {t("notifications.clearAll")}
          </button>
        </div>
      </div>

      <div className="space-y-10">
        {todayNotifs.length > 0 && (
          <section>
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">{t("notifications.today")}</h3>
            <div className="space-y-4">{todayNotifs.map(renderNotification)}</div>
          </section>
        )}

        {yesterdayNotifs.length > 0 && (
          <section>
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">{t("notifications.yesterday")}</h3>
            <div className="space-y-4">{yesterdayNotifs.map(renderNotification)}</div>
          </section>
        )}

        {earlierNotifs.length > 0 && (
          <section>
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 px-2">{t("notifications.earlier")}</h3>
            <div className="space-y-4">{earlierNotifs.map(renderNotification)}</div>
          </section>
        )}
      </div>
    </div>
  );
}
