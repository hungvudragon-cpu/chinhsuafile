from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = BASE_DIR / "storage"
UPLOAD_DIR = STORAGE_DIR / "uploads"
OUTPUT_DIR = STORAGE_DIR / "outputs"
THUMB_DIR = STORAGE_DIR / "thumbs"

for d in (STORAGE_DIR, UPLOAD_DIR, OUTPUT_DIR, THUMB_DIR):
    d.mkdir(parents=True, exist_ok=True)


def has_ms_word() -> bool:
    """Check if Microsoft Word desktop binary is installed on Windows."""
    if os.name != "nt":
        return False
    candidates = [
        Path(r"C:\Program Files\Microsoft Office\root\Office16\WINWORD.EXE"),
        Path(r"C:\Program Files (x86)\Microsoft Office\root\Office16\WINWORD.EXE"),
        Path(r"C:\Program Files\Microsoft Office\Office16\WINWORD.EXE"),
    ]
    return any(p.exists() for p in candidates)
