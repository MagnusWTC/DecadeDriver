#!/usr/bin/env python3
"""
Post-process `dist-bilibili/` and package `decade-driver-bilibili-toy.zip`
for https://www.bilibili.com/toy/publish/ (< 50 MB, relative paths, whitelist-checked).
Does NOT modify `public/` or `dist/`.
"""

import concurrent.futures
import os
import subprocess
import sys
import zipfile
from pathlib import Path

import imageio_ffmpeg
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist-bilibili"
ZIP_PATH = ROOT / "decade-driver-bilibili-toy.zip"

# Bilibili Toy official extension whitelist
WHITELIST = {
    ".html", ".htm", ".css", ".js", ".json", ".wasm", ".webmanifest", ".map",
    ".txt", ".data", ".md", ".csv", ".tsv", ".xml", ".lrc", ".ini", ".pdf",
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".avif", ".ico",
    ".woff2", ".woff", ".ttf", ".eot", ".otf",
    ".mp3", ".wav", ".ogg", ".m4a", ".mp4", ".webm", ".mov",
    ".atlas", ".ani", ".part", ".nani", ".unityweb", ".pck", ".sog", ".bin",
    ".dat", ".glb", ".hdr", ".cconb", ".skel", ".dbbin", ".resj", ".resjson",
    ".csf", ".mix", ".hva", ".vxl",
}

MAX_CARD_W = 590
MAX_CARD_H = 860
AUDIO_BITRATE = "112k"


def convert_wav(args: tuple[str, Path]) -> tuple[str, int, int]:
    ffmpeg_exe, wav_path = args
    mp3_path = wav_path.with_suffix(".mp3")
    old_size = wav_path.stat().st_size
    cmd = [
        ffmpeg_exe,
        "-hide_banner",
        "-loglevel", "error",
        "-y",
        "-i", str(wav_path),
        "-vn",
        "-codec:a", "libmp3lame",
        "-b:a", AUDIO_BITRATE,
        "-ar", "44100",
        str(mp3_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not mp3_path.exists():
        raise RuntimeError(f"ffmpeg failed for {wav_path.name}: {res.stderr}")
    new_size = mp3_path.stat().st_size
    wav_path.unlink()
    return wav_path.name, old_size, new_size


def optimize_card(card_path: Path) -> tuple[str, int, int]:
    old_size = card_path.stat().st_size
    with Image.open(card_path) as im:
        w, h = im.size
        needs_resize = w > MAX_CARD_W or h > MAX_CARD_H
        if not needs_resize and old_size <= 90_000:
            return card_path.name, old_size, old_size

        im_work = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
        if needs_resize:
            im_work.thumbnail((MAX_CARD_W, MAX_CARD_H), Image.Resampling.LANCZOS)

        tmp_path = card_path.with_suffix(".tmp.webp")
        im_work.save(tmp_path, format="WEBP", quality=80, method=4)

    new_size = tmp_path.stat().st_size
    if new_size < old_size or needs_resize:
        tmp_path.replace(card_path)
        return card_path.name, old_size, new_size
    else:
        tmp_path.unlink()
        return card_path.name, old_size, old_size


def main() -> int:
    if not DIST_DIR.exists() or not (DIST_DIR / "index.html").exists():
        print("ERROR: dist-bilibili/index.html not found. Run build first.", file=sys.stderr)
        return 1

    # 1. Verify index.html has no blocked external scripts/fonts
    html = (DIST_DIR / "index.html").read_text(encoding="utf-8")
    for forbidden in ("fonts.googleapis.com", "fonts.gstatic.com", "hm.baidu.com"):
        if forbidden in html:
            print(f"ERROR: Forbidden external reference still in index.html: {forbidden}", file=sys.stderr)
            return 1
    if "toy-sdk.js" not in html:
        print("WARNING: toy-sdk.js not found in dist-bilibili/index.html")

    # 2. Convert WAV -> MP3 in parallel
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    sounds_dir = DIST_DIR / "sounds"
    wav_files = sorted(sounds_dir.glob("*.wav")) if sounds_dir.exists() else []
    if wav_files:
        print(f"Converting {len(wav_files)} WAV files -> MP3 ({AUDIO_BITRATE}) using {ffmpeg_exe}...")
        wav_old = 0
        wav_new = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as ex:
            for _, o, n in ex.map(convert_wav, [(ffmpeg_exe, p) for p in wav_files]):
                wav_old += o
                wav_new += n
        print(f"  WAV->MP3 done: {wav_old / 1048576:.2f} MB -> {wav_new / 1048576:.2f} MB")

    # 3. Optimize cards WebP in parallel
    cards_dir = DIST_DIR / "cards"
    card_files = sorted(cards_dir.glob("*.webp")) if cards_dir.exists() else []
    if card_files:
        print(f"Optimizing {len(card_files)} card WebP files (max {MAX_CARD_W}x{MAX_CARD_H}, q=80)...")
        card_old = 0
        card_new = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(8, os.cpu_count() or 4)) as ex:
            for _, o, n in ex.map(optimize_card, card_files):
                card_old += o
                card_new += n
        print(f"  Cards done: {card_old / 1048576:.2f} MB -> {card_new / 1048576:.2f} MB")

    # 4. Audit files & extensions
    all_files = sorted(p for p in DIST_DIR.rglob("*") if p.is_file())
    bad_ext = []
    dir_sizes: dict[str, int] = {}
    total_unpacked = 0
    for f in all_files:
        rel = f.relative_to(DIST_DIR)
        ext = f.suffix.lower()
        if ext not in WHITELIST:
            bad_ext.append(str(rel))
        sz = f.stat().st_size
        total_unpacked += sz
        top = rel.parts[0] if len(rel.parts) > 1 else "(root)"
        dir_sizes[top] = dir_sizes.get(top, 0) + sz

    if bad_ext:
        print("ERROR: Non-whitelisted files found:", bad_ext, file=sys.stderr)
        return 1

    print(f"\nDirectory breakdown ({len(all_files)} files, {total_unpacked / 1048576:.2f} MB unpacked):")
    for k, v in sorted(dir_sizes.items()):
        print(f"  {k}: {v / 1048576:.2f} MB")

    # 5. Create standard ZIP archive
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()

    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in all_files:
            arcname = f.relative_to(DIST_DIR).as_posix()
            zf.write(f, arcname)

    zip_mb = ZIP_PATH.stat().st_size / 1048576
    print(f"\nCreated {ZIP_PATH.name}: {zip_mb:.2f} MB ({ZIP_PATH.stat().st_size:,} bytes)")
    if zip_mb >= 50.0:
        print("WARNING: ZIP exceeds 50 MB limit!", file=sys.stderr)
        return 2
    print("SUCCESS: Package is under 50 MB and passes all Bilibili Toy structural checks!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
