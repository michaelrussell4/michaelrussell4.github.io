"""Fetch public GitHub Pages sites and account analytics into data/sites.json."""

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
FEATURED_PATH = ROOT_DIR / "data" / "featured.json"
OUTPUT_PATH = ROOT_DIR / "data" / "sites.json"

API_BASE = "https://api.github.com"
GRAPHQL_URL = f"{API_BASE}/graphql"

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

NON_CODE_LANGUAGES = {"Rich Text Format"}
EXCLUDED_REPOS = {"orlando-universal-2027"}
GENERATED_HTML_THRESHOLD = 2_000_000
HYGIENE_NOTE = (
    "Excludes Rich Text Format archives and generated EPUB HTML blobs "
    "(> 2 MB/repo) so volume reflects authored source code."
)
FALLBACK_LANG_COLORS = {
    "Python": "#3572A5",
    "TypeScript": "#3178C6",
    "JavaScript": "#F1E05A",
    "HTML": "#E34C26",
    "CSS": "#563D7C",
    "Astro": "#FF5A03",
    "Shell": "#89E051",
    "PowerShell": "#012456",
    "Java": "#B07219",
    "Jupyter Notebook": "#DA5B0B",
    "Jinja": "#A52A22",
    "Makefile": "#427819",
    "Dockerfile": "#384D54",
}
MONTH_ABBR = {
    "01": "Jan",
    "02": "Feb",
    "03": "Mar",
    "04": "Apr",
    "05": "May",
    "06": "Jun",
    "07": "Jul",
    "08": "Aug",
    "09": "Sep",
    "10": "Oct",
    "11": "Nov",
    "12": "Dec",
}

GRAPHQL_ANALYTICS_QUERY = """
query($login: String!) {
  user(login: $login) {
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100) {
      totalCount
      nodes {
        name
        isArchived
        pushedAt
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
        defaultBranchRef {
          target {
            ... on Commit {
              history {
                totalCount
              }
            }
          }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
  }
}
"""


def _github_headers(token: str = "") -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "michaelrussell4-hub-builder",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def github_get_json(
    url: str, token: str = "", *, allow_not_found: bool = False
) -> Any:
    """Perform a GET request against the GitHub REST API and return parsed JSON."""
    request = Request(url, headers=_github_headers(token))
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


def github_graphql(
    query: str, variables: dict[str, Any], token: str = ""
) -> dict[str, Any] | None:
    """Execute a GitHub GraphQL query and return the data dict or None on error."""
    if not token:
        return None
    headers = _github_headers(token)
    headers["Content-Type"] = "application/json"
    body = json.dumps({"query": query, "variables": variables}).encode("utf-8")
    request = Request(GRAPHQL_URL, data=body, headers=headers, method="POST")
    try:
        with urlopen(request, timeout=25) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, ValueError):
        return None
    if not isinstance(payload, dict) or payload.get("errors"):
        return None
    data = payload.get("data")
    return data if isinstance(data, dict) else None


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
    if not name or name == f"{username}.github.io".lower() or name in EXCLUDED_REPOS:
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

    stripped_md = re.sub(r"```[\s\S]*?```", "", md_text)
    blocks = re.split(r"\r?\n\s*\r?\n", stripped_md)

    for block in blocks:
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if not lines:
            continue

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


def load_json_file(path: Path) -> dict[str, Any]:
    """Load a JSON object file if it exists, otherwise return an empty dict."""
    if not path.exists():
        return {}
    try:
        with path.open("r", encoding="utf-8") as handle:
            data = json.load(handle)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def load_overrides(path: Path = OVERRIDES_PATH) -> dict[str, dict[str, Any]]:
    """Load optional curated display titles, topics, and language overrides."""
    return load_json_file(path)


