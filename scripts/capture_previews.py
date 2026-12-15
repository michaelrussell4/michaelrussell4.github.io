"""Capture Light & Dark 16:9 WebP preview thumbnails using Playwright + local Chrome/Edge."""

from __future__ import annotations

import io
import json
from pathlib import Path
from typing import Any
from urllib.request import urlopen

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent
SITES_URL = "https://michaelrussell4.github.io/data/sites.json"
LOCAL_SITES_JSON = ROOT_DIR / "data" / "sites.json"
PREVIEWS_DIR = ROOT_DIR / "assets" / "previews"
MANIFEST_PATH = PREVIEWS_DIR / "manifest.json"

# Per-site theme automation config for dual-theme sites
DUAL_THEME_CONFIG: dict[str, dict[str, Any]] = {
    "ascii-drift": {
        "localStorage": {
            "light": {"ascii_drift_prefs_v1": json.dumps({"scene": "snow", "palette": "paper", "speed": 1, "density": "medium", "clock": "off", "scanlines": False, "volume": 35})},
            "dark": {"ascii_drift_prefs_v1": json.dumps({"scene": "snow", "palette": "natural", "speed": 1, "density": "medium", "clock": "off", "scanlines": False, "volume": 35})},
        },
        "wait_ms": 1400,
    },
    "bach-docs": {
        "localStorage": {
            "light": {"bach_docs_dark_mode_v1": "false"},
            "dark": {"bach_docs_dark_mode_v1": "true"},
        },
        "wait_ms": 1800,
    },
    "bom-essays": {
        "localStorage": {
            "light": {"bom-essays-theme": "light"},
            "dark": {"bom-essays-theme": "dark"},
        },
        "wait_ms": 1200,
    },
    "chess-lens": {
        "localStorage": {
            "light": {"chess_lens_theme": "light"},
            "dark": {"chess_lens_theme": "dark"},
        },
        "wait_ms": 1400,
    },
    "culinary-tool": {
        "toggle_btn": "#btn-theme-toggle",
        "attr": "data-theme",
        "wait_ms": 1200,
    },
    "diff-checker": {
        "localStorage": {
            "light": {"diff-checker-theme": "light"},
            "dark": {"diff-checker-theme": "dark"},
        },
        "toggle_btn": "#theme-toggle",
        "attr": "data-theme",
        "wait_ms": 1000,
    },
    "figures-of-speech": {
        "localStorage": {
            "light": {"fos-theme": "light"},
            "dark": {"fos-theme": "dark"},
        },
        "toggle_btn": "#theme-toggle",
        "attr": "data-theme",
        "wait_ms": 1200,
    },
    "gazelem-press": {
        "localStorage": {
            "light": {"gazelem-theme": "light"},
            "dark": {"gazelem-theme": "dark"},
        },
        "wait_ms": 1200,
    },
    "learn-eme": {
        "localStorage": {
            "light": {"learn_eme_theme": "light"},
            "dark": {"learn_eme_theme": "dark"},
        },
        "wait_ms": 1200,
    },
    "mortgage-investment-analysis-tool": {
        "localStorage": {
            "light": {"theme_preference": "light"},
            "dark": {"theme_preference": "dark"},
        },
        "wait_ms": 1500,
    },
    "mr-gospel-study": {
        "localStorage": {
            "light": {"gsj_theme": "light"},
            "dark": {"gsj_theme": "dark"},
        },
        "wait_ms": 1500,
    },
    "runic-reflections": {
        "color_scheme_only": True,
        "wait_ms": 1200,
    },
    "vocab-to-anki": {
        "toggle_btn": "#theme-toggle",
        "attr": "data-theme",
        "wait_ms": 1200,
    },
}


def load_sites() -> list[dict[str, Any]]:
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


def launch_browser(p):
    for channel in ("chrome", "msedge"):
        try:
            return p.chromium.launch(channel=channel, headless=True)
        except Exception:
            continue
    return p.chromium.launch(headless=True)


