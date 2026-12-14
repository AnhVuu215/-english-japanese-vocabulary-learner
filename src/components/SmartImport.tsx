import { useI18n } from "../i18n";
import React, { useState, useRef } from "react";
import { UploadCloud, Link as LinkIcon, Lightbulb, ZoomIn, Maximize, BookOpen, Sparkles, Loader2, Check } from "lucide-react";
import { Word, LanguageType } from "../types";

interface SmartImportProps {
  onCreateDeckWithWords: (deckName: string, words: Partial<Word>[], language: LanguageType, source?: { title: string, type: 'pdf' | 'article' | 'image' | 'link', sourceUrl?: string }) => Promise<void>;
}

interface ExtractedCandidate {
  word: string;
  reading: string;
  partOfSpeech: string;
  definition: string;
  context: string;
  contextTranslation: string;
  level: string;
  selected: boolean;
}

const LANGUAGE_OPTIONS: { value: LanguageType; label: string }[] = [
  { value: "english", label: "English" },
  { value: "japanese", label: "日本語" },
];

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error || `${fallback} (HTTP ${res.status})`;
}

function readFileAsDataUrl(file: File, errorMessage: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(errorMessage));
    reader.readAsDataURL(file);
  });
}

export default function SmartImport({ onCreateDeckWithWords }: SmartImportProps) {
  const { t, locale } = useI18n();
  const [language, setLanguage] = useState<LanguageType>("english");
  const [maxWords, setMaxWords] = useState(10);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [candidates, setCandidates] = useState<ExtractedCandidate[]>([]);
  const [previewContent, setPreviewContent] = useState<{ type: 'text' | 'image' | null, data: string }>({ type: null, data: "" });
  const [deckName, setDeckName] = useState("Smart Import Deck");
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) await processFile(file);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await processFile(file);
  };

  const processFile = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      alert(t("smartImport.fileTooLarge"));
      return;
    }
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      alert(t("smartImport.unsupportedFile"));
      return;
    }

    setIsLoading(true);
    setCandidates([]);
    setUrlInput("");
    setDeckName(`Import: ${file.name}`);
    try {
      const dataUrl = await readFileAsDataUrl(file, t("smartImport.readError"));
      setPreviewContent(file.type.startsWith("image/")
        ? { type: "image", data: dataUrl }
        : { type: "text", data: t("smartImport.pdfSelected", { name: file.name }) });

      const res = await fetch("/api/ai/smart-import/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mimeType: file.type, data: dataUrl.split(",")[1], language, maxWords })
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, t("smartImport.fileFailed")));
      const data = await res.json();
      applyResults(data.words, t("smartImport.extractedFromFile", { count: data.words?.length ?? 0, name: file.name }));
    } catch (err: any) {
      console.error(err);
      alert(err.message);
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Shows extracted words; keeps an image preview in place, otherwise shows a status line.
  const applyResults = (words: any[] | undefined, message: string) => {
    const list = Array.isArray(words) ? words : [];
    setCandidates(list.map((w: any) => ({ ...w, selected: true })));
    const status = list.length > 0
      ? message
      : t("smartImport.noneFound", { language: t(language === "japanese" ? "smartImport.langJapanese" : "smartImport.langEnglish") });
    setPreviewContent(prev => (prev.type === "image" ? prev : { type: "text", data: status }));
    if (list.length === 0) alert(status);
  };

  const handleUrlFetch = async () => {
    const url = urlInput.trim();
    if (!url) return;
    let hostname: string;
    try {
      hostname = new URL(url).hostname;
    } catch {
      alert(t("smartImport.invalidUrl"));
      return;
    }

    setIsLoading(true);
    setCandidates([]);
    setDeckName(`Import: ${hostname}`);
    setPreviewContent({ type: "text", data: t("smartImport.fetching", { url }) });
    try {
      const res = await fetch("/api/ai/smart-import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, language, maxWords })
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, t("smartImport.pageFailed")));
      const data = await res.json();
      applyResults(data.words, t("smartImport.extractedFromPage", { count: data.words?.length ?? 0 }));
    } catch (err: any) {
      console.error(err);
      alert(err.message);
      setPreviewContent({ type: null, data: "" });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCandidate = (index: number) => {
    setCandidates(prev => prev.map((c, i) => i === index ? { ...c, selected: !c.selected } : c));
  };

  const handleCreateDeck = async () => {
    const selectedWords: Partial<Word>[] = candidates.filter(c => c.selected).map(c => ({
      word: c.word,
      pronunciation: c.reading,
      partOfSpeech: c.partOfSpeech,
      definition: c.definition,
      sampleSentence: c.context,
      sampleSentenceTranslation: c.contextTranslation,
      level: c.level
    }));

    if (selectedWords.length === 0) {
      alert(t("smartImport.selectAtLeastOne"));
      return;
    }

    setIsLoading(true);
    try {
      let sourceType: 'pdf' | 'article' | 'image' | 'link' = 'article';
      if (previewContent.type === 'image') sourceType = 'image';
      else if (urlInput.trim()) sourceType = 'link';
      else if (deckName.toLowerCase().includes('.pdf')) sourceType = 'pdf';

      await onCreateDeckWithWords(deckName, selectedWords, language, {
        title: deckName,
        type: sourceType,
        sourceUrl: urlInput.trim() || undefined
      });
      alert(t("smartImport.created"));
      setCandidates([]);
      setPreviewContent({ type: null, data: "" });
      setUrlInput("");
    } catch (err) {
      console.error(err);
      alert(t("smartImport.createFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCount = candidates.filter(c => c.selected).length;

  return (
    <div className="animate-in fade-in duration-500 max-w-[1200px] mx-auto pb-20">
      {/* Header */}
      <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h2 className="text-4xl font-black text-slate-900 tracking-tight">Smart Import</h2>
          <p className="text-lg text-slate-500 max-w-2xl mt-2 font-medium">
            {t("smartImport.subtitle")}
          </p>
        </div>
        
        {/* Source language + how many words to extract */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-200/50 p-1 rounded-xl flex items-center shadow-inner" role="radiogroup" aria-label={t("smartImport.sourceLanguage")}>
            {LANGUAGE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                role="radio"
                aria-checked={language === opt.value}
                disabled={isLoading}
                onClick={() => setLanguage(opt.value)}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${language === opt.value ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm font-bold text-slate-500">
            {t("smartImport.wordCount")}
            <select
              value={maxWords}
              disabled={isLoading}
              onChange={(e) => setMaxWords(Number(e.target.value))}
              className="h-10 px-3 bg-white border border-slate-200 rounded-lg text-slate-700 font-bold"
            >
              {[5, 10, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
      </header>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Upload & Input Area */}
        <div className="md:col-span-12 lg:col-span-5 flex flex-col gap-6">
          
          {/* Drop Zone */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`bg-white border-2 border-dashed rounded-[24px] p-10 flex flex-col items-center justify-center text-center transition-all duration-300 group cursor-pointer h-64 shadow-sm hover:shadow-md ${isDragging ? "border-indigo-500 bg-indigo-50" : "border-slate-200 hover:border-indigo-400"}`}
          >
            <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-transform duration-300 mb-4 ${isDragging ? "bg-indigo-100 text-indigo-600 scale-110" : "bg-slate-50 text-indigo-500 group-hover:scale-110"}`}>
              {isLoading && !urlInput ? <Loader2 className="w-8 h-8 animate-spin" /> : <UploadCloud className="w-8 h-8" />}
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-1">{t("smartImport.dropFiles")}</h3>
            <p className="text-sm font-medium text-slate-500 px-4">{t("smartImport.fileHint")}</p>
            <input 
              type="file" 
              accept=".pdf,image/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleFileSelect} 
            />
          </div>

          {/* URL Input Card */}
          <div className="bg-white p-6 rounded-[24px] shadow-sm border border-slate-100 focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-50 transition-all">
            <label className="text-sm font-bold text-slate-500 mb-2 block uppercase tracking-wider">{t("smartImport.pasteUrl")}</label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input 
                  type="text" 
                  placeholder="https://www.economist.com/..." 
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleUrlFetch()}
                  className="w-full pl-12 pr-4 h-12 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all outline-hidden text-sm font-medium"
                />
              </div>
              <button 
                onClick={handleUrlFetch}
                disabled={isLoading || !urlInput.trim()}
                className="h-12 px-8 bg-indigo-600 text-white rounded-xl font-black uppercase tracking-wider hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-50 disabled:active:scale-100 flex items-center justify-center min-w-[120px] shadow-md shadow-indigo-200"
              >
                {isLoading && urlInput ? <Loader2 className="w-5 h-5 animate-spin" /> : t("smartImport.fetch")}
              </button>
            </div>
          </div>

          {/* Quick Tips */}
          <div className="bg-amber-50/50 border border-amber-100 p-6 rounded-[24px]">
            <div className="flex items-start gap-4">
              <div className="p-2 bg-amber-100 text-amber-600 rounded-lg shrink-0">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-amber-800 uppercase tracking-wider mb-1">{t("smartImport.proTip")}</h4>
                <p className="text-sm font-medium text-amber-700/80 leading-relaxed">{t("smartImport.proTipText")}</p>
              </div>
            </div>
          </div>

        </div>

        {/* Preview & Selection Area */}
        <div className="md:col-span-12 lg:col-span-7 flex flex-col h-[700px]">
          <div className="bg-white rounded-[24px] shadow-sm border border-slate-100 overflow-hidden flex flex-col h-full">
            
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-lg font-black text-slate-800">{t("smartImport.preview")}</h3>
              <div className="flex gap-2">
                <button className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors">
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors">
                  <Maximize className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
              {/* Left: Document View */}
              <div className="w-full sm:w-1/2 p-6 overflow-y-auto bg-slate-50/50 border-r border-slate-100 no-scrollbar">
                <div className="bg-white shadow-sm min-h-full p-6 rounded-xl border border-slate-100 text-sm">
                  {!previewContent.type ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 opacity-50 py-20">
                      <BookOpen className="w-12 h-12" />
                      <p className="font-bold uppercase tracking-widest text-[10px]">{t("smartImport.noDocument")}</p>
                    </div>
                  ) : previewContent.type === 'image' ? (
                    <img src={previewContent.data} alt={t("smartImport.previewAlt")} className="w-full rounded-lg" />
                  ) : (
                    <div className="prose prose-sm prose-slate max-w-none">
                      <p className="text-slate-600 leading-relaxed font-medium">{previewContent.data}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Extracted Words */}
              <div className="w-full sm:w-1/2 flex flex-col bg-slate-50/30">
                <div className="p-4 bg-white border-b border-slate-100 shadow-xs z-10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider">{t("smartImport.candidates", { count: candidates.length })}</span>
                    <button 
                      onClick={() => {
                        const allSelected = candidates.every(c => c.selected);
                        setCandidates(prev => prev.map(c => ({ ...c, selected: !allSelected })));
                      }}
                      className="text-indigo-600 font-bold text-xs hover:underline uppercase tracking-wider"
                    >
                      {candidates.every(c => c.selected) ? t("smartImport.deselectAll") : t("smartImport.selectAll")}
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
                  {candidates.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 space-y-2 pb-10">
                      {isLoading ? (
                        <>
                          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                          <p className="text-xs font-bold uppercase tracking-wider">{t("smartImport.extracting")}</p>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-8 h-8" />
                          <p className="text-xs font-bold uppercase tracking-wider text-center px-4">{t("smartImport.wordsAppearHere")}<br/>{t("smartImport.afterExtraction")}</p>
                        </>
                      )}
                    </div>
                  ) : (
                    candidates.map((candidate, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => toggleCandidate(idx)}
                        className={`p-4 bg-white border rounded-xl transition-all cursor-pointer group ${candidate.selected ? 'border-indigo-500 ring-1 ring-indigo-500 shadow-sm' : 'border-slate-200 hover:border-indigo-300'}`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span lang={language === "japanese" ? "ja" : "en"} className="font-black text-slate-900 text-base tracking-tight">{candidate.word}</span>
                            {candidate.reading && <span className="block text-xs font-medium text-slate-500">{candidate.reading}</span>}
                          </div>
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${candidate.selected ? 'bg-indigo-600' : 'bg-slate-100 border border-slate-300'}`}>
                            {candidate.selected && <Check className="w-3 h-3 text-white" />}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {candidate.partOfSpeech && (
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] rounded-md font-black uppercase tracking-widest">{candidate.partOfSpeech}</span>
                          )}
                          {candidate.level && (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-[10px] rounded-md font-black tracking-widest">{candidate.level}</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-medium mb-2">{candidate.definition}</p>
                        {candidate.context && (
                          <div className="border-l-2 border-slate-200 pl-2 space-y-0.5">
                            <p lang={language === "japanese" ? "ja" : "en"} className="text-[11px] text-slate-500 italic leading-relaxed">"{candidate.context}"</p>
                            {candidate.contextTranslation && <p className="text-[10px] text-slate-400 leading-relaxed">{candidate.contextTranslation}</p>}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Footer Action */}
                <div className="p-5 bg-white border-t border-slate-100 shadow-[0_-4px_20px_rgba(0,0,0,0.02)] z-10">
                  <div className="mb-3">
                    <input 
                      type="text" 
                      value={deckName}
                      onChange={(e) => setDeckName(e.target.value)}
                      placeholder={t("smartImport.deckNamePlaceholder")}
                      className="w-full px-3 py-2 text-sm font-bold border-b-2 border-slate-100 focus:border-indigo-500 focus:outline-hidden bg-transparent transition-colors text-center"
                    />
                  </div>
                  <button 
                    onClick={handleCreateDeck}
                    disabled={selectedCount === 0 || isLoading}
                    className="w-full h-14 bg-indigo-600 text-white rounded-xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:translate-y-[-2px] transition-all active:scale-95 disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                      <>
                        <span>{t("smartImport.createDeck")}</span>
                        <BookOpen className="w-4 h-4" />
                      </>
                    )}
                  </button>
                  <p className="text-center text-[10px] font-black uppercase tracking-widest text-slate-400 mt-3">
                    {t("smartImport.wordsSelected", { count: selectedCount })}
                  </p>
                </div>

              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
