import React, { useState } from "react";
import { BookA, Search, X, Loader2, Plus, Volume2 } from "lucide-react";

export default function FloatingDictionary() {
  const [isOpen, setIsOpen] = useState(false);
  const [word, setWord] = useState("");
  const [language, setLanguage] = useState<"english" | "japanese">("english");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!word.trim()) return;
    
    setIsLoading(true);
    setError("");
    setResult(null);
    
    try {
      const res = await fetch(`/api/dictionary/lookup?word=${encodeURIComponent(word)}&language=${language}`);
      if (!res.ok) throw new Error("Không tìm thấy từ");
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError("Không tìm thấy kết quả phù hợp. Hãy thử từ khác.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSpeak = (text: string) => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "japanese" ? "ja-JP" : "en-US";
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`fixed bottom-6 right-6 w-14 h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-xl hover:shadow-indigo-500/50 flex items-center justify-center transition-all duration-300 z-40 ${isOpen ? 'scale-0' : 'scale-100 hover:-translate-y-1'}`}
        title="Tra từ điển nhanh"
      >
        <BookA className="w-6 h-6" />
      </button>

      {/* Dictionary Panel */}
      <div 
        className={`fixed top-0 right-0 h-screen w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <h3 className="font-black text-slate-800 flex items-center gap-2">
            <BookA className="w-5 h-5 text-indigo-600" />
            Tra từ nhanh
          </h3>
          <button onClick={() => setIsOpen(false)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          <form onSubmit={handleLookup} className="space-y-4 mb-6">
            <div className="flex bg-slate-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setLanguage("english")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors ${language === "english" ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Tiếng Anh
              </button>
              <button
                type="button"
                onClick={() => setLanguage("japanese")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors ${language === "japanese" ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Tiếng Nhật
              </button>
            </div>
            
            <div className="relative">
              <input
                type="text"
                placeholder="Nhập từ cần tra..."
                value={word}
                onChange={(e) => setWord(e.target.value)}
                className="w-full pl-4 pr-12 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none shadow-sm"
              />
              <button
                type="submit"
                disabled={isLoading || !word.trim()}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
          </form>

          {error && !isLoading && (
            <div className="p-4 bg-rose-50 text-rose-600 text-sm font-medium rounded-xl border border-rose-100 text-center animate-in fade-in duration-300">
              {error}
            </div>
          )}

          {isLoading && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="p-6 bg-white border border-slate-100 rounded-3xl shadow-sm relative overflow-hidden">
                <div className="flex items-start justify-between mb-5">
                  <div className="space-y-3">
                    <div className="h-8 w-40 bg-slate-200 rounded-lg animate-pulse"></div>
                    <div className="h-5 w-24 bg-slate-100 rounded-md animate-pulse"></div>
                  </div>
                  <div className="h-11 w-11 bg-slate-100 rounded-full animate-pulse"></div>
                </div>
                
                <div className="h-5 w-20 bg-indigo-50 rounded-lg mb-5 animate-pulse"></div>
                
                <div className="space-y-3 mb-6">
                  <div className="h-4 w-full bg-slate-100 rounded-md animate-pulse"></div>
                  <div className="h-4 w-full bg-slate-100 rounded-md animate-pulse"></div>
                  <div className="h-4 w-4/5 bg-slate-100 rounded-md animate-pulse"></div>
                </div>
                
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="h-4 w-5/6 bg-slate-200 rounded-md animate-pulse mb-3"></div>
                  <div className="h-4 w-2/3 bg-slate-200 rounded-md animate-pulse"></div>
                </div>
              </div>
            </div>
          )}

          {result && !isLoading && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 bg-gradient-to-br from-indigo-50/80 to-white border border-indigo-100/60 rounded-3xl shadow-sm relative overflow-hidden">
                {/* Decorative background element */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
                
                <div className="flex items-start justify-between mb-4 relative z-10">
                  <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">{result.word}</h2>
                    {result.pronunciation && (
                      <p className="text-indigo-500 font-medium font-mono text-sm mt-1.5 bg-indigo-50/50 inline-block px-2 py-0.5 rounded-md">
                        {result.pronunciation}
                      </p>
                    )}
                  </div>
                  <button 
                    onClick={() => handleSpeak(result.word)}
                    className="p-3 bg-white text-indigo-600 rounded-full hover:bg-indigo-600 hover:text-white transition-all shadow-xs border border-indigo-50 group"
                  >
                    <Volume2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  </button>
                </div>
                
                {result.partOfSpeech && (
                  <span className="inline-block px-3 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-[10px] font-black uppercase tracking-wider mb-4 shadow-xs">
                    {result.partOfSpeech}
                  </span>
                )}
                
                <p className="text-slate-700 text-base leading-relaxed font-medium mb-2 relative z-10">
                  {result.definition}
                </p>
                
                {result.example && (
                  <div className="mt-5 p-4 bg-white rounded-2xl border border-slate-100 shadow-xs relative z-10">
                    <div className="absolute -top-2.5 -left-1 text-4xl text-indigo-200 font-serif leading-none h-6 w-6">"</div>
                    <p className="text-sm font-medium text-slate-700 italic relative z-10 leading-relaxed pt-1">
                      {result.example}
                    </p>
                    {result.exampleTranslation && (
                      <p className="text-sm font-medium text-indigo-600 mt-2 border-t border-slate-50 pt-2">
                        {result.exampleTranslation}
                      </p>
                    )}
                  </div>
                )}
              </div>
              
              <button className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-sm font-black flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-200 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0">
                <Plus className="w-5 h-5" />
                Lưu vào Thư viện
              </button>
            </div>
          )}
        </div>
      </div>
      
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"
          onClick={() => setIsOpen(false)}
        ></div>
      )}
    </>
  );
}
