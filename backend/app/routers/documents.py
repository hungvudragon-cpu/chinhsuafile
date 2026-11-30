"""FastAPI routes for PDF & Word document processing."""

from __future__ import annotations

import json
import shutil
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.config import OUTPUT_DIR, THUMB_DIR, UPLOAD_DIR, has_ms_word
from app.services.docx_service import (
    compare_docx,
    compose_docx_pages,
    docx_to_pdf,
    find_replace_docx,
    inspect_docx,
    merge_docx_files,
    render_docx_thumbnails,
    split_docx_by_pages,
)
from app.services.page_utils import zip_files
from app.services.pdf_service import (
    compose_pdf_pages,
    merge_pdfs,
    pdf_to_docx,
    render_pdf_thumbnails,
    split_pdf,
)

router = APIRouter(prefix="/api", tags=["documents"])

# In-memory registry mapping uploaded file_id -> Path
FILE_REGISTRY: dict[str, Path] = {}


def _safe_filename(name: str | None, fallback: str = "document") -> str:
    raw = Path(name or fallback).name
    return "".join(c for c in raw if c.isalnum() or c in ("-", "_", ".", " ")).strip() or fallback


def _save_upload(upload: UploadFile, target_dir: Path) -> tuple[str, Path]:
    file_id = uuid.uuid4().hex[:12]
    safe_name = _safe_filename(upload.filename)
    dest = target_dir / f"{file_id}_{safe_name}"
    with open(dest, "wb") as f:
        shutil.copyfileobj(upload.file, f)
    FILE_REGISTRY[file_id] = dest
    return file_id, dest


def _get_registered_file(file_id: str) -> Path:
    path = FILE_REGISTRY.get(file_id)
    if path and path.exists():
        return path
    # Fallback scan in UPLOAD_DIR in case server reloaded
    for candidate in UPLOAD_DIR.glob(f"{file_id}_*"):
        if candidate.is_file():
            FILE_REGISTRY[file_id] = candidate
            return candidate
    raise HTTPException(status_code=404, detail=f"Không tìm thấy file đã tải lên (ID: {file_id}).")


@router.get("/health")
def health():
    return {"status": "ok", "has_ms_word": has_ms_word()}


@router.get("/thumbs/{thumb_name}")
def get_thumbnail(thumb_name: str):
    safe = _safe_filename(thumb_name)
    path = THUMB_DIR / safe
    if not path.exists():
        raise HTTPException(status_code=404, detail="Không tìm thấy ảnh xem trước.")
    return FileResponse(path, media_type="image/png")


@router.get("/download/{job_id}/{filename}")
def download_output(job_id: str, filename: str):
    safe_job = _safe_filename(job_id)
    safe_name = _safe_filename(filename)
    path = OUTPUT_DIR / safe_job / safe_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="File kết quả không tồn tại.")
    return FileResponse(path, filename=safe_name)


@router.post("/files/inspect")
async def inspect_files(files: List[UploadFile] = File(...)):
    """Upload PDF/DOCX files, register them, and render page thumbnails."""
    results = []
    for upload in files:
        file_id, path = _save_upload(upload, UPLOAD_DIR)
        ext = path.suffix.lower()
        try:
            if ext == ".pdf":
                pages = render_pdf_thumbnails(path, THUMB_DIR, file_id)
            elif ext == ".docx":
                pages = render_docx_thumbnails(path, THUMB_DIR, file_id)
            else:
                raise HTTPException(status_code=400, detail=f"Định dạng chưa hỗ trợ: {ext}")
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(
                status_code=400,
                detail=f"Không thể đọc file {upload.filename}. File có thể bị hỏng hoặc sai định dạng.",
            )

        results.append(
            {
                "file_id": file_id,
                "filename": upload.filename,
                "ext": ext,
                "page_count": len(pages),
                "pages": [
                    {
                        **p,
                        "thumbnail_url": f"/api/thumbs/{p['thumbnail']}",
                    }
                    for p in pages
                ],
            }
        )
    return {"files": results}


@router.post("/pdf/to-word")
async def convert_pdf_to_word(
    file: UploadFile = File(...),
    engine: str = Form("auto"),
    start_page: int | None = Form(None),
    end_page: int | None = Form(None),
):
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Vui lòng tải lên file .pdf")

    _, pdf_path = _save_upload(file, UPLOAD_DIR)
    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"{Path(_safe_filename(file.filename)).stem}.docx"
    docx_path = job_dir / out_name

    try:
        engine_used = pdf_to_docx(
            pdf_path,
            docx_path,
            engine=engine,
            start_page=start_page,
            end_page=end_page,
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "failed to open" in msg or "cannot open" in msg or "damaged" in msg or "password" in msg:
            raise HTTPException(
                status_code=400,
                detail="File PDF không hợp lệ, bị hỏng hoặc đang được đặt mật khẩu.",
            )
        raise HTTPException(
            status_code=500,
            detail="Chuyển đổi thất bại. Vui lòng kiểm tra lại file PDF và thử lại.",
        )

    return {
        "filename": out_name,
        "engine_used": engine_used,
        "download_url": f"/api/download/{job_id}/{out_name}",
    }


@router.post("/merge")
async def merge_documents(
    files: List[UploadFile] = File(...),
    page_break: bool = Form(True),
):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Cần chọn ít nhất 2 file để ghép.")

    exts = {Path(f.filename or "").suffix.lower() for f in files}
    if len(exts) != 1 or not exts.issubset({".pdf", ".docx"}):
        raise HTTPException(
            status_code=400,
            detail="Các file ghép cùng lúc phải cùng định dạng (.pdf hoặc .docx).",
        )

    ext = next(iter(exts))
    saved_paths = [_save_upload(f, UPLOAD_DIR)[1] for f in files]

    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"merged_document{ext}"
    out_path = job_dir / out_name

    try:
        if ext == ".pdf":
            merge_pdfs(saved_paths, out_path)
        else:
            merge_docx_files(saved_paths, out_path, page_break=page_break)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Ghép file thất bại. Một hoặc nhiều file có thể bị hỏng hoặc không đúng định dạng.",
        )

    return {
        "filename": out_name,
        "download_url": f"/api/download/{job_id}/{out_name}",
    }


