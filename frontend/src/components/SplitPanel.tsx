import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Package,
  Scissors,
} from 'lucide-react';
import { inspectFiles, splitDocument } from '../api';
import type { InspectedFile } from '../api';
import { FileDropzone } from './FileDropzone';

export const SplitPanel: React.FC = () => {
  const [inspected, setInspected] = useState<InspectedFile | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [mode, setMode] = useState<'ranges' | 'extract_single' | 'each' | 'every_n'>('ranges');
  const [ranges, setRanges] = useState('1');
  const [everyN, setEveryN] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    files: { filename: string; download_url: string }[];
    zip_url: string | null;
  } | null>(null);

  const handleUpload = async (files: File[]) => {
    setInspecting(true);
    setError(null);
    setResult(null);
    setSelectedPages([]);
    try {
      const res = await inspectFiles([files[0]]);
      const info = res.files[0];
      setInspected(info);
      setRanges(`1-${Math.min(2, info.page_count)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đọc cấu trúc trang.');
    } finally {
      setInspecting(false);
    }
  };

  const togglePage = (page: number) => {
    const exists = selectedPages.includes(page);
    const next = exists
      ? selectedPages.filter((p) => p !== page)
      : [...selectedPages, page].sort((a, b) => a - b);
    setSelectedPages(next);
    if (next.length > 0) {
      setRanges(next.join(', '));
    }
  };

  const handleSplit = async () => {
    if (!inspected) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await splitDocument({
        fileId: inspected.file_id,
        mode,
        ranges,
        everyN,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tách file thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Tách file theo trang (PDF & Word)</h2>
        <p className="mt-1 text-sm text-slate-500">
          Xem trước từng trang, chọn trực tiếp trang muốn tách hoặc nhập dải trang (ví dụ: 1-3, 5).
        </p>
      </div>

      <FileDropzone
        accept=".pdf,.docx"
        label={
          inspected
            ? `Đang mở: ${inspected.filename} (${inspected.page_count} trang)`
            : 'Kéo thả file PDF hoặc Word (.docx) cần tách'
        }
        sublabel="Hệ thống sẽ tạo ảnh xem trước từng trang để bạn chọn dễ dàng"
        onFiles={handleUpload}
      />

      {inspecting && (
        <div className="flex items-center gap-2 text-sm text-indigo-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Đang phân tích và render ảnh xem trước các trang...</span>
        </div>
      )}

      {inspected && (
        <>
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Chế độ tách
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:border-indigo-500 focus:outline-none"
              >
                <option value="ranges">Tách mỗi cụm dải trang thành 1 file riêng</option>
                <option value="extract_single">Trích xuất các trang đã chọn thành 1 file</option>
                <option value="each">Tách mỗi trang thành 1 file riêng lẻ</option>
                <option value="every_n">Tách cố định mỗi N trang</option>
              </select>
            </div>

            {(mode === 'ranges' || mode === 'extract_single') && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Dải trang (hoặc click chọn trang bên dưới)
                </label>
                <input
                  type="text"
                  value={ranges}
                  onChange={(e) => setRanges(e.target.value)}
                  placeholder="Ví dụ: 1-3, 5, 7-9"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {mode === 'every_n' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Số trang mỗi file
                </label>
                <input
                  type="number"
                  min={1}
                  max={inspected.page_count}
                  value={everyN}
                  onChange={(e) => setEveryN(Math.max(1, Number(e.target.value)))}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Xem trước {inspected.page_count} trang (Bấm vào trang để chọn nhanh)
              </h3>
              {selectedPages.length > 0 && (
                <button
                  onClick={() => setSelectedPages([])}
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Bỏ chọn ({selectedPages.length})
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
              {inspected.pages.map((p) => {
                const active = selectedPages.includes(p.page);
                return (
                  <button
                    key={p.page}
                    type="button"
                    onClick={() => togglePage(p.page)}
                    className={`group relative overflow-hidden rounded-xl border-2 p-1.5 text-left transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                        : 'border-slate-200 bg-slate-50 hover:border-indigo-300'
                    }`}
                  >
                    <img
                      src={p.thumbnail_url}
                      alt={`Trang ${p.page}`}
                      className="aspect-[3/4] w-full rounded-lg bg-white object-contain"
                    />
                    <div className="mt-1.5 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-slate-700">Trang {p.page}</span>
                      {active && (
                        <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          Chọn
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        disabled={!inspected || loading}
        onClick={handleSplit}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
        {loading ? 'Đang tách file...' : 'Thực hiện tách file'}
      </button>

      {result && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="text-sm font-semibold text-emerald-950">
                Đã tách thành {result.files.length} file
              </span>
            </div>
            {result.zip_url && (
              <a
                href={result.zip_url}
                download
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Package className="h-4 w-4" />
                Tải tất cả (.ZIP)
              </a>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {result.files.map((f) => (
              <a
                key={f.filename}
                href={f.download_url}
                download={f.filename}
                className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-emerald-100/50"
              >
                <span className="truncate">{f.filename}</span>
                <Download className="h-4 w-4 shrink-0 text-emerald-600" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
