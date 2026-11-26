# -*- coding: utf-8 -*-
"""Subset the pixel fonts to the characters actually used on the site."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
TMP = ROOT / "tmp" / "pixel-fonts"
OUT = ROOT / "public" / "fonts"

EXTRA = (
    "←↑→↓↗↘“”‘’《》〈〉—…·×÷°±§¶†‡•‰′″€£¥©®™✓✕"
    "♥♡★☆▶◀▲▼◆◇■□●○"
    " !@#$%^&*()_+-=[]{};:'\",.<>/?\\|`~"
    "0123456789"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
)


def collect_text() -> str:
    chunks: list[str] = []
    for path in sorted(SRC.rglob("*")):
        if path.suffix not in {".astro", ".md", ".ts", ".js", ".css", ".json"}:
            continue
        try:
            chunks.append(path.read_text(encoding="utf-8"))
        except UnicodeDecodeError:
            continue
    raw = "\n".join(chunks) + "\n" + EXTRA
    return "".join(sorted({ch for ch in raw if ch.isprintable() and not ch.isspace()}))


def subset(source: Path, target: Path, text_file: Path, unicodes: str | None = None) -> None:
    cmd = [
        sys.executable,
        "-m",
        "fontTools.subset",
        str(source),
        f"--output-file={target}",
        "--flavor=woff2",
        "--layout-features=*",
        "--no-hinting",
        "--desubroutinize",
        "--recommended-glyphs",
    ]
    if unicodes:
        cmd.append(f"--unicodes={unicodes}")
    else:
        cmd.append(f"--text-file={text_file}")
    subprocess.run(cmd, check=True)
    print(f"[subset] {target.name}: {target.stat().st_size / 1024:.0f} KiB")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    if not (TMP / "zpix.ttf").exists() or not (TMP / "pressstart.ttf").exists():
        raise SystemExit("Missing pixel font sources in tmp/pixel-fonts.")
    text = collect_text()
    text_file = TMP / "chars.txt"
    text_file.write_text(text, encoding="utf-8")
    print(f"[text] {len(text)} unique characters")
    subset(TMP / "zpix.ttf", OUT / "zpix.woff2", text_file)
    subset(
        TMP / "pressstart.ttf",
        OUT / "pressstart.woff2",
        text_file,
        unicodes="U+0020-007E",
    )


if __name__ == "__main__":
    main()