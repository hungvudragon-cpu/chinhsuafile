import React, { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  sublabel?: string;
  onFiles: (files: File[]) => void;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  accept,
  multiple = false,
  label,
  sublabel,
  onFiles,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejectMsg, setRejectMsg] = useState<string | null>(null);

  const filterAccepted = (raw: File[]): File[] => {
    const allowed = accept
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.startsWith('.'));
    if (allowed.length === 0) {
      setRejectMsg(null);
      return raw;
    }
    const valid = raw.filter((f) =>
      allowed.some((ext) => f.name.toLowerCase().endsWith(ext)),
    );
    if (valid.length < raw.length) {
      setRejectMsg(`Chỉ hỗ trợ định dạng: ${allowed.join(', ')}`);
    } else {
      setRejectMsg(null);
    }
    return valid;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const list = filterAccepted(Array.from(e.dataTransfer.files));
    if (list.length > 0) {
      onFiles(multiple ? list : [list[0]]);
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
        dragging
          ? 'border-indigo-500 bg-indigo-50/70'
          : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/60'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = filterAccepted(Array.from(e.target.files || []));
          if (list.length > 0) onFiles(list);
          e.target.value = '';
        }}
      />
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <UploadCloud className="h-6 w-6" />
      </div>
      {rejectMsg && (
        <p className="mb-2 text-xs font-medium text-rose-600">{rejectMsg}</p>
      )}
      <p className="text-sm font-semibold text-slate-800">{label}</p>
      {sublabel && <p className="mt-1 text-xs text-slate-500">{sublabel}</p>}
    </div>
  );
};
