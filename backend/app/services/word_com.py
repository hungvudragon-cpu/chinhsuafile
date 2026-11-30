"""Thread-safe Microsoft Word COM automation helpers with timeout protection."""

from __future__ import annotations

import subprocess
import sys
import threading
from pathlib import Path
from typing import Sequence

_COM_LOCK = threading.Lock()

WD_FORMAT_DOCX = 16  # wdFormatXMLDocument
WD_FORMAT_PDF = 17  # wdFormatPDF
WD_GOTO_PAGE = 1  # wdGoToPage
WD_GOTO_ABSOLUTE = 1  # wdGoToAbsolute
WD_STATISTIC_PAGES = 2  # wdStatisticPages
WD_DO_NOT_SAVE_CHANGES = 0
MSO_AUTOMATION_SECURITY_FORCE_DISABLE = 3


def _open_word_app():
    import pythoncom
    import win32com.client

    pythoncom.CoInitialize()
    word = win32com.client.DispatchEx("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0  # wdAlertsNone
    try:
        word.AutomationSecurity = MSO_AUTOMATION_SECURITY_FORCE_DISABLE
    except Exception:
        pass
    return word, pythoncom


def _close_word_app(word, pythoncom):
    try:
        if word is not None:
            word.Quit(WD_DO_NOT_SAVE_CHANGES)
    except Exception:
        pass
    finally:
        try:
            pythoncom.CoUninitialize()
        except Exception:
            pass


def pdf_to_docx_com(pdf_path: Path, docx_path: Path, timeout: int = 30) -> None:
    """
    Convert PDF to DOCX using Microsoft Word in an isolated subprocess with timeout.
    Prevents the API server from hanging if Word displays a hidden conversion dialog.
    """
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "app.services.word_cli",
            str(pdf_path.resolve()),
            str(docx_path.resolve()),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        _, stderr = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.communicate()
        # Clean up any orphaned invisible WINWORD processes started for this conversion
        raise TimeoutError(
            f"Microsoft Word phản hồi quá {timeout} giây (có thể Word đang hiện hộp thoại xác nhận PDF). "
            "Hệ thống khuyến nghị dùng chế độ Tự động / pdf2docx."
        )

    if proc.returncode != 0 or not docx_path.exists():
        raise RuntimeError(f"Microsoft Word chuyển đổi lỗi: {stderr.strip() or 'Unknown error'}")


def docx_to_pdf_com(docx_path: Path, pdf_path: Path) -> None:
    """Convert DOCX to PDF using Microsoft Word."""
    with _COM_LOCK:
        word = None
        pythoncom = None
        doc = None
        try:
            word, pythoncom = _open_word_app()
            doc = word.Documents.Open(
                str(docx_path.resolve()),
                ConfirmConversions=False,
                ReadOnly=True,
                AddToRecentFiles=False,
                NoEncodingDialog=True,
            )
            doc.SaveAs2(str(pdf_path.resolve()), FileFormat=WD_FORMAT_PDF)
        finally:
            if doc is not None:
                try:
                    doc.Close(WD_DO_NOT_SAVE_CHANGES)
                except Exception:
                    pass
            _close_word_app(word, pythoncom)


def _page_range(doc, total_pages: int, start_page: int, end_page: int):
    """Return a Word Range spanning [start_page, end_page] (1-indexed, inclusive)."""
    start_rng = doc.GoTo(What=WD_GOTO_PAGE, Which=WD_GOTO_ABSOLUTE, Count=start_page)
    if end_page >= total_pages:
        end_pos = doc.Content.End
    else:
        next_rng = doc.GoTo(What=WD_GOTO_PAGE, Which=WD_GOTO_ABSOLUTE, Count=end_page + 1)
        end_pos = max(start_rng.Start, next_rng.Start - 1)
    return doc.Range(Start=start_rng.Start, End=end_pos)


def extract_docx_page_ranges_com(
    docx_path: Path,
    page_groups: Sequence[tuple[int, int]],
    output_paths: Sequence[Path],
) -> None:
    """Extract page ranges from a DOCX file into separate DOCX files preserving formatting."""
    if len(page_groups) != len(output_paths):
        raise ValueError("page_groups and output_paths must have equal length")

    with _COM_LOCK:
        word = None
        pythoncom = None
        src_doc = None
        try:
            word, pythoncom = _open_word_app()
            src_doc = word.Documents.Open(
                str(docx_path.resolve()),
                ConfirmConversions=False,
                ReadOnly=True,
                AddToRecentFiles=False,
                NoEncodingDialog=True,
            )
            src_doc.Repaginate()
            total_pages = src_doc.ComputeStatistics(WD_STATISTIC_PAGES)

            for (start_p, end_p), out_path in zip(page_groups, output_paths):
                if start_p < 1 or end_p > total_pages or start_p > end_p:
                    raise ValueError(
                        f"Dải trang {start_p}-{end_p} không hợp lệ (tổng {total_pages} trang)."
                    )
                rng = _page_range(src_doc, total_pages, start_p, end_p)
                new_doc = word.Documents.Add()
                try:
                    src_ps = src_doc.PageSetup
                    dst_ps = new_doc.PageSetup
                    dst_ps.PageWidth = src_ps.PageWidth
                    dst_ps.PageHeight = src_ps.PageHeight
                    dst_ps.TopMargin = src_ps.TopMargin
                    dst_ps.BottomMargin = src_ps.BottomMargin
                    dst_ps.LeftMargin = src_ps.LeftMargin
                    dst_ps.RightMargin = src_ps.RightMargin

                    new_doc.Range(0, 0).FormattedText = rng.FormattedText
                    new_doc.SaveAs2(str(out_path.resolve()), FileFormat=WD_FORMAT_DOCX)
                finally:
                    new_doc.Close(WD_DO_NOT_SAVE_CHANGES)
        finally:
            if src_doc is not None:
                try:
                    src_doc.Close(WD_DO_NOT_SAVE_CHANGES)
                except Exception:
                    pass
            _close_word_app(word, pythoncom)