def capture_mode(browser, url: str, cfg: dict[str, Any], mode: str | None) -> Image.Image:
    color_scheme = mode if mode in ("light", "dark") else "dark"
    context = browser.new_context(
        viewport={"width": 1280, "height": 720},
        color_scheme=color_scheme,
        device_scale_factor=1,
    )

    ls_map = cfg.get("localStorage", {}).get(mode or "", {})
    if ls_map:
        init_lines = [
            f"localStorage.setItem({json.dumps(k)}, {json.dumps(v)});"
            for k, v in ls_map.items()
        ]
        context.add_init_script("\n".join(init_lines))

    page = context.new_page()
    try:
        page.goto(url, wait_until="networkidle", timeout=30000)
    except Exception:
        page.goto(url, wait_until="load", timeout=30000)

    page.wait_for_timeout(int(cfg.get("wait_ms", 1200)))

    # If site uses a toggle button and current attribute doesn't match target mode, click it
    toggle_btn = cfg.get("toggle_btn")
    attr = cfg.get("attr")
    if toggle_btn and mode in ("light", "dark"):
        try:
            current = page.evaluate(
                f"document.documentElement.getAttribute({json.dumps(attr or 'data-theme')}) || "
                f"(document.documentElement.classList.contains('dark') ? 'dark' : 'light')"
            )
            if current != mode:
                btn = page.locator(toggle_btn).first
                if btn.count() > 0:
                    btn.click()
                    page.wait_for_timeout(500)
        except Exception:
            pass

    png_bytes = page.screenshot(type="png")
    context.close()

    with Image.open(io.BytesIO(png_bytes)) as raw:
        return raw.convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)


def save_webp(img: Image.Image, path: Path) -> int:
    img.save(path, format="WEBP", quality=80, method=6)
    return path.stat().st_size


def mean_pixel_diff(a: Image.Image, b: Image.Image) -> float:
    diff = ImageChops.difference(a, b)
    stat = ImageStat.Stat(diff)
    return sum(stat.mean) / len(stat.mean)


def mean_luminance(img: Image.Image) -> float:
    return float(ImageStat.Stat(img.convert("L")).mean[0])


def main() -> int:
    import sys

    only_names = set(sys.argv[1:])
    sites = load_sites()
    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)

    existing_manifest = {"dual": [], "single": []}
    if only_names and MANIFEST_PATH.exists():
        try:
            existing_manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass

    dual_set: set[str] = set(existing_manifest.get("dual", [])) if only_names else set()
    single_set: set[str] = set(existing_manifest.get("single", [])) if only_names else set()

    target_sites = [s for s in sites if not only_names or s["name"] in only_names]

    with sync_playwright() as p:
        browser = launch_browser(p)
        print(f"Capturing previews for {len(target_sites)} site(s)...")

        for site in target_sites:
            name = site["name"]
            url = site["url"]

            if name in DUAL_THEME_CONFIG:
                cfg = DUAL_THEME_CONFIG[name]
                img_light = capture_mode(browser, url, cfg, "light")
                img_dark = capture_mode(browser, url, cfg, "dark")
                diff = mean_pixel_diff(img_light, img_dark)

                if diff >= 5.0:
                    lum_l = mean_luminance(img_light)
                    lum_d = mean_luminance(img_dark)
                    if lum_l < lum_d:
                        img_light, img_dark = img_dark, img_light
                        print(f"  [SWAP]   {name}: light_lum={lum_l:.1f} < dark_lum={lum_d:.1f}; swapping light/dark")
                    sz_l = save_webp(img_light, PREVIEWS_DIR / f"{name}-light.webp")
                    sz_d = save_webp(img_dark, PREVIEWS_DIR / f"{name}-dark.webp")
                    stale_single = PREVIEWS_DIR / f"{name}.webp"
                    if stale_single.exists():
                        stale_single.unlink()
                    dual_set.add(name)
                    single_set.discard(name)
                    print(f"  [DUAL]   {name}: diff={diff:.1f}, light={sz_l//1024}KB, dark={sz_d//1024}KB")
                else:
                    sz = save_webp(img_dark, PREVIEWS_DIR / f"{name}.webp")
                    single_set.add(name)
                    dual_set.discard(name)
                    print(f"  [SINGLE] {name}: diff={diff:.1f} (<5), saved single={sz//1024}KB")
            else:
                img = capture_mode(browser, url, {"wait_ms": 1300}, None)
                sz = save_webp(img, PREVIEWS_DIR / f"{name}.webp")
                single_set.add(name)
                dual_set.discard(name)
                print(f"  [SINGLE] {name}: {sz//1024}KB")

        browser.close()

    manifest = {
        "dual": sorted(dual_set),
        "single": sorted(single_set),
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"\nDone! Dual={len(dual_set)}, Single={len(single_set)} -> {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
