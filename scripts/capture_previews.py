"""Capture 16:9 WebP preview thumbnails for all live sites in data/sites.json."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.request import urlopen

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
SITES_URL = "https://michaelrussell4.github.io/data/sites.json"
LOCAL_SITES_JSON = ROOT_DIR / "data" / "sites.json"
PREVIEWS_DIR = ROOT_DIR / "assets" / "previews"


def find_browser() -> str:
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        shutil.which("chrome"),
        shutil.which("msedge"),
        shutil.which("google-chrome"),
        shutil.which("chromium"),
    ]
    for c in candidates:
        if c and Path(c).exists():
            return c
    raise FileNotFoundError("Could not locate Chrome or Edge executable for headless capture.")


def load_sites() -> list[dict]:
    try:
        with urlopen(SITES_URL, timeout=10) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            sites = payload.get("sites", [])
            if sites:
                return sites
    except Exception:
        pass
    payload = json.loads(LOCAL_SITES_JSON.read_text(encoding="utf-8"))
    return payload.get("sites", [])


def capture_one(browser_exe: str, site: dict, tmp_dir: Path) -> tuple[str, bool, int]:
    name = site["name"]
    url = site["url"]
    tmp_png = tmp_dir / f"{name}.png"
    user_data = tmp_dir / f"profile_{name}"
    out_webp = PREVIEWS_DIR / f"{name}.webp"

    cmd = [
        browser_exe,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--hide-scrollbars",
        "--window-size=1280,720",
        "--virtual-time-budget=4500",
        f"--user-data-dir={user_data}",
        f"--screenshot={tmp_png}",
        url,
    ]
    try:
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=35, check=False)
        if not tmp_png.exists() or tmp_png.stat().st_size < 1000:
            return name, False, 0

        with Image.open(tmp_png) as img:
            rgb = img.convert("RGB")
            resized = rgb.resize((640, 360), Image.Resampling.LANCZOS)
            resized.save(out_webp, format="WEBP", quality=80, method=6)
        return name, True, out_webp.stat().st_size
    except Exception:
        return name, False, 0


def main() -> int:
    browser_exe = find_browser()
    sites = load_sites()
    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Capturing {len(sites)} previews using {browser_exe}...")

    with tempfile.TemporaryDirectory(prefix="hub-previews-") as tmp:
        tmp_dir = Path(tmp)
        with ThreadPoolExecutor(max_workers=4) as pool:
            futures = [pool.submit(capture_one, browser_exe, s, tmp_dir) for s in sites]
            for fut in as_completed(futures):
                name, ok, size = fut.result()
                status = f"OK ({size // 1024} KB)" if ok else "FAILED"
                print(f"  {name}: {status}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
