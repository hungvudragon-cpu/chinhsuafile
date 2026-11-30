import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
  Wand2,
} from 'lucide-react';
import { composePages, inspectFiles } from '../api';
import type { InspectedFile } from '../api';
import { FileDropzone } from './FileDropzone';

interface ComposedItem {
  uid: string;
  file_id: string;
  filename: string;
  page: number;
  thumbnail_url: string;
  rotation: number;
}

export const PageComposerPanel: React.FC = () => {
  const [sourceFiles, setSourceFiles] = useState<InspectedFile[]>([]);
  const [fileType, setFileType] = useState<'pdf' | 'docx' | null>(null);
  const [composed, setComposed] = useState<ComposedItem[]>([]);
  const [outputName, setOutputName] = useState('tai_lieu_ghep_trang');
  const [inspecting, setInspecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ filename: string; download_url: string } | null>(null);

  const handleUpload = async (files: File[]) => {
    setError(null);
    setResult(null);
    const exts = new Set(files.map((f) => f.name.split('.').pop()?.toLowerCase()));
    if (exts.size > 1) {
      setError('Vui lòng chọn các file cùng định dạng (.pdf hoặc .docx).');
      return;
    }
    const ext = Array.from(exts)[0] as 'pdf' | 'docx';
    if (fileType && fileType !== ext) {
      setError(`Bạn đang ghép các trang ${fileType.toUpperCase()}. Hãy xóa danh sách cũ nếu muốn đổi định dạng.`);
      return;
    }

    setInspecting(true);
    try {
      const res = await inspectFiles(files);
      setFileType(ext);
      setSourceFiles((prev) => [...prev, ...res.files]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đọc file.');
    } finally {
      setInspecting(false);
    }
  };

  const addPage = (file: InspectedFile, pageNum: number, thumbUrl: string) => {
    setComposed((prev) => [
      ...prev,
      {
        uid: `${file.file_id}-${pageNum}-${Math.random().toString(36).slice(2, 7)}`,
        file_id: file.file_id,
        filename: file.filename,
        page: pageNum,
        thumbnail_url: thumbUrl,
        rotation: 0,
      },
    ]);
  };

  const addAllFromFile = (file: InspectedFile) => {
    const items = file.pages.map((p) => ({
      uid: `${file.file_id}-${p.page}-${Math.random().toString(36).slice(2, 7)}`,
      file_id: file.file_id,
      filename: file.filename,
      page: p.page,
      thumbnail_url: p.thumbnail_url,
      rotation: 0,
    }));
    setComposed((prev) => [...prev, ...items]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= composed.length) return;
    const copy = [...composed];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setComposed(copy);
  };

  const rotateItem = (idx: number) => {
    setComposed((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, rotation: (item.rotation + 90) % 360 } : item
      )
    );
  };

  const removeItem = (idx: number) => {
    setComposed((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCompose = async () => {
    if (!fileType || composed.length === 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await composePages({
        file_type: fileType,
        output_name: outputName || 'composed_document',
        pages: composed.map((c) => ({
          file_id: c.file_id,
          page: c.page,
          rotation: c.rotation,
        })),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ghép theo trang thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Ghép các file theo trang (Page Composer)</h2>
          <p className="mt-1 text-sm text-slate-500">
            Tải lên nhiều file PDF hoặc nhiều file Word, chọn lọc từng trang từ các file và sắp xếp
            theo ý muốn.
          </p>
        </div>
        {sourceFiles.length > 0 && (
          <button
            onClick={() => {
              setSourceFiles([]);
              setComposed([]);
              setFileType(null);
              setResult(null);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Làm mới phiên
          </button>
        )}
      </div>

      <FileDropzone
        accept=".pdf,.docx"
        multiple
        label="Tải lên nhiều file PDF hoặc nhiều file Word (.docx)"
        sublabel="Click từng trang bên trái để đưa sang danh sách ghép bên phải"
        onFiles={handleUpload}
      />

      {inspecting && (
        <div className="flex items-center gap-2 text-sm text-indigo-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Đang render ảnh xem trước...</span>
        </div>
      )}

      {sourceFiles.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Source Pages */}
          <div className="space-y-4 lg:col-span-7">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              1. Trang nguồn từ các file ({sourceFiles.length} file)
            </h3>
            {sourceFiles.map((file) => (
              <div key={file.file_id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="truncate text-sm font-semibold text-slate-800">
                    {file.filename} ({file.page_count} trang)
                  </span>
                  <button
                    onClick={() => addAllFromFile(file)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" /> Thêm tất cả
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {file.pages.map((p) => (
                    <button
                      key={p.page}
                      type="button"
                      onClick={() => addPage(file, p.page, p.thumbnail_url)}
                      className="group relative rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-left transition hover:border-indigo-500 hover:bg-indigo-50"
                    >
                      <img
                        src={p.thumbnail_url}
                        alt={`Trang ${p.page}`}
                        className="aspect-[3/4] w-full rounded bg-white object-contain"
                      />
                      <div className="mt-1 flex items-center justify-between px-1">
                        <span className="text-[11px] font-medium text-slate-700">Tr. {p.page}</span>
                        <Plus className="h-3.5 w-3.5 text-indigo-600 opacity-70 group-hover:opacity-100" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Composed Sequence */}
          <div className="space-y-4 lg:col-span-5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              2. Thứ tự trang đầu ra ({composed.length} trang)
            </h3>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="mb-3">
                <label className="block text-xs font-semibold text-slate-500">Tên file xuất</label>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {composed.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  Chưa có trang nào. Bấm vào các trang ở cột bên trái để thêm.
                </p>
              ) : (
                <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
                  {composed.map((item, idx) => (
                    <li
                      key={item.uid}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-2"
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                          {idx + 1}
                        </span>
                        <img
                          src={item.thumbnail_url}
                          alt=""
                          style={{ transform: `rotate(${item.rotation}deg)` }}
                          className="h-10 w-8 rounded border border-slate-200 bg-white object-contain transition-transform"
                        />
                        <div className="truncate">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {item.filename}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Trang {item.page}
                            {item.rotation ? ` • Xoay ${item.rotation}°` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {fileType === 'pdf' && (
                          <button
                            onClick={() => rotateItem(idx)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                            title="Xoay 90°"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === composed.length - 1}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => removeItem(idx)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <button
                disabled={composed.length === 0 || loading}
                onClick={handleCompose}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="h-4 w-4" />
                )}
                {loading ? 'Đang tạo file...' : `Xuất file ${fileType?.toUpperCase() || ''}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">Ghép trang thành công!</p>
              <p className="text-xs text-emerald-700">{result.filename}</p>
            </div>
          </div>
          <a
            href={result.download_url}
            download={result.filename}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Tải file kết quả
          </a>
        </div>
      )}
    </div>
  );
};
