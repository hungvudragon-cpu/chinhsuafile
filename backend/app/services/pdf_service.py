"""PDF conversion, inspection, merge, split, and page composition services."""

from __future__ import annotations

from pathlib import Path
import fitz  # PyMuPDF
from pdf2docx import Converter
from pypdf import PdfReader, PdfWriter

from app.config import has_ms_word
from app.services.page_utils import parse_page_ranges
from app.services.word_com import pdf_to_docx_com


def pdf_to_docx(
    pdf_path: Path,
    docx_path: Path,
    engine: str = "auto",
    start_page: int | None = None,
    end_page: int | None = None,
) -> str:
    """
    Convert PDF to DOCX.
    Returns the actual engine used ('word_com' or 'pdf2docx').
    'auto' uses pdf2docx directly so conversions never hang on hidden Word UI prompts.
    """
    use_word_com = engine == "word" and has_ms_word()
    # Word COM converts the entire PDF natively; if specific page subset requested, slice PDF first
    source_pdf = pdf_path
    temp_sliced_pdf: Path | None = None

    if start_page is not None or end_page is not None:
        reader = PdfReader(str(pdf_path))
        total = len(reader.pages)
        s = max(1, start_page or 1)
        e = min(total, end_page or total)
        if s > e:
            raise ValueError(f"Khoảng trang {s}-{e} không hợp lệ.")
        if s > 1 or e < total:
            writer = PdfWriter()
            for idx in range(s - 1, e):
                writer.add_page(reader.pages[idx])
            temp_sliced_pdf = docx_path.with_suffix(".subset.pdf")
            with open(temp_sliced_pdf, "wb") as f:
                writer.write(f)
            source_pdf = temp_sliced_pdf

    try:
        if use_word_com:
            try:
                pdf_to_docx_com(source_pdf, docx_path)
                return "word_com"
            except Exception:
                # Fallback to pdf2docx if Word COM hangs on dialog or fails
                cv = Converter(str(source_pdf))
                try:
                    cv.convert(str(docx_path))
                finally:
                    cv.close()
                return "pdf2docx (fallback)"
        cv = Converter(str(source_pdf))
        try:
            cv.convert(str(docx_path))
        finally:
            cv.close()
        return "pdf2docx"
    finally:
        if temp_sliced_pdf and temp_sliced_pdf.exists():
            temp_sliced_pdf.unlink(missing_ok=True)


def render_pdf_thumbnails(pdf_path: Path, thumb_dir: Path, prefix: str) -> list[dict]:
    """Render each page of a PDF to PNG thumbnails and return page metadata."""
    thumb_dir.mkdir(parents=True, exist_ok=True)
    doc = fitz.open(str(pdf_path))
    pages_info: list[dict] = []
    try:
        for i, page in enumerate(doc):
            pix = page.get_pixmap(matrix=fitz.Matrix(0.35, 0.35), alpha=False)
            img_name = f"{prefix}_p{i + 1}.png"
            img_path = thumb_dir / img_name
            pix.save(str(img_path))
            pages_info.append(
                {
                    "page": i + 1,
                    "width": round(page.rect.width, 1),
                    "height": round(page.rect.height, 1),
                    "thumbnail": img_name,
                }
            )
    finally:
        doc.close()
    return pages_info


def merge_pdfs(pdf_paths: list[Path], output_path: Path) -> Path:
    """Merge multiple PDF files in order."""
    if len(pdf_paths) < 2:
        raise ValueError("Cần ít nhất 2 file PDF để ghép.")
    writer = PdfWriter()
    for p in pdf_paths:
        reader = PdfReader(str(p))
        for page in reader.pages:
            writer.add_page(page)
    with open(output_path, "wb") as f:
        writer.write(f)
    return output_path


def split_pdf(
    pdf_path: Path,
    mode: str,
    output_dir: Path,
    ranges_str: str = "",
    every_n: int = 1,
) -> list[Path]:
    """
    Split a PDF into one or more PDF files.
    Modes:
      - 'ranges': split by comma-separated ranges (e.g. '1-3, 5') -> one file per range group
      - 'extract_single': combine specified ranges into one single PDF
      - 'each': every page into its own PDF
      - 'every_n': every N pages into a chunk PDF
    """
    reader = PdfReader(str(pdf_path))
    total = len(reader.pages)
    stem = pdf_path.stem
    output_dir.mkdir(parents=True, exist_ok=True)
    outputs: list[Path] = []

    if mode == "each":
        groups = [(i, i) for i in range(1, total + 1)]
    elif mode == "every_n":
        step = max(1, every_n)
        groups = [(i, min(i + step - 1, total)) for i in range(1, total + 1, step)]
    elif mode in ("ranges", "extract_single"):
        groups = parse_page_ranges(ranges_str, total)
    else:
        raise ValueError(f"Chế độ tách không hỗ trợ: {mode}")

    if mode == "extract_single":
        writer = PdfWriter()
        for start, end in groups:
            for idx in range(start - 1, end):
                writer.add_page(reader.pages[idx])
        out = output_dir / f"{stem}_extracted.pdf"
        with open(out, "wb") as f:
            writer.write(f)
        outputs.append(out)
        return outputs

    for idx_group, (start, end) in enumerate(groups, start=1):
        writer = PdfWriter()
        for p in range(start - 1, end):
            writer.add_page(reader.pages[p])
        label = f"p{start}" if start == end else f"p{start}-{end}"
        out = output_dir / f"{stem}_{idx_group}_{label}.pdf"
        with open(out, "wb") as f:
            writer.write(f)
        outputs.append(out)

    return outputs


def compose_pdf_pages(
    specs: list[dict],
    file_map: dict[str, Path],
    output_path: Path,
) -> Path:
    """
    Compose a new PDF from specific pages across multiple uploaded PDFs.
    Each spec item: {'file_id': str, 'page': int (1-indexed), 'rotation': int (0/90/180/270)}
    """
    if not specs:
        raise ValueError("Danh sách trang ghép không được để trống.")

    readers: dict[str, PdfReader] = {}
    writer = PdfWriter()

    for spec in specs:
        fid = spec["file_id"]
        page_num = int(spec["page"])
        rotation = int(spec.get("rotation", 0)) % 360

        if fid not in file_map:
            raise ValueError(f"Không tìm thấy file với ID: {fid}")
        if fid not in readers:
            readers[fid] = PdfReader(str(file_map[fid]))

        reader = readers[fid]
        if page_num < 1 or page_num > len(reader.pages):
            raise ValueError(f"Trang {page_num} không tồn tại trong file {file_map[fid].name}.")

        page_obj = reader.pages[page_num - 1]
        if rotation:
            page_obj.rotate(rotation)
        writer.add_page(page_obj)

    with open(output_path, "wb") as f:
        writer.write(f)
    return output_path
