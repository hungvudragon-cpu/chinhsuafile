import React, { useEffect, useState } from 'react';
import {
  FileText,
  Layers,
  Scissors,
  Wand2,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { getHealth } from './api';
import { PdfToWordPanel } from './components/PdfToWordPanel';
import { MergePanel } from './components/MergePanel';
import { SplitPanel } from './components/SplitPanel';
import { PageComposerPanel } from './components/PageComposerPanel';
import { WordStudioPanel } from './components/WordStudioPanel';

type ToolId = 'pdf2word' | 'merge' | 'split' | 'compose' | 'wordstudio';

export function App() {
  const [activeTool, setActiveTool] = useState<ToolId>('pdf2word');
  const [hasMsWord, setHasMsWord] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    getHealth()
      .then((res) => {
        setBackendOnline(true);
        setHasMsWord(res.has_ms_word);
      })
      .catch(() => setBackendOnline(false));
  }, []);

  const navItems: { id: ToolId; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'pdf2word',
      label: 'PDF → Word',
      desc: 'Chuẩn định dạng',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      id: 'merge',
      label: 'Ghép file',
      desc: 'Gộp PDF hoặc Word',
      icon: <Layers className="h-5 w-5" />,
    },
    {
      id: 'split',
      label: 'Tách theo trang',
      desc: 'Chọn & cắt từng trang',
      icon: <Scissors className="h-5 w-5" />,
    },
    {
      id: 'compose',
      label: 'Ghép theo trang',
      desc: 'Trộn trang nhiều file',
      icon: <Wand2 className="h-5 w-5" />,
    },
    {
      id: 'wordstudio',
      label: 'Word Studio',
      desc: 'So sánh, thay thế, PDF',
      icon: <Briefcase className="h-5 w-5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
        {/* Sidebar */}
        <aside className="w-full shrink-0 lg:w-72">
          <div className="sticky top-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3 px-2 py-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-black text-white">
                D
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                  DocuCraft
                </h1>
                <p className="text-xs text-slate-500">PDF & Word Studio</p>
              </div>
            </div>

            <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:block lg:space-y-1.5 lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const active = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTool(item.id)}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition lg:w-full lg:gap-3 lg:py-2.5 ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className={active ? 'text-white' : 'text-indigo-600'}>{item.icon}</span>
                    <div>
                      <p className="text-sm font-semibold leading-tight">{item.label}</p>
                      <p
                        className={`text-[11px] ${
                          active ? 'text-indigo-100' : 'text-slate-400'
                        }`}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              {backendOnline === true ? (
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> API Server sẵn sàng
                  </p>
                  <p className="text-slate-500">
                    Engine:{' '}
                    <span className="font-medium text-slate-700">
                      {hasMsWord ? 'Microsoft Word + pdf2docx' : 'pdf2docx'}
                    </span>
                  </p>
                </div>
              ) : backendOnline === false ? (
                <p className="flex items-center gap-1.5 font-semibold text-rose-600">
                  <AlertTriangle className="h-3.5 w-3.5" /> Chưa kết nối Backend (port 8000)
                </p>
              ) : (
                <p className="text-slate-400">Đang kiểm tra kết nối...</p>
              )}
            </div>
          </div>
        </aside>

        {/* Main workspace */}
        <main className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-sm">
          {activeTool === 'pdf2word' && <PdfToWordPanel hasMsWord={hasMsWord} />}
          {activeTool === 'merge' && <MergePanel />}
          {activeTool === 'split' && <SplitPanel />}
          {activeTool === 'compose' && <PageComposerPanel />}
          {activeTool === 'wordstudio' && <WordStudioPanel />}
        </main>
      </div>
    </div>
  );
}

export default App;
