"""Automated API tests for DocuCraft backend."""

from pathlib import Path
import fitz
from docx import Document
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _make_sample_pdf(path: Path, pages_text: list[str]) -> Path:
    doc = fitz.open()
    for txt in pages_text:
        page = doc.new_page()
        page.insert_text((72, 72), txt, fontsize=14)
    doc.save(str(path))
    doc.close()
    return path


def _make_sample_docx(path: Path, paragraphs: list[str]) -> Path:
    doc = Document()
    for p in paragraphs:
        doc.add_paragraph(p)
    doc.save(str(path))
    return path


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert isinstance(data["has_ms_word"], bool)


def test_pdf_to_word_pdf2docx(tmp_path: Path):
    pdf_path = _make_sample_pdf(tmp_path / "sample.pdf", ["Hello Page 1", "Hello Page 2"])
    with open(pdf_path, "rb") as f:
        res = client.post(
            "/api/pdf/to-word",
            files={"file": ("sample.pdf", f, "application/pdf")},
            data={"engine": "pdf2docx"},
        )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["engine_used"] == "pdf2docx"
    dl = client.get(data["download_url"])
    assert dl.status_code == 200
    assert len(dl.content) > 500


def test_merge_and_split_and_compose_pdf(tmp_path: Path):
    p1 = _make_sample_pdf(tmp_path / "a.pdf", ["A1", "A2"])
    p2 = _make_sample_pdf(tmp_path / "b.pdf", ["B1", "B2"])

    # Merge PDFs
    with open(p1, "rb") as f1, open(p2, "rb") as f2:
        res = client.post(
            "/api/merge",
            files=[
                ("files", ("a.pdf", f1, "application/pdf")),
                ("files", ("b.pdf", f2, "application/pdf")),
            ],
        )
    assert res.status_code == 200, res.text
    merged_bytes = client.get(res.json()["download_url"]).content
    with fitz.open(stream=merged_bytes, filetype="pdf") as doc:
        assert len(doc) == 4

    # Inspect + Split + Compose
    with open(p1, "rb") as f1, open(p2, "rb") as f2:
        ins = client.post(
            "/api/files/inspect",
            files=[
                ("files", ("a.pdf", f1, "application/pdf")),
                ("files", ("b.pdf", f2, "application/pdf")),
            ],
        )
    assert ins.status_code == 200, ins.text
    files_info = ins.json()["files"]
    assert len(files_info) == 2
    fid1, fid2 = files_info[0]["file_id"], files_info[1]["file_id"]

    # Split fid1 each page
    sp = client.post("/api/split", data={"file_id": fid1, "mode": "each"})
    assert sp.status_code == 200, sp.text
    assert len(sp.json()["files"]) == 2
    assert sp.json()["zip_url"] is not None

    # Compose page 2 of file 1 + page 1 of file 2
    comp = client.post(
        "/api/compose",
        json={
            "file_type": "pdf",
            "output_name": "custom_mix",
            "pages": [
                {"file_id": fid1, "page": 2, "rotation": 90},
                {"file_id": fid2, "page": 1, "rotation": 0},
            ],
        },
    )
    assert comp.status_code == 200, comp.text
    comp_bytes = client.get(comp.json()["download_url"]).content
    with fitz.open(stream=comp_bytes, filetype="pdf") as doc:
        assert len(doc) == 2
        assert "A2" in doc[0].get_text()
        assert "B1" in doc[1].get_text()


def test_word_tools(tmp_path: Path):
    d1 = _make_sample_docx(tmp_path / "w1.docx", ["Xin chào thế giới", "Đoạn thứ hai"])
    d2 = _make_sample_docx(tmp_path / "w2.docx", ["Xin chào Việt Nam", "Đoạn thứ hai", "Đoạn mới"])

    # Merge DOCX
    with open(d1, "rb") as f1, open(d2, "rb") as f2:
        res = client.post(
            "/api/merge",
            files=[
                ("files", ("w1.docx", f1, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
                ("files", ("w2.docx", f2, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
            ],
            data={"page_break": "true"},
        )
    assert res.status_code == 200, res.text
    assert client.get(res.json()["download_url"]).status_code == 200

    # Compare DOCX
    with open(d1, "rb") as f1, open(d2, "rb") as f2:
        cmp_res = client.post(
            "/api/word/compare",
            files=[
                ("file_a", ("w1.docx", f1, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
                ("file_b", ("w2.docx", f2, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
            ],
        )
    assert cmp_res.status_code == 200, cmp_res.text
    assert cmp_res.json()["stats"]["replace"] >= 1

    # Find & Replace DOCX
    with open(d1, "rb") as f1:
        fr_res = client.post(
            "/api/word/find-replace",
            files={"file": ("w1.docx", f1, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
            data={"replacements_json": '[{"find": "thế giới", "replace": "DocuCraft"}]'},
        )
    assert fr_res.status_code == 200, fr_res.text
    assert fr_res.json()["total_replacements"] == 1