@router.post("/split")
async def split_document(
    file_id: str | None = Form(None),
    file: UploadFile | None = File(None),
    mode: str = Form("ranges"),
    ranges: str = Form(""),
    every_n: int = Form(1),
):
    if file_id:
        src_path = _get_registered_file(file_id)
    elif file is not None:
        _, src_path = _save_upload(file, UPLOAD_DIR)
    else:
        raise HTTPException(status_code=400, detail="Cần cung cấp file_id hoặc tải file lên.")

    ext = src_path.suffix.lower()
    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    try:
        if ext == ".pdf":
            outputs = split_pdf(src_path, mode, job_dir, ranges_str=ranges, every_n=every_n)
        elif ext == ".docx":
            outputs = split_docx_by_pages(src_path, mode, job_dir, ranges_str=ranges, every_n=every_n)
        else:
            raise HTTPException(status_code=400, detail=f"Định dạng không hỗ trợ: {ext}")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Tách file thất bại. File có thể bị hỏng hoặc không đúng định dạng.",
        )

    zip_url = None
    if len(outputs) > 1:
        zip_name = f"{src_path.stem}_split.zip"
        zip_files(outputs, job_dir / zip_name)
        zip_url = f"/api/download/{job_id}/{zip_name}"

    return {
        "files": [
            {"filename": p.name, "download_url": f"/api/download/{job_id}/{p.name}"}
            for p in outputs
        ],
        "zip_url": zip_url,
    }


class PageSpec(BaseModel):
    file_id: str
    page: int
    rotation: int = 0


class ComposeRequest(BaseModel):
    file_type: str  # "pdf" or "docx"
    pages: List[PageSpec]
    output_name: str = "composed_document"


@router.post("/compose")
def compose_pages(req: ComposeRequest):
    if req.file_type not in ("pdf", "docx"):
        raise HTTPException(status_code=400, detail="file_type phải là 'pdf' hoặc 'docx'.")
    if not req.pages:
        raise HTTPException(status_code=400, detail="Chưa chọn trang nào để ghép.")

    file_map = {spec.file_id: _get_registered_file(spec.file_id) for spec in req.pages}
    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    safe_stem = Path(_safe_filename(req.output_name, "composed_document")).stem
    out_name = f"{safe_stem}.{req.file_type}"
    out_path = job_dir / out_name
    specs = [p.model_dump() for p in req.pages]

    try:
        if req.file_type == "pdf":
            compose_pdf_pages(specs, file_map, out_path)
        else:
            compose_docx_pages(specs, file_map, job_dir, out_path)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ghép theo trang thất bại: {exc}")

    return {
        "filename": out_name,
        "download_url": f"/api/download/{job_id}/{out_name}",
    }


@router.post("/word/to-pdf")
async def convert_word_to_pdf(file: UploadFile = File(...)):
    if not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Vui lòng tải lên file .docx")

    _, docx_path = _save_upload(file, UPLOAD_DIR)
    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"{Path(_safe_filename(file.filename)).stem}.pdf"
    pdf_path = job_dir / out_name

    try:
        docx_to_pdf(docx_path, pdf_path)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Chuyển Word sang PDF thất bại: {exc}")

    return {
        "filename": out_name,
        "download_url": f"/api/download/{job_id}/{out_name}",
    }


@router.post("/word/compare")
async def compare_word_files(
    file_a: UploadFile = File(...),
    file_b: UploadFile = File(...),
):
    if not ((file_a.filename or "").lower().endswith(".docx") and (file_b.filename or "").lower().endswith(".docx")):
        raise HTTPException(status_code=400, detail="Cả 2 file phải là định dạng .docx")

    _, path_a = _save_upload(file_a, UPLOAD_DIR)
    _, path_b = _save_upload(file_b, UPLOAD_DIR)

    try:
        result = compare_docx(path_a, path_b)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"So sánh thất bại: {exc}")

    return {
        "file_a_name": file_a.filename,
        "file_b_name": file_b.filename,
        **result,
    }


@router.post("/word/find-replace")
async def word_find_replace(
    file: UploadFile = File(...),
    replacements_json: str = Form(...),
):
    if not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Vui lòng tải lên file .docx")

    try:
        replacements = json.loads(replacements_json)
        if not isinstance(replacements, list):
            raise ValueError()
    except Exception:
        raise HTTPException(status_code=400, detail="Dữ liệu thay thế không hợp lệ.")

    _, docx_path = _save_upload(file, UPLOAD_DIR)
    job_id = uuid.uuid4().hex[:10]
    job_dir = OUTPUT_DIR / job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    out_name = f"{Path(_safe_filename(file.filename)).stem}_updated.docx"
    out_path = job_dir / out_name

    try:
        res = find_replace_docx(docx_path, replacements, out_path)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Tìm & thay thế thất bại: {exc}")

    return {
        **res,
        "filename": out_name,
        "download_url": f"/api/download/{job_id}/{out_name}",
    }


@router.post("/word/inspect-text")
async def word_inspect_text(file: UploadFile = File(...)):
    if not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(status_code=400, detail="Vui lòng tải lên file .docx")
    _, docx_path = _save_upload(file, UPLOAD_DIR)
    try:
        return {"filename": file.filename, **inspect_docx(docx_path)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Phân tích file Word thất bại: {exc}")
