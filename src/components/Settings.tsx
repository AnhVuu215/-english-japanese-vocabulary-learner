import React, { useState } from "react";
import { User, Brain, Bell, Palette, Database, AlertTriangle, Upload, Download, Camera, Globe, ChevronDown, ArchiveRestore, Archive } from "lucide-react";

import { UserSettings } from "../types";
import { useTranslation, Language } from "../translations";

interface SettingsProps {
  settings: UserSettings;
  onSaveSettings: (newSettings: UserSettings) => Promise<void>;
}

export default function Settings({ settings, onSaveSettings }: SettingsProps) {
  const [localSettings, setLocalSettings] = useState<UserSettings>(settings);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);

  const { t } = useTranslation((localSettings.uiLanguage || 'vi') as Language);

  const handleImportCsv = () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.csv';
    fileInput.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setIsProcessing(true);
      try {
        const text = await file.text();
        const res = await fetch("/api/settings/import-csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csvText: text, language: "english" })
        });
        if (res.ok) {
          const data = await res.json();
          alert(t('settings.importSuccess').replace('{count}', data.count));
          window.location.reload();
        } else {
          alert(t('settings.errorGeneric'));
        }
      } catch (error) {
        console.error("Import error", error);
        alert(t('settings.errorGeneric'));
      } finally {
        setIsProcessing(false);
      }
    };
    fileInput.click();
  };

  const handleExportCsv = () => {
    window.location.href = "/api/settings/export-csv";
  };

  const handleBackup = () => {
    window.location.href = "/api/settings/backup";
  };

  const handleRestore = () => {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      let backup: any;
      try {
        backup = JSON.parse(await file.text());
      } catch {
        alert(t('settings.restoreInvalidFile'));
        return;
      }
      const c = backup?.counts || {};
      const summary = t('settings.restoreSummary')
        .replace('{decks}', String(c.decks ?? '?'))
        .replace('{words}', String(c.words ?? '?'))
        .replace('{date}', backup?.exportedAt ? new Date(backup.exportedAt).toLocaleString() : '?');
      if (!window.confirm(`${summary}\n\n${t('settings.confirmRestore')}`)) return;

      setIsProcessing(true);
      try {
        const res = await fetch("/api/settings/restore", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(backup)
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          alert(t('settings.restoreSuccess').replace('{words}', String(data.counts?.words ?? 0)));
          window.location.reload();
        } else {
          const details = Array.isArray(data.issues) && data.issues.length ? `\n\n${data.issues.slice(0, 5).join('\n')}` : '';
          alert(`${data.error || t('settings.errorGeneric')}${details}`);
        }
      } catch (error) {
        console.error("Restore error", error);
        alert(t('settings.errorGeneric'));
      } finally {
        setIsProcessing(false);
      }
    };
    fileInput.click();
  };

  const handleResetProgress = async () => {
    if (!window.confirm(t('settings.confirmReset'))) return;
    setIsProcessing(true);
    try {
      const res = await fetch("/api/settings/reset-progress", { method: "POST" });
      if (res.ok) {
        alert(t('settings.successReset'));
        window.location.reload();
      } else {
        alert(t('settings.errorGeneric'));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm(t('settings.confirmDelete'))) return;
    setIsProcessing(true);
    try {
      const res = await fetch("/api/settings/delete-all-data", { method: "DELETE" });
      if (res.ok) {
        alert(t('settings.successDelete'));
        window.location.reload();
      } else {
        alert(t('settings.errorGeneric'));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleChange = (field: keyof UserSettings, value: any) => {
    const updatedSettings = { ...localSettings, [field]: value };
    setLocalSettings(updatedSettings);
    onSaveSettings(updatedSettings).catch(err => {
      console.error("Lỗi khi tự động lưu cài đặt.", err);
    });
  };

  return (
    <div className="max-w-3xl space-y-8 animate-in fade-in duration-500 pb-28 mt-4">
      <h1 className="text-3xl font-black text-slate-900 tracking-tight">{t('settings.title')}</h1>

      <div className="space-y-6">
        
        {/* Profile */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6 relative">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-6">
            <User className="w-5 h-5 text-indigo-600" /> {t('settings.profile')}
          </h2>
          
          <div className="flex flex-col md:flex-row gap-8 items-start">
            <div className="relative shrink-0">
              <div className="w-24 h-24 rounded-full bg-slate-100 overflow-hidden border-4 border-white shadow-md">
                <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Alex" alt="Avatar" className="w-full h-full object-cover" />
              </div>
              <button className="absolute bottom-0 right-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center shadow-sm hover:bg-indigo-700 transition-colors border-2 border-white">
                <Camera className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1 w-full space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t('settings.displayName')}</label>
                <input 
                  type="text" 
                  value={localSettings.displayName} 
                  onChange={(e) => handleChange("displayName", e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none" 
                />
              </div>
              <div className="space-y-2 relative z-50">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">{t('settings.uiLanguage')}</label>
                <button 
                  onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                  onBlur={() => setTimeout(() => setIsLangDropdownOpen(false), 200)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white text-sm font-medium flex items-center justify-between hover:border-indigo-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all outline-none"
                >
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-500" />
                    <span>{localSettings.uiLanguage === "vi" ? "Tiếng Việt" : "English"}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${isLangDropdownOpen ? "rotate-180" : ""}`} />
                </button>
                
                {isLangDropdownOpen && (
                  <div className="absolute top-full mt-2 w-full bg-white border border-slate-100 rounded-xl shadow-lg shadow-slate-200/50 py-2 z-50 animate-in fade-in zoom-in-95 duration-200">
                    <button 
                      className={`w-full px-4 py-2.5 text-left text-sm font-medium transition-colors hover:bg-slate-50 flex items-center gap-2 ${localSettings.uiLanguage === "vi" ? "text-indigo-600 bg-indigo-50/50" : "text-slate-700"}`}
                      onClick={() => { handleChange("uiLanguage", "vi"); setIsLangDropdownOpen(false); }}
                    >
                      <span className="w-4 h-4 flex items-center justify-center">{localSettings.uiLanguage === "vi" && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}</span>
                      Tiếng Việt
                    </button>
                    <button 
                      className={`w-full px-4 py-2.5 text-left text-sm font-medium transition-colors hover:bg-slate-50 flex items-center gap-2 ${localSettings.uiLanguage === "en" ? "text-indigo-600 bg-indigo-50/50" : "text-slate-700"}`}
                      onClick={() => { handleChange("uiLanguage", "en"); setIsLangDropdownOpen(false); }}
                    >
                      <span className="w-4 h-4 flex items-center justify-center">{localSettings.uiLanguage === "en" && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}</span>
                      English
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Learning Preferences */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-8 relative z-40">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Brain className="w-5 h-5 text-indigo-600" /> {t('settings.learningPrefs')}
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-sm font-bold text-slate-700">{t('settings.dailyGoal')}</label>
              <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-black uppercase">{localSettings.dailyGoal} {t('settings.wordsPerDay')}</span>
            </div>
            <div className="relative pt-6 pb-12 px-1">
              <input 
                type="range" 
                min="5" 
                max="100" 
                step="5"
                value={localSettings.dailyGoal}
                onChange={(e) => handleChange("dailyGoal", Number(e.target.value))}
                className="w-full h-3 bg-slate-200 rounded-full appearance-none cursor-pointer accent-indigo-600 relative z-10"
              />
              <div className="absolute top-10 left-1 right-1 pointer-events-none">
                {[5, 15, 30, 50, 100].map(val => {
                  const percent = ((val - 5) / 95) * 100;
                  return (
                    <div 
                      key={val} 
                      className="absolute flex flex-col items-center -translate-x-1/2 transition-all duration-300"
                      style={{ left: `${percent}%` }}
                    >
                      <div className={`w-0.5 h-2 mb-1 rounded-full ${localSettings.dailyGoal >= val ? 'bg-indigo-500' : 'bg-slate-300'}`}></div>
                      <span className={`text-[11px] font-black ${localSettings.dailyGoal >= val ? 'text-indigo-600 scale-110' : 'text-slate-400'}`}>
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <label htmlFor="newWordsPerDay" className="text-sm font-bold text-slate-700">{t('settings.newWordsPerDay')}</label>
                <p className="text-[11px] text-slate-500 font-medium">{t('settings.newWordsPerDayDesc')}</p>
              </div>
              <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-black uppercase shrink-0">{localSettings.newWordsPerDay ?? 10} {t('settings.wordsPerDay')}</span>
            </div>
            <input
              id="newWordsPerDay"
              type="range"
              min="0"
              max="50"
              step="5"
              value={localSettings.newWordsPerDay ?? 10}
              onChange={(e) => handleChange("newWordsPerDay", Number(e.target.value))}
              className="w-full h-3 bg-slate-200 rounded-full appearance-none cursor-pointer accent-indigo-600"
            />
          </div>

          <div className="h-px bg-slate-100 w-full"></div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.autoPlay')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.autoPlayDesc')}</p>
            </div>
            <button 
              onClick={() => handleChange("autoPlayAudio", !localSettings.autoPlayAudio)}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 focus:outline-none ${localSettings.autoPlayAudio ? 'bg-indigo-600' : 'bg-slate-200'}`}
            >
              <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full shadow-sm transition-transform duration-200 flex items-center justify-center ${localSettings.autoPlayAudio ? 'translate-x-6' : ''}`}>
                {localSettings.autoPlayAudio && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.strictMode')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.strictModeDesc')}</p>
            </div>
            <button 
              onClick={() => handleChange("strictMode", !localSettings.strictMode)}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 focus:outline-none ${localSettings.strictMode ? 'bg-indigo-600' : 'bg-slate-200'}`}
            >
              <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full shadow-sm transition-transform duration-200 flex items-center justify-center ${localSettings.strictMode ? 'translate-x-6' : ''}`}>
                {localSettings.strictMode && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}
              </span>
            </button>
          </div>


        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Bell className="w-5 h-5 text-indigo-600" /> {t('settings.notifications')}
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.reminderTime')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.reminderDesc')}</p>
            </div>
            <input 
              type="time" 
              value={localSettings.reminderTime}
              onChange={(e) => handleChange("reminderTime", e.target.value)}
              className="px-4 py-2 bg-indigo-50 text-indigo-700 text-xs font-black rounded-lg hover:bg-indigo-100 transition-colors focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.streakWarning')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.streakDesc')}</p>
            </div>
            <button 
              onClick={() => handleChange("streakWarning", !localSettings.streakWarning)}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 focus:outline-none ${localSettings.streakWarning ? 'bg-indigo-600' : 'bg-slate-200'}`}
            >
              <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full shadow-sm transition-transform duration-200 flex items-center justify-center ${localSettings.streakWarning ? 'translate-x-6' : ''}`}>
                {localSettings.streakWarning && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}
              </span>
            </button>
          </div>
        </div>

        {/* Appearance */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Palette className="w-5 h-5 text-indigo-600" /> {t('settings.appearance')}
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.darkMode')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.darkModeDesc')}</p>
            </div>
            <button 
              onClick={() => handleChange("darkMode", !localSettings.darkMode)}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${localSettings.darkMode ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.reduceMotion')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.reduceMotionDesc')}</p>
            </div>
            <button 
              onClick={() => handleChange("reduceMotion", !localSettings.reduceMotion)}
              className={`w-12 h-6 rounded-full relative transition-colors duration-200 focus:outline-none ${localSettings.reduceMotion ? 'bg-indigo-600' : 'bg-slate-200'}`}
            >
              <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full shadow-sm transition-transform duration-200 flex items-center justify-center ${localSettings.reduceMotion ? 'translate-x-6' : ''}`}>
                {localSettings.reduceMotion && <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full"></div>}
              </span>
            </button>
          </div>
        </div>

        {/* Data Management */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Database className="w-5 h-5 text-indigo-600" /> {t('settings.dataManagement')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button 
              onClick={handleImportCsv}
              disabled={isProcessing}
              className="w-full py-3.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-indigo-600 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Upload className="w-4 h-4" /> {t('settings.importCsv')}
            </button>
            <button 
              onClick={handleExportCsv}
              disabled={isProcessing}
              className="w-full py-3.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-indigo-600 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Download className="w-4 h-4" /> {t('settings.exportCsv')}
            </button>
          </div>

          <div className="h-px bg-slate-100 w-full"></div>

          <div className="space-y-3">
            <div>
              <p className="text-sm font-bold text-slate-700">{t('settings.fullBackup')}</p>
              <p className="text-[11px] text-slate-500 font-medium">{t('settings.fullBackupDesc')}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={handleBackup}
                disabled={isProcessing}
                className="w-full py-3.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Archive className="w-4 h-4" /> {t('settings.backupBtn')}
              </button>
              <button
                onClick={handleRestore}
                disabled={isProcessing}
                className="w-full py-3.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-indigo-600 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <ArchiveRestore className="w-4 h-4" /> {t('settings.restoreBtn')}
              </button>
            </div>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="bg-rose-50/50 rounded-2xl p-8 border border-rose-100 space-y-6">
          <h2 className="text-lg font-black text-rose-700 flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" /> {t('settings.dangerZone')}
          </h2>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white/60 rounded-xl border border-rose-100/50">
              <div>
                <p className="text-sm font-bold text-slate-800">{t('settings.resetProgress')}</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">{t('settings.resetDesc')}</p>
              </div>
              <button 
                onClick={handleResetProgress}
                disabled={isProcessing}
                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-lg transition-colors shrink-0 disabled:opacity-50"
              >
                {t('settings.resetBtn')}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white/60 rounded-xl border border-rose-100/50">
              <div>
                <p className="text-sm font-bold text-slate-800">{t('settings.deleteAll')}</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">{t('settings.deleteAllDesc')}</p>
              </div>
              <button 
                onClick={handleDeleteAll}
                disabled={isProcessing}
                className="px-6 py-2.5 border-2 border-rose-500 text-rose-600 hover:bg-rose-50 text-xs font-black rounded-lg transition-colors shrink-0 disabled:opacity-50"
              >
                {t('settings.deleteAllBtn')}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
