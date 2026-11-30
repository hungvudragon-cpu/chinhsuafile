"""Shared helpers for page range parsing and zipping outputs."""

from __future__ import annotations

from pathlib import Path
import zipfile


def parse_page_ranges(range_str: str, total_pages: int) -> list[tuple[int, int]]:
    """
    Parse strings like '1-3, 5, 7-9' into validated 1-indexed inclusive tuples [(1,3), (5,5), (7,9)].
    """
    if not range_str or not range_str.strip():
        raise ValueError("Vui lòng nhập dải trang (ví dụ: 1-3, 5).")

    groups: list[tuple[int, int]] = []
    for raw_part in range_str.split(","):
        part = raw_part.strip()
        if not part:
            continue
        if "-" in part:
            bounds = part.split("-", 1)
            if len(bounds) != 2 or not bounds[0].strip().isdigit() or not bounds[1].strip().isdigit():
                raise ValueError(f"Dải trang không hợp lệ: '{part}'")
            start, end = int(bounds[0].strip()), int(bounds[1].strip())
        else:
            if not part.isdigit():
                raise ValueError(f"Số trang không hợp lệ: '{part}'")
            start = end = int(part)

        if start < 1 or end > total_pages or start > end:
            raise ValueError(f"Trang '{part}' nằm ngoài phạm vi 1-{total_pages}.")
        groups.append((start, end))

    if not groups:
        raise ValueError("Không tìm thấy trang hợp lệ nào.")
    return groups


def zip_files(files: list[Path], zip_path: Path) -> Path:
    """Bundle multiple files into a single ZIP archive."""
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in files:
            zf.write(file_path, arcname=file_path.name)
    return zip_path
