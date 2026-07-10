import React, { useState } from "react";
import { User, Brain, Bell, Palette, Database, AlertTriangle, Upload, Download, Camera } from "lucide-react";

import { UserSettings } from "../types";

interface SettingsProps {
  settings: UserSettings;
  onSaveSettings: (newSettings: UserSettings) => void;
}

export default function Settings({ settings, onSaveSettings }: SettingsProps) {
  const [localSettings, setLocalSettings] = useState<UserSettings>(settings);

  const handleChange = (field: keyof UserSettings, value: any) => {
    setLocalSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    onSaveSettings(localSettings);
    // Could add a toast notification here
  };

  return (
    <div className="max-w-3xl space-y-8 animate-in fade-in duration-500 pb-28 mt-4">
      <h1 className="text-3xl font-black text-slate-900 tracking-tight">Cài đặt (Settings)</h1>

      <div className="space-y-6">
        
        {/* Profile */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6 relative">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-6">
            <User className="w-5 h-5 text-indigo-600" /> Hồ sơ (Profile)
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
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tên hiển thị</label>
                <input 
                  type="text" 
                  value={localSettings.displayName} 
                  onChange={(e) => handleChange("displayName", e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none" 
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ngôn ngữ giao diện</label>
                <select 
                  value={localSettings.uiLanguage}
                  onChange={(e) => handleChange("uiLanguage", e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none appearance-none"
                >
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Learning Preferences */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-8">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Brain className="w-5 h-5 text-indigo-600" /> Tùy chỉnh Học tập
          </h2>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-sm font-bold text-slate-700">Mục tiêu Hàng ngày (Daily Goal)</label>
              <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] font-black uppercase">{localSettings.dailyGoal} từ/ngày</span>
            </div>
            <input 
              type="range" 
              min="5" 
              max="100" 
              step="5"
              value={localSettings.dailyGoal}
              onChange={(e) => handleChange("dailyGoal", Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
            />
            <div className="flex justify-between text-[10px] font-bold text-slate-400 px-1">
              <span>5</span><span>15</span><span>30</span><span>50</span><span>100</span>
            </div>
          </div>

          <div className="h-px bg-slate-100 w-full"></div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">Tự động Phát âm (Auto-play Audio)</p>
              <p className="text-[11px] text-slate-500 font-medium">Phát âm thanh ngay khi thẻ từ vựng hiện ra</p>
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
              <p className="text-sm font-bold text-slate-700">Kiểm tra Khắt khe (Strict Mode)</p>
              <p className="text-[11px] text-slate-500 font-medium">Yêu cầu nhập liệu chính xác để xác nhận thuộc từ</p>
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

          <div className="space-y-3 pt-2">
            <div>
              <p className="text-sm font-bold text-slate-700">Mức độ ví dụ AI (AI Example Level)</p>
            </div>
            <div className="flex p-1 bg-slate-100 rounded-xl">
              <button 
                onClick={() => handleChange("aiLevel", "basic")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg ${localSettings.aiLevel === 'basic' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Cơ bản
              </button>
              <button 
                onClick={() => handleChange("aiLevel", "advanced")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg ${localSettings.aiLevel === 'advanced' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Nâng cao
              </button>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-6">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <Bell className="w-5 h-5 text-indigo-600" /> Thông báo (Notifications)
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">Giờ nhắc học (Study Reminder)</p>
              <p className="text-[11px] text-slate-500 font-medium">Nhắc nhở học tập hàng ngày vào lúc</p>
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
              <p className="text-sm font-bold text-slate-700">Cảnh báo mất Streak</p>
              <p className="text-[11px] text-slate-500 font-medium">Thông báo khẩn cấp nếu chưa hoàn thành mục tiêu ngày</p>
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
            <Palette className="w-5 h-5 text-indigo-600" /> Giao diện (Appearance)
          </h2>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-slate-700">Chế độ tối (Dark Mode)</p>
              <p className="text-[11px] text-slate-500 font-medium">Giảm mỏi mắt trong môi trường thiếu sáng</p>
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
              <p className="text-sm font-bold text-slate-700">Giảm hiệu ứng (Reduce Motion)</p>
              <p className="text-[11px] text-slate-500 font-medium">Tắt bớt hiệu ứng chuyển động khi sử dụng</p>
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
            <Database className="w-5 h-5 text-indigo-600" /> Quản lý Dữ liệu
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button className="w-full py-3.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-indigo-600 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2">
              <Upload className="w-4 h-4" /> Import CSV
            </button>
            <button className="w-full py-3.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:border-indigo-600 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2">
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="bg-rose-50/50 rounded-2xl p-8 border border-rose-100 space-y-6">
          <h2 className="text-lg font-black text-rose-700 flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" /> Vùng Nguy hiểm (Danger Zone)
          </h2>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white/60 rounded-xl border border-rose-100/50">
              <div>
                <p className="text-sm font-bold text-slate-800">Đặt lại Tiến độ (Reset Progress)</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">Xóa dữ liệu học tập nhưng giữ lại danh sách từ vựng</p>
              </div>
              <button className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-lg transition-colors shrink-0">
                Reset
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white/60 rounded-xl border border-rose-100/50">
              <div>
                <p className="text-sm font-bold text-slate-800">Xóa toàn bộ Dữ liệu</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">Hành động này không thể hoàn tác.</p>
              </div>
              <button className="px-6 py-2.5 border-2 border-rose-500 text-rose-600 hover:bg-rose-50 text-xs font-black rounded-lg transition-colors shrink-0">
                Xóa Hết
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Floating Save Button */}
      <div className="fixed bottom-0 left-0 right-0 md:left-64 p-6 save-btn-bg pointer-events-none flex justify-end z-40">
        <button 
          onClick={handleSave}
          className="px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-black shadow-lg shadow-indigo-200 transition-all pointer-events-auto flex items-center gap-2"
        >
          Lưu thay đổi
        </button>
      </div>
    </div>
  );
}
