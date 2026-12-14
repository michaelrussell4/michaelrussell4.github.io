"""Fetch public GitHub Pages repositories and generate data/sites.json."""

from __future__ import annotations

import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

USERNAME = os.environ.get("GITHUB_USERNAME", "michaelrussell4")
ROOT_DIR = Path(__file__).resolve().parent.parent
OVERRIDES_PATH = ROOT_DIR / "data" / "overrides.json"
OUTPUT_PATH = ROOT_DIR / "data" / "sites.json"

API_BASE = "https://api.github.com"
ACRONYMS = {
    "ai": "AI",
    "anki": "Anki",
    "api": "API",
    "bom": "BoM",
    "css": "CSS",
    "epub": "EPUB",
    "html": "HTML",
    "js": "JS",
    "lds": "LDS",
    "ml": "ML",
    "nlp": "NLP",
    "sql": "SQL",
    "ts": "TS",
}
LOWERCASE_WORDS = {"a", "an", "and", "for", "in", "of", "on", "the", "to"}


def github_get_json(
    url: str, token: str = "", *, allow_not_found: bool = False
) -> Any:
    """Perform a GET request against the GitHub REST API and return parsed JSON."""
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "michaelrussell4-hub-builder",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = Request(url, headers=headers)
    try:
        with urlopen(request, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        if allow_not_found and exc.code in (403, 404):
            return None
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(
            f"GitHub API error {exc.code} for {url}: {detail}"
        ) from exc
    except URLError as exc:
        raise RuntimeError(f"Network error requesting {url}: {exc.reason}") from exc


def fetch_owner_repos(username: str, token: str = "") -> list[dict[str, Any]]:
    """Fetch all public owner repositories across paginated GitHub API pages."""
    repos: list[dict[str, Any]] = []
    page = 1
    while True:
        url = (
            f"{API_BASE}/users/{username}/repos"
            f"?per_page=100&type=owner&page={page}"
        )
        batch = github_get_json(url, token)
        if not isinstance(batch, list) or not batch:
            break
        repos.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return repos


def filter_repo(repo: dict[str, Any], username: str = USERNAME) -> bool:
    """Return True if a repository should appear in the live Pages hub."""
    if not repo.get("has_pages"):
        return False
    if repo.get("archived") or repo.get("private"):
        return False
    name = (repo.get("name") or "").strip().lower()
    if not name or name == f"{username}.github.io".lower():
        return False
    topics = [str(t).strip().lower() for t in (repo.get("topics") or [])]
    if "hide-from-hub" in topics:
        return False
    return True


def format_title(repo_name: str) -> str:
    """Convert a kebab/snake repository slug into a clean display title."""
    parts = [p for p in re.split(r"[-_]+", repo_name.strip()) if p]
    if not parts:
        return repo_name

    formatted: list[str] = []
    last_idx = len(parts) - 1
    for idx, part in enumerate(parts):
        lower = part.lower()
        if lower in ACRONYMS:
            formatted.append(ACRONYMS[lower])
        elif 0 < idx < last_idx and lower in LOWERCASE_WORDS:
            formatted.append(lower)
        else:
            formatted.append(part[0].upper() + part[1:])
    return " ".join(formatted)


def _clean_markdown(text: str) -> str:
    """Strip common Markdown and HTML markup from a paragraph string."""
    cleaned = re.sub(r"!\[[^\]]*\]\([^)]+\)", "", text)
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", cleaned)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = re.sub(r"[*_`~]+", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _truncate_text(text: str, max_len: int = 220) -> str:
    """Truncate text cleanly on a word boundary when exceeding max_len."""
    if len(text) <= max_len:
        return text
    clipped = text[: max_len - 1].rsplit(" ", 1)[0].rstrip(" ,;:-")
    return f"{clipped}…"


def extract_first_readme_paragraph(md_text: str) -> str:
    """Extract and clean the first prose paragraph from a Markdown README."""
    if not md_text:
        return ""

    # Strip fenced code blocks before splitting into paragraph blocks.
    stripped_md = re.sub(r"```[\s\S]*?```", "", md_text)
    blocks = re.split(r"\r?\n\s*\r?\n", stripped_md)

    for block in blocks:
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if not lines:
            continue

        # Skip headings, horizontal rules, tables, and pure-badge/HTML blocks.
        first = lines[0]
        if first.startswith("#") or re.fullmatch(r"[-*_]{3,}", first):
            continue
        if first.startswith("|"):
            continue
        if all(
            line.startswith(("<", "[![", "![", ">", "---", "***"))
            for line in lines
        ):
            continue

        joined = " ".join(line.lstrip("> ").strip() for line in lines)
        if re.match(r"^(?:live\s+(?:site|demo|archive|deployment)|url)\s*:", joined, re.I):
            continue

        cleaned = _clean_markdown(joined)
        if cleaned and len(cleaned) >= 12:
            return _truncate_text(cleaned)

    return ""


def _fetch_readme_description(
    username: str, repo_name: str, token: str = ""
) -> str:
    """Fetch a repository README from GitHub and extract its first paragraph."""
    payload = github_get_json(
        f"{API_BASE}/repos/{username}/{repo_name}/readme",
        token,
        allow_not_found=True,
    )
    if not isinstance(payload, dict) or not payload.get("content"):
        return ""
    try:
        decoded = base64.b64decode(payload["content"]).decode("utf-8", errors="replace")
    except (ValueError, TypeError):
        return ""
    return extract_first_readme_paragraph(decoded)


def resolve_pages_url(
    repo: dict[str, Any],
    override: dict[str, Any],
    username: str = USERNAME,
    token: str = "",
) -> str:
    """Determine the live GitHub Pages or custom domain URL for a repository."""
    if override.get("url"):
        return str(override["url"]).strip()

    homepage = (repo.get("homepage") or "").strip()
    if homepage.startswith(("http://", "https://")):
        parsed = urlparse(homepage)
        if parsed.netloc and parsed.netloc.lower() != "github.com":
            return homepage

    repo_name = repo["name"]
    cname_payload = github_get_json(
        f"{API_BASE}/repos/{username}/{repo_name}/contents/CNAME",
        token,
        allow_not_found=True,
    )
    if isinstance(cname_payload, dict) and cname_payload.get("content"):
        try:
            raw_cname = base64.b64decode(cname_payload["content"]).decode(
                "utf-8", errors="replace"
            )
            first_line = next(
                (line.strip() for line in raw_cname.splitlines() if line.strip()),
                "",
            )
            if first_line and "." in first_line and " " not in first_line:
                return f"https://{first_line.rstrip('/')}/"
        except (ValueError, TypeError):
            pass

    return f"https://{username}.github.io/{repo_name}/"


def _normalize_topics(raw_topics: list[Any]) -> list[str]:
    """Normalize, deduplicate, and exclude internal control topics."""
    seen: set[str] = set()
    normalized: list[str] = []
    for item in raw_topics:
        topic = str(item).strip().lower()
        if not topic or topic == "hide-from-hub" or topic in seen:
            continue
        seen.add(topic)
        normalized.append(topic)
    return normalized


def load_overrides(path: Path = OVERRIDES_PATH) -> dict[str, dict[str, Any]]:
    """Load optional curated display titles and fallback topic overrides."""
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as handle:
        data = json.load(handle)
    return data if isinstance(data, dict) else {}


def build_site_record(
    repo: dict[str, Any],
    overrides: dict[str, dict[str, Any]],
    username: str = USERNAME,
    token: str = "",
) -> dict[str, Any]:
    """Transform a raw GitHub repository object into a hub site entry."""
    name = repo["name"]
    override = overrides.get(name, {})

    title = str(override.get("title") or "").strip() or format_title(name)

    description = str(override.get("description") or "").strip()
    if not description:
        description = (repo.get("description") or "").strip()
    if not description:
        description = _fetch_readme_description(username, name, token)

    gh_topics = _normalize_topics(repo.get("topics") or [])
    topics = gh_topics if gh_topics else _normalize_topics(override.get("topics") or [])
    language = str(override.get("language") or "").strip() or repo.get("language")

    return {
        "name": name,
        "title": title,
        "url": resolve_pages_url(repo, override, username, token),
        "description": description,
        "topics": topics,
        "language": language,
        "pushed_at": repo.get("pushed_at"),
        "html_url": repo.get("html_url"),
    }


def main() -> None:
    """Fetch eligible GitHub Pages sites and write data/sites.json."""
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    overrides = load_overrides()
    raw_repos = fetch_owner_repos(USERNAME, token)

    eligible = [repo for repo in raw_repos if filter_repo(repo, USERNAME)]
    sites = [build_site_record(repo, overrides, USERNAME, token) for repo in eligible]
    sites.sort(
        key=lambda item: (item.get("pushed_at") or "", item["name"].lower()),
        reverse=True,
    )
    # Keep tie-breaking deterministic ascending by name when pushed_at matches.
    sites.sort(key=lambda item: item["name"].lower())
    sites.sort(key=lambda item: item.get("pushed_at") or "", reverse=True)

    payload = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "owner": USERNAME,
        "count": len(sites),
        "sites": sites,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    print(f"Wrote {len(sites)} GitHub Pages sites to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
