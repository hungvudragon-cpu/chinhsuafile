"""Isolated CLI worker for Microsoft Word PDF -> DOCX conversion."""

import sys
import pythoncom
import win32com.client


def main() -> int:
    if len(sys.argv) < 3:
        sys.stderr.write("Usage: word_cli.py <input.pdf> <output.docx>\n")
        return 2

    pdf_path, docx_path = sys.argv[1], sys.argv[2]
    pythoncom.CoInitialize()
    word = None
    doc = None
    try:
        word = win32com.client.DispatchEx("Word.Application")
        word.Visible = False
        word.DisplayAlerts = 0
        try:
            word.AutomationSecurity = 3
        except Exception:
            pass

        doc = word.Documents.Open(
            pdf_path,
            ConfirmConversions=False,
            ReadOnly=True,
            AddToRecentFiles=False,
            NoEncodingDialog=True,
        )
        doc.SaveAs2(docx_path, FileFormat=16)
        return 0
    finally:
        if doc is not None:
            try:
                doc.Close(0)
            except Exception:
                pass
        if word is not None:
            try:
                word.Quit(0)
            except Exception:
                pass
        try:
            pythoncom.CoUninitialize()
        except Exception:
            pass


if __name__ == "__main__":
    raise SystemExit(main())
