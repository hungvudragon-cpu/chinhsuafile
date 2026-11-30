import React, { useState } from 'react';
import { CheckCircle2, Download, FileText, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { convertPdfToWord } from '../api';
import { FileDropzone } from './FileDropzone';

interface Props {
  hasMsWord: boolean;
}

export const PdfToWordPanel: React.FC<Props> = ({ hasMsWord }) => {
  const [file, setFile] = useState<File | null>(null);
  const [engine, setEngine] = useState<'auto' | 'word' | 'pdf2docx'>('auto');
  const [startPage, setStartPage] = useState<string>('');
  const [endPage, setEndPage] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    filename: string;
    engine_used: string;
    download_url: string;
  } | null>(null);

  const handleConvert = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const s = startPage.trim() ? parseInt(startPage.trim(), 10) : undefined;
      const e = endPage.trim() ? parseInt(endPage.trim(), 10) : undefined;
      const res = await convertPdfToWord(file, engine, s, e);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi chuyển đổi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Chuyển PDF sang Word (.docx)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Giữ nguyên cấu trúc bảng biểu, font tiếng Việt, hình ảnh và bố cục chuẩn chỉ.
        </p>
      </div>

      <FileDropzone
        accept=".pdf"
        label={file ? `Đã chọn: ${file.name}` : 'Kéo thả file PDF vào đây hoặc bấm để chọn'}
        sublabel={
          file
            ? `Dung lượng: ${(file.size / 1024 / 1024).toFixed(2)} MB`
            : 'Hỗ trợ file PDF văn bản, bảng biểu, tài liệu nhiều cột'
        }
        onFiles={(files) => {
          const picked = files[0];
          if (!picked.name.toLowerCase().endsWith('.pdf')) {
            setFile(null);
            setResult(null);
            setError('Vui lòng chọn file có định dạng .pdf hợp lệ.');
            return;
          }
          setFile(picked);
          setResult(null);
          setError(null);
        }}
      />

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Công nghệ chuyển đổi (Engine)
          </label>
          <select
            value={engine}
            onChange={(e) => setEngine(e.target.value as 'auto' | 'word' | 'pdf2docx')}
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="auto">
              Tự động (pdf2docx Engine — Nhanh & ổn định)
            </option>
            {hasMsWord && (
              <option value="word">Microsoft Word Reflow (Giữ layout phức tạp, timeout 30s)</option>
            )}
            <option value="pdf2docx">pdf2docx Engine (Chỉ định trực tiếp)</option>
          </select>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            {hasMsWord
              ? 'Hệ thống phát hiện Microsoft Word cài sẵn — giữ bố cục bảng và tiếng Việt cực chuẩn.'
              : 'Đang dùng pdf2docx Engine.'}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Giới hạn trang (tùy chọn)
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={1}
              placeholder="Từ trang"
              value={startPage}
              onChange={(e) => setStartPage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <span className="text-slate-400">→</span>
            <input
              type="number"
              min={1}
              placeholder="Đến trang"
              value={endPage}
              onChange={(e) => setEndPage(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">Để trống nếu muốn chuyển toàn bộ file.</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          disabled={!file || loading}
          onClick={handleConvert}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {loading ? 'Đang chuyển đổi...' : 'Chuyển sang Word (.docx)'}
        </button>
      </div>

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">Chuyển đổi thành công!</p>
              <p className="text-xs text-emerald-700">
                File: <span className="font-medium">{result.filename}</span> • Engine:{' '}
                <span className="font-mono">{result.engine_used}</span>
              </p>
            </div>
          </div>
          <a
            href={result.download_url}
            download={result.filename}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Tải file Word
          </a>
        </div>
      )}
    </div>
  );
};
