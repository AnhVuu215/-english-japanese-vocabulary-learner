import { useI18n } from "../i18n";
import React, { useState } from "react";
import { Search, SlidersHorizontal, FileText, Newspaper, Image as ImageIcon, Link2, MoreVertical, Calendar, Languages, BookOpen, UploadCloud } from "lucide-react";
import { Resource } from "../types";

interface LibraryProps {
  resources: Resource[];
  onUploadClick: () => void;
}

export default function Library({ resources, onUploadClick }: LibraryProps) {
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<string>("All");

  const filters = [
    { label: t("library.filterAll"), value: "All" },
    { label: t("library.filterPdf"), value: "pdf" },
    { label: t("library.filterArticle"), value: "article" },
    { label: t("library.filterImage"), value: "image" },
    { label: t("library.filterLink"), value: "link" }
  ];

  const filteredResources = filter === "All" ? resources : resources.filter(r => r.type === filter);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'pdf': return <FileText className="w-8 h-8" />;
      case 'article': return <Newspaper className="w-8 h-8" />;
      case 'image': return <ImageIcon className="w-8 h-8" />;
      case 'link': return <Link2 className="w-8 h-8" />;
      default: return <FileText className="w-8 h-8" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'pdf': return "bg-red-100 text-red-600";
      case 'article': return "bg-blue-100 text-blue-600";
      case 'image': return "bg-amber-100 text-amber-600";
      case 'link': return "bg-emerald-100 text-emerald-600";
      default: return "bg-slate-100 text-slate-600";
    }
  };

  return (
    <div className="animate-in fade-in duration-500 max-w-[1200px] mx-auto pb-20">
      {/* Header & Search */}
      <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">{t("library.title")}</h2>
          <p className="text-sm text-slate-500">{t("library.subtitle")}</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-80 group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input 
              type="text" 
              placeholder={t("library.search")} 
              className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-hidden transition-shadow shadow-sm group-hover:shadow-md"
            />
          </div>
          <button className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:bg-slate-50 transition-colors shadow-sm">
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Filters */}
      <section className="flex flex-wrap gap-2 mb-8">
        {filters.map(f => (
          <button 
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
              filter === f.value 
                ? "bg-indigo-600 text-white shadow-md" 
                : "bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
            }`}
          >
            {f.label}
          </button>
        ))}
      </section>

      {/* Resources Grid */}
      {filteredResources.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredResources.map(resource => (
            <article key={resource.id} className="bg-white rounded-xl shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 p-6 flex flex-col h-full border border-slate-100">
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${getTypeColor(resource.type)}`}>
                  {getTypeIcon(resource.type)}
                </div>
                <button className="text-slate-400 hover:bg-slate-100 rounded-full p-1 transition-colors">
                  <MoreVertical className="w-5 h-5" />
                </button>
              </div>
              
              <h3 className="text-lg font-bold text-slate-900 mb-2 truncate" title={resource.title}>{resource.title}</h3>
              
              <div className="flex items-center gap-2 mb-4 text-slate-500">
                <span className="text-xs flex items-center font-medium">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  {new Date(resource.createdAt).toLocaleDateString(locale)}
                </span>
                <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                <span className="text-xs flex items-center font-medium text-indigo-600">
                  <Languages className="w-3.5 h-3.5 mr-1" />
                  {t("library.words", { count: resource.wordCount })}
                </span>
              </div>
              
              <div className={`rounded-lg p-3 mb-6 flex items-center justify-between ${resource.linkedDeckId ? 'bg-indigo-50/50' : 'bg-slate-50 border border-dashed border-slate-200'}`}>
                <div className="flex items-center gap-2 overflow-hidden">
                  <BookOpen className={`w-4 h-4 ${resource.linkedDeckId ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className={`text-sm truncate ${resource.linkedDeckId ? 'text-slate-900 font-medium' : 'text-slate-500 italic'}`}>
                    {resource.linkedDeckId ? resource.category || t("library.generalDeck") : t("library.notLinked")}
                  </span>
                </div>
                {resource.linkedDeckId ? (
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold uppercase tracking-wider">{t("library.linked")}</span>
                ) : (
                  <button className="text-indigo-600 hover:underline text-xs font-bold" onClick={onUploadClick}>{t("library.addToDeck")}</button>
                )}
              </div>
              
              <div className="mt-auto flex gap-2">
                <button className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-all shadow-md">
                  <BookOpen className="w-4 h-4" />
                  {t("library.quickStudy")}
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <FileText className="w-16 h-16 mb-4 opacity-50" />
          <p className="text-lg font-bold">{t("library.empty")}</p>
          <button onClick={onUploadClick} className="mt-6 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 active:scale-95 transition-all shadow-md">
            <UploadCloud className="w-4 h-4" />
            Smart Import
          </button>
        </div>
      )}
    </div>
  );
}
