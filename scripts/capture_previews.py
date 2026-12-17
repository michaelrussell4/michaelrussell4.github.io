"""Capture Light & Dark 16:9 WebP preview thumbnails using Playwright + Chrome/Chromium."""

from __future__ import annotations

import argparse
import io
import json
from pathlib import Path
from typing import TYPE_CHECKING, Any
from urllib.request import urlopen

if TYPE_CHECKING:
    from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
SITES_URL = "https://michaelrussell4.github.io/data/sites.json"
LOCAL_SITES_JSON = ROOT_DIR / "data" / "sites.json"
PREVIEWS_DIR = ROOT_DIR / "assets" / "previews"
MANIFEST_PATH = PREVIEWS_DIR / "manifest.json"

COMMON_TOGGLE_SELECTORS = (
    "#theme-toggle",
    "#btn-theme-toggle",
    "[data-theme-toggle]",
    'button[aria-label*="theme" i]',
)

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
    "light-reader": {
        "localStorage": {
            "light": {"light_reader_theme": "light"},
            "dark": {"light_reader_theme": "dark"},
        },
        "toggle_btn": "#theme-toggle",
        "attr": "data-theme",
        "wait_ms": 1400,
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


def load_sites(local_catalog: bool = False) -> list[dict[str, Any]]:
    if local_catalog and LOCAL_SITES_JSON.exists():
        payload = json.loads(LOCAL_SITES_JSON.read_text(encoding="utf-8"))
        return payload.get("sites", [])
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


def load_manifest() -> dict[str, list[str]]:
    if MANIFEST_PATH.exists():
        try:
            data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            return {
                "dual": list(data.get("dual", [])),
                "single": list(data.get("single", [])),
            }
        except Exception:
            pass
    return {"dual": [], "single": []}


def find_missing_sites(sites: list[dict[str, Any]], manifest: dict[str, list[str]]) -> list[str]:
    dual = set(manifest.get("dual", []))
    single = set(manifest.get("single", []))
    missing: list[str] = []
    for site in sites:
        name = site["name"]
        if name in dual:
            ok = (PREVIEWS_DIR / f"{name}-light.webp").exists() and (PREVIEWS_DIR / f"{name}-dark.webp").exists()
        elif name in single:
            ok = (PREVIEWS_DIR / f"{name}.webp").exists()
        else:
            ok = False
        if not ok:
            missing.append(name)
    return missing


def launch_browser(p):
    for channel in ("chrome", "msedge"):
        try:
            return p.chromium.launch(channel=channel, headless=True)
        except Exception:
            continue
    return p.chromium.launch(headless=True)


def capture_mode(browser, url: str, cfg: dict[str, Any], mode: str | None, force_toggle_click: bool = False) -> "Image.Image":
    from PIL import Image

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
    elif force_toggle_click:
        for sel in COMMON_TOGGLE_SELECTORS:
            try:
                btn = page.locator(sel).first
                if btn.count() > 0 and btn.is_visible():
                    btn.click()
                    page.wait_for_timeout(500)
                    break
            except Exception:
                continue

    png_bytes = page.screenshot(type="png")
    context.close()

    with Image.open(io.BytesIO(png_bytes)) as raw:
        return raw.convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)


def save_webp(img: "Image.Image", path: Path) -> int:
    img.save(path, format="WEBP", quality=80, method=6)
    return path.stat().st_size


def mean_pixel_diff(a: "Image.Image", b: "Image.Image") -> float:
    from PIL import ImageChops, ImageStat

    diff = ImageChops.difference(a, b)
    stat = ImageStat.Stat(diff)
    return sum(stat.mean) / len(stat.mean)


def mean_luminance(img: "Image.Image") -> float:
    from PIL import ImageStat

    return float(ImageStat.Stat(img.convert("L")).mean[0])


def main() -> int:
    parser = argparse.ArgumentParser(description="Capture Light/Dark WebP preview thumbnails.")
    parser.add_argument("targets", nargs="*", help="Optional specific site slugs to capture")
    parser.add_argument("--local-catalog", action="store_true", help="Read data/sites.json from local disk first")
    parser.add_argument("--missing-only", action="store_true", help="Capture only sites missing previews and prune stale entries")
    parser.add_argument("--check-missing", action="store_true", help="Print missing site previews without launching a browser")
    args = parser.parse_args()

    sites = load_sites(local_catalog=args.local_catalog)
    live_names = {s["name"] for s in sites}
    manifest = load_manifest()

    if args.check_missing:
        missing = find_missing_sites(sites, manifest)
        print(f"MISSING_COUNT={len(missing)}")
        if missing:
            print("MISSING_SITES=" + " ".join(missing))
        return 0

    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    only_names = set(args.targets)

    if args.missing_only:
        missing = find_missing_sites(sites, manifest)
        only_names = set(missing)
        # Prune stale manifest entries not present in live catalog
        dual_set = {n for n in manifest["dual"] if n in live_names}
        single_set = {n for n in manifest["single"] if n in live_names}
        if not only_names:
            clean_manifest = {"dual": sorted(dual_set), "single": sorted(single_set)}
            if clean_manifest != manifest:
                MANIFEST_PATH.write_text(json.dumps(clean_manifest, indent=2) + "\n", encoding="utf-8")
            print("No missing previews found. Nothing to capture.")
            return 0
    elif only_names:
        dual_set = set(manifest.get("dual", []))
        single_set = set(manifest.get("single", []))
    else:
        dual_set = set()
        single_set = set()

    target_sites = [s for s in sites if not only_names or s["name"] in only_names]
    if not target_sites:
        print("No matching sites to capture.")
        return 0

    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = launch_browser(p)
        print(f"Capturing previews for {len(target_sites)} site(s)...")

        for site in target_sites:
            name = site["name"]
            url = site["url"]
            cfg = DUAL_THEME_CONFIG.get(name, {"wait_ms": 1300})

            img_light = capture_mode(browser, url, cfg, "light")
            img_dark = capture_mode(browser, url, cfg, "dark")
            diff = mean_pixel_diff(img_light, img_dark)

            # For unconfigured new sites, probe common JS theme toggle if color_scheme alone had no effect
            if name not in DUAL_THEME_CONFIG and diff < 5.0:
                img_toggled = capture_mode(browser, url, cfg, "dark", force_toggle_click=True)
                diff_toggled = mean_pixel_diff(img_light, img_toggled)
                if diff_toggled >= 5.0:
                    img_dark = img_toggled
                    diff = diff_toggled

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

        browser.close()

    manifest_out = {
        "dual": sorted(dual_set),
        "single": sorted(single_set),
    }
    MANIFEST_PATH.write_text(json.dumps(manifest_out, indent=2) + "\n", encoding="utf-8")
    print(f"\nDone! Dual={len(dual_set)}, Single={len(single_set)} -> {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
