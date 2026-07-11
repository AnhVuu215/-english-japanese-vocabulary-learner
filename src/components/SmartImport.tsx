import React, { useState, useRef } from "react";
import { UploadCloud, Link as LinkIcon, Lightbulb, ZoomIn, Maximize, BookOpen, Sparkles, Loader2, Check } from "lucide-react";
import { Word } from "../types";

interface SmartImportProps {
  onCreateDeckWithWords: (deckName: string, words: Partial<Word>[], source?: { title: string, type: 'pdf' | 'article' | 'image' | 'link', sourceUrl?: string }) => Promise<void>;
}

interface ExtractedCandidate {
  word: string;
  partOfSpeech: string;
  definition: string;
  context: string;
  selected: boolean;
}

export default function SmartImport({ onCreateDeckWithWords }: SmartImportProps) {
  const [extractionMode, setExtractionMode] = useState<"auto" | "manual">("auto");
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
    if (file.size > 25 * 1024 * 1024) {
      alert("File size exceeds 25MB limit.");
      return;
    }
    
    setIsLoading(true);
    setDeckName(`Import: ${file.name}`);

    try {
      // Create preview
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Str = e.target?.result as string;
        if (file.type.startsWith('image/')) {
          setPreviewContent({ type: 'image', data: base64Str });
        } else {
          setPreviewContent({ type: 'text', data: "PDF document selected. AI is extracting text..." });
        }

        // Send to backend
        const base64Data = base64Str.split(",")[1]; // remove data:mime/type;base64,
        const res = await fetch("/api/ai/smart-import/file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mimeType: file.type, data: base64Data })
        });

        if (!res.ok) throw new Error("Failed to process file");
        const data = await res.json();
        
        if (data.words && Array.isArray(data.words)) {
          setCandidates(data.words.map((w: any) => ({ ...w, selected: true })));
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleUrlFetch = async () => {
    if (!urlInput.trim()) return;
    setIsLoading(true);
    setDeckName(`Import: ${new URL(urlInput).hostname}`);
    setPreviewContent({ type: 'text', data: `Fetching content from ${urlInput}...` });

    try {
      const res = await fetch("/api/ai/smart-import/url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput })
      });

      if (!res.ok) throw new Error("Failed to fetch URL");
      const data = await res.json();
      
      if (data.words && Array.isArray(data.words)) {
        setCandidates(data.words.map((w: any) => ({ ...w, selected: true })));
        setPreviewContent({ type: 'text', data: `Successfully extracted ${data.words.length} words from the article.` });
      }
    } catch (err: any) {
      console.error(err);
      alert("Error: " + err.message);
      setPreviewContent({ type: null, data: "" });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCandidate = (index: number) => {
    setCandidates(prev => prev.map((c, i) => i === index ? { ...c, selected: !c.selected } : c));
  };

  const handleCreateDeck = async () => {
    const selectedWords = candidates.filter(c => c.selected).map(c => ({
      word: c.word,
      partOfSpeech: c.partOfSpeech,
      definition: c.definition,
      sampleSentence: c.context,
      language: "english" as any
    }));

    if (selectedWords.length === 0) {
      alert("Vui lòng chọn ít nhất 1 từ vựng!");
      return;
    }

    setIsLoading(true);
    try {
      let sourceType: 'pdf' | 'article' | 'image' | 'link' = 'article';
      if (previewContent.type === 'image') sourceType = 'image';
      else if (urlInput.trim()) sourceType = 'link';
      else if (deckName.toLowerCase().includes('.pdf')) sourceType = 'pdf';

      await onCreateDeckWithWords(deckName, selectedWords, {
        title: deckName,
        type: sourceType,
        sourceUrl: urlInput.trim() || undefined
      });
      alert("Tạo sổ từ và lưu tài liệu thành công!");
      setCandidates([]);
      setPreviewContent({ type: null, data: "" });
      setUrlInput("");
    } catch (err) {
      console.error(err);
      alert("Có lỗi xảy ra khi tạo sổ từ.");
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
            Extract high-value vocabulary from your favorite articles, PDFs, or images using our quiet intelligence engine.
          </p>
        </div>
        
        {/* Extraction Mode Toggle */}
        <div className="bg-slate-200/50 p-1 rounded-xl flex items-center shadow-inner">
          <button 
            onClick={() => setExtractionMode("auto")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${extractionMode === "auto" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            Automatic Extraction
          </button>
          <button 
            onClick={() => setExtractionMode("manual")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${extractionMode === "manual" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            Manual Selection
          </button>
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
            <h3 className="text-xl font-black text-slate-800 mb-1">Drop files here</h3>
            <p className="text-sm font-medium text-slate-500 px-4">PDFs, PNGs, or JPEGs are supported. Maximum file size 25MB.</p>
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
            <label className="text-sm font-bold text-slate-500 mb-2 block uppercase tracking-wider">Paste URL (News, Blog, or Essay)</label>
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
                {isLoading && urlInput ? <Loader2 className="w-5 h-5 animate-spin" /> : "Fetch"}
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
                <h4 className="text-sm font-black text-amber-800 uppercase tracking-wider mb-1">Pro Tip</h4>
                <p className="text-sm font-medium text-amber-700/80 leading-relaxed">Imported articles are parsed by AI to extract the most advanced vocabulary. Make sure the text is clear.</p>
              </div>
            </div>
          </div>

        </div>

        {/* Preview & Selection Area */}
        <div className="md:col-span-12 lg:col-span-7 flex flex-col h-[700px]">
          <div className="bg-white rounded-[24px] shadow-sm border border-slate-100 overflow-hidden flex flex-col h-full">
            
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="text-lg font-black text-slate-800">Preview & Refinement</h3>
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
                      <p className="font-bold uppercase tracking-widest text-[10px]">No document loaded</p>
                    </div>
                  ) : previewContent.type === 'image' ? (
                    <img src={previewContent.data} alt="Preview" className="w-full rounded-lg" />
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
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider">{candidates.length} Candidates</span>
                    <button 
                      onClick={() => {
                        const allSelected = candidates.every(c => c.selected);
                        setCandidates(prev => prev.map(c => ({ ...c, selected: !allSelected })));
                      }}
                      className="text-indigo-600 font-bold text-xs hover:underline uppercase tracking-wider"
                    >
                      {candidates.every(c => c.selected) ? "Deselect All" : "Select All"}
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
                  {candidates.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 space-y-2 pb-10">
                      {isLoading ? (
                        <>
                          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                          <p className="text-xs font-bold uppercase tracking-wider">AI is extracting...</p>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-8 h-8" />
                          <p className="text-xs font-bold uppercase tracking-wider text-center px-4">Words will appear here<br/>after extraction</p>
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
                          <span className="font-black text-slate-900 text-base tracking-tight">{candidate.word}</span>
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${candidate.selected ? 'bg-indigo-600' : 'bg-slate-100 border border-slate-300'}`}>
                            {candidate.selected && <Check className="w-3 h-3 text-white" />}
                          </div>
                        </div>
                        <div className="inline-block px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] rounded-md font-black uppercase tracking-widest mb-3">
                          {candidate.partOfSpeech}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-medium mb-2">{candidate.definition}</p>
                        {candidate.context && (
                          <p className="text-[10px] text-slate-400 italic border-l-2 border-slate-200 pl-2 leading-relaxed">"{candidate.context}"</p>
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
                      placeholder="Name your new deck..."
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
                        <span>Create Deck</span>
                        <BookOpen className="w-4 h-4" />
                      </>
                    )}
                  </button>
                  <p className="text-center text-[10px] font-black uppercase tracking-widest text-slate-400 mt-3">
                    {selectedCount} words selected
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
