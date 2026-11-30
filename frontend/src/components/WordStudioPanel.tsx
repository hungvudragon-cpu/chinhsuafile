import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileDiff,
  FileOutput,
  FileSearch,
  Loader2,
  Plus,
  Replace,
  Trash2,
} from 'lucide-react';
import {
  compareWordFiles,
  convertWordToPdf,
  inspectWordText,
  wordFindReplace,
} from '../api';
import { FileDropzone } from './FileDropzone';

type SubTab = 'word2pdf' | 'compare' | 'replace' | 'inspect';

export const WordStudioPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('word2pdf');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Word -> PDF
  const [w2pFile, setW2pFile] = useState<File | null>(null);
  const [w2pRes, setW2pRes] = useState<{ filename: string; download_url: string } | null>(null);

  // Compare
  const [cmpA, setCmpA] = useState<File | null>(null);
  const [cmpB, setCmpB] = useState<File | null>(null);
  const [cmpRes, setCmpRes] = useState<Awaited<ReturnType<typeof compareWordFiles>> | null>(null);

  // Find & Replace
  const [frFile, setFrFile] = useState<File | null>(null);
  const [pairs, setPairs] = useState<{ find: string; replace: string }[]>([
    { find: '', replace: '' },
  ]);
  const [frRes, setFrRes] = useState<{
    total_replacements: number;
    filename: string;
    download_url: string;
  } | null>(null);

  // Inspect Text
  const [insFile, setInsFile] = useState<File | null>(null);
  const [insRes, setInsRes] = useState<Awaited<ReturnType<typeof inspectWordText>> | null>(null);

  const runWordToPdf = async () => {
    if (!w2pFile) return;
    setLoading(true);
    setError(null);
    setW2pRes(null);
    try {
      setW2pRes(await convertWordToPdf(w2pFile));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chuyển đổi thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const runCompare = async () => {
    if (!cmpA || !cmpB) return;
    setLoading(true);
    setError(null);
    setCmpRes(null);
    try {
      setCmpRes(await compareWordFiles(cmpA, cmpB));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'So sánh thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const runFindReplace = async () => {
    const valid = pairs.filter((p) => p.find.trim() !== '');
    if (!frFile || valid.length === 0) return;
    setLoading(true);
    setError(null);
    setFrRes(null);
    try {
      setFrRes(await wordFindReplace(frFile, valid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tìm & thay thế thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const runInspect = async (file: File) => {
    setInsFile(file);
    setLoading(true);
    setError(null);
    setInsRes(null);
    try {
      setInsRes(await inspectWordText(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đọc file thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const tabs: { id: SubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'word2pdf', label: 'Word → PDF', icon: <FileOutput className="h-4 w-4" /> },
    { id: 'compare', label: 'So sánh 2 file Word', icon: <FileDiff className="h-4 w-4" /> },
    { id: 'replace', label: 'Tìm & Thay thế hàng loạt', icon: <Replace className="h-4 w-4" /> },
    { id: 'inspect', label: 'Thống kê & Trích xuất', icon: <FileSearch className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Word Studio — Công cụ giữa các file Word</h2>
        <p className="mt-1 text-sm text-slate-500">
          Chuyển Word sang PDF, so sánh sự khác biệt giữa 2 bản Word, thay thế từ khóa hàng loạt và
          trích xuất nội dung.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setSubTab(t.id);
              setError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              subTab === t.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {subTab === 'word2pdf' && (
        <div className="space-y-4">
          <FileDropzone
            accept=".docx"
            label={w2pFile ? `Đã chọn: ${w2pFile.name}` : 'Kéo thả file Word (.docx) để xuất PDF'}
            onFiles={(f) => {
              setW2pFile(f[0]);
              setW2pRes(null);
            }}
          />
          <button
            disabled={!w2pFile || loading}
            onClick={runWordToPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Xuất file PDF chuẩn
          </button>
          {w2pRes && (
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                {w2pRes.filename}
              </div>
              <a
                href={w2pRes.download_url}
                download={w2pRes.filename}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
              >
                <Download className="h-4 w-4" /> Tải PDF
              </a>
            </div>
          )}
        </div>
      )}

      {subTab === 'compare' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <FileDropzone
              accept=".docx"
              label={cmpA ? `Bản gốc: ${cmpA.name}` : 'Chọn file Word bản gốc (A)'}
              onFiles={(f) => setCmpA(f[0])}
            />
            <FileDropzone
              accept=".docx"
              label={cmpB ? `Bản mới: ${cmpB.name}` : 'Chọn file Word bản mới (B)'}
              onFiles={(f) => setCmpB(f[0])}
            />
          </div>
          <button
            disabled={!cmpA || !cmpB || loading}
            onClick={runCompare}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            So sánh nội dung
          </button>

          {cmpRes && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap gap-3 text-xs font-semibold">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                  Giữ nguyên: {cmpRes.stats.equal}
                </span>
                <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">
                  Thêm mới: {cmpRes.stats.insert}
                </span>
                <span className="rounded-lg bg-rose-100 px-2.5 py-1 text-rose-800">
                  Đã xóa: {cmpRes.stats.delete}
                </span>
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-800">
                  Chỉnh sửa: {cmpRes.stats.replace}
                </span>
              </div>
              <div className="max-h-96 space-y-2 overflow-y-auto text-sm">
                {cmpRes.changes.map((c, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-100 p-2.5">
                    {c.type === 'equal' &&
                      c.old_lines.map((l, i) => (
                        <p key={i} className="text-slate-600">
                          {l}
                        </p>
                      ))}
                    {(c.type === 'delete' || c.type === 'replace') &&
                      c.old_lines.map((l, i) => (
                        <p key={i} className="rounded bg-rose-50 px-2 py-0.5 text-rose-800 line-through">
                          - {l}
                        </p>
                      ))}
                    {(c.type === 'insert' || c.type === 'replace') &&
                      c.new_lines.map((l, i) => (
                        <p key={i} className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          + {l}
                        </p>
                      ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'replace' && (
        <div className="space-y-4">
          <FileDropzone
            accept=".docx"
            label={frFile ? `Đã chọn: ${frFile.name}` : 'Chọn file Word (.docx) cần tìm & thay thế'}
            onFiles={(f) => {
              setFrFile(f[0]);
              setFrRes(null);
            }}
          />
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">Danh sách cặp từ thay thế</span>
              <button
                onClick={() => setPairs([...pairs, { find: '', replace: '' }])}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm dòng
              </button>
            </div>
            {pairs.map((pair, idx) => (
              <div key={idx} className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/50 p-2 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
                <input
                  type="text"
                  placeholder="Từ cần tìm..."
                  value={pair.find}
                  onChange={(e) => {
                    const next = [...pairs];
                    next[idx].find = e.target.value;
                    setPairs(next);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <span className="hidden text-slate-400 sm:inline">→</span>
                <input
                  type="text"
                  placeholder="Thay bằng..."
                  value={pair.replace}
                  onChange={(e) => {
                    const next = [...pairs];
                    next[idx].replace = e.target.value;
                    setPairs(next);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  onClick={() => setPairs(pairs.filter((_, i) => i !== idx))}
                  disabled={pairs.length === 1}
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            disabled={!frFile || loading}
            onClick={runFindReplace}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Thay thế & Xuất file
          </button>
          {frRes && (
            <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-sm font-semibold text-emerald-900">
                Đã thay thế {frRes.total_replacements} vị trí trong {frRes.filename}
              </div>
              <a
                href={frRes.download_url}
                download={frRes.filename}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
              >
                <Download className="h-4 w-4" /> Tải file
              </a>
            </div>
          )}
        </div>
      )}

      {subTab === 'inspect' && (
        <div className="space-y-4">
          <FileDropzone
            accept=".docx"
            label={insFile ? `Đã phân tích: ${insFile.name}` : 'Chọn file Word (.docx) để thống kê'}
            onFiles={(f) => runInspect(f[0])}
          />
          {insRes && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { label: 'Số từ', val: insRes.words },
                  { label: 'Ký tự', val: insRes.characters },
                  { label: 'Đoạn văn', val: insRes.paragraphs },
                  { label: 'Bảng biểu', val: insRes.tables },
                  { label: 'Hình ảnh', val: insRes.images },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-lg font-bold text-indigo-600">{stat.val}</p>
                    <p className="text-xs text-slate-500">{stat.label}</p>
                  </div>
                ))}
              </div>
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Nội dung trích xuất
                </h4>
                <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                  {insRes.preview_text || '(Không có nội dung văn bản)'}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
