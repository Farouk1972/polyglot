import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  FolderOpen
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import ExerciseGenerator from './components/ExerciseGenerator';
import { Lesson } from './types';

type PhaseTab =
  | 'encounter'
  | 'complexity'
  | 'resolution'
  | 'dialogue'
  | 'vocab'
  | 'expressions'
  | 'practice';

export default function App() {
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [fileName, setFileName] = useState<string>('No file loaded');
  const [currentFileList, setCurrentFileList] = useState<FileSystemFileHandle[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [activeTab, setActiveTab] = useState<PhaseTab>('encounter');
  const [showArabic, setShowArabic] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await openFile(file);
      // Reset directory navigation
      setCurrentFileList([]);
      setCurrentIndex(-1);
    }
  };

  const openFile = async (file: File) => {
    try {
      const text = await file.text();
      const lesson: Lesson = JSON.parse(text);
      setCurrentLesson(lesson);
      setFileName(file.name);
    } catch (err) {
      console.error('Error parsing JSON:', err);
      alert('Failed to parse the loaded JSON file.');
    }
  };

  const openDirectory = async () => {
    if (!('showDirectoryPicker' in window)) {
      alert(
        'Your browser does not support folder navigation. Use Open Lesson JSON instead.'
      );
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const dirHandle = await (window as any).showDirectoryPicker();
      const files: FileSystemFileHandle[] = [];
      for await (const entry of dirHandle.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.json')) {
          files.push(entry);
        }
      }
      // Sort files by name
      files.sort((a, b) => a.name.localeCompare(b.name));
      setCurrentFileList(files);

      if (files.length === 0) {
        alert('No JSON files found in this folder.');
        return;
      }
      // Open first file
      const firstFile = await files[0].getFile();
      await openFile(firstFile);
      setCurrentIndex(0);
    } catch (err) {
      console.error('Error selecting directory:', err);
    }
  };

  const navigate = async (delta: number) => {
    if (currentFileList.length === 0) return;
    const newIndex = currentIndex + delta;
    if (newIndex < 0 || newIndex >= currentFileList.length) return;
    
    try {
      const fileEntry = currentFileList[newIndex];
      const file = await fileEntry.getFile();
      await openFile(file);
      setCurrentIndex(newIndex);
    } catch (err) {
      console.error('Failed to navigate to file:', err);
    }
  };

  const exportCurrentLesson = () => {
    if (!currentLesson) return;
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentLesson, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `${currentLesson.language}_${currentLesson.cefr}_Lesson_${currentLesson.lesson_number}.json`);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
    } catch (err) {
      console.error('Failed to export lesson:', err);
    }
  };

  const renderContentArea = () => {
    if (!currentLesson) {
      return <div className="text-slate-400">Load a lesson to begin.</div>;
    }

    const phases = currentLesson.narrative_phases || {};
    
    switch (activeTab) {
      case 'encounter':
        return <div className="whitespace-pre-wrap">{phases.encounter || 'No encounter text.'}</div>;
      case 'complexity':
        return <div className="whitespace-pre-wrap">{phases.complexity || 'No complexity text.'}</div>;
      case 'resolution':
        return <div className="whitespace-pre-wrap">{phases.resolution || 'No resolution text.'}</div>;
      case 'dialogue':
        return <div className="whitespace-pre-wrap">{currentLesson.dialogue || 'No dialogue.'}</div>;
      case 'vocab': {
        const vocab = currentLesson.vocabulary || [];
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {vocab.map((v, i) => (
              <div key={i} className="bg-[#0e121c] p-3 rounded-xl border-l-[3px] border-blue-500 text-sm">
                <div className="flex flex-wrap items-baseline gap-1 mb-1">
                  <strong className="text-white text-base">{v.word}</strong>
                  {v.ipa && <span className="text-indigo-300 font-mono text-xs bg-indigo-900/30 px-1.5 py-0.5 rounded ml-1">IPA: {v.ipa}</span>}
                </div>
                <div className="text-slate-300 mb-1">
                  {v.article ? `${v.article} ` : ''}{v.plural || ''}
                </div>
                {v.arabic && <div className="text-emerald-400 font-arabic mb-1" dir="rtl">🇸🇦 {v.arabic}</div>}
                <div className="text-slate-400 text-xs mb-2">{v.meaning}</div>
                {v.examples && v.examples.length > 0 && (
                  <details className="text-xs text-slate-300">
                    <summary className="cursor-pointer font-medium mb-1 hover:text-white transition-colors">
                      📝 Examples
                    </summary>
                    <ul className="pl-3 space-y-1 list-disc">
                      {v.examples.map((ex, exIdx) => (
                        <li key={exIdx}>{ex}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            ))}
          </div>
        );
      }
      case 'expressions': {
        const exp = currentLesson.expressions_100 || [];
        return (
          <div className="columns-1 md:columns-2 gap-4">
            <ul className="text-sm space-y-1">
              {exp.map((e, i) => (
                <li key={i} className="break-inside-avoid">{e}</li>
              ))}
            </ul>
          </div>
        );
      }
      case 'practice':
        return <ExerciseGenerator lesson={currentLesson} />;
      default:
        return null;
    }
  };

  const renderArabicArea = () => {
    if (!currentLesson || !showArabic) return null;
    
    let arabicText = '';
    const arabicObj = currentLesson.arabic_sync || {};

    if (activeTab === 'encounter') arabicText = arabicObj.encounter || '';
    else if (activeTab === 'complexity') arabicText = arabicObj.complexity || '';
    else if (activeTab === 'resolution') arabicText = arabicObj.resolution || '';
    else if (activeTab === 'dialogue') arabicText = arabicObj.dialogue || '';

    if (!arabicText) return null;

    return (
      <div className="bg-[#0f1420] border-l-4 border-emerald-500 p-4 mt-4 rounded-lg font-arabic text-right text-[0.95rem]" dir="rtl">
        <strong className="block mb-2 font-sans text-left text-sm text-slate-300" dir="ltr">
          🇸🇦 Arabic translation:
        </strong>
        {arabicText}
      </div>
    );
  };

  return (
    <div className="min-h-screen p-4 md:p-8 flex items-center justify-center font-sans text-[#eef2ff]">
      <div className="w-full max-w-[1400px] bg-[#0f1117] rounded-[2rem] border border-[#2a2e3a] overflow-hidden flex flex-col max-h-[90vh] shadow-2xl">
        {/* Header */}
        <header className="bg-[#080b10] p-4 md:px-8 border-b border-[#232732] flex flex-wrap justify-between items-center gap-4 shrink-0">
          <div className="text-xl md:text-2xl font-bold bg-gradient-to-br from-cyan-200 to-purple-400 bg-clip-text text-transparent flex items-center gap-2">
            <BookOpen className="text-cyan-200" size={24} />
            POLYGLOT CORE OS
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              className="hidden"
              onChange={handleFileChange}
            />
            
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 bg-[#232834] hover:bg-blue-500 text-white px-4 py-2 rounded-full text-sm font-medium transition-colors"
            >
              <FileJson size={16} />
              Open Lesson JSON
            </button>
            
            <button
              onClick={openDirectory}
              className="flex items-center gap-2 bg-[#2d3a5e] hover:bg-blue-500 text-white px-4 py-2 rounded-full text-sm font-medium transition-colors"
            >
              <FolderOpen size={16} />
              Open Folder
            </button>

            <button
              onClick={exportCurrentLesson}
              disabled={!currentLesson}
              className="flex items-center gap-2 bg-[#2d3a5e] hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-[#2d3a5e] text-white px-4 py-2 rounded-full text-sm font-medium transition-colors"
            >
              <FileJson size={16} />
              Save JSON
            </button>

            <a
              href="/api/export-lessons"
              download
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-full text-sm font-medium transition-colors ml-auto mr-4"
            >
              <Download size={16} />
              Download Master Package (ZIP)
            </a>

            <div className="flex items-center gap-1 bg-[#1a1e27] rounded-full p-1">
              <button
                onClick={() => navigate(-1)}
                disabled={currentIndex <= 0}
                className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-blue-500 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => navigate(1)}
                disabled={currentFileList.length === 0 || currentIndex >= currentFileList.length - 1}
                className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-blue-500 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
            
            <span className="text-slate-400 text-sm ml-2 truncate max-w-[200px]">
              {fileName}
            </span>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex flex-col md:flex-row gap-6 p-6 md:p-8 overflow-hidden min-h-0 flex-1">
          {/* Left Panel */}
          <div className="flex-[3] min-w-[280px] bg-[#11141c] rounded-3xl p-6 border border-[#262c38] flex flex-col min-h-0">
            <div className="flex flex-wrap items-center gap-3 mb-4 shrink-0">
              <h2 className="text-xl md:text-2xl font-semibold">
                {currentLesson 
                  ? `${currentLesson.language} · Lesson ${currentLesson.lesson_number}: ${currentLesson.title || currentLesson.setting}`
                  : '—'}
              </h2>
              {currentLesson?.cefr && (
                <span className="px-3 py-1 bg-purple-900/40 text-purple-200 border border-purple-500/50 rounded-full text-sm font-bold tracking-wide shadow-sm shadow-purple-900">
                  {currentLesson.cefr}
                </span>
              )}
            </div>
            
            {/* Tabs */}
            <div className="flex flex-wrap gap-2 mb-6 pb-3 border-b border-[#262c38] shrink-0">
              {[
                { id: 'encounter', icon: '📖', label: 'Encounter' },
                { id: 'complexity', icon: '⚡', label: 'Complexity' },
                { id: 'resolution', icon: '🌟', label: 'Resolution' },
                { id: 'dialogue', icon: '💬', label: 'Dialogue' },
                { id: 'vocab', icon: '📚', label: `Vocabulary (${currentLesson?.vocabulary?.length || 10})` },
                { id: 'expressions', icon: '🗣️', label: '100 Expressions' },
                { id: 'practice', icon: '🧠', label: 'Practice' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as PhaseTab)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                    activeTab === tab.id 
                      ? 'bg-[#2d3a5e] text-white' 
                      : 'text-slate-400 hover:text-white hover:bg-[#1a1e27]'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* Scrollable Content Box */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0b0e16] p-5 rounded-2xl text-[0.95rem] leading-relaxed">
              {renderContentArea()}
            </div>
            
            {/* Optional Arabic Rendering */}
            {renderArabicArea()}

            {/* Footer Stats */}
            <div className="mt-4 text-xs text-slate-400 shrink-0">
              {currentLesson && (
                <>✅ {currentLesson.vocabulary?.length || 0} vocabulary words | {currentLesson.expressions_100?.length || 0} expressions</>
              )}
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="flex-1 min-w-[240px] bg-[#11141c] rounded-3xl p-6 border border-[#262c38] flex flex-col gap-4 overflow-y-auto custom-scrollbar">
            <h3 className="font-bold flex items-center gap-2 mb-2 text-lg text-emerald-400">
              🎯 Mastery HUD
            </h3>
            
            <div className="text-sm space-y-2 text-slate-300">
              {currentLesson ? (
                <>
                  <div><strong className="text-white">🗣️ Protagonist:</strong> {currentLesson.protagonist}</div>
                  <div><strong className="text-white">📍 Setting:</strong> {currentLesson.setting}</div>
                  <div><strong className="text-white">⚠️ Conflict:</strong> {currentLesson.conflict}</div>
                  <div><strong className="text-white">📖 CEFR:</strong> {currentLesson.cefr}</div>
                  <div><strong className="text-white">🔢 Lesson ID:</strong> {currentLesson.lesson_id}</div>
                </>
              ) : (
                <div className="text-slate-500">—</div>
              )}
            </div>

            <div className="bg-[#0e121c] p-4 rounded-xl mt-2">
              <strong className="block text-white mb-2 text-sm bg-[#1a1e27] px-2 py-1 rounded inline-block">📐 Grammar Deconstruction</strong>
              <div className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">
                {currentLesson?.grammar_point || '—'}
              </div>
            </div>

            <div className="bg-[#0e121c] p-4 rounded-xl">
              <strong className="block text-white mb-2 text-sm bg-[#1a1e27] px-2 py-1 rounded inline-block">🔄 Conjugation Matrix</strong>
              <pre className="bg-[#0a0c12] p-3 rounded-lg overflow-x-auto text-xs text-slate-300 font-mono border border-[#1e2330]">
                {currentLesson?.conjugation_table || '—'}
              </pre>
            </div>

            <div className="bg-[#0e121c] p-4 rounded-xl mt-auto">
              <strong className="block text-white mb-3 text-sm">🇸🇦 Arabic sync toggle</strong>
              <button
                onClick={() => setShowArabic(!showArabic)}
                className={`w-full py-2 px-4 rounded-full text-sm font-medium transition-colors ${
                  showArabic 
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white' 
                    : 'bg-[#2d3a5e] hover:bg-blue-500 text-white'
                }`}
              >
                {showArabic ? 'Hide Arabic' : 'Show Arabic'}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
