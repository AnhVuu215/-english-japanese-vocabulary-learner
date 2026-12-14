import { viExtra, enExtra } from "./locales";

export const translations = {
  vi: {
    settings: {
      title: "Cài đặt",
      profile: "Hồ sơ",
      displayName: "Tên hiển thị",
      uiLanguage: "Ngôn ngữ giao diện",
      learningPrefs: "Tùy chỉnh Học tập",
      dailyGoal: "Mục tiêu Hàng ngày",
      wordsPerDay: "từ/ngày",
      newWordsPerDay: "Từ mới mỗi ngày",
      newWordsPerDayDesc: "Số từ chưa học tối đa được đưa vào phiên học mỗi ngày. Từ đến hạn ôn luôn được ưu tiên.",
      autoPlay: "Tự động Phát âm",
      autoPlayDesc: "Phát âm thanh ngay khi thẻ từ vựng hiện ra",
      strictMode: "Kiểm tra Khắt khe",
      strictModeDesc: "Yêu cầu nhập liệu chính xác để xác nhận thuộc từ",
      notifications: "Thông báo",
      reminderTime: "Giờ nhắc học",
      reminderDesc: "Nhắc nhở học tập hàng ngày vào lúc",
      streakWarning: "Cảnh báo mất Streak",
      streakDesc: "Thông báo khẩn cấp nếu chưa hoàn thành mục tiêu ngày",
      appearance: "Giao diện",
      darkMode: "Chế độ tối",
      darkModeDesc: "Giảm mỏi mắt trong môi trường thiếu sáng",
      reduceMotion: "Giảm hiệu ứng",
      reduceMotionDesc: "Tắt bớt hiệu ứng chuyển động khi sử dụng",
      dataManagement: "Quản lý Dữ liệu",
      importCsv: "Nhập CSV",
      exportCsv: "Xuất CSV",
      fullBackup: "Sao lưu toàn bộ (JSON)",
      fullBackupDesc: "Gồm bộ thẻ, từ vựng, tiến độ ôn tập (SRS), lịch sử, lịch học và cài đặt. CSV chỉ chứa từ vựng.",
      backupBtn: "Tải bản sao lưu",
      restoreBtn: "Khôi phục từ file",
      restoreSummary: "Bản sao lưu: {decks} bộ thẻ, {words} từ (tạo lúc {date}).",
      confirmRestore: "Khôi phục sẽ THAY THẾ toàn bộ dữ liệu hiện tại. Dữ liệu hiện tại sẽ được tự lưu vào thư mục backups/ trên máy chủ trước khi thay. Tiếp tục?",
      restoreSuccess: "Khôi phục thành công ({words} từ)! Ứng dụng sẽ tải lại.",
      restoreInvalidFile: "File không phải JSON hợp lệ.",
      dangerZone: "Vùng Nguy hiểm",
      resetProgress: "Đặt lại Tiến độ",
      resetDesc: "Xóa dữ liệu học tập nhưng giữ lại danh sách từ vựng",
      resetBtn: "Đặt lại",
      deleteAll: "Xóa toàn bộ Dữ liệu",
      deleteAllDesc: "Hành động này không thể hoàn tác.",
      deleteAllBtn: "Xóa Hết",
      saveChanges: "Lưu thay đổi",
      confirmReset: "Bạn có chắc chắn muốn đặt lại toàn bộ tiến độ học tập? (Danh sách từ vựng vẫn được giữ nguyên)",
      confirmDelete: "CẢNH BÁO: Bạn sẽ mất toàn bộ dữ liệu (từ vựng, thẻ, tiến độ). Hành động này KHÔNG THỂ HOÀN TÁC. Bạn chắc chắn chứ?",
      successReset: "Đã đặt lại tiến độ học tập thành công!",
      successDelete: "Đã xóa toàn bộ dữ liệu thành công!",
      errorGeneric: "Đã xảy ra lỗi.",
      importSuccess: "Đã nhập thành công {count} từ vựng!"
    },
    nav: {
      dashboard: "Bảng điều khiển",
      planner: "Lịch học",
      library: "Thư viện",
      flashcards: "Thẻ ghi nhớ",
      progress: "Tiến độ",
      settings: "Cài đặt",
      studySessions: "Phiên học",
      dailyGoal: "Mục tiêu: {count} từ",
      startSession: "Bắt đầu học",
      searchLibrary: "Tìm kiếm thư viện...",
      sessionProgress: "Tiến độ bài học"
    },
    ...viExtra
  },
  en: {
    settings: {
      title: "Settings",
      profile: "Profile",
      displayName: "Display Name",
      uiLanguage: "UI Language",
      learningPrefs: "Learning Preferences",
      dailyGoal: "Daily Goal",
      wordsPerDay: "words/day",
      newWordsPerDay: "New words per day",
      newWordsPerDayDesc: "Maximum unseen words introduced into your sessions each day. Due reviews always come first.",
      autoPlay: "Auto-play Audio",
      autoPlayDesc: "Play audio automatically when card is shown",
      strictMode: "Strict Mode",
      strictModeDesc: "Require exact typing to mark word as mastered",
      notifications: "Notifications",
      reminderTime: "Study Reminder",
      reminderDesc: "Daily study reminder time",
      streakWarning: "Streak Warning",
      streakDesc: "Urgent notification if daily goal is not met",
      appearance: "Appearance",
      darkMode: "Dark Mode",
      darkModeDesc: "Reduce eye strain in low-light environments",
      reduceMotion: "Reduce Motion",
      reduceMotionDesc: "Disable UI animations",
      dataManagement: "Data Management",
      importCsv: "Import CSV",
      exportCsv: "Export CSV",
      fullBackup: "Full backup (JSON)",
      fullBackupDesc: "Includes decks, words, SRS progress, review history, study plans and settings. CSV only contains words.",
      backupBtn: "Download backup",
      restoreBtn: "Restore from file",
      restoreSummary: "Backup: {decks} decks, {words} words (created {date}).",
      confirmRestore: "Restoring will REPLACE all current data. Current data is first saved to the backups/ folder on the server. Continue?",
      restoreSuccess: "Restore complete ({words} words)! The app will reload.",
      restoreInvalidFile: "The file is not valid JSON.",
      dangerZone: "Danger Zone",
      resetProgress: "Reset Progress",
      resetDesc: "Clear study data but keep vocabulary lists",
      resetBtn: "Reset",
      deleteAll: "Delete All Data",
      deleteAllDesc: "This action cannot be undone.",
      deleteAllBtn: "Delete All",
      saveChanges: "Save Changes",
      confirmReset: "Are you sure you want to reset all study progress? (Vocabulary will be kept)",
      confirmDelete: "WARNING: You will lose ALL data (words, decks, progress). This cannot be undone. Are you sure?",
      successReset: "Study progress reset successfully!",
      successDelete: "All data deleted successfully!",
      errorGeneric: "An error occurred.",
      importSuccess: "Successfully imported {count} words!"
    },
    nav: {
      dashboard: "Dashboard",
      planner: "Planner",
      library: "Library",
      flashcards: "Flashcards",
      progress: "Progress",
      settings: "Settings",
      studySessions: "Study Sessions",
      dailyGoal: "Daily Goal: {count} words",
      startSession: "Start Session",
      searchLibrary: "Search library...",
      sessionProgress: "Session Progress"
    },
    ...enExtra
  }
};

export type Language = 'vi' | 'en';

export type TranslateParams = Record<string, string | number>;

/** Looks up a dotted key ("settings.dailyGoal") and fills {placeholders}. Falls back to Vietnamese, then the key. */
export function translate(lang: Language, key: string, params?: TranslateParams): string {
  const lookup = (l: Language) => key.split('.').reduce<any>((node, k) => (node == null ? undefined : node[k]), translations[l]);
  let value = lookup(lang);
  if (typeof value !== 'string') value = lookup('vi');
  if (typeof value !== 'string') return key;
  if (params) {
    for (const [name, v] of Object.entries(params)) value = value.split(`{${name}}`).join(String(v));
  }
  return value;
}

export const useTranslation = (lang: Language) => {
  const t = (key: string, params?: TranslateParams) => translate(lang, key, params);
  return { t };
};
