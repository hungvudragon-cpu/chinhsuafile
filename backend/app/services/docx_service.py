"""DOCX merge, split by page, page composition, conversion, comparison, and batch editing services."""

from __future__ import annotations

import difflib
import shutil
import subprocess
from pathlib import Path
from docx import Document
from docxcompose.composer import Composer

from app.config import has_ms_word
from app.services.page_utils import parse_page_ranges
from app.services.pdf_service import render_pdf_thumbnails, split_pdf
from app.services.word_com import docx_to_pdf_com, extract_docx_page_ranges_com


def _convert_docx_to_pdf_libreoffice(docx_path: Path, pdf_path: Path) -> Path:
    """Convert DOCX to PDF using LibreOffice headless."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise RuntimeError(
            "Không tìm thấy Microsoft Word hoặc LibreOffice trên hệ thống để xử lý trang Word."
        )
    out_dir = pdf_path.parent
    out_dir.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [soffice, "--headless", "--convert-to", "pdf", "--outdir", str(out_dir), str(docx_path)],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    generated_pdf = out_dir / f"{docx_path.stem}.pdf"
    if not generated_pdf.exists():
        raise RuntimeError("LibreOffice không tạo được file PDF từ Word.")
    if generated_pdf != pdf_path:
        generated_pdf.replace(pdf_path)
    return pdf_path


def docx_to_pdf(docx_path: Path, pdf_path: Path) -> Path:
    """Convert DOCX to PDF using Microsoft Word COM or LibreOffice fallback."""
    if has_ms_word():
        docx_to_pdf_com(docx_path, pdf_path)
        return pdf_path
    return _convert_docx_to_pdf_libreoffice(docx_path, pdf_path)


def render_docx_thumbnails(docx_path: Path, thumb_dir: Path, prefix: str) -> list[dict]:
    """Render DOCX pages to thumbnails by converting temporarily to PDF."""
    temp_pdf = thumb_dir / f"{prefix}_preview.pdf"
    try:
        docx_to_pdf(docx_path, temp_pdf)
        return render_pdf_thumbnails(temp_pdf, thumb_dir, prefix)
    finally:
        temp_pdf.unlink(missing_ok=True)


def merge_docx_files(
    docx_paths: list[Path],
    output_path: Path,
    page_break: bool = True,
) -> Path:
    """Merge multiple DOCX files preserving styles, tables, images, and formatting."""
    if len(docx_paths) < 2:
        raise ValueError("Cần ít nhất 2 file Word (.docx) để ghép.")

    master = Document(str(docx_paths[0]))
    composer = Composer(master)
    for path in docx_paths[1:]:
        if page_break:
            master.add_page_break()
        sub_doc = Document(str(path))
        composer.append(sub_doc)
    composer.save(str(output_path))
    return output_path


def split_docx_by_pages(
    docx_path: Path,
    mode: str,
    output_dir: Path,
    ranges_str: str = "",
    every_n: int = 1,
) -> list[Path]:
    """Split a DOCX file by rendered pages using Word COM or LibreOffice fallback."""
    if not has_ms_word():
        temp_pdf = output_dir / f"{docx_path.stem}_converted.pdf"
        try:
            _convert_docx_to_pdf_libreoffice(docx_path, temp_pdf)
            return split_pdf(temp_pdf, mode, output_dir, ranges_str, every_n)
        finally:
            temp_pdf.unlink(missing_ok=True)

    # Convert to temp PDF briefly to get exact page count reliably
    temp_pdf = output_dir / f"{docx_path.stem}_count.pdf"
    try:
        docx_to_pdf_com(docx_path, temp_pdf)
        import fitz

        with fitz.open(str(temp_pdf)) as pdf_doc:
            total = len(pdf_doc)
    finally:
        temp_pdf.unlink(missing_ok=True)

    if mode == "each":
        groups = [(i, i) for i in range(1, total + 1)]
    elif mode == "every_n":
        step = max(1, every_n)
        groups = [(i, min(i + step - 1, total)) for i in range(1, total + 1, step)]
    elif mode in ("ranges", "extract_single"):
        groups = parse_page_ranges(ranges_str, total)
    else:
        raise ValueError(f"Chế độ tách không hỗ trợ: {mode}")

    stem = docx_path.stem
    output_dir.mkdir(parents=True, exist_ok=True)

    if mode == "extract_single" and len(groups) > 1:
        # Extract each group separately then merge them into one DOCX
        part_paths = [output_dir / f"{stem}_part_{idx}.docx" for idx in range(len(groups))]
        extract_docx_page_ranges_com(docx_path, groups, part_paths)
        final_path = output_dir / f"{stem}_extracted.docx"
        merge_docx_files(part_paths, final_path, page_break=True)
        for p in part_paths:
            p.unlink(missing_ok=True)
        return [final_path]

    out_paths: list[Path] = []
    for idx_group, (start, end) in enumerate(groups, start=1):
        label = f"p{start}" if start == end else f"p{start}-{end}"
        suffix = "_extracted" if mode == "extract_single" else f"_{idx_group}_{label}"
        out_paths.append(output_dir / f"{stem}{suffix}.docx")

    extract_docx_page_ranges_com(docx_path, groups, out_paths)
    return out_paths


def compose_docx_pages(
    specs: list[dict],
    file_map: dict[str, Path],
    work_dir: Path,
    output_path: Path,
) -> Path:
    """
    Compose a new DOCX from specific pages across multiple uploaded DOCX files.
    Each spec: {'file_id': str, 'page': int (1-indexed)}
    """
    if not has_ms_word():
        raise RuntimeError("Ghép file Word theo trang cần Microsoft Word trên hệ thống.")
    if not specs:
        raise ValueError("Danh sách trang ghép không được để trống.")

    work_dir.mkdir(parents=True, exist_ok=True)
    extracted_parts: list[Path] = []

    try:
        for idx, spec in enumerate(specs):
            fid = spec["file_id"]
            page_num = int(spec["page"])
            if fid not in file_map:
                raise ValueError(f"Không tìm thấy file với ID: {fid}")
            part_path = work_dir / f"compose_part_{idx}.docx"
            extract_docx_page_ranges_com(
                file_map[fid],
                [(page_num, page_num)],
                [part_path],
            )
            extracted_parts.append(part_path)

        if len(extracted_parts) == 1:
            extracted_parts[0].replace(output_path)
        else:
            merge_docx_files(extracted_parts, output_path, page_break=True)
        return output_path
    finally:
        for p in extracted_parts:
            p.unlink(missing_ok=True)


def _extract_paragraphs_for_diff(docx_path: Path) -> list[str]:
    doc = Document(str(docx_path))
    lines = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells)
            if row_text.strip(" |"):
                lines.append(f"[Bảng] {row_text}")
    return lines


def compare_docx(file_a: Path, file_b: Path) -> dict:
    """Compare text content of two DOCX files and return line-by-line diff."""
    lines_a = _extract_paragraphs_for_diff(file_a)
    lines_b = _extract_paragraphs_for_diff(file_b)

    matcher = difflib.SequenceMatcher(None, lines_a, lines_b)
    changes: list[dict] = []
    stats = {"equal": 0, "insert": 0, "delete": 0, "replace": 0}

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        stats[tag] += max(i2 - i1, j2 - j1)
        changes.append(
            {
                "type": tag,
                "old_lines": lines_a[i1:i2],
                "new_lines": lines_b[j1:j2],
            }
        )

    return {
        "file_a_paragraphs": len(lines_a),
        "file_b_paragraphs": len(lines_b),
        "stats": stats,
        "changes": changes,
    }


def _replace_in_paragraph(paragraph, find_text: str, replace_text: str) -> int:
    """Replace text inside a paragraph while preserving run formatting when possible."""
    if find_text not in paragraph.text:
        return 0

    count = 0
    # First try run-level replacement to preserve exact character formatting
    for run in paragraph.runs:
        if find_text in run.text:
            occurrences = run.text.count(find_text)
            run.text = run.text.replace(find_text, replace_text)
            count += occurrences

    # Fallback if target spans across multiple runs
    if find_text in paragraph.text and paragraph.runs:
        full_text = paragraph.text
        occurrences = full_text.count(find_text)
        new_text = full_text.replace(find_text, replace_text)
        paragraph.runs[0].text = new_text
        for run in paragraph.runs[1:]:
            run.text = ""
        count += occurrences

    return count


def find_replace_docx(
    docx_path: Path,
    replacements: list[dict[str, str]],
    output_path: Path,
) -> dict:
    """Perform batch find & replace across paragraphs, tables, headers, and footers."""
    doc = Document(str(docx_path))
    total_replaced = 0

    def process_paragraphs(paragraphs):
        nonlocal total_replaced
        for p in paragraphs:
            for item in replacements:
                f_txt = item.get("find", "")
                r_txt = item.get("replace", "")
                if f_txt:
                    total_replaced += _replace_in_paragraph(p, f_txt, r_txt)

    def process_tables(tables):
        for table in tables:
            for row in table.rows:
                for cell in row.cells:
                    process_paragraphs(cell.paragraphs)
                    process_tables(cell.tables)

    process_paragraphs(doc.paragraphs)
    process_tables(doc.tables)

    for section in doc.sections:
        process_paragraphs(section.header.paragraphs)
        process_tables(section.header.tables)
        process_paragraphs(section.footer.paragraphs)
        process_tables(section.footer.tables)

    doc.save(str(output_path))
    return {"total_replacements": total_replaced}


def inspect_docx(docx_path: Path) -> dict:
    """Extract text, statistics, and metadata from a DOCX file."""
    doc = Document(str(docx_path))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    full_text = "\n\n".join(paragraphs)
    word_count = sum(len(p.split()) for p in paragraphs)
    image_count = sum(
        1 for rel in doc.part.rels.values() if "image" in rel.reltype
    )
    return {
        "paragraphs": len(paragraphs),
        "tables": len(doc.tables),
        "words": word_count,
        "characters": len(full_text),
        "images": image_count,
        "preview_text": full_text[:8000],
    }
