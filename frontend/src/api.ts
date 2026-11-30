export interface PageThumb {
  page: number;
  width: number;
  height: number;
  thumbnail: string;
  thumbnail_url: string;
}

export interface InspectedFile {
  file_id: string;
  filename: string;
  ext: string;
  page_count: number;
  pages: PageThumb[];
}

export interface HealthResponse {
  status: string;
  has_ms_word: boolean;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `Lỗi HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.detail) msg = data.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  return handleResponse<HealthResponse>(res);
}

export async function inspectFiles(files: File[]): Promise<{ files: InspectedFile[] }> {
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  const res = await fetch('/api/files/inspect', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function convertPdfToWord(
  file: File,
  engine: 'auto' | 'word' | 'pdf2docx',
  startPage?: number,
  endPage?: number
): Promise<{ filename: string; engine_used: string; download_url: string }> {
  const form = new FormData();
  form.append('file', file);
  form.append('engine', engine);
  if (startPage) form.append('start_page', String(startPage));
  if (endPage) form.append('end_page', String(endPage));
  const res = await fetch('/api/pdf/to-word', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function mergeDocuments(
  files: File[],
  pageBreak: boolean
): Promise<{ filename: string; download_url: string }> {
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  form.append('page_break', String(pageBreak));
  const res = await fetch('/api/merge', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function splitDocument(params: {
  fileId?: string;
  file?: File;
  mode: string;
  ranges?: string;
  everyN?: number;
}): Promise<{ files: { filename: string; download_url: string }[]; zip_url: string | null }> {
  const form = new FormData();
  if (params.fileId) form.append('file_id', params.fileId);
  if (params.file) form.append('file', params.file);
  form.append('mode', params.mode);
  if (params.ranges) form.append('ranges', params.ranges);
  if (params.everyN) form.append('every_n', String(params.everyN));
  const res = await fetch('/api/split', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function composePages(payload: {
  file_type: 'pdf' | 'docx';
  output_name: string;
  pages: { file_id: string; page: number; rotation?: number }[];
}): Promise<{ filename: string; download_url: string }> {
  const res = await fetch('/api/compose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function convertWordToPdf(
  file: File
): Promise<{ filename: string; download_url: string }> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/word/to-pdf', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function compareWordFiles(
  fileA: File,
  fileB: File
): Promise<{
  file_a_name: string;
  file_b_name: string;
  file_a_paragraphs: number;
  file_b_paragraphs: number;
  stats: { equal: number; insert: number; delete: number; replace: number };
  changes: { type: 'equal' | 'insert' | 'delete' | 'replace'; old_lines: string[]; new_lines: string[] }[];
}> {
  const form = new FormData();
  form.append('file_a', fileA);
  form.append('file_b', fileB);
  const res = await fetch('/api/word/compare', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function wordFindReplace(
  file: File,
  replacements: { find: string; replace: string }[]
): Promise<{ total_replacements: number; filename: string; download_url: string }> {
  const form = new FormData();
  form.append('file', file);
  form.append('replacements_json', JSON.stringify(replacements));
  const res = await fetch('/api/word/find-replace', { method: 'POST', body: form });
  return handleResponse(res);
}

export async function inspectWordText(file: File): Promise<{
  filename: string;
  paragraphs: number;
  tables: number;
  words: number;
  characters: number;
  images: number;
  preview_text: string;
}> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/word/inspect-text', { method: 'POST', body: form });
  return handleResponse(res);
}
