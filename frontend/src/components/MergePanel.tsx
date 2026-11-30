import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Layers,
  Loader2,
  Trash2,
} from 'lucide-react';
import { mergeDocuments } from '../api';
import { FileDropzone } from './FileDropzone';

export const MergePanel: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [pageBreak, setPageBreak] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ filename: string; download_url: string } | null>(null);

  const addFiles = (incoming: File[]) => {
    setError(null);
    setResult(null);
    const next = [...files, ...incoming];
    const exts = new Set(next.map((f) => f.name.split('.').pop()?.toLowerCase()));
    if (exts.size > 1) {
      setError('Vui lòng chỉ ghép các file cùng định dạng (.pdf với .pdf, hoặc .docx với .docx).');
      return;
    }
    setFiles(next);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setFiles(copy);
  };

  const remove = (idx: number) => {
    setFiles(files.filter((_, i) => i !== idx));
  };

  const isDocx = files.length > 0 && files[0].name.toLowerCase().endsWith('.docx');

  const handleMerge = async () => {
    if (files.length < 2) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await mergeDocuments(files, pageBreak);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ghép file thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Ghép nhiều file (Merge PDF / Word)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Gộp nhiều file PDF hoặc nhiều file Word (.docx) thành một tài liệu duy nhất, giữ nguyên
          định dạng.
        </p>
      </div>

      <FileDropzone
        accept=".pdf,.docx"
        multiple
        label="Kéo thả nhiều file PDF hoặc Word (.docx) vào đây"
        sublabel="Có thể chọn nhiều file cùng lúc rồi sắp xếp lại thứ tự bên dưới"
        onFiles={addFiles}
      />

      {files.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">
              Thứ tự ghép ({files.length} file)
            </span>
            <button
              onClick={() => setFiles([])}
              className="text-xs font-medium text-rose-600 hover:underline"
            >
              Xóa tất cả
            </button>
          </div>
          <ul className="space-y-2">
            {files.map((f, idx) => (
              <li
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <div className="flex items-center gap-3 truncate">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                    {idx + 1}
                  </span>
                  <span className="truncate text-sm font-medium text-slate-800">{f.name}</span>
                  <span className="text-xs text-slate-400">
                    ({(f.size / 1024).toFixed(0)} KB)
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    title="Lên"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => move(idx, 1)}
                    disabled={idx === files.length - 1}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                    title="Xuống"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => remove(idx)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100"
                    title="Xóa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {isDocx && (
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={pageBreak}
                onChange={(e) => setPageBreak(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Tự động ngắt trang mới giữa mỗi file Word</span>
            </label>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        disabled={files.length < 2 || loading}
        onClick={handleMerge}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
        {loading ? 'Đang ghép file...' : 'Ghép các file lại'}
      </button>

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">Ghép file thành công!</p>
              <p className="text-xs text-emerald-700">{result.filename}</p>
            </div>
          </div>
          <a
            href={result.download_url}
            download={result.filename}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Tải file đã ghép
          </a>
        </div>
      )}
    </div>
  );
};