def load_featured(path: Path = FEATURED_PATH) -> list[str]:
    """Load ordered featured repository slugs from data/featured.json."""
    if not path.exists():
        return []
    try:
        with path.open("r", encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return []
    if not isinstance(data, list):
        return []
    seen: set[str] = set()
    ordered: list[str] = []
    for item in data:
        if not isinstance(item, str):
            continue
        slug = item.strip()
        if slug and slug not in seen:
            seen.add(slug)
            ordered.append(slug)
    return ordered


def is_clean_language_entry(name: str, byte_size: int) -> bool:
    """Return True if a GitHub language breakdown entry represents authored code."""
    if name in NON_CODE_LANGUAGES:
        return False
    if name == "HTML" and byte_size > GENERATED_HTML_THRESHOLD:
        return False
    return byte_size > 0


def clean_repo_languages(
    lang_edges: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Filter non-code formats and generated HTML blobs from a repo's languages."""
    cleaned: list[dict[str, Any]] = []
    for edge in lang_edges:
        name = str(edge.get("name") or "").strip()
        size = int(edge.get("size") or 0)
        color = edge.get("color") or FALLBACK_LANG_COLORS.get(name, "#64748b")
        if name and is_clean_language_entry(name, size):
            cleaned.append({"name": name, "size": size, "color": color})
    cleaned.sort(key=lambda item: item["size"], reverse=True)
    return cleaned


def _rest_repo_languages(
    username: str, repo_name: str, token: str = ""
) -> list[dict[str, Any]]:
    """Fetch language byte breakdown for a repository via the REST API."""
    payload = github_get_json(
        f"{API_BASE}/repos/{username}/{repo_name}/languages",
        token,
        allow_not_found=True,
    )
    if not isinstance(payload, dict):
        return []
    edges = [
        {
            "name": lang,
            "size": int(size),
            "color": FALLBACK_LANG_COLORS.get(lang, "#64748b"),
        }
        for lang, size in payload.items()
        if isinstance(size, (int, float))
    ]
    return clean_repo_languages(edges)


def _summarize_calendar(
    calendar_weeks: list[list[list[Any]]]
) -> tuple[int, int, dict[str, Any], list[dict[str, Any]]]:
    """Compute total contributions, active days, peak day, and monthly totals."""
    total = 0
    active_days = 0
    peak_day = {"date": None, "count": 0}
    monthly_totals: dict[str, int] = {}

    for week in calendar_weeks:
        for day in week:
            if len(day) < 2:
                continue
            date_str = str(day[0])
            count = int(day[1] or 0)
            total += count
            if count > 0:
                active_days += 1
            if count > peak_day["count"]:
                peak_day = {"date": date_str, "count": count}
            month_key = date_str[:7]
            if len(month_key) == 7:
                monthly_totals[month_key] = monthly_totals.get(month_key, 0) + count

    monthly = [
        {
            "month": month_key,
            "label": MONTH_ABBR.get(month_key[5:7], month_key[5:7]),
            "count": monthly_totals[month_key],
        }
        for month_key in sorted(monthly_totals)
    ]
    return total, active_days, peak_day, monthly


def collect_account_telemetry(
    username: str,
    raw_repos: list[dict[str, Any]],
    existing_data: dict[str, Any],
    token: str = "",
) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """Collect repo language/commit telemetry and account-wide analytics."""
    existing_analytics = (
        existing_data.get("analytics")
        if isinstance(existing_data.get("analytics"), dict)
        else {}
    )
    existing_sites = {
        s.get("name"): s
        for s in (existing_data.get("sites") or [])
        if isinstance(s, dict) and s.get("name")
    }

    gql_data = github_graphql(
        GRAPHQL_ANALYTICS_QUERY, {"login": username}, token=token
    )
    user_data = (gql_data or {}).get("user") if isinstance(gql_data, dict) else None

    owned_repos_telemetry: dict[str, dict[str, Any]] = {}
    calendar_weeks: list[list[list[Any]]] = []

    if isinstance(user_data, dict):
        nodes = (user_data.get("repositories") or {}).get("nodes") or []
        for node in nodes:
            if not isinstance(node, dict) or not node.get("name"):
                continue
            raw_edges = [
                {
                    "name": (edge.get("node") or {}).get("name"),
                    "color": (edge.get("node") or {}).get("color"),
                    "size": edge.get("size"),
                }
                for edge in ((node.get("languages") or {}).get("edges") or [])
            ]
            commits = (
                ((node.get("defaultBranchRef") or {}).get("target") or {})
                .get("history", {})
                .get("totalCount")
            )
            owned_repos_telemetry[node["name"]] = {
                "commits": int(commits or 0),
                "languages": clean_repo_languages(raw_edges),
            }

        cal = (user_data.get("contributionsCollection") or {}).get(
            "contributionCalendar"
        ) or {}
        raw_weeks = cal.get("weeks") or []
        for week in raw_weeks:
            days = [
                [
                    day.get("date"),
                    int(day.get("contributionCount") or 0),
                    int(day.get("weekday") or 0),
                ]
                for day in (week.get("contributionDays") or [])
                if day.get("date")
            ]
            if days:
                calendar_weeks.append(days)

    # Fallback to REST languages across public non-fork owned repos if GraphQL unavailable.
    owned_rest = [
        r for r in raw_repos if not r.get("fork") and not r.get("private")
    ]
    if not owned_repos_telemetry:
        for repo in owned_rest:
            rname = repo["name"]
            prev = existing_sites.get(rname, {})
            owned_repos_telemetry[rname] = {
                "commits": int(prev.get("commits") or 0),
                "languages": _rest_repo_languages(username, rname, token),
            }

    # Preserve previous contribution calendar if GraphQL returned empty or zero contributions.
    cal_total, active_days, peak_day, monthly = _summarize_calendar(calendar_weeks)
    if (not calendar_weeks or cal_total == 0) and existing_analytics.get(
        "calendar_weeks"
    ):
        calendar_weeks = existing_analytics["calendar_weeks"]
        cal_total, active_days, peak_day, monthly = _summarize_calendar(calendar_weeks)

    # Aggregate cleaned source-code languages across all owned non-fork repos.
    lang_agg: dict[str, dict[str, Any]] = {}
    total_bytes = 0
    total_commits = 0
    for repo_name, info in owned_repos_telemetry.items():
        total_commits += int(info.get("commits") or 0)
        for lang in info.get("languages") or []:
            lname = lang["name"]
            lsize = int(lang["size"])
            total_bytes += lsize
            bucket = lang_agg.setdefault(
                lname,
                {
                    "name": lname,
                    "color": lang["color"],
                    "bytes": 0,
                    "repo_count": 0,
                    "repos": [],
                },
            )
            bucket["bytes"] += lsize
            bucket["repo_count"] += 1
            bucket["repos"].append((lsize, repo_name))

    if total_commits == 0 and existing_analytics.get("summary"):
        total_commits = int(
            existing_analytics["summary"].get("total_commits_owned") or 0
        )

    languages_list = []
    for item in lang_agg.values():
        sorted_repos = [
            rname for _, rname in sorted(item["repos"], reverse=True)[:5]
        ]
        share_pct = round((item["bytes"] / total_bytes) * 100, 1) if total_bytes else 0.0
        languages_list.append(
            {
                "name": item["name"],
                "color": item["color"],
                "bytes": item["bytes"],
                "repo_count": item["repo_count"],
                "share_pct": share_pct,
                "repos": sorted_repos,
            }
        )
    languages_list.sort(
        key=lambda x: (x["repo_count"], x["bytes"]), reverse=True
    )

    analytics = {
        "hygiene_note": HYGIENE_NOTE,
        "summary": {
            "public_owned_repos": max(len(owned_repos_telemetry), len(owned_rest)),
            "total_commits_owned": total_commits,
            "contributions_12m": cal_total,
            "active_days_12m": active_days,
            "peak_day": peak_day,
            "languages_count": len(languages_list),
            "total_code_bytes": total_bytes,
        },
        "languages": languages_list,
        "monthly_contributions": monthly,
        "calendar_weeks": calendar_weeks,
    }
    return owned_repos_telemetry, analytics


def build_site_record(
    repo: dict[str, Any],
    overrides: dict[str, dict[str, Any]],
    username: str = USERNAME,
    token: str = "",
    repo_telemetry: dict[str, Any] | None = None,
    featured_order: list[str] | None = None,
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

    override_topics = _normalize_topics(override.get("topics") or [])
    gh_topics = _normalize_topics(repo.get("topics") or [])
    base_topics = override_topics if override_topics else gh_topics
    topics = _normalize_topics([*base_topics, *(override.get("extra_topics") or [])])
    language = str(override.get("language") or "").strip() or repo.get("language")

    is_featured = (
        name in set(featured_order)
        if featured_order
        else bool(override.get("featured", False))
    )

    telemetry = repo_telemetry or {}
    cleaned_langs = [
        item["name"] for item in (telemetry.get("languages") or [])[:4]
    ]
    if not cleaned_langs and language:
        base_lang = language.split("(")[0].strip()
        if base_lang and base_lang not in NON_CODE_LANGUAGES:
            cleaned_langs = [base_lang]

    return {
        "name": name,
        "title": title,
        "url": resolve_pages_url(repo, override, username, token),
        "description": description,
        "topics": topics,
        "collection": str(override.get("collection") or "").strip(),
        "featured": is_featured,
        "language": language,
        "languages": cleaned_langs,
        "commits": int(telemetry.get("commits") or 0),
        "pushed_at": repo.get("pushed_at"),
        "html_url": repo.get("html_url"),
    }


def is_site_live(url: str, timeout: int = 10) -> bool:
    """Return False if a site URL responds with 404/410; fail open on transient errors."""
    if os.environ.get("SKIP_LIVE_CHECK") == "1":
        return True

    headers = {"User-Agent": "michaelrussell4-hub-builder"}
    for method in ("HEAD", "GET"):
        request = Request(url, headers=headers, method=method)
        try:
            with urlopen(request, timeout=timeout) as response:
                return 200 <= response.status < 400
        except HTTPError as exc:
            if method == "HEAD" and exc.code in (403, 405):
                continue
            if exc.code in (404, 410):
                return False
            return True
        except (URLError, TimeoutError, ValueError):
            return True
    return True


def main() -> None:
    """Fetch eligible GitHub Pages sites and account analytics into data/sites.json."""
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    overrides = load_overrides()
    featured_order = load_featured()
    existing_data = load_json_file(OUTPUT_PATH)
    raw_repos = fetch_owner_repos(USERNAME, token)

    repo_telemetry_map, analytics = collect_account_telemetry(
        USERNAME, raw_repos, existing_data, token=token
    )

    eligible = [repo for repo in raw_repos if filter_repo(repo, USERNAME)]
    sites = [
        build_site_record(
            repo,
            overrides,
            USERNAME,
            token,
            repo_telemetry=repo_telemetry_map.get(repo["name"]),
            featured_order=featured_order,
        )
        for repo in eligible
    ]
    live_sites: list[dict[str, Any]] = []
    for site in sites:
        if is_site_live(site["url"]):
            live_sites.append(site)
        else:
            print(f"Skipping non-live Pages site (404/410): {site['name']} ({site['url']})")
    sites = live_sites
    sites.sort(key=lambda item: item["name"].lower())
    sites.sort(key=lambda item: item.get("pushed_at") or "", reverse=True)

    analytics["summary"]["live_sites_count"] = len(sites)

    payload = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "owner": USERNAME,
        "count": len(sites),
        "featured": featured_order,
        "sites": sites,
        "analytics": analytics,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    summary = analytics["summary"]
    print(
        f"Wrote {len(sites)} GitHub Pages sites + analytics "
        f"({summary['public_owned_repos']} owned repos, "
        f"{summary['contributions_12m']} 12m contributions, "
        f"{summary['languages_count']} source languages) to {OUTPUT_PATH}"
    )


if __name__ == "__main__":
    main()
