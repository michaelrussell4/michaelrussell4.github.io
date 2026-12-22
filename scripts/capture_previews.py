"""Capture Light & Dark 16:9 WebP preview thumbnails using Playwright + Chrome/Chromium."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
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


def load_manifest() -> dict[str, Any]:
    if MANIFEST_PATH.exists():
        try:
            data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            raw_pushed = data.get("pushed_at", {})
            pushed_at = (
                {str(k): str(v) for k, v in raw_pushed.items() if k and v}
                if isinstance(raw_pushed, dict)
                else {}
            )
            return {
                "dual": list(data.get("dual", [])),
                "single": list(data.get("single", [])),
                "pushed_at": pushed_at,
            }
        except Exception:
            pass
    return {"dual": [], "single": [], "pushed_at": {}}


def _parse_iso_utc(ts: str | None) -> datetime | None:
    if not ts or not isinstance(ts, str):
        return None
    try:
        dt = datetime.fromisoformat(ts.strip().replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def find_stale_or_missing_sites(
    sites: list[dict[str, Any]],
    manifest: dict[str, Any],
    *,
    cooldown_seconds: int = 300,
    now_utc: datetime | None = None,
) -> tuple[list[str], dict[str, str]]:
    """Return site slugs that are missing previews or pushed after their last capture."""
    dual = set(manifest.get("dual", []))
    single = set(manifest.get("single", []))
    recorded_pushed: dict[str, str] = manifest.get("pushed_at", {})
    now = now_utc or datetime.now(timezone.utc)

    needed: list[str] = []
    reasons: dict[str, str] = {}

    for site in sites:
        name = site["name"]
        if name in dual:
            has_files = (PREVIEWS_DIR / f"{name}-light.webp").exists() and (
                PREVIEWS_DIR / f"{name}-dark.webp"
            ).exists()
        elif name in single:
            has_files = (PREVIEWS_DIR / f"{name}.webp").exists()
        else:
            has_files = False

        if not has_files:
            needed.append(name)
            reasons[name] = "missing preview"
            continue

        site_pushed_raw = site.get("pushed_at")
        site_pushed = _parse_iso_utc(site_pushed_raw)
        if site_pushed is None:
            continue

        prev_pushed_raw = recorded_pushed.get(name)
        prev_pushed = _parse_iso_utc(prev_pushed_raw)
        if prev_pushed is not None and site_pushed <= prev_pushed:
            continue

        age_seconds = (now - site_pushed).total_seconds()
        if cooldown_seconds > 0 and age_seconds < cooldown_seconds:
            continue

        needed.append(name)
        if prev_pushed_raw:
            reasons[name] = f"updated ({prev_pushed_raw} -> {site_pushed_raw})"
        else:
            reasons[name] = f"no baseline timestamp ({site_pushed_raw})"

    return needed, reasons


def remove_site_previews(name: str, *, keep: set[str] | None = None) -> list[str]:
    """Delete preview .webp files for a site except any filenames listed in keep."""
    keep_set = keep or set()
    removed: list[str] = []
    for filename in (f"{name}.webp", f"{name}-light.webp", f"{name}-dark.webp"):
        if filename in keep_set:
            continue
        path = PREVIEWS_DIR / filename
        if path.exists():
            path.unlink()
            removed.append(filename)
    return removed


def prune_orphans(
    live_names: set[str],
    manifest: dict[str, Any],
) -> tuple[dict[str, Any], list[str]]:
    """Remove manifest entries and .webp files for sites no longer in the live catalog."""
    dual_set = {n for n in manifest.get("dual", []) if n in live_names}
    single_set = {n for n in manifest.get("single", []) if n in live_names}
    pushed_at = {
        k: v
        for k, v in (manifest.get("pushed_at") or {}).items()
        if k in live_names
    }

    expected_files: set[str] = set()
    for name in dual_set:
        expected_files.add(f"{name}-light.webp")
        expected_files.add(f"{name}-dark.webp")
    for name in single_set:
        expected_files.add(f"{name}.webp")

    removed_files: list[str] = []
    if PREVIEWS_DIR.exists():
        for webp_path in sorted(PREVIEWS_DIR.glob("*.webp")):
            if webp_path.name not in expected_files:
                webp_path.unlink()
                removed_files.append(webp_path.name)

    cleaned = {
        "dual": sorted(dual_set),
        "single": sorted(single_set),
        "pushed_at": dict(sorted(pushed_at.items())),
    }
    return cleaned, removed_files


def write_manifest(dual_set: set[str], single_set: set[str], pushed_at: dict[str, str]) -> None:
    manifest_out = {
        "dual": sorted(dual_set),
        "single": sorted(single_set),
        "pushed_at": dict(sorted(pushed_at.items())),
    }
    MANIFEST_PATH.write_text(json.dumps(manifest_out, indent=2) + "\n", encoding="utf-8")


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
    parser.add_argument("--missing-only", action="store_true", help="Capture only missing or newly pushed sites and prune stale entries")
    parser.add_argument("--check-missing", action="store_true", help="Print missing or newly pushed site previews without launching a browser")
    parser.add_argument("--prune-orphans", action="store_true", help="Remove manifest entries and .webp files for sites no longer in the live catalog")
    parser.add_argument(
        "--cooldown-minutes",
        type=int,
        default=5,
        help="Wait this many minutes after pushed_at before auto-recapturing (default: 5)",
    )
    args = parser.parse_args()

    sites = load_sites(local_catalog=args.local_catalog)
    live_names = {s["name"] for s in sites}
    manifest = load_manifest()
    cooldown_seconds = max(0, args.cooldown_minutes) * 60

    if args.prune_orphans:
        cleaned, removed_files = prune_orphans(live_names, manifest)
        if cleaned != manifest:
            MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
            MANIFEST_PATH.write_text(json.dumps(cleaned, indent=2) + "\n", encoding="utf-8")
        if removed_files or cleaned != manifest:
            print(f"Pruned orphaned previews: {len(removed_files)} file(s) removed.")
        return 0

    if args.check_missing:
        needed, reasons = find_stale_or_missing_sites(
            sites, manifest, cooldown_seconds=cooldown_seconds
        )
        print(f"MISSING_COUNT={len(needed)}")
        if needed:
            print("MISSING_SITES=" + " ".join(needed))
            for name in needed:
                print(f"  - {name}: {reasons[name]}")
        return 0

    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    only_names = set(args.targets)

    # Always preserve existing state for live sites so per-site errors don't drop entries.
    dual_set = {n for n in manifest.get("dual", []) if n in live_names}
    single_set = {n for n in manifest.get("single", []) if n in live_names}
    pushed_at_map = {
        k: v
        for k, v in (manifest.get("pushed_at") or {}).items()
        if k in live_names
    }

    if args.missing_only:
        needed, _ = find_stale_or_missing_sites(
            sites, manifest, cooldown_seconds=cooldown_seconds
        )
        only_names = set(needed)
        if not only_names:
            cleaned, removed_files = prune_orphans(live_names, manifest)
            if cleaned != manifest:
                MANIFEST_PATH.write_text(json.dumps(cleaned, indent=2) + "\n", encoding="utf-8")
            if removed_files:
                print(f"Pruned {len(removed_files)} orphaned preview file(s).")
            print("No missing or stale previews found. Nothing to capture.")
            return 0

    target_sites = [s for s in sites if not only_names or s["name"] in only_names]
    if not target_sites:
        print("No matching sites to capture.")
        return 0

    from playwright.sync_api import sync_playwright

    failed_sites: list[str] = []

    with sync_playwright() as p:
        browser = launch_browser(p)
        print(f"Capturing previews for {len(target_sites)} site(s)...")

        for site in target_sites:
            name = site["name"]
            url = site["url"]
            cfg = DUAL_THEME_CONFIG.get(name, {"wait_ms": 1300})

            try:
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
                    remove_site_previews(name, keep={f"{name}-light.webp", f"{name}-dark.webp"})
                    dual_set.add(name)
                    single_set.discard(name)
                    print(f"  [DUAL]   {name}: diff={diff:.1f}, light={sz_l//1024}KB, dark={sz_d//1024}KB")
                else:
                    sz = save_webp(img_dark, PREVIEWS_DIR / f"{name}.webp")
                    remove_site_previews(name, keep={f"{name}.webp"})
                    single_set.add(name)
                    dual_set.discard(name)
                    print(f"  [SINGLE] {name}: diff={diff:.1f} (<5), saved single={sz//1024}KB")

                if site.get("pushed_at"):
                    pushed_at_map[name] = str(site["pushed_at"])
            except Exception as exc:
                failed_sites.append(name)
                print(f"  [ERROR]  {name}: failed to capture ({exc}); keeping previous preview if any")

        browser.close()

    cleaned_manifest, removed_files = prune_orphans(
        live_names,
        {"dual": sorted(dual_set), "single": sorted(single_set), "pushed_at": pushed_at_map},
    )
    write_manifest(
        set(cleaned_manifest["dual"]),
        set(cleaned_manifest["single"]),
        cleaned_manifest["pushed_at"],
    )
    if removed_files:
        print(f"Pruned {len(removed_files)} orphaned preview file(s): {', '.join(removed_files)}")
    if failed_sites:
        print(f"Warning: {len(failed_sites)} site(s) failed and will retry next run: {', '.join(failed_sites)}")
    print(f"\nDone! Dual={len(cleaned_manifest['dual'])}, Single={len(cleaned_manifest['single'])} -> {MANIFEST_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
